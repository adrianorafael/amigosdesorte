/**
 * Limites de taxa (spec 2.7, P15). Uma linha por evento em `eventos_limite`,
 * contada numa janela. O IP entra só como hash com sal: o IP cru nunca é gravado.
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';

export async function hashDoIp(): Promise<string> {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || 'sem-ip';
  return createHash('sha256').update(env.SAL_DO_IP).update(ip).digest('base64url').slice(0, 32);
}

/**
 * Registra o evento se ainda cabe no limite.
 *
 * @returns true se passou; false se estourou (nada é gravado nesse caso).
 */
export async function consumir(chave: string, maximo: number, janelaSegundos: number): Promise<boolean> {
  // Trava por chave até o fim da transação: contar e gravar viram um passo só,
  // e duas requisições ao mesmo tempo não passam juntas do limite.
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${chave}))`;
    const [linha] = await tx<{ total: number }[]>`
      select count(*)::int as total from public.eventos_limite
       where chave = ${chave} and criado_em > now() - make_interval(secs => ${janelaSegundos})
    `;
    if ((linha?.total ?? 0) >= maximo) return false;
    await tx`insert into public.eventos_limite (chave) values (${chave})`;
    return true;
  });
}

/** Só conta, sem registrar. */
export async function estourou(chave: string, maximo: number, janelaSegundos: number): Promise<boolean> {
  const [linha] = await sql<{ total: number }[]>`
    select count(*)::int as total from public.eventos_limite
     where chave = ${chave} and criado_em > now() - make_interval(secs => ${janelaSegundos})
  `;
  return (linha?.total ?? 0) >= maximo;
}

export async function registrar(chave: string): Promise<void> {
  await sql`insert into public.eventos_limite (chave) values (${chave})`;
}

export const MINUTO = 60;
export const HORA = 3600;
export const DIA = 86400;
