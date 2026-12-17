import { readFileSync } from 'node:fs';
import type { Browser, Page } from '@playwright/test';
import postgres from 'postgres';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')];
  }),
) as Record<string, string>;

/** Banco local, só para preparar e limpar o cenário. */
export const sql = postgres(env.POSTGRES_URL!, { prepare: false, max: 1 });

/**
 * Conexão própria com o banco local, para o arquivo de teste que roda no mesmo processo
 * depois de outro ter encerrado `sql` no afterAll.
 */
export function conectar() {
  return postgres(env.POSTGRES_URL!, { prepare: false, max: 1 });
}

/** Abre um contexto novo e entra pela tela de teste (só existe fora de produção). */
/** Senha dos usuários de teste, para quem monta o próprio contexto (perfil persistente). */
export function senhaDeTeste(): string {
  return env.SENHA_USUARIOS_DE_TESTE!;
}

export async function entrar(browser: Browser, email: string): Promise<Page> {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw new Error(`Erro de JavaScript para ${email}: ${e.message}`); });
  await p.goto('/entrar-de-teste');
  await p.fill('#email', email);
  await p.fill('#senha', env.SENHA_USUARIOS_DE_TESTE!);
  await p.click('button[type=submit]');
  await p.waitForURL(/\/grupos$/);
  return p;
}
