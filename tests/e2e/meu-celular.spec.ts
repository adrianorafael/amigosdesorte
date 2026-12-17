/**
 * Celular na conta completa e juntar contas (spec 0004, RF-242 a RF-246). Números
 * fictícios, gerados por execução. As contas e os grupos são montados direto no Supabase
 * local, para o teste ir ao que importa.
 */
import { readFileSync } from 'node:fs';
import { test, expect, type Browser, type Page } from '@playwright/test';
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
/** `DD9XXXXXXXX`: DDD, 9, 4 dígitos do meio e o sufixo da execução. */
const numero = (ddd: string, meio: string) => `${ddd}9${meio}${sufixo}`;
const formatar = (n: string) => `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
const NUMERO_CONVIDADA = numero('21', '3000');
const NUMERO_NOVO = numero('31', '3000');
const PIN = '274913';
const EMAIL_GIL = `gil-${sufixo}@example.com`;
let gil = '';
let convidada = '';
let grupoComum = '';
let grupoDaConvidada = '';

async function novoGrupo(nome: string, membros: string[]): Promise<string> {
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, total_membros, limite) values (${nome}, ${membros.length}, 10) returning id`;
  for (const [i, u] of membros.entries()) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${g!.id}, ${u}, ${i === 0 ? 'organizador' : 'participante'})`;
  }
  return g!.id;
}

async function entrarComoGil(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw new Error(`Erro de JavaScript: ${e.message}`); });
  await p.goto('/entrar-de-teste');
  await p.fill('#email', EMAIL_GIL);
  await p.fill('#senha', senhaDeTeste());
  await p.click('button[type=submit]');
  await p.waitForURL(/\/meu-celular$/);
  return p;
}

async function informar(p: Page, n: string) {
  await p.getByLabel(/Seu celular/).fill(n);
  await p.getByRole('button', { name: /Continuar|Trocar o celular/ }).click();
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'celular%' or chave like 'meu-celular:%'`;
  const g = await admin.auth.admin.createUser({ email: EMAIL_GIL, password: senhaDeTeste(), email_confirm: true });
  if (g.error || !g.data.user) throw g.error ?? new Error('sem usuário');
  gil = g.data.user.id;
  await sql`update public.perfis set nome_completo = 'Gil Andrade', apelido = 'Gil', termos_versao = 'teste', termos_aceitos_em = now(), cadastro_completo_em = now() where id = ${gil}`;
  const c = await admin.auth.admin.createUser({ email: `convidada-${sufixo}@example.com`, email_confirm: true });
  if (c.error || !c.data.user) throw c.error ?? new Error('sem usuário');
  convidada = c.data.user.id;
  await sql`update public.perfis set apelido = 'Gil do celular', conta_de_convidado = true, termos_versao = 'teste', termos_aceitos_em = now(), cadastro_completo_em = now() where id = ${convidada}`;
  await sql`insert into public.celulares (usuario_id, numero, pin_hash) values (${convidada}, ${NUMERO_CONVIDADA}, extensions.crypt(${PIN}, extensions.gen_salt('bf', 10)))`;
  const [ana] = await sql<{ id: string }[]>`select id from auth.users where email = 'ana@example.com'`;
  grupoComum = await novoGrupo(`Celular E2E junção comum ${sufixo}`, [ana!.id, gil, convidada]);
  grupoDaConvidada = await novoGrupo(`Celular E2E junção da convidada ${sufixo}`, [ana!.id, convidada]);
  await sql`insert into public.grupo_celulares (grupo_id, numero, usuario_id) values (${grupoDaConvidada}, ${NUMERO_CONVIDADA}, ${convidada})`;
});

