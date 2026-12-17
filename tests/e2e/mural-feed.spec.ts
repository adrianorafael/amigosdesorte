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
  // O texto do post nunca vai no aviso; só o grupo, o apelido e o id de quem postou (RN-17a).
  expect(d!.dados).toEqual({ grupo: NOME_DO_GRUPO, apelido: expect.any(String), de: ids.ana });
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

async function postDoBruno(texto: string): Promise<number> {
  const [r] = await sql<{ id: string }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.bruno}, ${texto}) returning id`;
  return Number(r!.id);
}

test('CT-244: curtir, descurtir e curtir de novo deixa o total certo e um aviso só', async ({ browser }) => {
  await postDoBruno('Post para curtir');
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const post = carla.locator('.post-mural').filter({ hasText: 'Post para curtir' });
  const coracao = post.getByRole('button', { name: 'Curtir o post de Bruno' });
  await expect(coracao).toHaveAttribute('aria-pressed', 'false');
  await coracao.click();
  await expect(coracao).toHaveAttribute('aria-pressed', 'true');
  await expect(post.locator('.total-curtidas')).toHaveText('1 curtida');
  await coracao.click();
  await expect(coracao).toHaveAttribute('aria-pressed', 'false');
  await expect(post.locator('.total-curtidas')).toHaveText('Curtir');
  await coracao.click();
  await expect(post.locator('.total-curtidas')).toHaveText('1 curtida');
  // O coração fica desabilitado enquanto o servidor responde.
  await expect(coracao).toBeEnabled();
  expect(await avisos('bruno', 'mural_curtida')).toBe(1);
  await carla.reload();
  await expect(coracao).toHaveAttribute('aria-pressed', 'true');

  // A Ana curte também; o total abre quem curtiu.
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/mural`);
  const daAna = ana.locator('.post-mural').filter({ hasText: 'Post para curtir' });
  await daAna.getByRole('button', { name: 'Curtir o post de Bruno' }).click();
  await expect(daAna.locator('.total-curtidas')).toHaveText('2 curtidas');
  await daAna.getByRole('button', { name: '2 curtidas' }).click();
  await expect(daAna.getByRole('list', { name: 'Quem curtiu' }).getByRole('listitem')).toHaveCount(2);
  expect(await avisos('bruno', 'mural_curtida')).toBe(2);
  // Quem curte o próprio post não se avisa.
  expect(await avisos('ana', 'mural_curtida')).toBe(0);
});

test('CT-245: comentar aparece embaixo, avisa quem postou, e "Ver os N comentários" abre todos', async ({ browser }) => {
  const recado = await postDoBruno('Post para comentar');
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const post = carla.locator('.post-mural').filter({ hasText: 'Post para comentar' });
  await post.getByLabel('Comentar o post de Bruno').fill('Eu **levo** o refri');
  await post.getByRole('button', { name: 'Comentar' }).click();
  const lista = post.getByRole('list', { name: 'Comentários do post de Bruno' });
  await expect(lista.locator('.comentario')).toHaveCount(1);
  await expect(lista.locator('.comentario-texto strong')).toHaveText('levo');
  await expect(lista.locator('.comentario-texto')).toHaveText('Carla comentou: Eu levo o refri');
  await expect(post.getByLabel('Comentar o post de Bruno')).toHaveValue('');
  expect(await avisos('bruno', 'mural_comentario')).toBe(1);
  expect(await avisos('carla', 'mural_comentario')).toBe(0);

  for (const t of ['Segundo', 'Terceiro', 'Quarto']) {
    await sql`insert into public.mural_comentarios (recado_id, autor_id, texto) values (${recado}, ${ids.ana}, ${t})`;
  }
  await carla.reload();
  await expect(lista.locator('.comentario')).toHaveCount(2);
  await expect(lista).toContainText('Quarto');
  await post.getByRole('button', { name: 'Ver os 4 comentários' }).click();
  await expect(lista.locator('.comentario')).toHaveCount(4);
  await expect(lista.locator('.comentario').first()).toContainText('Eu levo o refri');
  await expect(post.getByRole('button', { name: /^Ver os/ })).toHaveCount(0);
});

