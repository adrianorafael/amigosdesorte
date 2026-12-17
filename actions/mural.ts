'use server';
/** Mural como feed (spec 0006): publicar, apagar, ver mais e fixar. */
import { revalidatePath } from 'next/cache';
import { exigirMembro, exigirOrganizador, ehUuid } from '@/lib/acesso';
import { recusaDeEscrita } from '@/lib/dados/medidas';
import { criarClienteServidor } from '@/lib/supabase/server';
import { lerGrupo } from '@/lib/dados/grupos';
import { desafixarPost, fixarPost, gravarPost, listarPosts, prepararTextoDoMural, type PostDoMural } from '@/lib/dados/mural';
import { consumir, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { MAXIMO_DO_POST } from '@/lib/texto-do-mural';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const SO_LEITURA = 'Este grupo já foi encerrado. O mural fica só para leitura.';

/** Publica um post (RF-258): até 1.000 caracteres, 20 por hora por pessoa em cada grupo (RN-258). */
export async function publicarPost(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  const pronto = await prepararTextoDoMural(grupoId, texto(dados, 'texto'), texto(dados, 'marcacoes'), MAXIMO_DO_POST);
  if ('erro' in pronto) return { erro: pronto.erro };
  if (!(await consumir(`post:${grupoId}:${sessao.usuarioId}`, 20, HORA))) return { erro: ERRO_LIMITE };
  const r = await gravarPost({ grupoId, autorId: sessao.usuarioId, texto: pronto.texto, marcados: pronto.marcados });
  if (r === 'encerrado') return { erro: SO_LEITURA };
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}

/**
 * Apaga um post (RF-264): quem escreveu ou quem organiza. Pela via 1: a política
 * `mural_delete` confere de novo. Os comentários e as curtidas saem junto (cascata).
 */
export async function apagarPost(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
  await exigirMembro(grupoId);
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from('mural_recados').delete().eq('id', id).eq('grupo_id', grupoId).select('id');
  if (error) return { erro: ERRO_INESPERADO };
  if (!data?.length) return { erro: 'Só quem escreveu ou quem organiza apaga este post.' };
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}

/** "Ver posts anteriores" (RF-257): a página seguinte, a partir do último id mostrado. */
export async function carregarPostsAnteriores(grupoId: string, antesDe: number): Promise<Resultado<{ posts: PostDoMural[]; proximo: number | null }>> {
  if (!ehUuid(grupoId) || !Number.isSafeInteger(antesDe) || antesDe < 1) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  if (!(await consumir(`mural-leitura:${sessao.usuarioId}`, 600, HORA))) return { erro: ERRO_LIMITE };
  return { ok: true, dados: await listarPosts(grupoId, antesDe) };
}

/** Fixa um post no topo (RF-266, RF-271). Só quem organiza; um por grupo. */
export async function fixarNoTopo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId);
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  if (!(await consumir(`fixar:${grupoId}`, 30, HORA))) return { erro: ERRO_LIMITE };
  if (!(await fixarPost(grupoId, id, sessao.usuarioId))) return { erro: 'Este post não existe mais.' };
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}

/** Tira o post do topo (RF-266). Só quem organiza. */
export async function desafixar(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId);
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  await desafixarPost(grupoId, id);
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}
