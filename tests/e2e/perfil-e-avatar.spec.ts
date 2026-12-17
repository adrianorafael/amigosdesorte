/**
 * Perfil na turma e avatar (spec 0005). O grupo é montado direto no banco local, com a Ana
 * (organiza), a Carla e o Bruno do seed, e apagado no fim. Nada aqui mexe em grupo de outro
 * teste.
 */
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

// Conexão própria: o arquivo não pode encerrar a `sql` compartilhada de ./ajuda.
const sql = conectar();

const sufixo = String(Date.now()).slice(-6);
const NOME_DO_GRUPO = `Perfil E2E ${sufixo}`;
let grupoId = '';
const ids: Record<'ana' | 'carla' | 'bruno' | 'eva', string> = { ana: '', carla: '', bruno: '', eva: '' };
let outroGrupoId = '';

async function idDe(email: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  return u!.id;
}

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'convite:%'`;
  await sql`delete from public.grupos where nome like 'Perfil E2E %'`;
  for (const n of ['ana', 'carla', 'bruno', 'eva'] as const) ids[n] = await idDe(`${n}@example.com`);
  const [g] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite) values (${NOME_DO_GRUPO}, 3, 10) returning id`;
  grupoId = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupoId}, ${ids.ana}, 'organizador'), (${grupoId}, ${ids.carla}, 'participante'), (${grupoId}, ${ids.bruno}, 'participante')`;
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.carla}, 'Eu levo o panetone')`;
  await sql`insert into public.desejos (grupo_id, usuario_id, titulo, ordem) values
    (${grupoId}, ${ids.carla}, 'Livro de receitas', 1), (${grupoId}, ${ids.carla}, 'Meia colorida', 2)`;
  // A Eva fica num outro grupo, sem a Ana: o id dela é válido, mas não é desta turma.
  const [o] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite) values (${NOME_DO_GRUPO + ' outro'}, 1, 10) returning id`;
  outroGrupoId = o!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${outroGrupoId}, ${ids.eva}, 'organizador')`;
});

// O login de teste tem limite por e-mail; o arquivo entra muitas vezes seguidas.
test.beforeEach(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%'`;
});

test.afterAll(async () => {
  await sql`delete from public.grupos where nome like 'Perfil E2E %'`;
  await sql.end();
});

test.describe.configure({ mode: 'serial' });

/** As iniciais que a página mostra para cada pessoa, pelo nome completo do seed. */
async function iniciaisDe(n: 'ana' | 'carla' | 'bruno'): Promise<string> {
  const [p] = await sql<{ nome_completo: string }[]>`select nome_completo from public.perfis where id = ${ids[n]}`;
  return p!.nome_completo.split(/\s+/).filter((x) => !['da', 'de', 'do', 'das', 'dos', 'e'].includes(x.toLowerCase())).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');
}

test('RF-256: as iniciais aparecem em Turma, no menu da conta, no mural e no chat', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  const [daAna, daCarla] = [await iniciaisDe('ana'), await iniciaisDe('carla')];

  await ana.goto(`/grupos/${grupoId}/participantes`);
  const carla = ana.locator('.lista-pessoas li').filter({ hasText: 'Carla' });
  await expect(carla.locator('.avatar-pessoa')).toHaveText(daCarla);
  await expect(carla.locator('.avatar-pessoa')).toHaveAttribute('aria-hidden', 'true');
  await expect(ana.locator('.menu-conta summary .avatar-pessoa')).toHaveText(daAna);

  await ana.goto(`/grupos/${grupoId}/mural`);
  await expect(ana.locator('.recado').filter({ hasText: 'Eu levo o panetone' }).locator('.avatar-pessoa')).toHaveText(daCarla);

  await ana.goto('/mensagens/nova');
  const secao = ana.locator('section').filter({ has: ana.getByRole('heading', { name: NOME_DO_GRUPO }) });
  await expect(secao.getByRole('link', { name: /Carla/ }).locator('.avatar-pessoa')).toHaveText(daCarla);
  await ana.context().close();
});

const perfil = (pessoa: string) => `/grupos/${grupoId}/participantes/${pessoa}`;
let formaSemSorteio = '';

/**
 * O HTML do perfil como o servidor entrega, do miolo da página até o primeiro script, com os
 * ids gerados pelo React trocados por um marcador: a comparação olha a forma da página.
 */
async function formaDoPerfil(p: Page, pessoa: string): Promise<string> {
  const html = (await (await p.goto(perfil(pessoa)))!.text());
  const inicio = html.indexOf('secoes perfil');
  expect(inicio).toBeGreaterThan(0);
  const forma = html.slice(inicio, html.indexOf('<script', inicio)).replace(/_r_[0-9a-z]+_/gi, 'ID');
  // O trecho cobre o perfil inteiro: do avatar às ações.
  expect(forma).toContain('avatar-pessoa');
  expect(forma).toContain('Denunciar');
  return forma;
}

