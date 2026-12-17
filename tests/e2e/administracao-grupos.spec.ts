/**
 * Spec 0003, seção 16 (CT-270 a CT-274): lista de grupos sem busca por nome, ficha, suspender,
 * bloquear e a auditoria do grupo. Usa o grupo "Amigo oculto da firma" do seed com exemplos
 * (Davi organiza, Eva participa) e devolve o grupo ao normal no fim.
 */
import { mkdirSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();
const NOME = 'Amigo oculto da firma';
const TIPOS = ['grupo_bloqueado', 'grupo_desbloqueado', 'grupo_suspenso', 'grupo_reativado'];
const CAPTURAS = process.env.CAPTURAS_E2E;
let grupoId = '';

async function capturar(p: Page, nome: string) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.screenshot({ path: `${CAPTURAS}/${nome}.png`, fullPage: true });
}

/** Abre o ⋮ da ficha do grupo, escolhe a medida e confirma, com motivo opcional. */
async function medida(p: Page, acao: 'Bloquear' | 'Desbloquear' | 'Suspender' | 'Reativar', motivo = '') {
  await p.getByRole('button', { name: /^Medidas para o grupo / }).click();
  await p.getByRole('menuitem', { name: acao, exact: true }).click();
  const dialogo = p.getByRole('dialog');
  if (motivo) await dialogo.getByLabel('Motivo (opcional)').fill(motivo);
  await dialogo.getByRole('button', { name: acao, exact: true }).click();
  await expect(dialogo).toBeHidden();
}

async function normalizar() {
  if (!grupoId) return;
  await sql`update public.grupos set bloqueado_em = null, suspenso_em = null where id = ${grupoId}`;
  await sql`delete from public.notificacoes where grupo_id = ${grupoId} and tipo in ${sql(TIPOS)}`;
}

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'admin%' or chave like 'teste:%'`;
  await sql`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"papel":"admin","dono":true}'::jsonb where email = 'admin@example.com'`;
  const [g] = await sql<{ id: string }[]>`select id from public.grupos where nome = ${NOME}`;
  grupoId = g!.id;
  await normalizar();
});

test.afterAll(async () => {
  await normalizar();
  await sql.end();
});

test.beforeEach(async () => {
  // Cada teste entra de novo com as mesmas contas: o login de teste aceita 5 a cada 15 minutos.
  await sql`delete from public.eventos_limite where chave like 'teste:%'`;
});

test('CT-270: quem não é administrador não vê os grupos', async ({ browser }) => {
  const eva = await entrar(browser, 'eva@example.com');
  for (const r of ['/administracao/grupos', `/administracao/grupos/${grupoId}`, `/administracao/grupos/${grupoId}/auditoria`]) {
    expect((await eva.goto(r))?.status(), r).toBe(404);
  }
});

test('CT-270 e CT-272: lista sem busca, ficha e grupo suspenso só para leitura', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto('/administracao/grupos');
  await expect(dono.getByRole('heading', { name: 'Grupos', exact: true })).toBeVisible();
  await expect(dono.getByRole('searchbox')).toHaveCount(0);
  await expect(dono.getByRole('textbox')).toHaveCount(0);

  await dono.getByRole('button', { name: 'Aberto', exact: true }).click();
  const linha = dono.locator('.lista-admin-grupos > li').filter({ hasText: NOME });
  await expect(linha).toHaveCount(1);
  await expect(linha).toContainText('3 pessoas');
  await expect(linha.getByRole('link', { name: /davi/i })).toBeVisible();
  await expect(dono.locator('.lista-admin-grupos > li').filter({ hasText: 'Natal da Família Prado' })).toHaveCount(0);
  expect(dono.url()).toMatch(/\/administracao\/grupos$/);
  await capturar(dono, '01-lista');

  await linha.getByRole('link', { name: NOME }).click();
  await dono.waitForURL(`/administracao/grupos/${grupoId}`);
  await expect(dono.getByRole('heading', { name: NOME })).toBeVisible();
  await medida(dono, 'Suspender', 'Teste E2E suspensão');
  await expect(dono.getByText(/^Suspenso desde/)).toBeVisible();
  await capturar(dono, '02-ficha-suspenso');

  const avisos = await sql<{ n: number }[]>`select count(*)::int as n from public.notificacoes where grupo_id = ${grupoId} and tipo = 'grupo_suspenso'`;
  expect(avisos[0]!.n).toBe(3);

  const eva = await entrar(browser, 'eva@example.com');
  await expect(eva.locator('a.g').filter({ hasText: NOME }).getByText('Suspenso')).toBeVisible();
  await eva.goto(`/grupos/${grupoId}`);
  await expect(eva.locator('.faixa-grupo-suspenso')).toContainText('Este grupo está suspenso');
  await expect(eva.locator('.cartao-passo')).toContainText('Grupo suspenso pela administração');
  await expect(eva.getByRole('link', { name: 'Criar minha lista de desejos' })).toHaveCount(0);
  await capturar(eva, '03-grupo-suspenso');
  await eva.goto(`/grupos/${grupoId}/mural`);
  await expect(eva.getByText('Este grupo está suspenso. O mural fica só para leitura.')).toBeVisible();

  const davi = await entrar(browser, 'davi@example.com');
  await davi.goto(`/grupos/${grupoId}/editar`);
  await davi.waitForURL(`/aviso-do-grupo/${grupoId}`);
  await expect(davi.getByRole('heading', { name: 'Este grupo está suspenso' })).toBeVisible();
  await expect(davi.getByRole('link', { name: 'Fale conosco' }).first()).toBeVisible();
  await capturar(davi, '04-aviso-suspenso');

  await medida(dono, 'Reativar');
  await eva.goto(`/grupos/${grupoId}`);
  await expect(eva.locator('.faixa-grupo-suspenso')).toHaveCount(0);
});

