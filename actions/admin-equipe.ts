'use server';
/** Administração: equipe (spec 0003, RN-224). Só o dono; os outros recebem 404. */
import { revalidatePath } from 'next/cache';
import { exigirDono } from '@/lib/acesso';
import { ErroDeNegocio } from '@/lib/db';
import { texto, uuidDe } from '@/lib/form';
import { rota } from '@/lib/rotas';
import { dentroDoLimiteAdmin, ERRO_LIMITE_ADMIN } from '@/lib/admin/limites';
import { acharPessoa } from '@/lib/dados/admin/usuarios';
import { darPapel, tirarPapel } from '@/lib/dados/admin/medidas';
import { motivoValido } from '@/lib/servicos/administracao';
import { ERRO_INESPERADO, type Resultado } from '@/lib/resultado';

const MOTIVO_CURTO = 'Escreva o motivo, com 10 a 500 caracteres.';

async function executar(f: () => Promise<void>): Promise<Resultado> {
  try {
    await f();
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    console.error('[admin] equipe falhou', e instanceof Error ? e.message : e);
    return { erro: ERRO_INESPERADO };
  }
  revalidatePath(rota.adminEquipe());
  return { ok: true };
}

/** Dá o papel de administrador pelo e-mail exato de uma conta com cadastro completo. */
export async function darPapelDeAdministrador(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const dono = await exigirDono();
  const email = texto(dados, 'email').trim();
  const motivo = texto(dados, 'motivo').trim();
  if (!email.includes('@') || email.length > 254) return { erro: 'Digite o e-mail exato da conta.', campos: { email: 'E-mail exato' } };
  if (!motivoValido(motivo)) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if (!(await dentroDoLimiteAdmin(dono.usuarioId, 'equipe'))) return { erro: ERRO_LIMITE_ADMIN };
  const id = await acharPessoa({ email });
  if (!id) return { erro: 'Nenhuma conta com esse e-mail. A pessoa precisa entrar no site e concluir o cadastro antes.' };
  return executar(() => darPapel(dono.usuarioId, id, motivo));
}

/** Tira o papel. Vale na hora e encerra as sessões da conta. */
export async function tirarPapelDeAdministrador(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const dono = await exigirDono();
  const usuarioId = uuidDe(dados, 'usuarioId');
  const motivo = texto(dados, 'motivo').trim();
  if (!usuarioId) return { erro: ERRO_INESPERADO };
  if (!motivoValido(motivo)) return { erro: MOTIVO_CURTO, campos: { motivo: MOTIVO_CURTO } };
  if (!(await dentroDoLimiteAdmin(dono.usuarioId, 'equipe'))) return { erro: ERRO_LIMITE_ADMIN };
  return executar(() => tirarPapel(dono.usuarioId, usuarioId, motivo));
}
