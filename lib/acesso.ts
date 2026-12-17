/**
 * Conferência de acesso no servidor. Toda página, ação e handler passa por aqui
 * antes de ler ou gravar. A RLS é a segunda camada, não a única.
 */
import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { criarClienteServidor } from '@/lib/supabase/server';
import { sql } from '@/lib/db';
import { rota } from '@/lib/rotas';

export type Sessao = {
  usuarioId: string;
  email: string | null;
  papel: 'admin' | null;
  /** `iat` do token, em segundos. Serve para a saída forçada (RN-211). */
  emitidaEm: number | null;
};

export type MedidaAtiva = { tipo: 'restricao' | 'suspensao' | 'banimento'; ate: Date | null };

export type Perfil = {
  nomeCompleto: string | null;
  apelido: string | null;
  cadastroCompleto: boolean;
  /** Restrição, suspensão ou banimento valendo agora (spec 0003, RN-207 a RN-209). */
  medida: MedidaAtiva | null;
  /** Marco da última saída forçada: token emitido antes dele não vale (RN-211). */
  saidaForcadaEm: Date | null;
  /** Conta criada pelo celular, ainda sem Google (spec 0004, RF-239). */
  contaDeConvidado: boolean;
  /** Tem celular cadastrado (spec 0004, RN-243). */
  temCelular: boolean;
  /** Chave do desenho escolhido; null usa as iniciais (spec 0005, RN-251). */
  avatar: string | null;
};

export type Membro = {
  grupoId: string;
  papel: 'organizador' | 'participante';
  participaSorteio: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function ehUuid(valor: unknown): valor is string {
  return typeof valor === 'string' && UUID.test(valor);
}

/** Lê a sessão pelo getClaims (confere a assinatura do token). Null se não há. */
export const lerSessao = cache(async (): Promise<Sessao | null> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.app_metadata ?? {}) as Record<string, unknown>;
  return {
    usuarioId: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : null,
    papel: meta.papel === 'admin' ? 'admin' : null,
    emitidaEm: typeof claims.iat === 'number' ? claims.iat : null,
  };
});

/** Perfil e medida ativa numa consulta só (RN-208). */
export const lerPerfil = cache(async (usuarioId: string): Promise<Perfil> => {
  const [linha] = await sql<{
    nome_completo: string | null; apelido: string | null; cadastro_completo_em: Date | null;
    medida_tipo: MedidaAtiva['tipo'] | null; medida_ate: Date | null; saida_forcada_em: Date | null;
    conta_de_convidado: boolean; tem_celular: boolean; avatar: string | null;
  }[]>`
    select p.nome_completo, p.apelido, p.avatar, p.cadastro_completo_em, m.tipo as medida_tipo, m.ate as medida_ate,
           p.conta_de_convidado, exists (select 1 from public.celulares c where c.usuario_id = p.id) as tem_celular,
           (select max(f.inicio) from public.sancoes f
             where f.usuario_id = p.id and f.tipo = 'saida_forcada' and f.desfeita_em is null) as saida_forcada_em
      from public.perfis p
      left join lateral (
        select s.tipo, s.ate from public.sancoes s
         where s.usuario_id = p.id and s.tipo in ('restricao', 'suspensao', 'banimento')
           and s.desfeita_em is null and s.inicio <= now() and (s.ate is null or s.ate > now())
         order by case s.tipo when 'banimento' then 0 when 'suspensao' then 1 else 2 end, s.ate desc nulls first
         limit 1
      ) m on true
     where p.id = ${usuarioId}
  `;
  return {
    nomeCompleto: linha?.nome_completo ?? null,
    apelido: linha?.apelido ?? null,
    cadastroCompleto: Boolean(linha?.cadastro_completo_em),
    medida: linha?.medida_tipo ? { tipo: linha.medida_tipo, ate: linha.medida_ate } : null,
    saidaForcadaEm: linha?.saida_forcada_em ?? null,
    contaDeConvidado: linha?.conta_de_convidado ?? false,
    temCelular: linha?.tem_celular ?? false,
    avatar: linha?.avatar ?? null,
  };
});

