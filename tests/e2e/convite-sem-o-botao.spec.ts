/**
 * RN-11: quem abre o link do convite e faz login por outro caminho (o "Entrar" do topo, ou o
 * Google direto), sem tocar em "Entrar com email", ainda entra no grupo depois do cadastro e
 * do celular. Conta e grupo montados direto no Supabase local.
 */
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { conectar, senhaDeTeste } from './ajuda';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')];
  }),
) as Record<string, string>;
const sql = conectar();
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });

const sufixo = String(Date.now()).slice(-4);
const EMAIL = `helena-${sufixo}@example.com`;
const NUMERO = `419${'4000'}${sufixo}`;
let usuario = '';
let grupo = '';
let codigo = '';

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'celular%' or chave like 'meu-celular:%' or chave like 'entrar:%'`;
  const u = await admin.auth.admin.createUser({ email: EMAIL, password: senhaDeTeste(), email_confirm: true });
  if (u.error || !u.data.user) throw u.error ?? new Error('sem usuário');
  usuario = u.data.user.id;
  const [ana] = await sql<{ id: string }[]>`select id from auth.users where email = 'ana@example.com'`;
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, total_membros, limite) values (${`Convite sem o botão ${sufixo}`}, 1, 10) returning id`;
  grupo = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${ana!.id}, 'organizador')`;
  codigo = ('SB' + Math.random().toString(36).slice(2).toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '') + 'ABCDEFGH').slice(0, 8);
  await sql`insert into public.convites (grupo_id, codigo) values (${grupo}, ${codigo})`;
});

test.afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  if (usuario) await admin.auth.admin.deleteUser(usuario).catch(() => undefined);
  await sql.end();
});

test('abre o convite, entra pelo login sem tocar em "Entrar com email", e o grupo aparece depois do cadastro e do celular', async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(`/convite/${codigo}`);
  await expect(p.getByRole('button', { name: 'Entrar com email' })).toBeVisible();
  // O topo do convite não repete o "Entrar": as entradas ficam no corpo.
  await expect(p.locator('header').first().getByRole('link', { name: 'Entrar', exact: true })).toHaveCount(0);

  // Vai para o login por fora do botão do convite.
  await p.goto('/entrar-de-teste');
  await p.fill('#email', EMAIL);
  await p.fill('#senha', senhaDeTeste());
  await p.click('button[type=submit]');
  await p.waitForURL(/\/concluir-cadastro$/);
  await expect(p.getByRole('button', { name: 'Concluir e entrar no grupo' })).toBeVisible();
  await p.getByLabel(/Nome completo/).fill('Helena Prado');
  await p.getByLabel(/Como te chamam/).fill('Helena');
  await p.locator('input[name=aceite]').check();
  await p.getByRole('button', { name: 'Concluir e entrar no grupo' }).click();

  // O celular vem antes do grupo; depois dele, o grupo está lá.
  await p.waitForURL(/\/meu-celular$/);
  await p.getByLabel(/Seu celular/).fill(NUMERO);
  await p.getByRole('button', { name: /Continuar/ }).click();
  await p.waitForURL(/\/grupos(\/[0-9a-f-]{36})?$/);
  await p.goto('/grupos');
  await expect(p.locator('main')).toContainText(`Convite sem o botão ${sufixo}`);
  const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.membros where grupo_id = ${grupo} and usuario_id = ${usuario}`;
  expect(m!.n).toBe(1);
  await ctx.close();
});
