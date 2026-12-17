/**
 * Páginas públicas de texto (Ajuda, Como funciona, Fale conosco e as outras): quem está logado
 * vê o cabeçalho da área logada, e quem não está vê "Entrar".
 */
import { test, expect } from '@playwright/test';
import { entrar } from './ajuda';

const PAGINAS = ['/ajuda', '/como-funciona', '/fale-conosco', '/amigo-oculto', '/termos-de-uso', '/politica-de-privacidade'];

test('logado, as páginas públicas mostram o cabeçalho da área logada', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  for (const p of PAGINAS) {
    await ana.goto(p);
    const topo = ana.locator('header').first();
    await expect(topo.getByRole('link', { name: 'Entrar', exact: true }), p).toHaveCount(0);
    await expect(ana.locator('.menu-conta'), p).toHaveCount(1);
  }
  await ana.context().close();
});

test('sem login, as páginas públicas mostram Entrar', async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  for (const caminho of PAGINAS) {
    await p.goto(caminho);
    await expect(p.locator('header').first().getByRole('link', { name: 'Entrar', exact: true }), caminho).toBeVisible();
  }
  await ctx.close();
});
