/**
 * CT-001 a CT-040 resumidos num fluxo: criar, convidar, entrar pelo link sem estar logado,
 * sortear, abrir a porta, conversar anonimamente, e conferir que nada vaza.
 */
import { test, expect } from '@playwright/test';
import { entrar, sql } from './ajuda';

const TURMA = { bruno: 'Bruno', carla: 'Carla', davi: 'Davi' } as const;
let grupoId = '';

// O login de teste tem limite por IP; rodadas seguidas da suíte esbarram nele.
test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'criar-grupo:%' or chave like 'sorteio:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E %' or nome like 'Descartável %'`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  await sql.end();
});

test('fluxo completo do amigo secreto', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', `Teste E2E ${Date.now() % 100000}`);
  await ana.fill('#limite', '5');
  await ana.click('button[type=submit]');
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = ana.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;
  const codigo = c!.codigo;
  expect(codigo).toMatch(/^[A-Z2-9]{8}$/);

  // Convite público mostra só nome, capa, descrição e número de participantes.
  const anonimo = await (await browser.newContext()).newPage();
  await anonimo.goto(`/convite/${codigo.slice(0, 4).toLowerCase()}-${codigo.slice(4)}`);
  await expect(anonimo).toHaveURL(new RegExp(`/convite/${codigo}$`));
  await expect(anonimo.locator('main')).not.toContainText('Ana Prado');

  for (const quem of Object.keys(TURMA)) {
    const p = await entrar(browser, `${quem}@example.com`);
    await p.goto(`/convite/${codigo}`);
    await p.getByRole('button', { name: /Entrar no grupo/ }).click();
    await p.waitForURL(`/grupos/${grupoId}`);
    await p.context().close();
  }
  const [g] = await sql<{ total_membros: number }[]>`select total_membros from public.grupos where id = ${grupoId}`;
  expect(g!.total_membros).toBe(4);

  // Quem está fora do grupo não abre a página dele.
  const eva = await entrar(browser, 'eva@example.com');
  const resposta = await eva.goto(`/grupos/${grupoId}`);
  expect(resposta?.status()).toBe(404);

  // Sorteio.
  await ana.reload();
  await ana.getByRole('button', { name: /Fazer o sorteio agora/ }).click();
  await ana.getByRole('button', { name: /Sortear agora para/ }).click();
  await expect(ana.locator('.sucesso')).toContainText('Sorteio número 1');

  // Bruno abre a porta: o nome não vem no HTML antes do toque.
  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto(`/grupos/${grupoId}/minha-porta`);
  const antes = await bruno.content();
  for (const nome of ['Carla', 'Davi', 'Ana Prado']) expect(antes).not.toContain(nome);
  await bruno.locator('button.leaf').click();
  const tirado = (await bruno.locator('.inside .nm').textContent())!.trim();
  expect(['Ana', 'Carla', 'Davi']).toContain(tirado);

  // Mensagem anônima: chega como "Seu amigo secreto", sem o nome de quem escreveu.
  await bruno.goto(`/grupos/${grupoId}/mensagens/para-quem-tirei`);
  await bruno.fill('#mensagem', 'Qual o seu tamanho de camiseta?');
  await bruno.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(bruno.locator('.msg')).toContainText('camiseta');
  const email = tirado === 'Ana' ? 'ana' : tirado.toLowerCase();
  const destino = tirado === 'Ana' ? ana : await entrar(browser, `${email}@example.com`);
  await destino.goto(`/grupos/${grupoId}/mensagens/de-quem-me-tirou`);
  await expect(destino.locator('.msg')).toContainText('camiseta');
  expect(await destino.locator('main').innerText()).not.toContain('Bruno');

  // A organizadora não vê quem tirou quem.
  await ana.goto(`/grupos/${grupoId}/participantes`);
  const lista = await ana.locator('main').innerText();
  expect(lista).not.toMatch(/tirou|→/i);
});

test('código inexistente e formato inválido dão o mesmo 404', async ({ page }) => {
  const a = await page.goto('/convite/ABCD2345');
  const textoA = await page.locator('main').innerText();
  const b = await page.goto('/convite/xx');
  const textoB = await page.locator('main').innerText();
  expect(a?.status()).toBe(404);
  expect(b?.status()).toBe(404);
  expect(textoA).toBe(textoB);
});

test('organizadora exclui o grupo digitando o nome', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  const nome = `Descartável ${Date.now() % 100000}`;
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', nome);
  await ana.click('button[type=submit]');
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  const id = ana.url().split('/').pop()!;
  await ana.getByRole('button', { name: 'Excluir o grupo' }).click();
  const confirmar = ana.getByRole('button', { name: 'Excluir para sempre' });
  await expect(confirmar).toBeDisabled();
  await ana.getByLabel(`Digite ${nome} para confirmar`).fill(nome);
  await confirmar.click();
  await ana.waitForURL(/\/grupos$/);
  const [g] = await sql`select 1 from public.grupos where id = ${id}`;
  expect(g).toBeUndefined();
});

test('área logada exige login', async ({ page }) => {
  await page.goto('/grupos');
  await expect(page).toHaveURL(/\/entrar$/);
});
