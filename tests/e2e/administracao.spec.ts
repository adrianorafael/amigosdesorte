/**
 * Spec 0003, fatias 1 e 1b e seção 15 (lista de usuários, suspender, bloquear, CT-210,
 * CT-220 e o Fale conosco). Usa os usuários do seed com exemplos: admin@example.com é o dono
 * no ambiente local; carla e bruno são pessoas comuns. O banimento fica em
 * administracao-banir.spec.ts, com uma conta criada só para ele.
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
  await sql`delete from public.notificacoes where usuario_id = ${carlaId} and tipo like 'conta_%'`;
  // O seed marca o dono; um banco semeado antes da fatia 1 não tem a marca.
  await sql`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"papel":"admin","dono":true}'::jsonb where email = 'admin@example.com'`;
});

/** Abre o ⋮ da ficha, escolhe a ação e confirma no diálogo com a categoria (motivo opcional). */
async function aplicar(p: Page, acao: string, tipo: string, motivo = '') {
  await p.getByRole('button', { name: /^Ações para / }).click();
  await p.getByRole('menuitem', { name: acao, exact: true }).click();
  const dialogo = p.getByRole('dialog');
  await dialogo.locator(`#medida-${tipo}-categoria`).selectOption('spam');
  if (motivo) await dialogo.locator(`#medida-${tipo}-motivo`).fill(motivo);
  await dialogo.getByRole('button', { name: acao, exact: true }).click();
  await expect(dialogo).toBeHidden();
}

/** Reativar ou Desbloquear pelo ⋮, sem motivo. */
async function desfazer(p: Page, acao: 'Reativar' | 'Desbloquear') {
  await p.getByRole('button', { name: /^Ações para / }).click();
  await p.getByRole('menuitem', { name: acao, exact: true }).click();
  const dialogo = p.getByRole('dialog');
  await dialogo.getByRole('button', { name: acao, exact: true }).click();
  await expect(dialogo).toBeHidden();
}

test.afterAll(async () => {
  if (carlaId) await sql`delete from public.sancoes where usuario_id = ${carlaId}`;
  if (carlaId) await sql`delete from public.notificacoes where usuario_id = ${carlaId} and tipo like 'conta_%'`;
  await sql`delete from public.atendimentos where texto like 'Teste E2E atendimento%'`;
  await sql.end();
});

test('CT-210: quem não é administrador recebe 404 na administração', async ({ browser }) => {
  const bruno = await entrar(browser, 'bruno@example.com');
  for (const r of ['/administracao', '/administracao/usuarios', '/administracao/atendimentos', '/administracao/auditoria', '/administracao/equipe']) {
    const resposta = await bruno.goto(r);
    expect(resposta?.status(), r).toBe(404);
  }
});

test('Seção 15: lista de usuários com contato, último login, estado e grupos; busca pela pessoa, fora da URL', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto('/administracao/usuarios');
  await expect(dono.getByRole('heading', { name: 'Usuários' })).toBeVisible();
  await expect(dono.locator('.lista-usuarios > li').first()).toBeVisible();

  await dono.getByLabel('Nome, apelido, e-mail ou celular').fill('carla@example');
  await dono.getByRole('button', { name: 'Buscar' }).click();
  const linha = dono.locator('.lista-usuarios > li').filter({ hasText: 'carla@example.com' });
  await expect(linha).toHaveCount(1);
  await expect(linha).toContainText('Ativa');
  await expect(linha).toContainText(/último login/);
  expect(dono.url()).toMatch(/\/administracao\/usuarios$/);

  // Filtro por estado: ninguém banido com esse e-mail.
  await dono.getByLabel('Estado').selectOption('banida');
  await expect(dono.getByText('Ninguém encontrado.')).toBeVisible();
  await dono.getByLabel('Estado').selectOption('');
  await expect(linha).toHaveCount(1);

  await linha.getByRole('link').first().click();
  await dono.waitForURL(`/administracao/usuarios/${carlaId}`);
  await expect(dono.getByText('carla@example.com')).toBeVisible();
  await expect(dono.getByRole('heading', { name: 'Grupos' })).toBeVisible();
  const [a] = await sql<{ lista: number; ficha: number }[]>`
    select count(*) filter (where acao = 'admin.usuario.listar')::int as lista,
           count(*) filter (where acao = 'admin.usuario.consultar' and alvo = ${carlaId})::int as ficha
      from public.auditoria where criado_em > now() - interval '31 minutes'`; // a ficha grava uma consulta a cada 30 minutos
  expect(a!.lista).toBeGreaterThan(0);
  expect(a!.ficha).toBeGreaterThan(0);
  await dono.context().close();
});

