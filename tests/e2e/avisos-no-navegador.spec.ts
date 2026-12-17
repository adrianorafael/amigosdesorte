/**
 * Avisos no navegador (CT-090 a CT-093): o convite nunca aparece ao carregar o site, só
 * depois de uma ação com sentido (abrir os avisos ou as mensagens); "Agora não" fica
 * lembrado; a permissão do navegador não é pedida sozinha; Minha conta mostra o estado.
 * Não testa a entrega de verdade (isso depende do serviço de push do navegador).
 */
import { expect, test } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const CONVITE = 'section.convite-avisos';

// O Chromium "headless shell" (o padrão) responde sempre "denied" para notificações;
// o Chromium completo, em modo headless, respeita a permissão do contexto.
test.use({ channel: 'chromium' });

test('CT-090: o convite aparece depois de abrir os avisos, não no carregamento', async ({ browser }) => {
  const p = await entrar(browser, 'eva@example.com');
  await p.evaluate(() => localStorage.removeItem('amigos:avisos-no-navegador:dispensado'));
  await p.reload();
  await p.waitForTimeout(1500);
  await expect(p.locator(CONVITE)).toHaveCount(0);

  await p.goto('/avisos');
  await expect(p.getByRole('heading', { name: 'Avisos no navegador' })).toBeVisible({ timeout: 10_000 });
  await expect(p.getByRole('button', { name: 'Ligar avisos no navegador' })).toBeVisible();
  // Mostrar o convite não pede a permissão: ela continua sem resposta.
  expect(await p.evaluate(() => Notification.permission)).toBe('default');

  await p.getByRole('button', { name: 'Agora não' }).click();
  await expect(p.locator(CONVITE)).toHaveCount(0);
  await p.goto('/mensagens');
  await p.waitForTimeout(1500);
  await expect(p.locator(CONVITE)).toHaveCount(0);
  await p.context().close();
});

test('CT-091: com a permissão já dada, o convite aparece ao abrir as mensagens', async ({ browser }) => {
  const p = await entrar(browser, 'eva@example.com');
  await p.context().grantPermissions(['notifications']);
  await p.evaluate(() => localStorage.removeItem('amigos:avisos-no-navegador:dispensado'));
  await p.goto('/grupos');
  await p.waitForTimeout(1500);
  await expect(p.locator(CONVITE)).toHaveCount(0);
  await p.goto('/mensagens');
  await expect(p.getByRole('button', { name: 'Ligar avisos no navegador' })).toBeVisible({ timeout: 10_000 });
  await p.context().close();
});

test('CT-090: o convite aparece logo depois de entrar num grupo', async ({ browser }) => {
  const sql = conectar();
  const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codigo = Array.from({ length: 8 }, () => ALFABETO[Math.floor(Math.random() * 32)]).join('');
  const [ana] = await sql<{ id: string }[]>`select p.id from public.perfis p join auth.users u on u.id = p.id where u.email = 'ana@example.com'`;
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Teste E2E Avisos no navegador', 'aberto', 1) returning id`;
  const grupoId = g!.id;
  try {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupoId}, ${ana!.id}, 'organizador')`;
    await sql`insert into public.convites (grupo_id, codigo, criado_por) values (${grupoId}, ${codigo}, ${ana!.id})`;
    const p = await entrar(browser, 'eva@example.com');
    await p.context().grantPermissions(['notifications']);
    await p.evaluate(() => localStorage.removeItem('amigos:avisos-no-navegador:dispensado'));
    await p.goto(`/convite/${codigo}`);
    await p.getByRole('button', { name: /Entrar no grupo/ }).click();
    await p.waitForURL(`/grupos/${grupoId}`);
    await expect(p.getByRole('button', { name: 'Ligar avisos no navegador' })).toBeVisible({ timeout: 10_000 });
    // O cookie do momento vale uma vez: depois do convite, ele já foi apagado.
    await p.getByRole('button', { name: 'Agora não' }).click();
    expect(await p.evaluate(() => document.cookie)).not.toContain('convidar_avisos');
    await p.context().close();
  } finally {
    await sql`delete from public.grupos where id = ${grupoId}`;
    await sql.end();
  }
});

test('CT-092: Minha conta mostra os avisos deste aparelho com interruptor', async ({ browser }) => {
  const p = await entrar(browser, 'eva@example.com');
  await p.context().grantPermissions(['notifications']);
  await p.goto('/minha-conta');
  await expect(p.getByRole('heading', { name: 'Avisos no navegador' })).toBeVisible();
  const interruptor = p.getByRole('switch', { name: 'Avisos neste aparelho' });
  await expect(interruptor).toBeVisible({ timeout: 10_000 });
  await expect(interruptor).toHaveAttribute('aria-checked', 'false');
  await expect(p.getByText('Desligado neste aparelho.')).toBeVisible();
  await p.context().close();
});

test('CT-093: o service worker e o manifesto são servidos', async ({ request }) => {
  const sw = await request.get('/sw.js');
  expect(sw.status()).toBe(200);
  expect(sw.headers()['cache-control']).toContain('no-cache');
  expect(await sw.text()).toContain('notificationclick');
  const manifesto = await request.get('/manifest.webmanifest');
  expect(manifesto.status()).toBe(200);
  expect((await manifesto.json()).display).toBe('standalone');
});
