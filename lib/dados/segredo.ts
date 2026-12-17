/**
 * Leitura do par do sorteio. Único lugar que descobre "quem eu tirei" ou
 * "quem me tirou", sempre a partir da sessão. Nada daqui vai para log.
 */
import 'server-only';
import { sql } from '@/lib/db';

export type MeuPar = { sorteioId: number; atribuicaoId: number; presenteadoId: string; revelado: boolean };

/** Quem a pessoa tirou no sorteio ativo do grupo. */
export async function quemEuTirei(grupoId: string, usuarioId: string): Promise<MeuPar | null> {
  const [a] = await sql<{ sorteio_id: string; id: string; quem_recebe_id: string; revelado_em: Date | null }[]>`
    select a.sorteio_id, a.id, a.quem_recebe_id, a.revelado_em
      from public.atribuicoes a join public.sorteios s on s.id = a.sorteio_id
     where a.grupo_id = ${grupoId} and a.quem_tira_id = ${usuarioId} and s.status = 'ativo'
  `;
  return a ? { sorteioId: Number(a.sorteio_id), atribuicaoId: Number(a.id), presenteadoId: a.quem_recebe_id, revelado: Boolean(a.revelado_em) } : null;
}

/**
 * Quem tirou a pessoa. Só para entregar aviso e conferir silêncio: o id NUNCA
 * sai do servidor nem aparece em tela.
 */
export async function quemMeTirou(grupoId: string, usuarioId: string): Promise<{ sorteioId: number; tiradorId: string; silenciada: boolean } | null> {
  const [a] = await sql<{ sorteio_id: string; quem_tira_id: string; silenciada_em: Date | null }[]>`
    select a.sorteio_id, a.quem_tira_id, a.silenciada_em
      from public.atribuicoes a join public.sorteios s on s.id = a.sorteio_id
     where a.grupo_id = ${grupoId} and a.quem_recebe_id = ${usuarioId} and s.status = 'ativo'
  `;
  return a ? { sorteioId: Number(a.sorteio_id), tiradorId: a.quem_tira_id, silenciada: Boolean(a.silenciada_em) } : null;
}

/**
 * Texto de um desejo de quem a pessoa tirou, para a denúncia (spec 0003, fatia 1b). Só
 * devolve o texto; a denúncia de desejo não guarda quem denunciou nem de quem é a lista,
 * porque as duas pontas juntas seriam o par.
 */
export async function textoDoDesejoParaDenuncia(grupoId: string, desejoId: number, usuarioId: string): Promise<string | null> {
  const [d] = await sql<{ titulo: string; observacao: string | null; link: string | null }[]>`
    select d.titulo, d.observacao, d.link from public.desejos d
     where d.id = ${desejoId} and d.grupo_id = ${grupoId}
       and exists (select 1 from public.atribuicoes a join public.sorteios s on s.id = a.sorteio_id
                    where a.grupo_id = d.grupo_id and a.quem_tira_id = ${usuarioId}
                      and a.quem_recebe_id = d.usuario_id and s.status = 'ativo')
  `;
  if (!d) return null;
  return [d.titulo, d.observacao, d.link].filter(Boolean).join(' · ').slice(0, 500);
}
