/**
 * Spec 0001, RN-17a: quem organiza remove alguém que postou, comentou, curtiu e conversou.
 * A conta continua; no grupo, a pessoa some do chat (para os dois lados) e o que ela fez no
 * mural fica como "Usuário desconhecido", sem apelido, avatar, link nem id. Nada é apagado.
 * Se ela voltar, entra como pessoa nova: o que fez antes continua sem nome. O grupo é montado
 * direto no banco local com a Ana (organiza), a Carla e o Bruno do seed, e apagado no fim.
 */
import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { conectar, entrar } from './ajuda';

const sql = conectar();
const CAPTURAS = process.env.CAPTURAS_E2E ?? '';
const NOME_DO_GRUPO = `Remocao E2E ${String(Date.now()).slice(-6)}`;
let grupoId = '';
const ids: Record<'ana' | 'carla' | 'bruno', string> = { ana: '', carla: '', bruno: '' };

async function idDe(email: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  return u!.id;
}

async function capturar(p: Page, nome: string) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.screenshot({ path: `${CAPTURAS}/${nome}.png`, fullPage: true });
}

const janela = (p: Page) => p.locator('.chat-painel.aberto');

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'msg-privada:%'
    or chave like 'post:%' or chave like 'comentario:%' or chave like 'curtida:%' or chave like 'mural-leitura:%'`;
  await sql`delete from public.grupos where nome like 'Remocao E2E %'`;
  await sql`delete from public.notificacoes where dados->>'grupo' like 'Remocao E2E %'`;
  for (const n of ['ana', 'carla', 'bruno'] as const) ids[n] = await idDe(`${n}@example.com`);
  const [g] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite) values (${NOME_DO_GRUPO}, 3, 10) returning id`;
  grupoId = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupoId}, ${ids.ana}, 'organizador'), (${grupoId}, ${ids.carla}, 'participante'), (${grupoId}, ${ids.bruno}, 'participante')`;
  // O post da Carla marca o Bruno.
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.carla}, ${'Quem leva o bolo? @[' + ids.bruno + ']'})`;
});

test.afterAll(async () => {
  await sql`delete from public.grupos where nome like 'Remocao E2E %'`;
  await sql`delete from public.notificacoes where dados->>'grupo' like 'Remocao E2E %'`;
  await sql.end();
});