test('CT-249: quem organiza apaga comentário de outra pessoa; apagar o post leva comentários e curtidas', async ({ browser }) => {
  const [r] = await sql<{ id: string }[]>`select id from public.mural_recados where grupo_id = ${grupoId} and texto = 'Post para comentar'`;
  const recado = Number(r!.id);
  await sql`insert into public.mural_curtidas (recado_id, usuario_id) values (${recado}, ${ids.carla})`;
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/mural`);
  const post = ana.locator('.post-mural').filter({ hasText: 'Post para comentar' });
  await post.getByRole('button', { name: 'Ver os 4 comentários' }).click();
  await post.getByRole('button', { name: 'Apagar o comentário de Carla' }).click();
  await ana.getByRole('dialog').getByRole('button', { name: 'Apagar comentário' }).click();
  await expect(post.locator('.comentario')).toHaveCount(3);
  await expect(post).not.toContainText('Eu levo o refri');

  // A Carla não apaga comentário da Ana, só denuncia.
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const daCarla = carla.locator('.post-mural').filter({ hasText: 'Post para comentar' });
  await expect(daCarla.getByRole('button', { name: /^Apagar o comentário de/ })).toHaveCount(0);
  await expect(daCarla.getByRole('button', { name: /^Denunciar o comentário de Ana/ }).first()).toBeVisible();

  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto(`/grupos/${grupoId}/mural`);
  const doBruno = bruno.locator('.post-mural').filter({ hasText: 'Post para comentar' });
  const opcoes = doBruno.getByRole('button', { name: /^Opções do post de/ });
  await expect(async () => {
    if ((await opcoes.getAttribute('aria-expanded')) !== 'true') await opcoes.click();
    await expect(bruno.getByRole('menuitem', { name: 'Apagar post' })).toBeVisible({ timeout: 2000 });
  }).toPass();
  await bruno.getByRole('menuitem', { name: 'Apagar post' }).click();
  await bruno.getByRole('dialog').getByRole('button', { name: 'Apagar post' }).click();
  await expect(bruno.locator('.post-mural').filter({ hasText: 'Post para comentar' })).toHaveCount(0);
  const [n] = await sql<{ c: number; k: number }[]>`
    select (select count(*)::int from public.mural_comentarios where recado_id = ${recado}) as c,
           (select count(*)::int from public.mural_curtidas where recado_id = ${recado}) as k`;
  expect(n).toEqual({ c: 0, k: 0 });
});

test('CT-SEC-219: os limites de RN-258 recusam o excesso de comentários e curtidas', async ({ browser }) => {
  await postDoBruno('Post do limite');
  const chave = (tipo: string) => `${tipo}:${grupoId}:${ids.carla}`;
  await sql`insert into public.eventos_limite (chave) select ${chave('comentario')} from generate_series(1, 60)`;
  await sql`insert into public.eventos_limite (chave) select ${chave('curtida')} from generate_series(1, 300)`;
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const post = carla.locator('.post-mural').filter({ hasText: 'Post do limite' });
  await post.getByLabel('Comentar o post de Bruno').fill('Mais um');
  await post.getByRole('button', { name: 'Comentar' }).click();
  await expect(post.locator('.form-comentario .erro')).toHaveText('Muitas tentativas. Espere alguns minutos e tente de novo.');
  const coracao = post.getByRole('button', { name: 'Curtir o post de Bruno' });
  await coracao.click();
  await expect(post.locator('.curtidas [role="alert"]')).toHaveText('Muitas tentativas. Espere alguns minutos e tente de novo.');
  await expect(coracao).toHaveAttribute('aria-pressed', 'false');
  const [n] = await sql<{ c: number; k: number }[]>`
    select (select count(*)::int from public.mural_comentarios c join public.mural_recados r on r.id = c.recado_id where r.texto = 'Post do limite' and r.grupo_id = ${grupoId}) as c,
           (select count(*)::int from public.mural_curtidas k join public.mural_recados r on r.id = k.recado_id where r.texto = 'Post do limite' and r.grupo_id = ${grupoId}) as k`;
  expect(n).toEqual({ c: 0, k: 0 });
});

/** Os nomes das opções da lista do @, como o leitor de tela lê (sem as iniciais do avatar). */
async function opcoesDa(lista: import('@playwright/test').Locator): Promise<string[]> {
  const opcoes = lista.getByRole('option');
  await expect(opcoes.first()).toBeVisible();
  return opcoes.evaluateAll((els) => els.map((e) => e.querySelector('span:last-child')?.textContent ?? ''));
}

/** Espera o editor ficar interativo (o botão de emoji abre a grade) antes de digitar. */
async function esperarOEditor(onde: import('@playwright/test').Locator | import('@playwright/test').Page) {
  const botao = onde.getByRole('button', { name: 'Emoji' }).first();
  await expect(async () => {
    if ((await botao.getAttribute('aria-expanded')) !== 'true') await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
  }).toPass();
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
}

async function mencoes(quem: 'ana' | 'carla' | 'bruno'): Promise<number> {
  const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.mural_mencoes where grupo_id = ${grupoId} and usuario_id = ${ids[quem]}`;
  return n!.n;
}

test('CT-242: o @ abre a lista, filtra e escolhe; o post mostra @Apelido com link e a pessoa recebe a marcação, não o post novo', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/mural`);
  const campo = ana.getByLabel('Escrever no mural');
  await esperarOEditor(ana.locator('.form-post'));
  await campo.pressSequentially('Oi @br');
  const lista = ana.getByRole('listbox', { name: 'Marcar alguém do grupo' });
  await expect(lista.getByRole('option')).toHaveCount(1);
  expect(await opcoesDa(lista)).toEqual(['Bruno']);
  const opcao = lista.getByRole('option', { name: 'Bruno' });
  await expect(opcao).toHaveAttribute('aria-selected', 'true');
  await expect(campo).toHaveAttribute('aria-activedescendant', (await opcao.getAttribute('id'))!);
  await expect(campo).toHaveAttribute('aria-controls', (await lista.getAttribute('id'))!);
  await campo.press('Enter');
  await expect(lista).toHaveCount(0);
  await expect(campo).toHaveValue('Oi @Bruno ');
  // Escape fecha a lista sem escolher; a Ana não aparece para ela mesma.
  await campo.pressSequentially('e @');
  await expect(ana.getByRole('listbox').getByRole('option')).toHaveCount(2);
  expect(await opcoesDa(ana.getByRole('listbox'))).toEqual(['Bruno', 'Carla']);
  await campo.press('Escape');
  await expect(ana.getByRole('listbox')).toHaveCount(0);
  await campo.press('Backspace');
  await campo.pressSequentially('tudo certo?');
  const postsAntes = await avisos('bruno', 'mural_post');
  const carlaAntes = await avisos('carla', 'mural_post');
  await ana.getByRole('button', { name: 'Publicar' }).click();
  const post = ana.locator('.lista-posts .post-mural').filter({ hasText: 'tudo certo?' });
  await expect(post.getByRole('link', { name: '@Bruno' })).toHaveAttribute('href', `/grupos/${grupoId}/participantes/${ids.bruno}`);
  const [r] = await sql<{ texto: string }[]>`select texto from public.mural_recados where grupo_id = ${grupoId} and texto like '%tudo certo?'`;
  expect(r!.texto).toBe(`Oi @[${ids.bruno}] e tudo certo?`);
  expect(await avisos('bruno', 'mural_mencao')).toBe(1);
  expect(await avisos('bruno', 'mural_post')).toBe(postsAntes);
  expect(await avisos('carla', 'mural_post')).toBe(carlaAntes + 1);
  expect(await mencoes('bruno')).toBe(1);

  // Num comentário: a Carla marca a Ana, que escreveu o post, com Tab. A Ana recebe a marcação
  // no lugar do aviso de comentário.
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const doPost = carla.locator('.post-mural').filter({ hasText: 'tudo certo?' });
  const comentario = doPost.getByLabel('Comentar o post de Ana');
  await esperarOEditor(doPost.locator('.form-comentario'));
  await comentario.pressSequentially('Valeu @an');
  await expect(doPost.getByRole('listbox').getByRole('option')).toHaveCount(1);
  expect(await opcoesDa(doPost.getByRole('listbox'))).toEqual(['Ana']);
  await comentario.press('Tab');
  await expect(comentario).toHaveValue('Valeu @Ana ');
  await doPost.getByRole('button', { name: 'Comentar' }).click();
  await expect(doPost.locator('.comentario').getByRole('link', { name: '@Ana' })).toBeVisible();
  expect(await avisos('ana', 'mural_mencao')).toBe(1);
  expect(await avisos('ana', 'mural_comentario')).toBe(0);
  expect(await mencoes('ana')).toBe(1);
});

test('CT-SEC-216: @[id] de quem não é do grupo vira texto e não avisa ninguém; quem saiu aparece como "@Usuário desconhecido"', async ({ browser }) => {
  const [fora] = await sql<{ id: string }[]>`
    select p.id from public.perfis p where not exists (select 1 from public.membros m where m.grupo_id = ${grupoId} and m.usuario_id = p.id) limit 1`;
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  const campo = carla.getByLabel('Escrever no mural');
  await campo.fill(`Forjado @[${fora!.id}] e @Bruno`);
  // A lista escondida também é forjada: o id de fora com o apelido do Bruno.
  await carla.locator('.form-post input[name="marcacoes"]').evaluate((i: HTMLInputElement, idFora) => {
    i.value = JSON.stringify([{ id: idFora, apelido: 'Bruno' }]);
  }, fora!.id);
  const antes = await sql<{ n: number }[]>`select count(*)::int as n from public.notificacoes where usuario_id = ${fora!.id}`;
  await carla.getByRole('button', { name: 'Publicar' }).click();
  const post = carla.locator('.lista-posts .post-mural').filter({ hasText: 'Forjado' });
  await expect(post.locator('.post-texto')).toHaveText(`Forjado @${fora!.id} e @Bruno`);
  await expect(post.locator('.mencao')).toHaveCount(0);
  const [r] = await sql<{ texto: string }[]>`select texto from public.mural_recados where grupo_id = ${grupoId} and texto like 'Forjado%'`;
  expect(r!.texto).toBe(`Forjado @${fora!.id} e @Bruno`);
  const depois = await sql<{ n: number }[]>`select count(*)::int as n from public.notificacoes where usuario_id = ${fora!.id}`;
  expect(depois[0]!.n).toBe(antes[0]!.n);
  const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.mural_mencoes where usuario_id = ${fora!.id}`;
  expect(m!.n).toBe(0);

  // RN-257: marcação gravada de quem depois saiu do grupo.
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.bruno}, ${'Saudade de @[' + fora!.id + ']'})`;
  await carla.reload();
  const saiu = carla.locator('.post-mural').filter({ hasText: 'Saudade de' });
  await expect(saiu.locator('.mencao.saiu')).toHaveText('@Usuário desconhecido');
  await expect(saiu.getByRole('link', { name: '@Usuário desconhecido' })).toHaveCount(0);
});
