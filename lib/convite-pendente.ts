/** Cookie que guarda o convite durante o login (RN-11). */
import 'server-only';
import { cookies } from 'next/headers';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';

const NOME = 'convite_pendente';

export async function guardarCodigoPendente(codigo: string): Promise<void> {
  const loja = await cookies();
  loja.set(NOME, codigo, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 2 * 60 * 60,
  });
}

export async function lerCodigoPendente(): Promise<string | null> {
  const loja = await cookies();
  const valor = loja.get(NOME)?.value;
  return valor ? normalizarCodigo(valor) : null;
}

export async function apagarCodigoPendente(): Promise<void> {
  const loja = await cookies();
  loja.delete(NOME);
}
