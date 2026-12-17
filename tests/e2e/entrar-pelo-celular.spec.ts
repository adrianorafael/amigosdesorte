/**
 * Entrar pelo celular (spec 0004). Números fictícios, gerados por execução. O grupo é
 * montado direto no banco local para o teste ir ao que importa.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

// Conexão própria: o arquivo não pode encerrar a `sql` compartilhada de ./ajuda.
const sql = conectar();

const sufixo = String(Date.now()).slice(-4);
/** `DD9XXXXXXXX`: DDD, 9, 4 dígitos do meio e o sufixo da execução. */
const numero = (ddd: string, meio: string) => `${ddd}9${meio}${sufixo}`;
const formatar = (n: string) => `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
let grupoId = '';


async function idDe(email: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  return u!.id;
}

async function novoGrupo(nome: string, opcaoLigada: boolean): Promise<{ id: string; codigo: string }> {
  const ana = await idDe('ana@example.com');
  const carla = await idDe('carla@example.com');
  const [g] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite, entrar_pelo_celular) values (${nome}, 2, 10, ${opcaoLigada}) returning id`;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${g!.id}, ${ana}, 'organizador'), (${g!.id}, ${carla}, 'participante')`;
  const cod = ('CEL' + Math.random().toString(36).slice(2).toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '') + 'ABCDEFGH').slice(0, 8);
  await sql`insert into public.convites (grupo_id, codigo) values (${g!.id}, ${cod})`;
  return { id: g!.id, codigo: cod };
}

async function semLogin(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw new Error(`Erro de JavaScript: ${e.message}`); });
  return p;
}

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'celular%' or chave like 'convite:%'`;
  await sql`delete from public.grupos where nome like 'Celular E2E %'`;
  const g = await novoGrupo(`Celular E2E ${sufixo}`, false);
  grupoId = g.id;

});

test.afterAll(async () => {
  await sql`delete from public.grupos where nome like 'Celular E2E %'`;
  await sql.end();
});

test.describe.configure({ mode: 'serial' });

test('CT-222: quem organiza liga a opção e cola 3 números, um inválido', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/organizacao`);
  await ana.getByRole('link', { name: /Entrar pelo celular/ }).click();
  await ana.waitForURL(`/grupos/${grupoId}/organizacao/celulares`);
  await expect(ana.getByText('Nenhum número ainda.')).toBeVisible();

  const chave = ana.getByRole('switch', { name: 'Entrar pelo celular' });
  await expect(chave).toHaveAttribute('aria-checked', 'false');
  await chave.click();
  await expect(chave).toHaveAttribute('aria-checked', 'true');

  const a = numero('11', '0000');
  const b = numero('21', '0000');
  await ana.getByLabel('Celulares').fill(`${formatar(a)}\n${b}\n20900001234`);
  await ana.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(ana.getByRole('status').filter({ hasText: '2 números entraram na lista.' })).toBeVisible();
  await expect(ana.getByRole('status').filter({ hasText: 'Esse DDD não existe.' })).toBeVisible();
  await expect(ana.getByLabel('Celulares')).toHaveValue('20900001234');
  const lista = ana.locator('.lista-celulares');
  await expect(lista.locator('li')).toHaveCount(2);
  await expect(lista).toContainText(formatar(a));
  await expect(lista).toContainText('Ainda não entrou');

  // Repetido é ignorado com o aviso (RN-232).
  await ana.getByLabel('Celulares').fill(b);
  await ana.getByRole('button', { name: 'Adicionar à lista' }).click();
  await expect(ana.getByRole('status').filter({ hasText: 'Esse número já está na lista.' })).toBeVisible();
  await expect(lista.locator('li')).toHaveCount(2);

  // Remover pelo ⋮, com confirmação.
  await ana.getByRole('button', { name: `Opções para ${formatar(b)}` }).click();
  await ana.getByRole('menuitem', { name: 'Remover da lista' }).click();
  await ana.locator('dialog[open]').getByRole('button', { name: 'Remover' }).click();
  await expect(lista.locator('li')).toHaveCount(1);
  await ana.context().close();
});

test('CT-SEC-209: participante não abre a lista de números', async ({ browser }) => {
  const carla = await entrar(browser, 'carla@example.com');
  const r = await carla.goto(`/grupos/${grupoId}/organizacao/celulares`);
  expect(r?.status()).toBe(404);
  expect(await carla.locator('body').innerText()).not.toContain(sufixo);
  await carla.context().close();
});

test('CT-223: sem a opção ligada, o convite não mostra a entrada pelo celular', async ({ browser }) => {
  const g = await novoGrupo(`Celular E2E desligado ${sufixo}`, false);
  const p = await semLogin(browser);
  await p.goto(`/convite/${g.codigo}`);
  await expect(p.getByRole('button', { name: /Entrar no grupo/ })).toBeVisible();
  await expect(p.getByText('Entrar com o celular')).toHaveCount(0);
  expect((await p.goto(`/convite/${g.codigo}/celular`))?.status()).toBe(404);
  for (const caminho of ['/', '/entrar']) {
    await p.goto(caminho);
    await expect(p.getByText('Entrar com o celular')).toHaveCount(0);
  }
  await p.context().close();
});