test('Seção 15: suspender deixa ver e recusa a escrita no servidor; bloquear mostra só a página do bloqueio; os dois se desfazem', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto(`/administracao/usuarios/${carlaId}`);
  await aplicar(dono, 'Suspender', 'restricao');

  const carla = await entrar(browser, 'carla@example.com');
  await expect(carla.getByText(/^Sua conta está suspensa\./)).toBeVisible();
  await carla.goto('/minha-conta');
  await carla.getByLabel('Nome completo').fill('Carla Suspensa Tentando');
  await carla.getByRole('button', { name: 'Salvar' }).click();
  await expect(carla.locator('form .alerta').filter({ hasText: /Sua conta está suspensa/ })).toBeVisible();
  const [p] = await sql<{ nome_completo: string }[]>`select nome_completo from public.perfis where id = ${carlaId}`;
  expect(p!.nome_completo).not.toBe('Carla Suspensa Tentando');

  await dono.reload();
  await expect(dono.locator('h1 .selo-estado')).toHaveText('Suspensa');
  await desfazer(dono, 'Reativar');
  await dono.reload();
  await expect(dono.locator('h1 .selo-estado')).toHaveText('Ativa');

  await aplicar(dono, 'Bloquear', 'suspensao', 'Teste E2E de bloqueio da conta');
  await carla.goto('/grupos');
  await carla.waitForURL('/conta-bloqueada');
  await expect(carla.getByRole('heading', { name: 'Conta bloqueada' })).toBeVisible();
  await expect(carla.getByRole('link', { name: 'Fale conosco' })).toBeVisible();
  await expect(carla.getByRole('link', { name: 'Baixar meus dados' })).toHaveCount(0);
  await carla.goto('/conta-suspensa');
  await carla.waitForURL('/conta-bloqueada');

  await dono.reload();
  await desfazer(dono, 'Desbloquear');
  await carla.goto('/grupos');
  await expect(carla).toHaveURL(/\/grupos$/);

  // Sempre há aviso: suspensa, reativada, bloqueada e desbloqueada, nessa ordem.
  const avisos = await sql<{ tipo: string }[]>`
    select tipo from public.notificacoes where usuario_id = ${carlaId} and tipo like 'conta_%'
       and criado_em > now() - interval '5 minutes' order by id`;
  expect(avisos.map((a) => a.tipo)).toEqual(['conta_restrita', 'conta_reativada', 'conta_bloqueada', 'conta_desbloqueada']);
  await carla.goto('/avisos');
  await expect(carla.getByText('Sua conta foi desbloqueada. Você já pode usar o site de novo.')).toBeVisible();
  await dono.context().close();
  await carla.context().close();
});

test('CT-220: Equipe só para o dono; medida no dono é recusada', async ({ browser }) => {
  const dono = await entrar(browser, 'admin@example.com');
  const r = await dono.goto('/administracao/equipe');
  expect(r?.status()).toBe(200);
  await expect(dono.getByRole('heading', { name: 'Quem administra' })).toBeVisible();
  const [eu] = await sql<{ id: string }[]>`select id from auth.users where email = 'admin@example.com'`;
  await dono.goto(`/administracao/usuarios/${eu!.id}`);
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
