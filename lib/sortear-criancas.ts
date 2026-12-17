/**
 * O sorteio das crianças (spec 0002, RF-087 e RN-58), usado por "Sortear as crianças" no
 * Amigos Kids e pela caixa "Sortear as crianças do Amigos Kids junto" no sorteio dos
 * adultos. Quem chama confere antes que a pessoa organiza o Amigos Kids. A resposta nunca
 * contém pares, e nenhum log os registra.
 */
import 'server-only';
import { revalidatePath } from 'next/cache';
import { executarSorteioKids, type ResultadoSorteioKids } from '@/lib/dados/kids-sorteio';
import { SORTEIOS_KIDS_POR_DIA, textoDoErroKids } from '@/lib/servicos/kids';
import { consumir, DIA } from '@/lib/limite';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

/** Revalida as telas que mostram o Amigos Kids. */
export function revalidarKids(grupoId: string) {
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.amigosKids(grupoId));
  revalidatePath(rota.organizacao(grupoId));
  revalidatePath(rota.organizacaoKids(grupoId));
  revalidatePath(rota.kidsQuemNaoSeTira(grupoId));
}

/** Sorteia (ou sorteia de novo) as crianças, com o limite de 5 por dia (RN-61). */
export async function sortearAsCriancas(grupoId: string, usuarioId: string, refazer: boolean): Promise<Resultado<{ numero: number }>> {
  if (!(await consumir(`kids-sorteio:${grupoId}`, SORTEIOS_KIDS_POR_DIA, DIA))) {
    return { erro: 'As crianças deste grupo já foram sorteadas 5 vezes nas últimas 24 horas. Espere até amanhã para sortear de novo.' };
  }
  let r: ResultadoSorteioKids;
  try {
    r = await executarSorteioKids(grupoId, usuarioId, refazer);
  } catch {
    return { erro: ERRO_INESPERADO };
  }
  if (!r.ok) return { erro: textoDoErroKids(r) };
  revalidarKids(grupoId);
  revalidatePath('/', 'layout');
  return { ok: true, dados: { numero: r.numero } };
}
