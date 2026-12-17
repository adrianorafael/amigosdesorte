'use server';
/**
 * Mensagens com nome entre pessoas do mesmo grupo, bloqueio e desbloqueio (adendo 1,
 * RN-41 a RN-45). Quem age vem da sessão; a outra pessoa vem do formulário e é conferida
 * como membro do mesmo grupo. Nunca registra o texto em log.
 */
import { exigirMembro } from '@/lib/acesso';
import { recusaDeEscrita, recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { bloquear, desbloquear, enviarMensagemPrivada as enviar, outraPessoaDoGrupo } from '@/lib/dados/mensagens-privadas';
import { texto, uuidDe } from '@/lib/form';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

export async function enviarMensagemPrivada(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const outroId = uuidDe(dados, 'para');
  if (!grupoId || !outroId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId, { escrita: true });
  const conteudo = texto(dados, 'texto').trim();
  const recusa = await recusaDeEscrita(sessao.usuarioId);
  if (recusa) return { erro: recusa };
  if (!conteudo) return { erro: 'Escreva a mensagem antes de enviar.' };
  if (conteudo.length > 500) return { erro: 'A mensagem passou de 500 caracteres. Encurte um pouco.' };
  const r = await enviar(grupoId, sessao.usuarioId, outroId, conteudo);
  if (r === 'encerrado') return { erro: 'Este grupo já foi encerrado. As conversas ficam só para leitura.' };
  if (r === 'eu_bloqueei') return { erro: 'Você bloqueou esta pessoa neste grupo. Para escrever, tire o bloqueio primeiro.' };
  if (r === 'limite') return { erro: 'Você mandou muitas mensagens na última hora. Espere um pouco e tente de novo.' };
  if (r === 'recusada' || r === 'invalido') return { erro: 'Não deu para enviar.' };
  return { ok: true };
}

export async function bloquearNasMensagens(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const outroId = uuidDe(dados, 'para');
  if (!grupoId || !outroId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await bloquear(grupoId, sessao.usuarioId, outroId))) return { erro: ERRO_INESPERADO };
  return { ok: true };
}

export async function desbloquearNasMensagens(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const outroId = uuidDe(dados, 'para');
  if (!grupoId || !outroId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirMembro(grupoId);
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await outraPessoaDoGrupo(grupoId, sessao.usuarioId, outroId))) return { erro: ERRO_INESPERADO };
  await desbloquear(grupoId, sessao.usuarioId, outroId);
  return { ok: true };
}