test('CT-235: membro abre o perfil de outro, sem a lista', async ({ browser }) => {
  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto(`/grupos/${grupoId}/participantes`);
  await bruno.getByRole('link', { name: 'Carla', exact: true }).click();
  await bruno.waitForURL(perfil(ids.carla));
  await expect(bruno.getByRole('heading', { level: 1, name: 'Carla' })).toBeVisible();
  const corpo = bruno.locator('.perfil');
  await expect(corpo.locator('.avatar-pessoa')).toHaveText(await iniciaisDe('carla'));
  await expect(corpo).toContainText('Lista pronta, com 2 desejos');
  await expect(corpo).not.toContainText('Livro de receitas');
  await expect(corpo.getByRole('link', { name: 'Mandar mensagem' })).toHaveAttribute('href', `/grupos/${grupoId}/mensagens/com/${ids.carla}`);
  await expect(corpo.getByRole('button', { name: 'Denunciar o apelido Carla' })).toBeVisible();
  formaSemSorteio = await formaDoPerfil(bruno, ids.carla);
  await bruno.context().close();
});

test('CT-SEC-214 e CT-236: com o sorteio, o perfil é igual para quem não tirou; quem tirou vê a lista só depois da porta', async ({ browser }) => {
  // Ana tira Carla, Carla tira Bruno, Bruno tira Ana.
  const [s] = await sql<{ id: string }[]>`insert into public.sorteios (grupo_id, numero, feito_por) values (${grupoId}, 1, ${ids.ana}) returning id`;
  await sql`insert into public.atribuicoes (sorteio_id, grupo_id, quem_tira_id, quem_recebe_id) values
    (${s!.id}, ${grupoId}, ${ids.ana}, ${ids.carla}), (${s!.id}, ${grupoId}, ${ids.carla}, ${ids.bruno}), (${s!.id}, ${grupoId}, ${ids.bruno}, ${ids.ana})`;
  await sql`update public.grupos set status = 'sorteado' where id = ${grupoId}`;

  const bruno = await entrar(browser, 'bruno@example.com');
  expect(await formaDoPerfil(bruno, ids.carla)).toBe(formaSemSorteio);
  await bruno.context().close();

  const ana = await entrar(browser, 'ana@example.com');
  // Antes de abrir a porta, quem tirou recebe o mesmo que todo mundo.
  expect(await formaDoPerfil(ana, ids.carla)).toBe(formaSemSorteio);

  await ana.goto(`/grupos/${grupoId}/minha-porta`);
  await ana.getByRole('button', { name: /Abrir a porta/ }).click();
  await ana.locator('.inside').getByRole('link', { name: 'Carla' }).click();
  await ana.waitForURL(perfil(ids.carla));
  const corpo = ana.locator('.perfil');
  await expect(corpo.getByRole('heading', { name: 'A lista de Carla' })).toBeVisible();
  await expect(corpo).toContainText('Livro de receitas');
  await expect(corpo).toContainText('Meia colorida');
  await ana.context().close();
});

test('CT-237: o próprio perfil mostra a própria lista e "Editar a minha lista"', async ({ browser }) => {
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(perfil(ids.carla));
  const corpo = carla.locator('.perfil');
  await expect(corpo).toContainText('(você)');
  await expect(corpo.getByRole('heading', { name: 'A sua lista' })).toBeVisible();
  await expect(corpo).toContainText('Livro de receitas');
  await expect(corpo.getByRole('link', { name: 'Editar a minha lista' })).toHaveAttribute('href', `/grupos/${grupoId}/lista-de-desejos`);
  await expect(corpo.getByRole('link', { name: 'Mandar mensagem' })).toHaveCount(0);
  await expect(corpo.getByRole('button', { name: /Denunciar/ })).toHaveCount(0);
  // A Carla tirou o Bruno, mas ainda não abriu a porta: o perfil dele não mostra a lista.
  await carla.goto(perfil(ids.bruno));
  await expect(carla.locator('.perfil')).not.toContainText('A lista de');
  await carla.context().close();
});

test('CT-SEC-213: quem não é do grupo recebe 404, e pessoa de outro grupo também', async ({ browser }) => {
  const eva = await entrar(browser, 'eva@example.com');
  expect((await eva.goto(perfil(ids.carla)))?.status()).toBe(404);
  expect(await eva.locator('body').innerText()).not.toContain('Carla');
  await eva.context().close();

  const ana = await entrar(browser, 'ana@example.com');
  expect((await ana.goto(perfil(ids.eva)))?.status()).toBe(404);
  expect((await ana.goto(perfil('8f3c1a52-1d2e-4c55-9a7b-0c1d2e3f4a5b')))?.status()).toBe(404);
  expect((await ana.goto(perfil('nao-e-id')))?.status()).toBe(404);
  // RN-254: quem sai do grupo perde o perfil nele.
  await sql`delete from public.membros where grupo_id = ${outroGrupoId} and usuario_id = ${ids.eva}`;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupoId}, ${ids.eva}, 'participante')`;
  expect((await ana.goto(perfil(ids.eva)))?.status()).toBe(200);
  await sql`delete from public.membros where grupo_id = ${grupoId} and usuario_id = ${ids.eva}`;
  expect((await ana.goto(perfil(ids.eva)))?.status()).toBe(404);
  await ana.context().close();
});
