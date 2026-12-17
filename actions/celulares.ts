'use server';
/** Entrar pelo celular, lado de quem organiza (spec 0004, RF-232 a RF-235). */
import { recusaDeEscritaDaSessao } from '@/lib/dados/medidas';
import { revalidatePath } from 'next/cache';
import { exigirOrganizador } from '@/lib/acesso';
import { adicionarNumeros, liberarNumero, mudarEntradaPeloCelular, removerNumero, zerarPin } from '@/lib/dados/celulares';
import { formatarCelular, separarCelulares, validarCelular } from '@/lib/celular';
import { consumir, HORA } from '@/lib/limite';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

function atualizar(grupoId: string) {
  revalidatePath(rota.celularesDoGrupo(grupoId));
  revalidatePath(rota.organizacao(grupoId));
  revalidatePath(rota.participantes(grupoId));
  revalidatePath(rota.chamarATurma(grupoId));
}

/** RF-232: liga ou desliga "Entrar pelo celular". */
export async function mudarEntradaPeloCelularDoGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  await mudarEntradaPeloCelular(grupoId, sessao.usuarioId, texto(dados, 'ligar') === 'sim');
  atualizar(grupoId);
  return { ok: true };
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);

/**
 * RF-233 e RN-232: um número ou vários colados. Os válidos entram; os inválidos voltam com
 * o motivo, cada um, e ficam no campo para corrigir.
 */
export async function adicionarCelulares(_: Resultado<string> | null, dados: FormData): Promise<Resultado<string>> {
  const grupoId = uuidDe(dados, 'grupoId');
  if (!grupoId) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  // Uma linha por celular (`celular`, repetido); `celulares` é o campo único da versão anterior.
  const linhas = dados.getAll('celular').filter((v): v is string => typeof v === 'string');
  const bruto = [...linhas, texto(dados, 'celulares')].join('\n').slice(0, 10000);
  const { validos, invalidos } = separarCelulares(bruto);
  if (!validos.length && !invalidos.length) return { erro: 'Digite pelo menos um celular.', campos: { celulares: 'Digite um celular' } };
  if (!(await consumir(`celulares:grupo:${grupoId}`, 60, HORA))) return { erro: ERRO_LIMITE };
  const r = validos.length ? await adicionarNumeros(grupoId, validos) : { adicionados: 0, repetidos: 0, semVaga: 0 };
  if (r.adicionados) atualizar(grupoId);

  const partes: string[] = [];
  if (r.adicionados) partes.push(`Lista salva: ${plural(r.adicionados, 'número entrou', 'números entraram')}.`);
  if (r.repetidos) partes.push(r.repetidos === 1 ? 'Esse número já está na lista.' : `${r.repetidos} números já estavam na lista.`);
  if (r.semVaga) partes.push(`${plural(r.semVaga, 'número ficou', 'números ficaram')} de fora: a lista chegou ao limite de pessoas do grupo.`);
  if (invalidos.length) {
    const campo = invalidos.map((i) => i.texto).join('\n');
    const motivos = invalidos.map((i) => `${i.texto}: ${i.erro}`).join(' ');
    return { erro: [...partes, `Confira ${invalidos.length === 1 ? 'este número' : 'estes números'}. ${motivos}`].join(' '), campos: { celulares: invalidos[0]!.erro, resto: campo } };
  }
  if (!r.adicionados) return { erro: partes.join(' ') };
  return { ok: true, dados: partes.join(' ') };
}

function numeroDe(dados: FormData): string | null {
  const v = validarCelular(texto(dados, 'numero'));
  return v.ok ? v.numero : null;
}

/** RN-235: tira o número da lista; quem já entrou continua no grupo. */
export async function removerCelular(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const numero = numeroDe(dados);
  if (!grupoId || !numero) return { erro: ERRO_INESPERADO };
  await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  await removerNumero(grupoId, numero);
  atualizar(grupoId);
  return { ok: true };
}

/** RF-234 e RN-236: quem entrou com o número sai do grupo e o número volta a ficar livre. */
export async function liberarCelular(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const numero = numeroDe(dados);
  if (!grupoId || !numero) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  const r = await liberarNumero(grupoId, sessao.usuarioId, numero);
  if (r === 'encerrado') return { erro: 'O grupo já foi encerrado. Não dá mais para tirar ninguém.' };
  if (r === 'livre') return { erro: `Ninguém entrou com ${formatarCelular(numero)} ainda.` };
  atualizar(grupoId);
  revalidatePath(rota.grupo(grupoId));
  return { ok: true };
}

/** RF-235: no próximo acesso, a pessoa cria um PIN novo. */
export async function zerarPinDoCelular(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const grupoId = uuidDe(dados, 'grupoId');
  const numero = numeroDe(dados);
  if (!grupoId || !numero) return { erro: ERRO_INESPERADO };
  const { sessao } = await exigirOrganizador(grupoId, { escrita: true });
  const recusaDaConta = await recusaDeEscritaDaSessao();
  if (recusaDaConta) return { erro: recusaDaConta };
  if (!(await zerarPin(grupoId, sessao.usuarioId, numero))) return { erro: 'Não deu para zerar o PIN desse número. Ele pode não ter entrado ainda.' };
  atualizar(grupoId);
  return { ok: true };
}