/** Token emitido antes da última saída forçada não vale (RN-211). */
export function sessaoEncerradaPelaAdministracao(sessao: Sessao, perfil: Perfil): boolean {
  if (!perfil.saidaForcadaEm || sessao.emitidaEm === null) return false;
  return sessao.emitidaEm * 1000 < perfil.saidaForcadaEm.getTime();
}

/**
 * Exige login; sem sessão vai para /entrar. Com `cadastro`, exige também o cadastro completo.
 * Sessão encerrada pela administração vai para a saída (RN-211). Conta bloqueada
 * (`sancoes.tipo = 'suspensao'`) ou banida vai para /conta-bloqueada (RN-208 e seção 15 da
 * spec 0003), a não ser com `suspensa: true`, usado só pelas saídas que o bloqueio mantém: a
 * própria página, baixar os dados e excluir a conta. A conta suspensa (`restricao`) entra e
 * vê; quem recusa a escrita é `recusaDeEscrita()`.
 * Conta completa sem celular vai para /meu-celular (spec 0004, RN-243), a não ser com
 * `celular: false`, usado só pela própria tela do celular; quem passa `cadastro: false`
 * (concluir o cadastro, excluir a conta) também não é levado.
 */
export async function exigirSessao(opcoes: { cadastro?: boolean; suspensa?: boolean; celular?: boolean } = { cadastro: true }): Promise<Sessao> {
  const sessao = await lerSessao();
  if (!sessao) redirect(rota.entrar());
  const perfil = await lerPerfil(sessao.usuarioId);
  if (sessaoEncerradaPelaAdministracao(sessao, perfil)) redirect(rota.sessaoEncerrada());
  if (!opcoes.suspensa && perfil.medida && perfil.medida.tipo !== 'restricao') redirect(rota.contaBloqueada());
  if (opcoes.cadastro !== false && !perfil.cadastroCompleto) redirect(rota.concluirCadastro());
  if (opcoes.cadastro !== false && opcoes.celular !== false && !perfil.contaDeConvidado && !perfil.temCelular) {
    redirect(rota.meuCelular());
  }
  return sessao;
}

export const lerMembro = cache(async (grupoId: string, usuarioId: string): Promise<Membro | null> => {
  if (!ehUuid(grupoId)) return null;
  const [m] = await sql<{ papel: Membro['papel']; participa_sorteio: boolean }[]>`
    select papel, participa_sorteio from public.membros
     where grupo_id = ${grupoId} and usuario_id = ${usuarioId}
  `;
  return m ? { grupoId, papel: m.papel, participaSorteio: m.participa_sorteio } : null;
});

/** Situação do grupo para a administração (spec 0003, seção 16). */
export type SituacaoDoGrupo = 'normal' | 'bloqueado' | 'suspenso';

/** Bloqueado vence suspenso: quem bloqueia um grupo suspenso fecha tudo. */
export const lerSituacaoDoGrupo = cache(async (grupoId: string): Promise<SituacaoDoGrupo> => {
  if (!ehUuid(grupoId)) return 'normal';
  const [g] = await sql<{ bloqueado: boolean; suspenso: boolean }[]>`
    select bloqueado_em is not null as bloqueado, suspenso_em is not null as suspenso
      from public.grupos where id = ${grupoId}
  `;
  if (!g) return 'normal';
  return g.bloqueado ? 'bloqueado' : g.suspenso ? 'suspenso' : 'normal';
});

/** Opções das guardas do grupo. `escrita`: a ação grava algo no grupo. */
export type OpcoesDoGrupo = { escrita?: boolean };

/**
 * Membro do grupo, ou 404 (nunca 403: não revela que o grupo existe).
 *
 * Grupo bloqueado pela administração: ninguém lê nem grava; vai para a página de aviso.
 * Grupo suspenso: lê, mas toda ação com `escrita` vai para a mesma página, que explica
 * que o grupo está só para leitura (a interface já esconde os botões; isto é a guarda).
 */
