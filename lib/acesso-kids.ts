/**
 * Conferência de acesso do Amigos Kids (spec 0002, seção 7). Toda página e ação do Amigos
 * Kids passa por aqui depois de `exigirMembro`. Desligado, criança de outra pessoa ou id
 * inválido respondem 404, igual a um grupo que não existe.
 */
import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { ehUuid, exigirMembro, type Membro, type Sessao } from '@/lib/acesso';
import { sql } from '@/lib/db';
import type { UnidadeIdade } from '@/lib/servicos/kids';

export type RodaKids = { grupoId: string; status: 'aberto' | 'sorteado'; totalCriancas: number; organizadorId: string | null };

/** A roda kids do grupo, ou null com o Amigos Kids desligado. Memorizada por requisição. */
export const lerRodaKids = cache(async (grupoId: string): Promise<RodaKids | null> => {
  if (!ehUuid(grupoId)) return null;
  const [r] = await sql<{ status: RodaKids['status']; total_criancas: number; organizador_id: string | null }[]>`
    select status, total_criancas, organizador_id from public.kids_rodas where grupo_id = ${grupoId}
  `;
  return r ? { grupoId, status: r.status, totalCriancas: r.total_criancas, organizadorId: r.organizador_id } : null;
});

/** RN-46: membro do grupo e Amigos Kids ligado, ou 404. */
export async function exigirKidsAtivo(grupoId: string): Promise<{ sessao: Sessao; membro: Membro; roda: RodaKids }> {
  const r = await exigirMembro(grupoId);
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
): Promise<{ sessao: Sessao; membro: Membro; roda: RodaKids; crianca: CriancaDoResponsavel }> {
  if (!ehUuid(criancaId)) notFound();
  const r = await exigirKidsAtivo(grupoId);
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
