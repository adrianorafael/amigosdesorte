/**
 * Spec 0003, fatias 1 e 1b (CT-210 a CT-213, CT-220 e o Fale conosco). Usa os usuários do
 * seed com exemplos: admin@example.com é o dono no ambiente local; carla e bruno são
 * pessoas comuns.
 */
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();
let carlaId = '';

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'admin:%' or chave like 'atendimento%'`;
  const [c] = await sql<{ id: string }[]>`select id from auth.users where email = 'carla@example.com'`;
  carlaId = c!.id;
  await sql`delete from public.sancoes where usuario_id = ${carlaId}`;
  // O seed marca o dono; um banco semeado antes da fatia 1 não tem a marca.
  await sql`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"papel":"admin","dono":true}'::jsonb where email = 'admin@example.com'`;
});

/** Abre o ⋮ da ficha, escolhe a medida e confirma no diálogo com categoria e motivo. */
async function aplicar(p: Page, medida: string, tipo: string, motivo: string) {
  await p.getByRole('button', { name: /^Medidas para / }).click();
  await p.getByRole('menuitem', { name: medida }).click();
  const dialogo = p.getByRole('dialog');
  await dialogo.locator(`#medida-${tipo}-categoria`).selectOption('spam');
  await dialogo.locator(`#medida-${tipo}-motivo`).fill(motivo);
  await dialogo.getByRole('button', { name: medida }).click();
  await expect(dialogo).toBeHidden();
}

test.afterAll(async () => {
  if (carlaId) await sql`delete from public.sancoes where usuario_id = ${carlaId}`;
  await sql`delete from public.atendimentos where texto like 'Teste E2E atendimento%'`;
  await sql.end();
});

async function consultar(p: Page, consulta: string) {
  await p.goto('/administracao/usuarios');
  await p.fill('#consulta', consulta);
  await p.getByLabel('Suporte').check();
  await p.getByRole('button', { name: 'Abrir a ficha' }).click();
}

test('CT-210: quem não é administrador recebe 404 na administração', async ({ browser }) => {
  const bruno = await entrar(browser, 'bruno@example.com');
  for (const r of ['/administracao', '/administracao/usuarios', '/administracao/atendimentos', '/administracao/auditoria', '/administracao/equipe']) {
    const resposta = await bruno.goto(r);
    expect(resposta?.status(), r).toBe(404);
  }
});

test('CT-211: consulta por e-mail exato, fora da URL, com auditoria; nome não acha ninguém', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await consultar(dono, 'Carla');
  await expect(dono.getByText('Digite o e-mail exato ou o id da conta. Não buscamos por nome.')).toBeVisible();
  await consultar(dono, 'carla@example.com');
  await dono.waitForURL(`/administracao/usuarios/${carlaId}`);
  expect(dono.url()).not.toContain('@');
  await expect(dono.getByText('carla@example.com')).toBeVisible();
  const [a] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.auditoria where acao = 'admin.usuario.consultar' and alvo = ${carlaId} and criado_em > now() - interval '1 minute'`;
  expect(a!.n).toBeGreaterThan(0);
});

test('CT-212 e CT-213: restringir mostra a faixa; suspender leva a /conta-suspensa; desfazer devolve', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await consultar(dono, 'carla@example.com');
  await dono.waitForURL(`/administracao/usuarios/${carlaId}`);
  await aplicar(dono, 'Restringir', 'restricao', 'Teste E2E de restrição da conta');

  const carla = await entrar(browser, 'carla@example.com');
  await expect(carla.getByText(/Sua conta está com o envio pausado até/)).toBeVisible();

  await dono.reload();
  await expect(dono.getByText('Restrição', { exact: true })).toBeVisible();
  await aplicar(dono, 'Suspender', 'suspensao', 'Teste E2E de suspensão da conta');

  await carla.goto('/grupos');
  await carla.waitForURL('/conta-suspensa');
  await expect(carla.getByText(/Sua conta está suspensa até/)).toBeVisible();
  await expect(carla.getByRole('link', { name: 'Baixar meus dados' })).toBeVisible();

  // Desfazer pelo ⋮ de cada medida valendo, com motivo.
  await dono.reload();
  for (let i = 0; i < 2; i++) {
    await dono.getByRole('button', { name: /^Opções da / }).first().click();
    await dono.getByRole('menuitem', { name: 'Desfazer a medida' }).click();
    const dialogo = dono.getByRole('dialog');
    await dialogo.getByLabel('Motivo para desfazer').fill('Teste E2E: desfazer a medida');
    await dialogo.getByRole('button', { name: 'Desfazer' }).click();
    await expect(dialogo).toBeHidden();
    await dono.reload();
  }
  await expect(dono.getByRole('button', { name: /^Opções da / })).toHaveCount(0);
  await carla.goto('/grupos');
  await expect(carla).toHaveURL(/\/grupos$/);
});

test('CT-220: Equipe só para o dono; medida no dono é recusada', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  const r = await dono.goto('/administracao/equipe');
  expect(r?.status()).toBe(200);
  await expect(dono.getByRole('heading', { name: 'Quem administra' })).toBeVisible();
  const [eu] = await sql<{ id: string }[]>`select id from auth.users where email = 'admin@example.com'`;
  await consultar(dono, eu!.id);
  await dono.waitForURL(`/administracao/usuarios/${eu!.id}`);
  await expect(dono.getByText('Esta é a sua conta: você não aplica medida nela.')).toBeVisible();
});

test('Fale conosco: sem login só conta e LGPD; logado recebe protocolo e vê o atendimento na administração', async ({ browser, page }) => {
  await page.goto('/fale-conosco');
  await expect(page.getByLabel('Problema na minha conta')).toBeVisible();
  await expect(page.getByLabel('Sugestão ou outro assunto')).toHaveCount(0);

  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto('/fale-conosco');
  await bruno.getByLabel('Meus dados (LGPD)').check();
  await bruno.getByLabel('Saber quais dados vocês têm sobre mim').check();
  await bruno.fill('#fc-texto', 'Teste E2E atendimento: quero saber meus dados.');
  await bruno.getByRole('button', { name: 'Enviar' }).click();
  await expect(bruno.getByText(/Atendimento nº \d+/)).toBeVisible();

  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto('/administracao/atendimentos/lgpd/abertos');
  await expect(dono.getByText('Teste E2E atendimento: quero saber meus dados.')).toBeVisible();
  await expect(dono.getByText(/Prazo da LGPD/)).toBeVisible();
  const antigo = await dono.goto('/administracao/denuncias');
  expect(antigo?.url()).toContain('/administracao/atendimentos/denuncias/abertos');
});
