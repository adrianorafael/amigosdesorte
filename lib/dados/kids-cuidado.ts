/**
 * Amigos Kids, fatia 2 (spec 0002, RF-084, RN-54): dividir o cuidado da criança.
 * Um responsável aceito convida outra pessoa do grupo; a pessoa aceita (com o mesmo texto
 * de aceite) ou recusa; qualquer responsável aceito deixa de cuidar antes do sorteio.
 *
 * Via 2, sempre com o usuário da sessão; quem chama confere antes `exigirKidsAtivo` ou
 * `exigirResponsavel`. A roda kids é travada (`FOR UPDATE`) em toda escrita: dois convites
 * ao mesmo tempo não passam do limite de 2 responsáveis por criança. Nenhum aviso, log ou
 * linha de auditoria guarda nome de criança (RN-69): o aviso leva o `crianca_id`, e o nome
 * é lido na hora de mostrar.
 */
import 'server-only';
import { marcarQuemFaz } from '@/lib/auditoria-do-grupo';
import { sql, type Transacao } from '@/lib/db';
import { criarAvisos } from '@/lib/dados/avisos';
import type { StatusGrupo } from '@/lib/dados/grupos';
import type { StatusKids } from '@/lib/dados/kids';
import { MAX_CRIANCAS_POR_RESPONSAVEL, VERSAO_ACEITE_KIDS, type UnidadeIdade } from '@/lib/servicos/kids';

/** Quem pode receber o convite para dividir o cuidado: membros do grupo que ainda não cuidam dela. */
export type Candidato = { usuarioId: string; apelido: string };

/** O cuidado de uma criança, para a tela de editar: quem cuida, o convite pendente e quem pode ser convidado. */
export type CuidadoDaCrianca = {
  responsaveis: { usuarioId: string; apelido: string }[];
  pendente: { usuarioId: string; apelido: string } | null;
  candidatos: Candidato[];
};

/**
 * O cuidado da criança. Só chame depois de `exigirResponsavel` (a pessoa da sessão cuida
 * dela). O convite pendente aparece aqui só para quem já é responsável aceito.
 */
export async function lerCuidado(grupoId: string, criancaId: string): Promise<CuidadoDaCrianca> {
  const linhas = await sql<{ usuario_id: string; apelido: string | null; aceito: boolean }[]>`
    select r.usuario_id, p.apelido, r.aceito_em is not null as aceito
      from public.kids_responsaveis r join public.perfis p on p.id = r.usuario_id
     where r.crianca_id = ${criancaId} and r.grupo_id = ${grupoId}
     order by r.aceito_em nulls last, r.criado_em, r.usuario_id
  `;
  const candidatos = await sql<{ usuario_id: string; apelido: string | null }[]>`
    select m.usuario_id, p.apelido
      from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId}
       and not exists (select 1 from public.kids_responsaveis r where r.crianca_id = ${criancaId} and r.usuario_id = m.usuario_id)
     order by lower(coalesce(p.apelido, '')), m.entrou_em, m.usuario_id
  `;
  const apelido = (a: string | null) => a ?? 'Sem nome';
  const pend = linhas.find((l) => !l.aceito);
  return {
    responsaveis: linhas.filter((l) => l.aceito).map((l) => ({ usuarioId: l.usuario_id, apelido: apelido(l.apelido) })),
    pendente: pend ? { usuarioId: pend.usuario_id, apelido: apelido(pend.apelido) } : null,
    candidatos: candidatos.map((c) => ({ usuarioId: c.usuario_id, apelido: apelido(c.apelido) })),
  };
}

/** Um convite que a pessoa da sessão recebeu e ainda não respondeu. */
export type ConviteParaCuidar = {
  grupoId: string;
  criancaId: string;
  nome: string;
  idadeValor: number;
  idadeUnidade: UnidadeIdade;
  convidadoPor: string | null;
};

/**
 * Convites pendentes da pessoa (RN-54): o nome e a idade da criança do próprio convite, e
 * nada mais. Lidos pela via 2 porque a RLS não deixa o convite pendente ler a criança fora
 * do grupo; aqui a pessoa já é do grupo (a FK de kids_responsaveis aponta para membros).
 * Com `grupoId`, só os daquele grupo.
 */
