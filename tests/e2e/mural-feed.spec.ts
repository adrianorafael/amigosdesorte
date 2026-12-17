/**
 * Mural como feed e escolha dos avisos (spec 0006). O grupo é montado direto no banco local,
 * com a Ana (organiza), a Carla e o Bruno do seed, e apagado no fim, com as escolhas de avisos
 * que este arquivo gravou. Nada aqui mexe em grupo de outro teste.
 */
import { test, expect } from '@playwright/test';
import { conectar, entrar } from './ajuda';

// Conexão própria: o arquivo não pode encerrar a `sql` compartilhada de ./ajuda.
const sql = conectar();

const sufixo = String(Date.now()).slice(-6);
const NOME_DO_GRUPO = `Mural E2E ${sufixo}`;
let grupoId = '';
const ids: Record<'ana' | 'carla' | 'bruno', string> = { ana: '', carla: '', bruno: '' };

async function idDe(email: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  return u!.id;
}

async function avisos(quem: 'ana' | 'carla' | 'bruno', tipo: string): Promise<number> {
  const [n] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.notificacoes where usuario_id = ${ids[quem]} and grupo_id = ${grupoId} and tipo = ${tipo}`;
  return n!.n;
}

async function limparLimites() {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'preferencia-aviso:%'
    or chave like 'post:%' or chave like 'comentario:%' or chave like 'curtida:%'`;
}

test.beforeAll(async () => {
  await limparLimites();
  await sql`delete from public.grupos where nome like 'Mural E2E %'`;
  for (const n of ['ana', 'carla', 'bruno'] as const) ids[n] = await idDe(`${n}@example.com`);
  await sql`delete from public.preferencias_avisos where usuario_id in (${ids.ana}, ${ids.carla}, ${ids.bruno})`;
  const [g] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite) values (${NOME_DO_GRUPO}, 3, 10) returning id`;
  grupoId = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupoId}, ${ids.ana}, 'organizador'), (${grupoId}, ${ids.carla}, 'participante'), (${grupoId}, ${ids.bruno}, 'participante')`;
});

test.beforeEach(limparLimites);

test.afterAll(async () => {
  await sql`delete from public.grupos where nome like 'Mural E2E %'`;
  await sql`delete from public.preferencias_avisos where usuario_id in (${ids.ana}, ${ids.carla}, ${ids.bruno})`;
  await sql.end();
});

test.describe.configure({ mode: 'serial' });

