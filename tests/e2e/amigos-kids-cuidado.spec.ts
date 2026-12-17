/**
 * Amigos Kids, fatias 2 e 4 (spec 0002):
 * CT-082 (RF-084): convidar outra pessoa do grupo para dividir o cuidado, aceitar pelo aviso
 * (os dois veem a ficha), recusar (o convite some) e deixar de cuidar.
 * CT-085, parte da lista, e CT-SEC-139 na tela (RF-091): o responsável escreve a lista da
 * criança; quem não cuida dela (quem organiza, convite pendente) recebe 404.
 */
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();

let grupoId = '';
let codigo = '';
let nomeDoGrupo = '';

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'criar-grupo:%' or chave like 'kids-cadastro:%' or chave like 'kids-convite:%' or chave like 'kids-desejo:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E Cuidado Kids %'`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  await sql.end();
});

async function entrarNoGrupo(p: Page) {
  await p.goto(`/convite/${codigo}`);
  await p.getByRole('button', { name: /Entrar no grupo/ }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
}

async function status(p: Page, url: string): Promise<number> {
  const r = await p.goto(url);
  return r?.status() ?? 0;
}

async function apelido(email: string): Promise<string> {
  const [p] = await sql<{ apelido: string }[]>`
    select p.apelido from public.perfis p join auth.users u on u.id = p.id where u.email = ${email}`;
  return p!.apelido;
}

async function cadastrar(p: Page, nome: string, idade: string, unidade: 'anos' | 'meses' = 'anos'): Promise<string> {
  await p.goto(`/grupos/${grupoId}/amigos-kids/cadastrar-crianca`);
  await p.fill('#nome', nome);
  await p.fill('#idadeValor', idade);
  if (unidade === 'meses') await p.getByLabel('meses', { exact: true }).check();
  await p.getByLabel(/Sou mãe, pai ou responsável legal/).check();
  await p.getByRole('button', { name: 'Cadastrar criança' }).click();
  await p.waitForURL(/\/amigos-kids\/[0-9a-f-]{36}$/);
  return new URL(p.url()).pathname;
}

/** O aviso de convite deste grupo, com a caixa e os botões. */
function conviteNoAviso(p: Page, crianca: string) {
  return p.locator('li.aviso-convite').filter({ hasText: `cuidado de ${crianca} no Amigos Kids de ${nomeDoGrupo}` });
}

test('dividir o cuidado, aceitar e recusar pelo aviso, deixar de cuidar e a lista da criança', async ({ browser }) => {
  const davi = await entrar(browser, 'davi@example.com');
  nomeDoGrupo = `Teste E2E Cuidado Kids ${Date.now() % 100000}`;
  await davi.goto('/criar-grupo');
  await davi.fill('#nome', nomeDoGrupo);
  await davi.fill('#limite', '6');
  await davi.locator('main button[type=submit]').click();
  await davi.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = davi.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;
  codigo = c!.codigo;

  const eva = await entrar(browser, 'eva@example.com');
  await entrarNoGrupo(eva);
  const fabio = await entrar(browser, 'fabio@example.com');
  await entrarNoGrupo(fabio);
  const [apelidoEva, apelidoFabio, apelidoDavi] = [await apelido('eva@example.com'), await apelido('fabio@example.com'), await apelido('davi@example.com')];

  await davi.goto(`/grupos/${grupoId}`);
  await davi.locator('.cartao-kids').getByRole('button', { name: 'Ativar Amigos Kids', exact: true }).click();
  await expect(davi.locator('.cartao-kids').getByRole('link', { name: 'Cadastrar as crianças da casa' })).toBeVisible();

  // Eva cadastra Alice e convida Fabio.
  const alice = await cadastrar(eva, 'Alice', '5');
  await eva.goto(`${alice}/editar`);
  await expect(eva.getByRole('heading', { name: 'Quem cuida de Alice' })).toBeVisible();
  await eva.getByLabel('Quem vai cuidar junto').selectOption({ label: apelidoFabio });
  await eva.getByRole('button', { name: 'Dividir o cuidado de Alice' }).click();
  await expect(eva.locator('main')).toContainText(`Convite enviado para ${apelidoFabio}.`);
  await eva.reload();
  await expect(eva.locator('main')).toContainText('Convite enviado');
  await expect(eva.getByRole('button', { name: 'Cancelar o convite' })).toBeVisible();
  // Com a vaga do 2º responsável ocupada pelo convite, não dá para convidar mais ninguém.
  await expect(eva.getByLabel('Quem vai cuidar junto')).toHaveCount(0);

  // CT-SEC-139: com o convite pendente, Fabio não abre a edição nem a lista de Alice.
  expect(await status(fabio, `${alice}/editar`)).toBe(404);
  expect(await status(fabio, `${alice}/lista-de-desejos`)).toBe(404);

  // A notificação guarda o id, nunca o nome da criança.
  const avisos = await sql<{ dados: Record<string, unknown> }[]>`
    select dados from public.notificacoes where grupo_id = ${grupoId} and tipo like 'kids_convite%'`;
  expect(JSON.stringify(avisos)).not.toContain('Alice');

  // CT-082: Fabio responde no aviso. Sem a caixa, o erro pede o aceite.
  await fabio.goto('/avisos');
  const convite = conviteNoAviso(fabio, 'Alice');
  await expect(convite).toContainText(`${apelidoEva} quer dividir com você o cuidado de Alice no Amigos Kids de ${nomeDoGrupo}.`);
  await convite.getByRole('button', { name: 'Aceitar o convite' }).click();
  await expect(convite).toContainText('Marque a caixa');
  await convite.getByLabel(/Também sou responsável por Alice/).check();
  await convite.getByRole('button', { name: 'Aceitar o convite' }).click();
  await fabio.waitForURL(`**${alice}`);
  await expect(fabio.getByRole('heading', { name: 'Ficha' })).toBeVisible();
  const [r] = await sql<{ aceito: boolean; versao: string | null }[]>`
    select aceito_em is not null as aceito, consentimento_versao as versao from public.kids_responsaveis r
      join auth.users u on u.id = r.usuario_id where u.email = 'fabio@example.com' and r.grupo_id = ${grupoId}`;
  expect(r).toEqual({ aceito: true, versao: 'kids-2026-12' });
  await eva.goto('/avisos');
  await expect(eva.locator('main')).toContainText(`${apelidoFabio} aceitou dividir com você o cuidado de Alice em ${nomeDoGrupo}.`);

  // CT-085 (lista): Eva escreve a lista de Alice; Fabio, que agora cuida, vê a mesma lista.
  await eva.goto(alice);
  await eva.getByRole('link', { name: /Escrever a lista de Alice/ }).click();
  await eva.waitForURL(`**${alice}/lista-de-desejos`);
  await expect(eva.locator('main')).toContainText('A lista de Alice está vazia. Quem tirar vai agradecer uma dica.');
  await expect(eva.locator('main')).toContainText('Não escreva endereço nem dado de saúde.');
  await eva.getByRole('button', { name: 'Adicionar um desejo' }).click();
  const folha = eva.getByRole('dialog', { name: 'Novo desejo' });
  await folha.getByLabel('O que Alice quer ganhar').fill('Bicicleta aro 16');
  await folha.getByLabel(/Detalhes/).fill('azul');
  await folha.getByRole('button', { name: 'Salvar' }).click();
  await expect(eva.locator('.ld-lista')).toContainText('Bicicleta aro 16');
  await expect(eva.locator('.ld-contador')).toHaveText('1 de 20');
  await fabio.goto(`${alice}/lista-de-desejos`);
  await expect(fabio.locator('.ld-lista')).toContainText('Bicicleta aro 16');
  await fabio.goto(alice);
  await expect(fabio.locator('main')).toContainText('Lista de desejos de Alice');

  // Quem organiza não é responsável: 404 na lista, e a página de Alice não mostra a lista.
  expect(await status(davi, `${alice}/lista-de-desejos`)).toBe(404);
  await davi.goto(alice);
  await expect(davi.locator('main')).not.toContainText('Bicicleta');
  await expect(davi.locator('main')).not.toContainText('Lista de desejos');

  // Recusar: Eva cadastra Theo e convida Davi, que recusa. O convite some e Eva é avisada.
  const theo = await cadastrar(eva, 'Theo', '8', 'meses');
  await eva.goto(`${theo}/editar`);
  await eva.getByLabel('Quem vai cuidar junto').selectOption({ label: apelidoDavi });
  await eva.getByRole('button', { name: 'Dividir o cuidado de Theo' }).click();
  await expect(eva.locator('main')).toContainText(`Convite enviado para ${apelidoDavi}.`);
  await davi.goto('/avisos');
  const conviteTheo = conviteNoAviso(davi, 'Theo');
  await conviteTheo.getByRole('button', { name: 'Recusar o convite' }).click();
  // O aviso continua, sem os botões, dizendo que o convite já foi respondido.
  await expect(davi.locator('main')).toContainText(`${apelidoEva} convidou você para dividir o cuidado de Theo em ${nomeDoGrupo}. Esse convite já foi respondido ou cancelado.`);
  await expect(conviteNoAviso(davi, 'Theo')).toHaveCount(0);
  const [p] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_responsaveis where grupo_id = ${grupoId} and aceito_em is null`;
  expect(p?.n).toBe(0);
  await eva.goto('/avisos');
  await expect(eva.locator('main')).toContainText(`${apelidoDavi} recusou o convite para cuidar de Theo em ${nomeDoGrupo}.`);

  // Fabio deixa de cuidar de Alice: Alice fica, só com Eva.
  await fabio.goto(`${alice}/editar`);
  await fabio.getByRole('button', { name: 'Deixar de cuidar de Alice' }).click();
  await expect(fabio.locator('main')).toContainText(`${apelidoEva} continua cuidando.`);
  await fabio.getByRole('button', { name: 'Deixar de cuidar de Alice' }).click();
  await fabio.waitForURL(`/grupos/${grupoId}/amigos-kids`);
  expect(await status(fabio, `${alice}/editar`)).toBe(404);
  await fabio.goto(`/grupos/${grupoId}/amigos-kids`);
  await expect(fabio.locator('main')).toContainText(`Responsável: ${apelidoEva}`);

  // Eva, a única que cuida de Theo, deixa de cuidar: a confirmação avisa e Theo sai.
  await eva.goto(`${theo}/editar`);
  await eva.getByRole('button', { name: 'Deixar de cuidar de Theo' }).click();
  await expect(eva.locator('main')).toContainText('Só você cuida de Theo. Deixar de cuidar tira Theo do Amigos Kids');
  await eva.getByRole('button', { name: 'Deixar de cuidar de Theo' }).click();
  await eva.waitForURL(`/grupos/${grupoId}/amigos-kids`);
  const nomes = await sql<{ nome: string }[]>`select nome from public.kids_criancas where grupo_id = ${grupoId} order by nome`;
  expect(nomes.map((n) => n.nome)).toEqual(['Alice']);
  // A lista de Alice continua com ela.
  const [d] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_desejos where grupo_id = ${grupoId}`;
  expect(d?.n).toBe(1);
});
