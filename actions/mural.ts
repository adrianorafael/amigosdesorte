'use server';
/** Mural como feed (spec 0006): publicar, apagar, ver mais e fixar. */
import { revalidatePath } from 'next/cache';
import { exigirMembro, exigirOrganizador, ehUuid } from '@/lib/acesso';
import { recusaDeEscrita, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { criarClienteServidor } from '@/lib/supabase/server';
import { lerGrupo } from '@/lib/dados/grupos';
import {
  alternarCurtida, desafixarPost, fixarPost, gravarComentario, gravarPost, jaCurti, listarComentarios, listarPosts, prepararTextoDoMural, quemCurtiu,
  type ComentarioDoMural, type PessoaDoMural, type PostDoMural,
} from '@/lib/dados/mural';
import { consumir, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { MAXIMO_DO_COMENTARIO, MAXIMO_DO_POST } from '@/lib/texto-do-mural';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const SO_LEITURA = 'Este grupo já foi encerrado. O mural fica só para leitura.';

/** Publica um post (RF-258): até 1.000 caracteres, 20 por hora por pessoa em cada grupo (RN-258). */
export async function publicarPost(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId, { escrita: true });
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
  await exigirMembro(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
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
  return { ok: true, dados: await listarPosts(grupoId, sessao.usuarioId, antesDe) };
}

/** Fixa um post no topo (RF-266, RF-271). Só quem organiza; um por grupo. */
export async function fixarNoTopo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isSafeInteger(id)) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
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
  await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  await desafixarPost(grupoId, id);
  revalidatePath(rota.mural(grupoId));
  return { ok: true };
}

/** Confere grupo e post vindos do navegador. */
function alvo(grupoId: unknown, recadoId: unknown): { grupoId: string; recadoId: number } | null {
  return ehUuid(grupoId) && typeof recadoId === 'number' && Number.isSafeInteger(recadoId) && recadoId > 0 ? { grupoId, recadoId } : null;
}

/**
 * Curtir e descurtir (RF-262): um coração por pessoa por post. Só curtir conta no limite de
 * 300 por hora por pessoa em cada grupo (RN-258). Grupo encerrado: só leitura.
 */
export async function curtir(grupoId: string, recadoId: number): Promise<Resultado<{ curtido: boolean; total: number }>> {
  const a = alvo(grupoId, recadoId);
  if (!a) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(a.grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const g = await lerGrupo(a.grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  if (!(await jaCurti(a.grupoId, a.recadoId, sessao.usuarioId)) && !(await consumir(`curtida:${a.grupoId}:${sessao.usuarioId}`, 300, HORA))) {
    return { erro: ERRO_LIMITE };
  }
  const r = await alternarCurtida(a.grupoId, a.recadoId, sessao.usuarioId);
  if (!r) return { erro: 'Este post não existe mais.' };
  return { ok: true, dados: r };
}

/** Quem curtiu (RF-262): tocar no total abre a lista. */
export async function verQuemCurtiu(grupoId: string, recadoId: number): Promise<Resultado<(PessoaDoMural | null)[]>> {
  const a = alvo(grupoId, recadoId);
  if (!a) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(a.grupoId);
  if (!(await consumir(`mural-leitura:${sessao.usuarioId}`, 600, HORA))) return { erro: ERRO_LIMITE };
  return { ok: true, dados: await quemCurtiu(a.grupoId, a.recadoId) };
}

/** "Ver os N comentários" (RF-263): todos os comentários do post. */
export async function verComentarios(grupoId: string, recadoId: number): Promise<Resultado<{ comentarios: ComentarioDoMural[]; total: number }>> {
  const a = alvo(grupoId, recadoId);
  if (!a) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(a.grupoId);
  if (!(await consumir(`mural-leitura:${sessao.usuarioId}`, 600, HORA))) return { erro: ERRO_LIMITE };
  return { ok: true, dados: await listarComentarios(a.grupoId, a.recadoId) };
}

/**
 * Comenta um post (RF-263): até 500 caracteres, com negrito, itálico, emoji e @; 60 por hora
 * por pessoa em cada grupo (RN-258). Devolve todos os comentários do post.
 */
export async function comentar(_: Resultado<{ comentarios: ComentarioDoMural[]; total: number }> | null, dados: FormData): Promise<Resultado<{ comentarios: ComentarioDoMural[]; total: number }>> {
  const grupoId = uuidDe(dados, 'grupoId');
  const recadoId = Number(texto(dados, 'id'));
  if (!grupoId || !Number.isSafeInteger(recadoId)) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId, { escrita: true });
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  const pronto = await prepararTextoDoMural(grupoId, texto(dados, 'texto'), texto(dados, 'marcacoes'), MAXIMO_DO_COMENTARIO);
  if ('erro' in pronto) return { erro: pronto.erro };
  if (!(await consumir(`comentario:${grupoId}:${sessao.usuarioId}`, 60, HORA))) return { erro: ERRO_LIMITE };
  const r = await gravarComentario({ grupoId, recadoId, autorId: sessao.usuarioId, texto: pronto.texto, marcados: pronto.marcados });
  if (r === 'encerrado') return { erro: SO_LEITURA };
  if (r === 'sem-post') return { erro: 'Este post não existe mais.' };
  return { ok: true, dados: await listarComentarios(grupoId, recadoId) };
}

/**
 * Apaga um comentário (RF-264): quem escreveu ou quem organiza. Pela via 1: a política
 * `mural_comentarios_delete` confere de novo. Devolve os comentários que sobraram.
 */
export async function apagarComentario(_: unknown, dados: FormData): Promise<Resultado<{ comentarios: ComentarioDoMural[]; total: number }>> {
  const grupoId = uuidDe(dados, 'grupoId');
  const id = Number(texto(dados, 'id'));
  const recadoId = Number(texto(dados, 'recadoId'));
  if (!grupoId || !Number.isSafeInteger(id) || !Number.isSafeInteger(recadoId)) return { erro: ERRO_INESPERADO };
  await exigirMembro(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const g = await lerGrupo(grupoId);
  if (!g || g.status === 'encerrado') return { erro: SO_LEITURA };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.from('mural_comentarios').delete().eq('id', id).eq('grupo_id', grupoId).select('id');
  if (error) return { erro: ERRO_INESPERADO };
  if (!data?.length) return { erro: 'Só quem escreveu ou quem organiza apaga este comentário.' };
  return { ok: true, dados: await listarComentarios(grupoId, recadoId) };
}
