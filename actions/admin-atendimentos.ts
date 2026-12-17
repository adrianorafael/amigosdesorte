'use server';
/** Administração: atendimentos do Fale conosco (spec 0003, fatia 1b). */
import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/acesso';
import { ErroDeNegocio } from '@/lib/db';
import { texto } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { dentroDoLimiteAdmin, ERRO_LIMITE_ADMIN } from '@/lib/admin/limites';
import { arquivarAtendimento, emailDoAtendimento, responderAtendimento } from '@/lib/dados/atendimentos';
import { motivoValido } from '@/lib/servicos/administracao';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

const MOTIVO_CURTO = 'Escreva o motivo, com 10 a 500 caracteres.';

function idDe(dados: FormData): number | null {
  const n = Number(texto(dados, 'id'));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

async function executar(id: number, f: () => Promise<void>): Promise<Resultado> {
  try {
    await f();
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    console.error('[admin] atendimento falhou', e instanceof Error ? e.message : e);
    return { erro: ERRO_INESPERADO };
  }
  revalidatePath(rota.atendimento(id));
  return { ok: true };
}

/** Responde. Quem escreveu logado recebe um aviso no site. */
export async function responderAoAtendimento(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const id = idDe(dados);
  const resposta = texto(dados, 'resposta').trim();
  if (!id) return { erro: ERRO_INESPERADO };
  if (resposta.length < 2 || resposta.length > 2000) return { erro: 'Escreva a resposta, com até 2.000 caracteres.', campos: { resposta: 'Até 2.000 caracteres' } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'atendimento'))) return { erro: ERRO_LIMITE_ADMIN };
  return executar(id, () => responderAtendimento(sessao.usuarioId, id, resposta));
}

export async function arquivarOAtendimento(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const id = idDe(dados);
  const motivo = texto(dados, 'motivo').trim();
  if (!id) return { erro: ERRO_INESPERADO };
  if (!motivoValido(motivo)) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'atendimento'))) return { erro: ERRO_LIMITE_ADMIN };
  return executar(id, () => arquivarAtendimento(sessao.usuarioId, id, motivo));
}

/** Mostra o e-mail de quem escreveu sem entrar, para responder por fora. Auditado. */
export async function verEmailDoAtendimento(_: Resultado<{ email: string }> | null, dados: FormData): Promise<Resultado<{ email: string }>> {
  const { sessao } = await exigirAdmin();
  const id = idDe(dados);
  const motivo = texto(dados, 'motivo').trim();
  if (!id) return { erro: ERRO_INESPERADO };
  if (!motivoValido(motivo)) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'consulta'))) return { erro: ERRO_LIMITE_ADMIN };
  const email = await emailDoAtendimento(sessao.usuarioId, id, motivo);
  if (!email) return { erro: 'Este atendimento não tem e-mail de contato.' };
  return { ok: true, dados: { email } };
}
