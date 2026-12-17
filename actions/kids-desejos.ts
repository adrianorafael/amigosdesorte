'use server';
/**
 * Amigos Kids, fatia 4 (spec 0002, RF-091, RN-64): a lista de desejos da criança.
 * Só ações; as auxiliares ficam em `lib/dados/kids-desejos.ts`. Quem age vem sempre da
 * sessão; `criancaId` vem do formulário e é conferido por `exigirResponsavel` (responsável
 * aceito; convite pendente e o resto do grupo recebem 404). Nenhum log guarda nome de criança
 * nem texto de desejo.
 */
import { recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { revalidatePath } from 'next/cache';
import { exigirResponsavel } from '@/lib/acesso-kids';
import {
  apagarDesejoDaCrianca,
  reordenarDesejosDaCrianca,
  salvarDesejoDaCrianca,
  type ResultadoDesejoKids,
} from '@/lib/dados/kids-desejos';
import { lerDesejo } from '@/lib/esquemas/desejo';
import { consumir, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, errosPorCampo, type Resultado } from '@/lib/resultado';

const ENCERRADO = 'Este grupo já foi encerrado. A lista fica só para leitura.';

function revalidarLista(grupoId: string, criancaId: string) {
  revalidatePath(rota.listaDaCrianca(grupoId, criancaId));
  revalidatePath(rota.crianca(grupoId, criancaId));
}

function falha(r: ResultadoDesejoKids, nome: string): Resultado | null {
  if (r === 'ok') return null;
  if (r === 'encerrado') return { erro: ENCERRADO };
  if (r === 'limite') return { erro: `A lista de ${nome} já tem 20 desejos. Apague algum para incluir outro.` };
  return { erro: ERRO_INESPERADO };
}

function idDe(dados: FormData): number | null {
  const id = Number(texto(dados, 'id'));
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** RN-64: inclui ou altera um desejo da criança. Até 20 itens, os mesmos campos da lista dos adultos. */
export async function salvarDesejoKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao, crianca } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const v = lerDesejo(dados);
  if (!v.success) return { erro: 'Confira os campos marcados.', campos: errosPorCampo(v.error.issues) };
  if (!(await consumir(`kids-desejo:${sessao.usuarioId}`, 120, HORA))) return { erro: ERRO_LIMITE };
  const r = await salvarDesejoDaCrianca(grupoId, criancaId, sessao.usuarioId, v.data, idDe(dados));
  const f = falha(r, crianca.nome);
  if (f) return f;
  revalidarLista(grupoId, criancaId);
  return { ok: true };
}

export async function apagarDesejoKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  const id = idDe(dados);
  if (!grupoId || !criancaId || !id) return { erro: ERRO_INESPERADO };
  const { sessao, crianca } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const f = falha(await apagarDesejoDaCrianca(grupoId, criancaId, sessao.usuarioId, id), crianca.nome);
  if (f) return f;
  revalidarLista(grupoId, criancaId);
  return { ok: true };
}

/** Sobe ou desce um item na lista da criança. */
export async function reordenarDesejosKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  const id = idDe(dados);
  if (!grupoId || !criancaId || !id) return { erro: ERRO_INESPERADO };
  const { sessao, crianca } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const direcao = texto(dados, 'direcao') === 'cima' ? -1 : 1;
  const f = falha(await reordenarDesejosDaCrianca(grupoId, criancaId, sessao.usuarioId, id, direcao), crianca.nome);
  if (f) return f;
  revalidarLista(grupoId, criancaId);
  return { ok: true };
}