test('CT-273: grupo bloqueado fica em Meus grupos e não abre', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto(`/administracao/grupos/${grupoId}`);
  await medida(dono, 'Bloquear');
  await expect(dono.getByText(/^Bloqueado desde/)).toBeVisible();

  const eva = await entrar(browser, 'eva@example.com');
  const cartao = eva.locator('a.g').filter({ hasText: NOME });
  await expect(cartao.getByText('Bloqueado', { exact: true })).toBeVisible();
  await capturar(eva, '05-meus-grupos-bloqueado');
  // No menu, o grupo bloqueado também leva direto à página do aviso.
  await expect(eva.locator('.gaveta-grupos a').filter({ hasText: NOME })).toHaveAttribute('href', `/aviso-do-grupo/${grupoId}`);
  await cartao.click();
  await eva.waitForURL(`/aviso-do-grupo/${grupoId}`);
  await expect(eva.getByRole('heading', { name: 'Este grupo está bloqueado' })).toBeVisible();
  await capturar(eva, '06-aviso-bloqueado');

  for (const r of [`/grupos/${grupoId}`, `/grupos/${grupoId}/mural`, `/grupos/${grupoId}/participantes`]) {
    await eva.goto(r);
    await eva.waitForURL(`/aviso-do-grupo/${grupoId}`);
  }
  expect((await eva.goto(`/grupos/${grupoId}/capa`))?.status()).toBe(404);

  await medida(dono, 'Desbloquear');
  await eva.goto(`/grupos/${grupoId}`);
  await expect(eva).toHaveURL(new RegExp(`/grupos/${grupoId}$`));
});

test('CT-271 e CT-274: a auditoria do grupo mostra as medidas com o motivo e filtra', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto(`/administracao/grupos/${grupoId}`);
  await dono.getByRole('link', { name: 'Ver a auditoria' }).click();
  await dono.waitForURL(`/administracao/grupos/${grupoId}/auditoria`);
  const lista = dono.locator('.lista-auditoria-do-grupo');
  await expect(lista).toContainText('suspendeu o grupo');
  await expect(lista).toContainText('motivo: Teste E2E suspensão');
  await expect(lista).toContainText('bloqueou o grupo');

  await dono.getByLabel('Tipo de ação').selectOption('mural');
  await dono.getByRole('button', { name: 'Filtrar' }).click();
  await expect(lista.getByText('suspendeu o grupo')).toHaveCount(0);
  await dono.getByLabel('Tipo de ação').selectOption('administracao');
  await dono.getByRole('button', { name: 'Filtrar' }).click();
  await expect(lista).toContainText('reativou o grupo');
  expect(dono.url()).toMatch(/\/auditoria$/);
  await capturar(dono, '07-auditoria');

  const [n] = await sql<{ n: number }[]>`
    select count(distinct acao)::int as n from public.auditoria
     where acao in ('admin.grupo.suspender', 'admin.grupo.reativar', 'admin.grupo.bloquear', 'admin.grupo.desbloquear')
       and alvo = ${grupoId}`;
  expect(n!.n).toBeGreaterThanOrEqual(4);
});