export async function exigirMembro(grupoId: string, opcoes: OpcoesDoGrupo = {}): Promise<{ sessao: Sessao; membro: Membro }> {
  const sessao = await exigirSessao();
  const membro = await lerMembro(grupoId, sessao.usuarioId);
  if (!membro) notFound();
  const situacao = await lerSituacaoDoGrupo(grupoId);
  if (situacao === 'bloqueado' || (situacao === 'suspenso' && opcoes.escrita)) redirect(rota.avisoDoGrupo(grupoId));
  return { sessao, membro };
}

/** Quem organiza o grupo. A conta de convidado nunca organiza (spec 0004, RF-239): 404. */
export async function exigirOrganizador(grupoId: string, opcoes: OpcoesDoGrupo = {}): Promise<{ sessao: Sessao; membro: Membro }> {
  const r = await exigirMembro(grupoId, opcoes);
  if (r.membro.papel !== 'organizador') notFound();
  if ((await lerPerfil(r.sessao.usuarioId)).contaDeConvidado) notFound();
  return r;
}

/** Frase da recusa para a conta de convidado (spec 0004, RF-239). */
export const RECUSA_CONVIDADO = 'Para isso, complete a sua conta com o Google em Minha conta.';

/** A conta de convidado não cria grupo nem muda os próprios dados (spec 0004, RF-239). */
export async function ehContaDeConvidado(sessao: Sessao): Promise<boolean> {
  return (await lerPerfil(sessao.usuarioId)).contaDeConvidado;
}

/**
 * Exige o papel no servidor de autenticação, não só no token. As claims do
 * getClaims valem até o token vencer (até 1 h); o getUser consulta o Supabase
 * Auth, então quem perdeu o papel perde o acesso na hora.
 */
export async function exigirPapel(papel: 'admin'): Promise<Sessao> {
  // Só existe o papel 'admin'; continua como apelido de exigirAdmin() (spec 0003, RN-200).
  if (papel !== 'admin') notFound();
  return (await exigirAdmin()).sessao;
}

/**
 * RN-200. Papel conferido no Supabase Auth (getUser), nunca só na claim. `ehDono` vem da
 * mesma resposta: `app_metadata.dono === true`, que só o seed grava (ADMIN_EMAIL).
 * Sem o papel, 404.
 */
export async function exigirAdmin(): Promise<{ sessao: Sessao; ehDono: boolean }> {
  const sessao = await exigirSessao();
  const papel = await lerPapelConfirmado(sessao);
  if (!papel.admin) notFound();
  return { sessao, ehDono: papel.dono };
}

/** Só o dono; os outros, inclusive administradores, recebem 404. */
export async function exigirDono(): Promise<Sessao> {
  const r = await exigirAdmin();
  if (!r.ehDono) notFound();
  return r.sessao;
}

const lerPapelConfirmado = cache(async (sessao: Sessao): Promise<{ admin: boolean; dono: boolean }> => {
  if (sessao.papel !== 'admin') return { admin: false, dono: false };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.getUser();
  const usuario = data?.user;
  if (error || !usuario || usuario.id !== sessao.usuarioId) return { admin: false, dono: false };
  const meta = (usuario.app_metadata ?? {}) as Record<string, unknown>;
  const admin = meta.papel === 'admin';
  return { admin, dono: admin && meta.dono === true };
});

/**
 * Confere o papel no Supabase Auth (ida ao servidor), não só no token: quem perdeu o papel
 * perde o acesso na hora. Sem `notFound()`, para servir também aos route handlers.
 */
export async function papelConfirmado(sessao: Sessao | null, papel: 'admin'): Promise<boolean> {
  if (!sessao || sessao.papel !== papel) return false;
  if (sessaoEncerradaPelaAdministracao(sessao, await lerPerfil(sessao.usuarioId))) return false;
  return (await lerPapelConfirmado(sessao)).admin;
}
