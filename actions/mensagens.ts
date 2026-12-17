'use server';
/** Mensagens anônimas e silêncio (RN-33, RN-35). Nunca registra o texto em log. */
import { revalidatePath } from 'next/cache';
import { exigirMembro } from '@/lib/acesso';
import { recusaDeEscrita } from '@/lib/dados/medidas';
import { enviarMensagem, silenciar, type Lado } from '@/lib/dados/mensagens-anonimas';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const LADOS: Lado[] = ['para-quem-tirei', 'de-quem-me-tirou'];

export async function enviarMensagemAnonima(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const lado = texto(dados, 'lado') as Lado;
  if (!grupoId || !LADOS.includes(lado)) return { erro: ERRO_INESPERADO };
  const { sessao, membro } = await exigirMembro(grupoId);
  if (!membro.participaSorteio) return { erro: 'Quem só organiza não participa das mensagens.' };
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  const conteudo = texto(dados, 'texto').trim();
  if (!conteudo) return { erro: 'Escreva a mensagem antes de enviar.' };
  if (conteudo.length > 500) return { erro: 'A mensagem passou de 500 caracteres. Encurte um pouco.' };
  const r = await enviarMensagem(grupoId, sessao.usuarioId, lado, conteudo);
  if (r === 'silenciada') return { erro: 'Esta conversa foi silenciada.' };
  if (r === 'limite') return { erro: 'Você já mandou 30 mensagens hoje nesta conversa. Continue amanhã.' };
  if (r === 'encerrado') return { erro: 'Este grupo já foi encerrado. As conversas ficam só para leitura.' };
  if (r === 'sem_sorteio') return { erro: 'O sorteio mudou. Atualize a página.' };
  revalidatePath(lado === 'para-quem-tirei' ? rota.paraQuemTirei(grupoId) : rota.deQuemMeTirou(grupoId));
  return { ok: true };
}

export async function silenciarConversa(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  if (!(await silenciar(grupoId, sessao.usuarioId))) return { erro: ERRO_LIMITE };
  revalidatePath(rota.deQuemMeTirou(grupoId));
  return { ok: true };
}
