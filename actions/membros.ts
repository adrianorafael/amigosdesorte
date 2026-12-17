'use server';
/** Sair, remover, liberar, transferir, encerrar e excluir grupo. */
import { recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { exigirMembro, exigirOrganizador } from '@/lib/acesso';
import { sql } from '@/lib/db';
import * as m from '@/lib/dados/membresia';
import { apagarArquivos } from '@/lib/dados/capas';
import { lerGrupo } from '@/lib/dados/grupos';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

/** Participante sai do grupo (RN-17). */
export async function sairDoGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await m.sairDoGrupo(grupoId, sessao.usuarioId);
  if (r === 'sorteado') return { erro: 'O sorteio já foi feito. Fale com quem organiza para sair.' };
  if (r === 'kids_sorteado') return { erro: 'O sorteio das crianças já foi feito. Fale com quem organiza para sair.' };
  if (r === 'organizador') return { erro: 'Você organiza este grupo. Passe a organização para outra pessoa ou exclua o grupo antes de sair.' };
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupos());
}

/** Organizadora remove alguém; depois do sorteio, desfaz o sorteio junto. */
export async function removerParticipante(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const alvoId = uuidDe(dados, 'usuarioId');
  if (!grupoId || !alvoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await m.removerParticipante(grupoId, sessao.usuarioId, alvoId);
  if (r === 'encerrado') return { erro: 'O grupo já foi encerrado. Não dá mais para remover ninguém.' };
  if (r === 'invalido') return { erro: 'Essa pessoa não está mais no grupo.' };
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.participantes(grupoId));
  return { ok: true };
}

/** Libera quem foi removido para voltar pelo convite. */
export async function liberarParticipante(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const alvoId = uuidDe(dados, 'usuarioId');
  if (!grupoId || !alvoId) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  await m.liberarParticipante(grupoId, alvoId);
  revalidatePath(rota.participantes(grupoId));
  return { ok: true };
}

/** Passa a organização para outra pessoa do grupo (RN-18). */
export async function transferirOrganizacao(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const alvoId = uuidDe(dados, 'usuarioId');
  if (!grupoId || !alvoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const ok = await sql.begin((tx) => m.transferirOrganizacao(tx, grupoId, sessao.usuarioId, alvoId));
  if (!ok) return { erro: 'Não deu para passar a organização. Confira se a pessoa ainda está no grupo.' };
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupo(grupoId));
}

/** Exclui o grupo, conferindo o nome digitado (RN-20). */
export async function excluirGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const g = await lerGrupo(grupoId);
  if (!g) return { erro: ERRO_INESPERADO };
  if (texto(dados, 'confirmacao').trim() !== g.nome) {
    return { erro: 'O nome digitado não confere. Digite o nome do grupo exatamente como aparece.', campos: { confirmacao: 'Nome diferente' } };
  }
  const capa = await sql.begin((tx) => m.excluirGrupo(tx, grupoId, sessao.usuarioId));
  if (capa) await apagarArquivos([capa]);
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  redirect(rota.grupos());
}

/** Encerra o grupo depois da troca (RN-08). */
export async function encerrarGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const ok = await m.encerrarGrupo(grupoId, sessao.usuarioId);
  if (!ok) return { erro: 'Só dá para encerrar depois do sorteio.' };
  revalidatePath('/', 'layout'); // o cabeçalho lista os grupos da pessoa
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.organizacao(grupoId));
  return { ok: true };
}
