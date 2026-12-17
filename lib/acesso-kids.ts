/**
 * Conferência de acesso do Amigos Kids (spec 0002, seção 7). Toda página e ação do Amigos
 * Kids passa por aqui depois de `exigirMembro`. Desligado, criança de outra pessoa ou id
 * inválido respondem 404, igual a um grupo que não existe.
 */
import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { ehUuid, exigirMembro, type Membro, type OpcoesDoGrupo, type Sessao } from '@/lib/acesso';
import { sql } from '@/lib/db';
import type { UnidadeIdade } from '@/lib/servicos/kids';

export type RodaKids = {
  grupoId: string; status: 'aberto' | 'sorteado'; totalCriancas: number; organizadorId: string | null;
  /** RN-55: a chave "Irmãos podem se tirar", desligada por padrão. */
  irmaosPodemSeTirar: boolean;
};

/** A roda kids do grupo, ou null com o Amigos Kids desligado. Memorizada por requisição. */
export const lerRodaKids = cache(async (grupoId: string): Promise<RodaKids | null> => {
  if (!ehUuid(grupoId)) return null;
  const [r] = await sql<{ status: RodaKids['status']; total_criancas: number; organizador_id: string | null; irmaos_podem_se_tirar: boolean }[]>`
    select status, total_criancas, organizador_id, irmaos_podem_se_tirar from public.kids_rodas where grupo_id = ${grupoId}
  `;
  return r ? {
    grupoId, status: r.status, totalCriancas: r.total_criancas, organizadorId: r.organizador_id, irmaosPodemSeTirar: r.irmaos_podem_se_tirar,
  } : null;
});

/** RN-46: membro do grupo e Amigos Kids ligado, ou 404. */
export async function exigirKidsAtivo(grupoId: string, opcoes: OpcoesDoGrupo = {}): Promise<{ sessao: Sessao; membro: Membro; roda: RodaKids }> {
  const r = await exigirMembro(grupoId, opcoes);
  const roda = await lerRodaKids(grupoId);
  if (!roda) notFound();
  return { ...r, roda };
}

export type CriancaDoResponsavel = { id: string; nome: string; idadeValor: number; idadeUnidade: UnidadeIdade };

/**
 * Responsável aceito pela criança, no grupo da URL, com o Amigos Kids ligado; senão 404.
 * O `criancaId` vem da URL e é conferido aqui contra a sessão.
 */
export async function exigirResponsavel(
  grupoId: string,
  criancaId: string,
  opcoes: OpcoesDoGrupo = {},
): Promise<{ sessao: Sessao; membro: Membro; roda: RodaKids; crianca: CriancaDoResponsavel }> {
  if (!ehUuid(criancaId)) notFound();
  const r = await exigirKidsAtivo(grupoId, opcoes);
  const [c] = await sql<{ id: string; nome: string; idade_valor: number; idade_unidade: UnidadeIdade }[]>`
    select c.id, c.nome, c.idade_valor, c.idade_unidade
      from public.kids_criancas c
      join public.kids_responsaveis k on k.crianca_id = c.id
     where c.id = ${criancaId} and c.grupo_id = ${grupoId}
       and k.usuario_id = ${r.sessao.usuarioId} and k.aceito_em is not null
  `;
  if (!c) notFound();
  return { ...r, crianca: { id: c.id, nome: c.nome, idadeValor: c.idade_valor, idadeUnidade: c.idade_unidade } };
}

/** Quem a pessoa é na organização do Amigos Kids (RN-48). */
export function papelNoKids(sessao: Sessao, membro: Membro, roda: RodaKids): { organizoOKids: boolean; organizoOGrupo: boolean } {
  const organizoOGrupo = membro.papel === 'organizador';
  const organizoOKids = roda.organizadorId ? roda.organizadorId === sessao.usuarioId : organizoOGrupo;
  return { organizoOKids, organizoOGrupo };
}

/**
 * Página de organização do Amigos Kids: quem organiza o Amigos Kids ou quem organiza o
 * grupo (moderação), senão 404.
 */
export async function exigirOrganizacaoKids(grupoId: string, opcoes: OpcoesDoGrupo = {}) {
  const r = await exigirKidsAtivo(grupoId, opcoes);
  const papel = papelNoKids(r.sessao, r.membro, r.roda);
  if (!papel.organizoOKids && !papel.organizoOGrupo) notFound();
  return { ...r, ...papel };
}

/**
 * RN-48: quem organiza o Amigos Kids (a pessoa de `kids_rodas.organizador_id` ou, com a
 * coluna nula, quem organiza o grupo). Só ela sorteia e marca pares; senão 404.
 */
export async function exigirOrganizadorKids(grupoId: string, opcoes: OpcoesDoGrupo = {}) {
  const r = await exigirKidsAtivo(grupoId, opcoes);
  if (!papelNoKids(r.sessao, r.membro, r.roda).organizoOKids) notFound();
  return r;
}