test('RN-17a: removido some do chat e vira "Usuário desconhecido" no mural e nos avisos, sem apagar nada', async ({ browser }) => {
  test.setTimeout(240_000);

  // O Bruno posta, curte e comenta o post da Carla, e manda mensagem com nome para ela.
  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto(`/grupos/${grupoId}/mural`);
  await bruno.getByLabel('Escrever no mural').fill('Eu levo o bolo de chocolate');
  await bruno.getByRole('button', { name: 'Publicar' }).click();
  await expect(bruno.locator('.lista-posts .post-mural').filter({ hasText: 'bolo de chocolate' })).toBeVisible();
  const daCarla = bruno.locator('.post-mural').filter({ hasText: 'Quem leva o bolo?' });
  await daCarla.getByRole('button', { name: 'Curtir o post de Carla' }).click();
  await expect(daCarla.getByRole('button', { name: '1 curtida' })).toBeVisible();
  await daCarla.getByLabel('Comentar o post de Carla').fill('Pode deixar comigo');
  await daCarla.getByRole('button', { name: 'Comentar' }).click();
  await expect(daCarla.locator('.comentario')).toContainText('Pode deixar comigo');
  await bruno.goto(`/grupos/${grupoId}/mensagens/com/${ids.carla}`);
  await expect(janela(bruno).locator('.chat-titulo')).toHaveText('Carla');
  await bruno.fill('#chat-painel-texto', 'Carla, qual sabor?');
  await bruno.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(bruno.locator('.msg.pendente')).toHaveCount(0);
  await expect(bruno.locator('.msg')).toContainText('qual sabor?');

  // A Carla vê tudo com o nome do Bruno antes da remoção.
  const carla = await entrar(browser, 'carla@example.com');
  await carla.goto(`/grupos/${grupoId}/mural`);
  await expect(carla.locator('.post-mural').filter({ hasText: 'bolo de chocolate' }).locator('.post-autor')).toHaveText('Bruno');
  await expect(carla.locator('.post-mural').filter({ hasText: 'Quem leva o bolo?' }).locator('.post-texto .mencao')).toHaveText('@Bruno');

  // A Ana remove o Bruno; a confirmação explica o que acontece, numa frase.
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/participantes`);
  await ana.getByRole('button', { name: 'Opções para Bruno' }).click();
  await ana.getByRole('menuitem', { name: 'Remover do grupo' }).click();
  const dialogo = ana.locator('dialog[open]');
  await expect(dialogo).toContainText('A conta de Bruno no site continua; neste grupo, a pessoa some do chat, e o que ela postou, comentou e curtiu no mural fica como Usuário desconhecido.');
  await capturar(ana, '1-confirmacao-de-remocao');
  await dialogo.getByRole('button', { name: 'Remover' }).click();
  await expect.poll(async () => (await sql`select 1 from public.membros where grupo_id = ${grupoId} and usuario_id = ${ids.bruno}`).length).toBe(0);

  // Nada foi apagado: post, comentário, curtida e mensagem continuam no banco.
  const [n] = await sql<{ posts: number; comentarios: number; curtidas: number; mensagens: number }[]>`
    select (select count(*)::int from public.mural_recados where grupo_id = ${grupoId} and autor_id = ${ids.bruno}) as posts,
           (select count(*)::int from public.mural_comentarios where grupo_id = ${grupoId} and autor_id = ${ids.bruno}) as comentarios,
           (select count(*)::int from public.mural_curtidas where grupo_id = ${grupoId} and usuario_id = ${ids.bruno}) as curtidas,
           (select count(*)::int from public.mensagens_privadas where grupo_id = ${grupoId} and remetente_id = ${ids.bruno}) as mensagens`;
  expect(n).toEqual({ posts: 1, comentarios: 1, curtidas: 1, mensagens: 1 });
  // A conta do Bruno continua.
  expect((await sql`select 1 from public.perfis where id = ${ids.bruno}`).length).toBe(1);

  // Mural da Carla: "Usuário desconhecido", avatar neutro, sem link, sem o nome em lugar nenhum.
  await carla.goto(`/grupos/${grupoId}/mural`);
  const doBruno = carla.locator('.post-mural').filter({ hasText: 'bolo de chocolate' });
  await expect(doBruno.locator('.post-autor')).toHaveText('Usuário desconhecido');
  await expect(doBruno.locator('.post-topo .avatar-pessoa')).toHaveText('?');
  await expect(doBruno.getByRole('link', { name: 'Usuário desconhecido' })).toHaveCount(0);
  const doPost = carla.locator('.post-mural').filter({ hasText: 'Quem leva o bolo?' });
  await expect(doPost.locator('.post-texto .mencao.saiu')).toHaveText('@Usuário desconhecido');
  await expect(doPost.locator('.comentario').filter({ hasText: 'Pode deixar comigo' })).toContainText('Usuário desconhecido comentou:');
  await doPost.getByRole('button', { name: '1 curtida' }).click();
  const quem = doPost.getByRole('list', { name: 'Quem curtiu' });
  await expect(quem).toContainText('Usuário desconhecido');
  await expect(quem).not.toContainText('Bruno');
  await capturar(carla, '2-mural-depois-da-remocao');
  const html = await carla.content();
  // Nem o apelido nem o nome completo, em nenhum lugar do HTML (o @[id] da marcação continua
  // no texto guardado, mas não leva a nome nenhum).
  expect(html).not.toContain('Bruno');

  // Avisos da Carla: curtida, comentário e mensagem do Bruno sem o nome dele.
  await carla.goto('/avisos');
  const main = carla.locator('main');
  await expect(main).toContainText('Usuário desconhecido curtiu o seu post no mural de');
  await expect(main).toContainText('Usuário desconhecido comentou o seu post no mural de');
  await expect(main).toContainText('Usuário desconhecido te mandou mensagem em');
  await capturar(carla, '3-avisos-depois-da-remocao');
  const desteGrupo = main.locator('.aviso').filter({ hasText: NOME_DO_GRUPO });
  await expect(desteGrupo.filter({ hasText: 'Bruno' })).toHaveCount(0);

  // Chat da Carla: a conversa com o Bruno sumiu da lista e da Nova mensagem.
  await carla.goto('/mensagens');
  await expect(janela(carla)).toBeVisible();
  await expect(janela(carla)).not.toContainText('Bruno');
  await expect(janela(carla)).not.toContainText('qual sabor?');
  await janela(carla).getByRole('button', { name: 'Nova mensagem' }).click();
  const secao = janela(carla).locator('section', { has: carla.getByRole('heading', { name: NOME_DO_GRUPO }) });
  await expect(secao.getByRole('button', { name: /^Ana/ })).toBeVisible();
  await expect(secao.getByRole('button', { name: /^Bruno/ })).toHaveCount(0);
  await capturar(carla, '4-nova-mensagem-sem-o-removido');

  // Chat do Bruno: a conversa com a Carla sumiu para ele também, e o grupo não aparece mais.
  await bruno.goto('/mensagens');
  await expect(janela(bruno)).toBeVisible();
  await expect(janela(bruno)).not.toContainText('qual sabor?');
  await bruno.goto('/grupos');
  await expect(bruno.locator('main')).not.toContainText(NOME_DO_GRUPO);

  // Se o Bruno voltar (liberado e de novo no grupo), entra como pessoa nova: o post antigo
  // continua sem nome e a conversa com nome começa do zero; a marcação volta a mostrar o apelido.
  await sql`delete from public.grupo_bloqueios where grupo_id = ${grupoId} and usuario_id = ${ids.bruno}`;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupoId}, ${ids.bruno}, 'participante')`;
  await carla.goto(`/grupos/${grupoId}/mural`);
  await expect(carla.locator('.post-mural').filter({ hasText: 'bolo de chocolate' }).locator('.post-autor')).toHaveText('Usuário desconhecido');
  await expect(carla.locator('.post-mural').filter({ hasText: 'Quem leva o bolo?' }).locator('.post-texto .mencao')).toHaveText('@Bruno');
  await carla.goto(`/grupos/${grupoId}/mensagens/com/${ids.bruno}`);
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Bruno');
  await expect(janela(carla)).not.toContainText('qual sabor?');
});
