/**
 * Spec 0003, seção 17 (CT-276 e CT-277): "Ver como organizador". O administrador vê o grupo
 * como quem organiza vê, só para leitura: nenhum formulário, nenhum botão que age, sem chat, e
 * a ação chamada com a sessão dele é recusada no servidor. Usa o grupo "Amigo oculto da firma"
 * do seed com exemplos (Davi organiza, Eva participa) e um post da Eva criado aqui.
 */
import { mkdirSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();
const NOME = 'Amigo oculto da firma';
const TEXTO = 'Post da Eva para a leitura do admin';
const CAPTURAS = process.env.CAPTURAS_E2E;
let grupoId = '';
let adminId = '';
let postId = 0;

const base = () => `/administracao/grupos/${grupoId}/ver-como-organizador`;

async function capturar(p: Page, nome: string) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.screenshot({ path: `${CAPTURAS}/${nome}.png`, fullPage: true });
}

/** Nenhum formulário na página e nenhum botão habilitado no conteúdo, fora o menu do topo. */
async function soLeitura(p: Page) {
  await expect(p.locator('main form')).toHaveCount(0);
  await expect(p.locator('main button:not([disabled])')).toHaveCount(0);
  await expect(p.locator('.balao-chat')).toHaveCount(0);
  await expect(p.locator('.chat-painel-barra')).toHaveCount(0);
  await expect(p.locator('main a[href*="/mensagens"], main a[href*="quem-tirei"], main a[href*="lista-de-desejos"]')).toHaveCount(0);
  await expect(p.locator('main a[href^="/grupos/"]')).toHaveCount(0);
}

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%'`;
  await sql`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"papel":"admin","dono":true}'::jsonb where email = 'admin@example.com'`;
  const [g] = await sql<{ id: string }[]>`select id from public.grupos where nome = ${NOME}`;
  grupoId = g!.id;
  await sql`update public.grupos set bloqueado_em = null, suspenso_em = null where id = ${grupoId}`;
  const [a] = await sql<{ id: string }[]>`select id from auth.users where email = 'admin@example.com'`;
  adminId = a!.id;
  // A janela de 30 minutos vale por grupo e administrador: começa limpa para o teste contar.
  await sql`delete from public.auditoria where usuario_id = ${adminId} and acao = 'admin.ver_como_organizador' and alvo = ${grupoId}`;
  await sql`delete from public.eventos_dos_grupos where grupo_id = ${grupoId} and tipo = 'admin.ver_como_organizador'`;
  const [eva] = await sql<{ id: string }[]>`select id from auth.users where email = 'eva@example.com'`;
  const [r] = await sql<{ id: string }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${eva!.id}, ${TEXTO}) returning id`;
  postId = Number(r!.id);
});

test.afterAll(async () => {
  if (postId) await sql`delete from public.mural_recados where id = ${postId}`;
  await sql.end();
});

test.beforeEach(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%'`;
});

test('CT-276: quem não é administrador recebe 404 em todas as páginas da leitura', async ({ browser }) => {
  const eva = await entrar(browser, 'eva@example.com');
  for (const r of ['', '/turma', '/mural', '/organizar', '/organizar/casais', '/organizar/convite', '/amigos-kids', `/mural/antes-de/${postId}`]) {
    expect((await eva.goto(base() + r))?.status(), r).toBe(404);
  }
});