test('RF-272: "O que avisar" salva cada caixa na hora, e "No site" desligado não grava o aviso', async ({ browser }) => {
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto('/minha-conta');
  await carla.getByRole('link', { name: 'Escolher o que avisar' }).click();
  await carla.waitForURL(/\/minha-conta\/avisos$/);
  await expect(carla.getByRole('heading', { name: 'O que avisar' })).toBeVisible();
  // Padrões da seção 3: curtidas no navegador desligado, o resto ligado.
  await expect(carla.getByRole('checkbox', { name: 'Curtidas nos meus posts: no navegador' })).not.toBeChecked();
  await expect(carla.getByRole('checkbox', { name: 'Curtidas nos meus posts: no site' })).toBeChecked();
  const kidsNoSite = carla.getByRole('checkbox', { name: 'Amigos Kids: no site' });
  await expect(kidsNoSite).toBeChecked();
  await kidsNoSite.uncheck();
  await expect(carla.locator('.caixas-avisos-estado')).toHaveText('Salvo.');
  await expect(carla.locator('main')).toContainText('Sempre avisamos quando tiram você de um grupo');
  await carla.reload();
  await expect(carla.getByRole('checkbox', { name: 'Amigos Kids: no site' })).not.toBeChecked();
  // A outra caixa da linha não mudou.
  await expect(carla.getByRole('checkbox', { name: 'Amigos Kids: no navegador' })).toBeChecked();

  // A Ana liga o Amigos Kids: o Bruno recebe o aviso; a Carla, com "No site" desligado, não.
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}`);
  await ana.locator('.cartao-kids').getByRole('button', { name: 'Ativar Amigos Kids', exact: true }).click();
  await expect(ana.locator('.cartao-kids').getByRole('link', { name: 'Cadastrar as crianças da casa' })).toBeVisible();
  expect(await avisos('bruno', 'kids_ligado')).toBe(1);
  expect(await avisos('carla', 'kids_ligado')).toBe(0);
  // Os dados do aviso ficam como objeto, não como texto.
  const [d] = await sql<{ grupo: string | null }[]>`
    select dados->>'grupo' as grupo from public.notificacoes where usuario_id = ${ids.bruno} and grupo_id = ${grupoId} and tipo = 'kids_ligado'`;
  expect(d!.grupo).toBe(NOME_DO_GRUPO);

  // O balão do sino e a página de avisos levam a "O que avisar".
  await carla.goto('/avisos');
  await expect(carla.getByRole('link', { name: 'Escolher o que avisar' })).toHaveAttribute('href', '/minha-conta/avisos');
});

test('CT-241 e CT-243: post com negrito, itálico, emoji e quebra de linha; HTML vira texto; os outros são avisados', async ({ browser }) => {
  // A Carla volta o Amigos Kids "No site" e desliga "No navegador" de posts novos: o aviso continua no sino.
  await sql`delete from public.preferencias_avisos where usuario_id = ${ids.carla}`;
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/mural`);
  await expect(ana.locator('.feed-vazio')).toHaveText('Ninguém postou ainda. Combine o lugar e a hora por aqui.');
  const campo = ana.getByLabel('Escrever no mural');
  await campo.fill('Troca no sábado');
  // B envolve o trecho selecionado.
  await campo.evaluate((t: HTMLTextAreaElement) => t.setSelectionRange(9, 15));
  await ana.getByRole('button', { name: 'Negrito' }).click();
  await campo.press('End');
  await campo.pressSequentially(' _às 20h_');
  await campo.press('Shift+Enter');
  await campo.pressSequentially('Tragam <b>doce</b> ');
  await ana.getByRole('button', { name: 'Emoji' }).click();
  await ana.getByRole('group', { name: 'Emojis' }).getByRole('button', { name: 'Árvore de Natal' }).click();
  await expect(campo).toHaveValue('Troca no **sábado** _às 20h_\nTragam <b>doce</b> 🎄');
  await expect(ana.locator('.editor-contador')).toContainText('de 1.000 caracteres');
  await ana.getByRole('button', { name: 'Publicar' }).click();
  const post = ana.locator('.lista-posts .post-mural').first();
  await expect(post.locator('.post-texto strong')).toHaveText('sábado');
  await expect(post.locator('.post-texto em')).toHaveText('às 20h');
  await expect(post.locator('.post-texto br')).toHaveCount(1);
  await expect(post.locator('.post-texto')).toContainText('Tragam <b>doce</b> 🎄');
  await expect(post.locator('.post-texto b')).toHaveCount(0);
  await expect(post.getByRole('link', { name: 'Ana' })).toHaveAttribute('href', `/grupos/${grupoId}/participantes/${ids.ana}`);
  await expect(campo).toHaveValue('');
  // CT-243: avisa a Carla e o Bruno, não a Ana.
  expect(await avisos('carla', 'mural_post')).toBe(1);
  expect(await avisos('bruno', 'mural_post')).toBe(1);
  expect(await avisos('ana', 'mural_post')).toBe(0);
  const [d] = await sql<{ dados: Record<string, string> }[]>`
    select dados from public.notificacoes where usuario_id = ${ids.bruno} and grupo_id = ${grupoId} and tipo = 'mural_post'`;
  expect(d!.dados).toEqual({ grupo: NOME_DO_GRUPO, apelido: expect.any(String) });
});

test('CT-248: "No site" desligado de posts novos tira o próximo post do sino', async ({ browser }) => {
  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto('/minha-conta/avisos');
  await bruno.getByRole('checkbox', { name: 'Posts novos no mural: no site' }).uncheck();
  await expect(bruno.locator('.caixas-avisos-estado')).toHaveText('Salvo.');
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  await carla.getByLabel('Escrever no mural').fill('Eu levo a sobremesa');
  await carla.getByRole('button', { name: 'Publicar' }).click();
  await expect(carla.locator('.lista-posts')).toContainText('Eu levo a sobremesa');
  expect(await avisos('bruno', 'mural_post')).toBe(1);
  expect(await avisos('ana', 'mural_post')).toBe(1);
  // Só "No navegador" desligado: o aviso continua no sino.
  await bruno.getByRole('checkbox', { name: 'Posts novos no mural: no site' }).check();
  await bruno.getByRole('checkbox', { name: 'Posts novos no mural: no navegador' }).uncheck();
  await expect(bruno.locator('.caixas-avisos-estado')).toHaveText('Salvo.');
  await carla.getByLabel('Escrever no mural').fill('E o panetone');
  await carla.getByRole('button', { name: 'Publicar' }).click();
  await expect(carla.locator('.lista-posts')).toContainText('E o panetone');
  expect(await avisos('bruno', 'mural_post')).toBe(2);
});

