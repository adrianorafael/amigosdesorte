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
};

export type Perfil = {
  nomeCompleto: string | null;
  apelido: string | null;
  cadastroCompleto: boolean;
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
  };
});

export const lerPerfil = cache(async (usuarioId: string): Promise<Perfil> => {
  const [linha] = await sql<{ nome_completo: string | null; apelido: string | null; cadastro_completo_em: Date | null }[]>`
    select nome_completo, apelido, cadastro_completo_em from public.perfis where id = ${usuarioId}
  `;
  return {
    nomeCompleto: linha?.nome_completo ?? null,
    apelido: linha?.apelido ?? null,
    cadastroCompleto: Boolean(linha?.cadastro_completo_em),
  };
});

/** Exige login; sem sessão vai para /entrar. Com `cadastro`, exige também o cadastro completo. */
export async function exigirSessao(opcoes: { cadastro?: boolean } = { cadastro: true }): Promise<Sessao> {
  const sessao = await lerSessao();
  if (!sessao) redirect(rota.entrar());
  if (opcoes.cadastro !== false) {
    const perfil = await lerPerfil(sessao.usuarioId);
    if (!perfil.cadastroCompleto) redirect(rota.concluirCadastro());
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

/** Membro do grupo, ou 404 (nunca 403: não revela que o grupo existe). */
export async function exigirMembro(grupoId: string): Promise<{ sessao: Sessao; membro: Membro }> {
  const sessao = await exigirSessao();
  const membro = await lerMembro(grupoId, sessao.usuarioId);
  if (!membro) notFound();
  return { sessao, membro };
}

export async function exigirOrganizador(grupoId: string): Promise<{ sessao: Sessao; membro: Membro }> {
  const r = await exigirMembro(grupoId);
  if (r.membro.papel !== 'organizador') notFound();
  return r;
}

/**
 * Exige o papel no servidor de autenticação, não só no token. As claims do
 * getClaims valem até o token vencer (até 1 h); o getUser consulta o Supabase
 * Auth, então quem perdeu o papel perde o acesso na hora.
 */
export async function exigirPapel(papel: 'admin'): Promise<Sessao> {
  const sessao = await exigirSessao();
  if (!(await papelConfirmado(sessao, papel))) notFound();
  return sessao;
}

/**
 * Confere o papel no Supabase Auth (ida ao servidor), não só no token: quem perdeu o papel
 * perde o acesso na hora. Sem `notFound()`, para servir também aos route handlers.
 */
export async function papelConfirmado(sessao: Sessao | null, papel: 'admin'): Promise<boolean> {
  if (!sessao || sessao.papel !== papel) return false;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.getUser();
  const usuario = data?.user;
  if (error || !usuario || usuario.id !== sessao.usuarioId) return false;
  const meta = (usuario.app_metadata ?? {}) as Record<string, unknown>;
  return meta.papel === papel;
}