test('CT-276: o admin vê Início, Turma, Mural e Organizar sem nada que age e sem chat', async ({ browser }) => {
  const [membro] = await sql`select 1 from public.membros where grupo_id = ${grupoId} and usuario_id = ${adminId}`;
  expect(membro, 'o admin não pode ser do grupo neste teste').toBeUndefined();

  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto(`/administracao/grupos/${grupoId}`);
  await dono.getByRole('link', { name: 'Ver como organizador' }).click();
  await dono.waitForURL(base());
  await expect(dono.locator('.faixa-leitura-admin')).toContainText('Você está vendo este grupo como o organizador vê, só para leitura.');
  await expect(dono.locator('.faixa-leitura-admin').getByRole('link', { name: 'Voltar para a administração' })).toHaveAttribute('href', `/administracao/grupos/${grupoId}`);
  await expect(dono.locator('.menu-admin')).toHaveCount(0);
  await expect(dono.getByRole('heading', { name: NOME, level: 1 })).toBeVisible();
  await expect(dono.getByRole('link', { name: 'Minha lista' })).toHaveCount(0);
  await expect(dono.getByRole('link', { name: 'Quem tirei' })).toHaveCount(0);
  await soLeitura(dono);
  await capturar(dono, '01-inicio');

  await dono.getByRole('navigation', { name: 'Páginas do grupo' }).getByRole('link', { name: 'Turma' }).click();
  await dono.waitForURL(`${base()}/turma`);
  const turma = dono.locator('.lista-pessoas');
  await expect(turma).toContainText('Davi');
  await expect(turma).toContainText('Eva');
  await expect(dono.getByRole('link', { name: /^Mandar mensagem para/ })).toHaveCount(0);
  await soLeitura(dono);
  await capturar(dono, '02-turma');

  await dono.getByRole('navigation', { name: 'Páginas do grupo' }).getByRole('link', { name: 'Mural' }).click();
  await dono.waitForURL(`${base()}/mural`);
  const post = dono.getByRole('article', { name: /Post de Eva/ }).filter({ hasText: TEXTO });
  await expect(post).toBeVisible();
  await expect(post.getByRole('button', { name: /^Curtir o post de/ })).toBeDisabled();
  await expect(dono.getByLabel('Escrever no mural')).toHaveCount(0);
  await expect(dono.getByRole('button', { name: 'Publicar' })).toHaveCount(0);
  await expect(dono.getByRole('button', { name: 'Comentar' })).toHaveCount(0);
  await expect(dono.getByRole('button', { name: /^Denunciar/ })).toHaveCount(0);
  await soLeitura(dono);
  await capturar(dono, '03-mural');

  await dono.getByRole('link', { name: 'Organizar o grupo' }).click();
  await dono.waitForURL(`${base()}/organizar`);
  await expect(dono.getByRole('heading', { name: 'Organizar', level: 1 })).toBeVisible();
  await expect(dono.getByRole('button', { name: 'Excluir o grupo' })).toBeDisabled();
  await soLeitura(dono);
  await capturar(dono, '04-organizar');

  for (const [r, nome] of [['/organizar/casais', '05-casais'], ['/organizar/convite', '06-convite']] as const) {
    await dono.goto(base() + r);
    await soLeitura(dono);
    await capturar(dono, nome);
  }
  await expect(dono.locator('main')).not.toContainText(/\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/);
  await expect(dono.locator('main a[href*="/convite/"]')).toHaveCount(0);

  // Uma abertura só na auditoria do grupo e na da administração, mesmo depois de várias páginas.
  const [aud] = await sql<{ n: number }[]>`select count(*)::int as n from public.auditoria where usuario_id = ${adminId} and acao = 'admin.ver_como_organizador' and alvo = ${grupoId}`;
  const [evt] = await sql<{ n: number; detalhes: string }[]>`select count(*)::int as n, coalesce(max(detalhes::text), '') as detalhes from public.eventos_dos_grupos where grupo_id = ${grupoId} and tipo = 'admin.ver_como_organizador' and ator_id = ${adminId}`;
  expect(aud!.n).toBe(1);
  expect(evt!.n).toBe(1);
  expect(evt!.detalhes).toBe('{}');

  await dono.goto(`/administracao/grupos/${grupoId}/auditoria`);
  await expect(dono.locator('.lista-auditoria-do-grupo')).toContainText('viu o grupo como quem organiza vê, só para leitura');
});

test('CT-276: curtir chamado com a sessão do admin é recusado no servidor', async ({ browser }) => {
  // A ação real do botão: a Eva curte e descurte, e a chamada fica guardada para repetir.
  const eva = await entrar(browser, 'eva@example.com');
  await eva.goto(`/grupos/${grupoId}/mural`);
  const coracao = eva.getByRole('article', { name: /Post de Eva/ }).filter({ hasText: TEXTO }).getByRole('button', { name: /^Curtir o post de/ });
  const pedido = eva.waitForRequest((r) => r.method() === 'POST' && Boolean(r.headers()['next-action']));
  await coracao.click();
  const chamada = await pedido;
  await expect(coracao).toHaveAttribute('aria-pressed', 'true');
  await (await chamada.response())?.finished();
  await coracao.click();
  await expect(coracao).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await sql`select 1 from public.mural_curtidas where recado_id = ${postId}`).length).toBe(0);

  const dono = await entrar(browser, 'admin@example.com');
  await dono.goto(`${base()}/mural`);
  const cabecalhos = chamada.headers();
  const resposta = await dono.request.post(chamada.url(), {
    headers: {
      'next-action': cabecalhos['next-action']!,
      'content-type': cabecalhos['content-type'] ?? 'text/plain;charset=UTF-8',
      accept: 'text/x-component',
    },
    data: chamada.postData() ?? '',
  });
  const corpo = await resposta.text();
  expect(corpo).not.toMatch(/"curtido":true/);
  const curtidas = await sql`select 1 from public.mural_curtidas where recado_id = ${postId} and usuario_id = ${adminId}`;
  expect(curtidas).toHaveLength(0);
  const [avisos] = await sql<{ n: number }[]>`select count(*)::int as n from public.notificacoes where grupo_id = ${grupoId} and tipo = 'mural_curtida' and dados->>'de' = ${adminId}`;
  expect(avisos!.n).toBe(0);

  // A página do grupo também não trata o admin como membro.
  expect((await dono.goto(`/grupos/${grupoId}/mural`))?.status()).toBe(404);
});