export async function convitesParaCuidar(usuarioId: string, grupoId?: string): Promise<ConviteParaCuidar[]> {
  const linhas = await sql<{ grupo_id: string; crianca_id: string; nome: string; idade_valor: number; idade_unidade: UnidadeIdade; apelido: string | null }[]>`
    select r.grupo_id, c.id as crianca_id, c.nome, c.idade_valor, c.idade_unidade, p.apelido
      from public.kids_responsaveis r
      join public.kids_criancas c on c.id = r.crianca_id
      left join public.perfis p on p.id = r.convidado_por
     where r.usuario_id = ${usuarioId} and r.aceito_em is null
       and (${grupoId ?? null}::uuid is null or r.grupo_id = ${grupoId ?? null}::uuid)
     order by r.criado_em, c.id
  `;
  return linhas.map((l) => ({
    grupoId: l.grupo_id, criancaId: l.crianca_id, nome: l.nome, idadeValor: l.idade_valor, idadeUnidade: l.idade_unidade, convidadoPor: l.apelido,
  }));
}

type Roda = { status: StatusKids; grupo_status: StatusGrupo; grupo_nome: string };

/** Trava a roda kids do grupo e devolve o estado dela e do grupo, ou null com o Amigos Kids desligado. */
async function travarRoda(tx: Transacao, grupoId: string): Promise<Roda | null> {
  const [r] = await tx<Roda[]>`
    select k.status, g.status as grupo_status, g.nome as grupo_nome
      from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
     where k.grupo_id = ${grupoId} for update of k
  `;
  return r ?? null;
}

/** Motivo de não poder mexer no cuidado agora (RN-49): só com o Amigos Kids aberto e o grupo não encerrado. */
function travado(r: Roda | null): 'desligado' | 'encerrado' | 'sorteado' | null {
  if (!r) return 'desligado';
  if (r.grupo_status === 'encerrado') return 'encerrado';
  if (r.status !== 'aberto') return 'sorteado';
  return null;
}

export type ResultadoConvite =
  | { ok: true; apelido: string }
  | { ok: false; motivo: 'desligado' | 'encerrado' | 'sorteado' | 'nao_encontrada' | 'nao_membro' | 'ja_cuida' | 'cheio' | 'limite_pessoa' };

/**
 * RN-54: o responsável aceito convida outro membro do grupo. Grava a linha com `aceito_em`
 * nulo e avisa a pessoa convidada (`kids_convite_responsavel`). Máximo de 2 linhas por
 * criança, pendente incluída; a pessoa convidada não pode passar de 6 crianças no grupo.
 */
export async function convidarParaCuidar(grupoId: string, criancaId: string, usuarioId: string, convidadoId: string): Promise<ResultadoConvite> {
  return sql.begin(async (tx) => {
    const roda = await travarRoda(tx, grupoId);
    const t = travado(roda);
    if (t) return { ok: false, motivo: t } as const;
    const linhas = await tx<{ usuario_id: string; aceito: boolean }[]>`
      select usuario_id, aceito_em is not null as aceito from public.kids_responsaveis
       where crianca_id = ${criancaId} and grupo_id = ${grupoId}
    `;
    if (!linhas.some((l) => l.usuario_id === usuarioId && l.aceito)) return { ok: false, motivo: 'nao_encontrada' } as const;
    if (linhas.some((l) => l.usuario_id === convidadoId)) return { ok: false, motivo: 'ja_cuida' } as const;
    if (linhas.length >= 2) return { ok: false, motivo: 'cheio' } as const;
    const [m] = await tx<{ apelido: string | null }[]>`
      select p.apelido from public.membros m join public.perfis p on p.id = m.usuario_id
       where m.grupo_id = ${grupoId} and m.usuario_id = ${convidadoId}
    `;
    if (!m) return { ok: false, motivo: 'nao_membro' } as const;
    const [n] = await tx<{ n: number }[]>`
      select count(*)::int as n from public.kids_responsaveis where grupo_id = ${grupoId} and usuario_id = ${convidadoId}
    `;
    if ((n?.n ?? 0) >= MAX_CRIANCAS_POR_RESPONSAVEL) return { ok: false, motivo: 'limite_pessoa' } as const;
    await tx`
      insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, convidado_por, aceito_em)
      values (${criancaId}, ${convidadoId}, ${grupoId}, ${usuarioId}, null)
    `;
    const [eu] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${usuarioId}`;
    await criarAvisos(tx, [{
      usuarioId: convidadoId, grupoId, tipo: 'kids_convite_responsavel',
      dados: { grupo: roda!.grupo_nome, crianca_id: criancaId, apelido: eu?.apelido ?? null, de: usuarioId },
    }]);
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.convidar_responsavel', ${criancaId})`;
    return { ok: true, apelido: m.apelido ?? 'essa pessoa' } as const;
  });
}

/**
 * Quem já cuida cancela o convite que ainda não foi respondido. A linha pendente sai; ninguém
 * é avisado (o aviso do convite passa a cair no "convite que não vale mais").
 */
