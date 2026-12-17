/**
 * Spec 0003, seção 15: banir. Uma conta criada só para o teste, com e-mail, celular e um
 * grupo. Banir pede BANIR, tira dos grupos, não se desfaz pela ficha, recusa o login e
 * recusa conta nova com o mesmo e-mail e a entrada pelo mesmo celular.
 */
import { readFileSync } from 'node:fs';
import { test, expect, type Browser, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { conectar, entrar, senhaDeTeste } from './ajuda';

const sql = conectar();
const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')];
  }),
) as Record<string, string>;
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL!, env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });

const sufixo = String(Date.now()).slice(-6);
const EMAIL = `banir-e2e-${sufixo}@example.com`;
/** `DD9XXXXXXXX` fictício, com o sufixo da execução. */
const CELULAR = `319${'77'}${sufixo}`;
const formatar = (n: string) => `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
let alvoId = '';
let novoId = '';
let grupoId = '';
let codigo = '';
let hmacs: string[] = [];

async function criarConta(): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({ email: EMAIL, password: senhaDeTeste(), email_confirm: true });
  if (error || !data.user) throw error ?? new Error('sem usuário');
  return data.user.id;
}

async function semLogin(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext();
  return ctx.newPage();
}

async function tentarEntrar(p: Page) {
  await p.goto('/entrar-de-teste');
  await p.fill('#email', EMAIL);
  await p.fill('#senha', senhaDeTeste());
  await p.click('button[type=submit]');
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'admin:%' or chave like 'teste:%' or chave like 'celular%' or chave like 'convite:%'`;
  await sql`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"papel":"admin","dono":true}'::jsonb where email = 'admin@example.com'`;
  alvoId = await criarConta();
  await sql`update public.perfis set nome_completo = 'Pessoa Banida E2E', apelido = ${'banida' + sufixo}, cadastro_completo_em = now(),
            termos_aceitos_em = now() where id = ${alvoId}`;
  await sql`insert into public.celulares (usuario_id, numero) values (${alvoId}, ${CELULAR})`;
  const [ana] = await sql<{ id: string }[]>`select id from auth.users where email = 'ana@example.com'`;
  const [g] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite, entrar_pelo_celular) values (${'Banir E2E ' + sufixo}, 2, 10, true) returning id`;
  grupoId = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupoId}, ${ana!.id}, 'organizador'), (${grupoId}, ${alvoId}, 'participante')`;
  codigo = ('BAN' + Math.random().toString(36).slice(2).toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '') + 'ABCDEFGH').slice(0, 8);
  await sql`insert into public.convites (grupo_id, codigo) values (${grupoId}, ${codigo})`;
  await sql`insert into public.grupo_celulares (grupo_id, numero) values (${grupoId}, ${CELULAR})`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  for (const id of [alvoId, novoId]) if (id) await admin.auth.admin.deleteUser(id).catch(() => undefined);
  // As identidades banidas deste teste não têm prazo: saem aqui para não sobrar no banco local.
  if (hmacs.length) await sql`delete from public.identidades_banidas where identificador_hmac in ${sql(hmacs)}`;
  await sql.end();
});

test('Banir pede BANIR, tira dos grupos e não tem volta pela ficha', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto(`/administracao/usuarios/${alvoId}`);
  await expect(dono.getByText(formatar(CELULAR))).toBeVisible();
  await expect(dono.getByText(`Banir E2E ${sufixo}`)).toBeVisible();

  await dono.getByRole('button', { name: /^Ações para / }).click();
  await dono.getByRole('menuitem', { name: 'Banir', exact: true }).click();
  const dialogo = dono.getByRole('dialog');
  await expect(dialogo.getByText(/Não tem volta pela administração/)).toBeVisible();
  await dialogo.locator('#medida-banimento-categoria').selectOption('fraude');
  await dialogo.getByLabel('Para confirmar, digite BANIR').fill('BANIR');
  await dialogo.getByRole('button', { name: 'Banir', exact: true }).click();
  await expect(dialogo).toBeHidden();

  await dono.reload();
  await expect(dono.locator('h1 .selo-estado')).toHaveText('Banida');
  await expect(dono.getByText('O banimento não se desfaz pela administração.', { exact: false })).toBeVisible();
  await expect(dono.getByRole('button', { name: /^Ações para / })).toHaveCount(0);

  expect(await sql`select 1 from public.membros where usuario_id = ${alvoId}`).toHaveLength(0);
  const [ids] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.identidades_banidas b join public.sancoes s on s.id = b.sancao_id
     where s.usuario_id = ${alvoId} and b.expira_em = b.criado_em + interval '24 months'`;
  expect(ids!.n).toBeGreaterThanOrEqual(2); // e-mail, provedor e celular
  hmacs = (await sql<{ h: string }[]>`
    select b.identificador_hmac as h from public.identidades_banidas b join public.sancoes s on s.id = b.sancao_id
     where s.usuario_id = ${alvoId}`).map((x) => x.h);
  await dono.context().close();
});

test('Quem foi banido não entra mais', async ({ browser }) => {
  const p = await semLogin(browser);
  await tentarEntrar(p);
  await expect(p.getByText('E-mail ou senha inválidos.')).toBeVisible();
  await expect(p).toHaveURL(/\/entrar-de-teste$/);
  await p.context().close();
});

test('O celular banido não entra pelo convite', async ({ browser }) => {
  // A página do convite tem limite por IP; outros arquivos de teste o gastam.
  await sql`delete from public.eventos_limite where chave like 'convite:%' or chave like 'celular%' or chave like 'codigo-errado:%'`;
  const p = await semLogin(browser);
  await p.goto(`/convite/${codigo}/celular`);
  await p.getByLabel('Seu celular').fill(CELULAR);
  await p.getByRole('button', { name: 'Continuar' }).click();
  await expect(p.getByRole('status').filter({ hasText: 'Esse número não está na lista deste grupo.' })).toBeVisible();
  await expect(p).toHaveURL(`/convite/${codigo}/celular`);
  await p.context().close();
});

test('Conta nova com o e-mail banido é recusada no cadastro', async ({ browser }) => {
  await sql`delete from public.eventos_limite where chave like 'teste:%'`;
  // O que a tarefa diária faz depois de 30 dias: a conta sai do Auth e sobra o HMAC.
  await admin.auth.admin.deleteUser(alvoId);
  alvoId = '';
  novoId = await criarConta();
  const p = await semLogin(browser);
  await tentarEntrar(p);
  await p.waitForURL('/concluir-cadastro');
  await p.getByLabel('Nome completo').fill('Tentando Voltar');
  await p.getByLabel('Como te chamam').fill('Voltei');
  await p.locator('input[name=aceite]').check();
  await p.getByRole('button', { name: 'Concluir cadastro' }).click();
  await p.waitForURL('/entrar/nao-deu-certo');
  const { data } = await admin.auth.admin.getUserById(novoId);
  expect(data.user).toBeNull();
  novoId = '';
  await p.context().close();
});