test('CT-246 e CT-247: quem organiza fixa, troca e desafixa; o grupo é avisado; participante não fixa', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/mural`);
  const daCarla = ana.locator('.lista-posts .post-mural').filter({ hasText: 'Eu levo a sobremesa' });
  await daCarla.getByRole('button', { name: /^Opções do post de/ }).click();
  await ana.getByRole('menuitem', { name: 'Fixar no topo' }).click();
  await ana.getByRole('dialog').getByRole('button', { name: 'Fixar no topo' }).click();
  const fixado = ana.getByRole('region', { name: 'Post fixado' });
  await expect(fixado).toContainText('Eu levo a sobremesa');
  await expect(fixado).toContainText('Fixado por quem organiza');
  // Não se repete na lista.
  await expect(ana.locator('.lista-posts')).not.toContainText('Eu levo a sobremesa');
  expect(await avisos('carla', 'mural_fixado')).toBe(1);
  expect(await avisos('bruno', 'mural_fixado')).toBe(1);
  expect(await avisos('ana', 'mural_fixado')).toBe(0);
  // Fixar outro troca.
  const panetone = ana.locator('.lista-posts .post-mural').filter({ hasText: 'E o panetone' });
  await panetone.getByRole('button', { name: /^Opções do post de/ }).click();
  await ana.getByRole('menuitem', { name: 'Fixar no topo' }).click();
  await ana.getByRole('dialog').getByRole('button', { name: 'Fixar no topo' }).click();
  await expect(fixado).toContainText('E o panetone');
  await expect(ana.locator('.lista-posts')).toContainText('Eu levo a sobremesa');
  const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.mural_recados where grupo_id = ${grupoId} and fixado_em is not null`;
  expect(n!.n).toBe(1);

  // CT-247: a Carla não vê "Fixar no topo"; a ação recusa se chamada direto.
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const opcoesDaCarla = carla.locator('.post-mural').filter({ hasText: 'Eu levo a sobremesa' }).getByRole('button', { name: /^Opções do post de/ });
  await opcoesDaCarla.click();
  await expect(carla.getByRole('menuitem', { name: 'Fixar no topo' })).toHaveCount(0);
  await expect(carla.getByRole('menuitem', { name: 'Apagar post' })).toHaveCount(1);
  await carla.keyboard.press('Escape');
  // No post do Bruno, a Carla não tem opção nenhuma (nem fixar, nem apagar).
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.bruno}, 'Post do Bruno')`;
  await carla.reload();
  await expect(carla.locator('.post-mural').filter({ hasText: 'Post do Bruno' }).getByRole('button', { name: /^Opções do post de/ })).toHaveCount(0);

  // Desafixar tira.
  await ana.reload();
  await fixado.getByRole('button', { name: /^Opções do post de/ }).click();
  await ana.getByRole('menuitem', { name: 'Desafixar' }).click();
  await ana.getByRole('dialog').getByRole('button', { name: 'Desafixar' }).click();
  await expect(ana.getByRole('region', { name: 'Post fixado' })).toHaveCount(0);
  await expect(ana.locator('.lista-posts')).toContainText('E o panetone');
});

test('CT-250: "Ver posts anteriores" traz os 20 seguintes sem repetir', async ({ browser }) => {
  await sql`delete from public.mural_recados where grupo_id = ${grupoId}`;
  for (let i = 1; i <= 45; i++) {
    await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.bruno}, ${'Post número ' + i})`;
  }
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const posts = carla.locator('.lista-posts .post-texto');
  await expect(posts).toHaveCount(20);
  await expect(posts.first()).toHaveText('Post número 45');
  await carla.getByRole('button', { name: 'Ver posts anteriores' }).click();
  await expect(posts).toHaveCount(40);
  await carla.getByRole('button', { name: 'Ver posts anteriores' }).click();
  await expect(posts).toHaveCount(45);
  await expect(carla.getByRole('button', { name: 'Ver posts anteriores' })).toHaveCount(0);
  const textos = await posts.allInnerTexts();
  expect(new Set(textos).size).toBe(45);
  expect(textos[44]).toBe('Post número 1');
});

test('RN-259: grupo encerrado deixa o mural só de leitura', async ({ browser }) => {
  await sql`update public.grupos set status = 'encerrado' where id = ${grupoId}`;
  try {
    const carla = await entrar(browser, 'carla@example.com');
    await carla.goto(`/grupos/${grupoId}/mural`);
    await expect(carla.getByText('O mural fica só para leitura.')).toBeVisible();
    await expect(carla.getByLabel('Escrever no mural')).toHaveCount(0);
    await expect(carla.locator('.lista-posts .post-mural').first()).toBeVisible();
  } finally {
    await sql`update public.grupos set status = 'aberto' where id = ${grupoId}`;
  }
});