export async function cancelarConvite(grupoId: string, criancaId: string, usuarioId: string): Promise<'ok' | 'nao_encontrada'> {
  return sql.begin(async (tx) => {
    await marcarQuemFaz(tx, usuarioId);
    await travarRoda(tx, grupoId);
    const r = await tx`
      delete from public.kids_responsaveis r
       where r.crianca_id = ${criancaId} and r.grupo_id = ${grupoId} and r.aceito_em is null
         and exists (select 1 from public.kids_responsaveis eu
                      where eu.crianca_id = r.crianca_id and eu.usuario_id = ${usuarioId} and eu.aceito_em is not null)
      returning r.usuario_id
    `;
    if (!r.length) return 'nao_encontrada' as const;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.cancelar_convite', ${criancaId})`;
    return 'ok' as const;
  });
}

export type ResultadoResposta =
  | { ok: true }
  | { ok: false; motivo: 'desligado' | 'encerrado' | 'sorteado' | 'nao_encontrado' };

/**
 * RN-54: a pessoa convidada aceita (com o aceite já conferido pela ação, gravando a data e
 * a versão do texto) ou recusa (a linha é apagada). Quem já cuida da criança é avisado
 * (`kids_convite_aceito` ou `kids_convite_recusado`).
 */
export async function responderConvite(grupoId: string, criancaId: string, usuarioId: string, aceitar: boolean): Promise<ResultadoResposta> {
  return sql.begin(async (tx) => {
    const roda = await travarRoda(tx, grupoId);
    const [convite] = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.kids_responsaveis
       where crianca_id = ${criancaId} and grupo_id = ${grupoId} and usuario_id = ${usuarioId} and aceito_em is null
       for update
    `;
    if (!convite) return { ok: false, motivo: 'nao_encontrado' } as const;
    // Recusar vale sempre: só apaga o convite. Aceitar segue o estado do Amigos Kids (RN-49).
    if (aceitar) {
      const t = travado(roda);
      if (t) return { ok: false, motivo: t } as const;
      await tx`
        update public.kids_responsaveis set aceito_em = now(), consentimento_versao = ${VERSAO_ACEITE_KIDS}
         where crianca_id = ${criancaId} and usuario_id = ${usuarioId}
      `;
    } else {
      await tx`delete from public.kids_responsaveis where crianca_id = ${criancaId} and usuario_id = ${usuarioId} and aceito_em is null`;
    }
    const outros = await tx<{ usuario_id: string }[]>`
      select usuario_id from public.kids_responsaveis
       where crianca_id = ${criancaId} and usuario_id <> ${usuarioId} and aceito_em is not null
    `;
    const [eu] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${usuarioId}`;
    await criarAvisos(tx, outros.map((o) => ({
      usuarioId: o.usuario_id, grupoId, tipo: aceitar ? ('kids_convite_aceito' as const) : ('kids_convite_recusado' as const),
      dados: { grupo: roda?.grupo_nome ?? null, crianca_id: criancaId, apelido: eu?.apelido ?? null, de: usuarioId },
    })));
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${aceitar ? 'kids.aceitar_cuidado' : 'kids.recusar_cuidado'}, ${criancaId})`;
    return { ok: true } as const;
  });
}

export type ResultadoDeixar = 'ok' | 'crianca_saiu' | 'desligado' | 'encerrado' | 'sorteado' | 'nao_encontrada';

/**
 * RN-54 e RN-56: o responsável aceito deixa de cuidar, antes do sorteio. Se era o último
 * responsável aceito, o gatilho da fatia 1 apaga a criança (e o convite pendente vai junto).
 *
 * @returns 'crianca_saiu' quando a criança foi apagada junto.
 */
export async function deixarDeCuidar(grupoId: string, criancaId: string, usuarioId: string): Promise<ResultadoDeixar> {
  return sql.begin(async (tx) => {
    const roda = await travarRoda(tx, grupoId);
    const t = travado(roda);
    if (t) return t;
    const r = await tx`
      delete from public.kids_responsaveis
       where crianca_id = ${criancaId} and grupo_id = ${grupoId} and usuario_id = ${usuarioId} and aceito_em is not null
      returning crianca_id
    `;
    if (!r.length) return 'nao_encontrada' as const;
    const [ficou] = await tx<{ n: number }[]>`select count(*)::int as n from public.kids_criancas where id = ${criancaId}`;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.deixar_de_cuidar', ${criancaId})`;
    return (ficou?.n ?? 0) > 0 ? ('ok' as const) : ('crianca_saiu' as const);
  });
}
