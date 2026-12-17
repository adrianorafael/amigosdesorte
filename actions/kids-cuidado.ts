'use server';
/**
 * Amigos Kids, fatia 2 (spec 0002, RF-084, RN-54): dividir o cuidado da criança.
 * Só ações; as auxiliares ficam em `lib/dados/kids-cuidado.ts`. Quem age vem sempre da
 * sessão; `criancaId` vem do formulário e é conferido contra a sessão (responsável aceito
 * para convidar, cancelar e deixar de cuidar; o próprio convite pendente para responder).
 * Nenhum log guarda nome de criança.
 */
import { recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { exigirKidsAtivo, exigirResponsavel } from '@/lib/acesso-kids';
import {
  cancelarConvite,
  convidarParaCuidar,
  deixarDeCuidar as deixar,
  responderConvite,
} from '@/lib/dados/kids-cuidado';
import { consumir, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const ENCERRADO = 'Este grupo já foi encerrado. O Amigos Kids fica só para leitura.';
const SORTEADO = 'O sorteio das crianças já foi feito. Dividir o cuidado fica fechado até quem organiza desfazer o sorteio.';

function revalidarCuidado(grupoId: string, criancaId: string) {
  revalidatePath(rota.amigosKids(grupoId));
  revalidatePath(rota.crianca(grupoId, criancaId));
  revalidatePath(rota.editarCrianca(grupoId, criancaId));
  revalidatePath(rota.grupo(grupoId));
  revalidatePath(rota.avisos());
}

/** RF-084, RN-54: o responsável aceito convida outra pessoa do grupo. */
export async function convidarResponsavel(_: Resultado<string> | null, dados: FormData): Promise<Resultado<string>> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao, crianca } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const convidadoId = uuidDe(dados, 'convidadoId');
  if (!convidadoId) return { erro: 'Escolha quem vai dividir o cuidado.', campos: { convidadoId: 'Escolha uma pessoa do grupo.' } };
  if (convidadoId === sessao.usuarioId) return { erro: `Você já cuida de ${crianca.nome}.` };
  if (!(await consumir(`kids-convite:${sessao.usuarioId}`, 20, HORA))) return { erro: ERRO_LIMITE };
  const r = await convidarParaCuidar(grupoId, criancaId, sessao.usuarioId, convidadoId);
  if (!r.ok) {
    if (r.motivo === 'encerrado') return { erro: ENCERRADO };
    if (r.motivo === 'sorteado') return { erro: SORTEADO };
    if (r.motivo === 'ja_cuida') return { erro: `Essa pessoa já cuida de ${crianca.nome} ou já tem um convite.` };
    if (r.motivo === 'cheio') return { erro: `${crianca.nome} já tem 2 responsáveis, o máximo. Para trocar, um dos dois deixa de cuidar antes.` };
    if (r.motivo === 'limite_pessoa') return { erro: 'Essa pessoa já cuida de 6 crianças neste grupo.' };
    if (r.motivo === 'nao_membro') return { erro: 'Escolha uma pessoa do grupo.', campos: { convidadoId: 'Escolha uma pessoa do grupo.' } };
    return { erro: ERRO_INESPERADO };
  }
  revalidarCuidado(grupoId, criancaId);
  return { ok: true, dados: `Convite enviado para ${r.apelido}.` };
}

/** Quem já cuida cancela o convite que ainda não foi respondido. */
export async function cancelarConviteKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await cancelarConvite(grupoId, criancaId, sessao.usuarioId);
  if (r !== 'ok') return { erro: 'Esse convite já foi respondido ou cancelado.' };
  revalidarCuidado(grupoId, criancaId);
  return { ok: true };
}

/**
 * RN-54: a pessoa convidada aceita (marcando o mesmo texto de aceite do cadastro) ou recusa.
 * O convite é procurado pela sessão: quem não foi convidado recebe "convite não vale mais".
 */
export async function responderConviteKids(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  const resposta = texto(dados, 'resposta');
  if (!grupoId || !criancaId || (resposta !== 'aceitar' && resposta !== 'recusar')) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirKidsAtivo(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const aceitar = resposta === 'aceitar';
  if (aceitar && dados.get('aceite') !== 'sim') {
    return { erro: 'Marque a caixa para confirmar que você também é responsável pela criança.', campos: { aceite: 'Marque a caixa para aceitar.' } };
  }
  const r = await responderConvite(grupoId, criancaId, sessao.usuarioId, aceitar);
  if (!r.ok) {
    if (r.motivo === 'encerrado') return { erro: ENCERRADO };
    if (r.motivo === 'sorteado') return { erro: SORTEADO };
    return { erro: 'Esse convite não vale mais. Quem convidou pode ter cancelado.' };
  }
  revalidarCuidado(grupoId, criancaId);
  revalidatePath('/', 'layout');
  if (aceitar) redirect(rota.crianca(grupoId, criancaId));
  return { ok: true };
}

/**
 * RF-084, RN-54, RN-56: o responsável aceito deixa de cuidar, antes do sorteio. Se era o
 * último, a criança sai do Amigos Kids junto (a confirmação da tela diz isso).
 */
export async function deixarDeCuidar(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const criancaId = uuidDe(dados, 'criancaId');
  if (!grupoId || !criancaId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirResponsavel(grupoId, criancaId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await deixar(grupoId, criancaId, sessao.usuarioId);
  if (r === 'encerrado') return { erro: ENCERRADO };
  if (r === 'sorteado') return { erro: 'O sorteio das crianças já foi feito. Fale com quem organiza o Amigos Kids para deixar de cuidar.' };
  if (r !== 'ok' && r !== 'crianca_saiu') return { erro: ERRO_INESPERADO };
  revalidarCuidado(grupoId, criancaId);
  revalidatePath('/', 'layout');
  redirect(rota.amigosKids(grupoId));
}