test.beforeEach(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'celular%' or chave like 'meu-celular:%'`;
});

test.afterAll(async () => {
  for (const g of [grupoComum, grupoDaConvidada]) if (g) await sql`delete from public.grupos where id = ${g}`;
  for (const u of [gil, convidada]) if (u) await admin.auth.admin.deleteUser(u).catch(() => undefined);
  await sql.end();
});

test('CT-229: conta com Google sem celular cai em "Qual é o seu celular?" e só sai com um número válido', async ({ browser }) => {
  const p = await entrarComoGil(browser);
  await expect(p.getByRole('heading', { name: 'Qual é o seu celular?' })).toBeVisible();
  await p.goto('/grupos');
  await expect(p).toHaveURL(/\/meu-celular$/);
  await p.goto('/minha-conta');
  await expect(p).toHaveURL(/\/meu-celular$/);
  // Termos e Política abrem; Sair e Excluir a conta estão na tela.
  await expect(p.getByRole('link', { name: 'Termos de uso' })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Sair da conta' })).toBeVisible();
  await expect(p.getByText('Excluir a conta')).toBeVisible();
  await informar(p, '11800000000');
  await expect(p.getByRole('status').filter({ hasText: 'Celular começa com 9 depois do DDD.' })).toBeVisible();
  // RF-244: número de outra conta completa (o da Ana, do seed).
  await informar(p, `1198000${'0001'}`);
  await expect(p.getByRole('status').filter({ hasText: 'Esse número já é de outra conta do Amigos de Sorte.' })).toBeVisible();
  await p.context().close();
});

test('CT-231 e CT-SEC-210: PIN errado não move nada; as duas contas no mesmo grupo param a junção', async ({ browser }) => {
  const p = await entrarComoGil(browser);
  await informar(p, NUMERO_CONVIDADA);
  await expect(p.getByRole('heading', { name: 'Este número ainda é seu?' })).toBeVisible();
  await p.getByLabel('PIN da conta do celular').fill('908127');
  await p.getByRole('button', { name: 'Sim, juntar as contas' }).click();
  await expect(p.getByRole('status').filter({ hasText: 'Não deu para juntar com esse celular e PIN.' })).toBeVisible();
  const [dono] = await sql<{ usuario_id: string }[]>`select usuario_id from public.celulares where numero = ${NUMERO_CONVIDADA}`;
  expect(dono!.usuario_id).toBe(convidada);
  await p.getByLabel('PIN da conta do celular').fill(PIN);
  await p.getByRole('button', { name: 'Sim, juntar as contas' }).click();
  const frase = `Você está duas vezes no grupo Celular E2E junção comum ${sufixo}. Peça para quem organiza liberar o seu número nesse grupo e tente de novo.`;
  await expect(p.getByRole('status').filter({ hasText: frase })).toBeVisible();
  const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.membros where usuario_id = ${convidada}`;
  expect(m!.n).toBe(2);
  // RN-247: "Não" volta para o número, e a conta de convidado fica como está.
  await p.getByRole('button', { name: 'Não, usar outro número' }).click();
  await expect(p.getByLabel('Seu celular')).toHaveValue('');
  await p.context().close();
});

test('CT-230: "Sim" e o PIN certo juntam as contas, e a de convidado some', async ({ browser }) => {
  // Quem organiza liberou o número da convidada no grupo em comum.
  await sql`delete from public.membros where grupo_id = ${grupoComum} and usuario_id = ${convidada}`;
  const p = await entrarComoGil(browser);
  await informar(p, NUMERO_CONVIDADA);
  await p.getByLabel('PIN da conta do celular').fill(PIN);
  await p.getByRole('button', { name: 'Sim, juntar as contas' }).click();
  await p.waitForURL(/\/grupos$/);
  await expect(p.locator('#conteudo').getByText(`Celular E2E junção da convidada ${sufixo}`).first()).toBeVisible();
  const [u] = await sql<{ n: number }[]>`select count(*)::int as n from auth.users where id = ${convidada}`;
  expect(u!.n).toBe(0);
  const [l] = await sql<{ usuario_id: string }[]>`select usuario_id from public.grupo_celulares where grupo_id = ${grupoDaConvidada}`;
  expect(l!.usuario_id).toBe(gil);
  await p.goto('/minha-conta');
  await expect(p.getByText(formatar(NUMERO_CONVIDADA))).toBeVisible();
  convidada = '';
  await p.context().close();
});

test('RF-245: em Minha conta, troca o celular por um número livre', async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto('/entrar-de-teste');
  await p.fill('#email', EMAIL_GIL);
  await p.fill('#senha', senhaDeTeste());
  await p.click('button[type=submit]');
  await p.waitForURL(/\/grupos$/);
  await p.goto('/minha-conta');
  await p.getByRole('link', { name: 'Trocar o celular' }).click();
  await expect(p.getByRole('heading', { name: 'Trocar o celular' })).toBeVisible();
  await informar(p, NUMERO_NOVO);
  await p.waitForURL(/\/minha-conta$/);
  await expect(p.getByText(formatar(NUMERO_NOVO))).toBeVisible();
  const [c] = await sql<{ n: number }[]>`select count(*)::int as n from public.celulares where numero = ${NUMERO_CONVIDADA}`;
  expect(c!.n).toBe(0);
  await ctx.close();
});
