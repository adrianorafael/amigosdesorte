/**
 * Amigos Kids, fatia 1 (spec 0002, CT-080, CT-081, CT-083 e CT-SEC-131): ligar, linha no
 * Início do grupo; cadastrar com e sem aceite; a lista vista por todo o grupo; editar e tirar a
 * criança; 404 fora do grupo e com o Amigos Kids desligado; desligar com confirmação.
 * Spec 0005 (CT-238 e RF-255): o perfil da criança para todo o grupo e o avatar dela,
 * escolhido só pelo responsável.
 */
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();

let grupoId = '';
let codigo = '';

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'criar-grupo:%' or chave like 'kids-cadastro:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E Kids %'`;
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

test('ligar, cadastrar, ver a lista, editar, tirar e desligar', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', `Teste E2E Kids ${Date.now() % 100000}`);
  await ana.fill('#limite', '6');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = ana.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;
  codigo = c!.codigo;

  const bruno = await entrar(browser, 'bruno@example.com');
  await entrarNoGrupo(bruno);
  const carla = await entrar(browser, 'carla@example.com');
  await entrarNoGrupo(carla);

  // CT-080 e CT-SEC-131: desligado, não há linha no Início e a rota responde 404.
  await expect(bruno.locator('main')).not.toContainText('Amigos Kids');
  expect(await status(bruno, `/grupos/${grupoId}/amigos-kids`)).toBe(404);
  expect(await status(bruno, `/grupos/${grupoId}/amigos-kids/cadastrar-crianca`)).toBe(404);

  // Só quem organiza vê o cartão desligado, com "Ativar Amigos Kids" no Resumo do grupo, e liga por ali.
  await ana.goto(`/grupos/${grupoId}`);
  await ana.locator('.cartao-kids').getByRole('button', { name: 'Ativar Amigos Kids', exact: true }).click();
  await expect(ana.locator('.cartao-kids').getByRole('link', { name: 'Cadastrar as crianças da casa' })).toBeVisible();
  await ana.goto(`/grupos/${grupoId}/organizacao`);
  await expect(ana.locator('main')).toContainText('Crianças cadastradas');

  // A turma recebe o aviso; a linha Amigos Kids aparece no Início do grupo.
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('agora tem Amigos Kids. Cadastre as crianças da sua casa.');
  await bruno.goto(`/grupos/${grupoId}`);
  // O cartão do Amigos Kids no Resumo: sem crianças, chama para cadastrar.
  const cartao = bruno.locator('.cartao-kids');
  await expect(cartao).toContainText('Um amigo secreto só da criançada, com sorteio separado.');
  await expect(cartao.getByRole('link', { name: 'Cadastrar as crianças da casa' })).toHaveAttribute('href', `/grupos/${grupoId}/amigos-kids/cadastrar-crianca`);
  await bruno.goto(`/grupos/${grupoId}/amigos-kids`);
  await expect(bruno.locator('main')).toContainText('Nenhuma criança por aqui ainda.');

  // CT-081: sem o aceite, nada é gravado e o erro aponta a caixa.
  await bruno.getByRole('link', { name: 'Cadastrar uma criança' }).click();
  await bruno.waitForURL(`/grupos/${grupoId}/amigos-kids/cadastrar-crianca`);
  await bruno.fill('#nome', 'Pedro');
  await bruno.fill('#idadeValor', '7');
  await bruno.getByRole('button', { name: 'Cadastrar criança' }).click();
  await expect(bruno.locator('#aceite-erro')).toContainText('Marque a caixa');
  expect((await sql`select id from public.kids_criancas where grupo_id = ${grupoId}`).length).toBe(0);

  // Idade acima de 12 anos é recusada com a frase da idade máxima.
  await bruno.fill('#idadeValor', '13');
  await bruno.getByLabel(/Sou mãe, pai ou responsável legal/).check();
  await bruno.getByRole('button', { name: 'Cadastrar criança' }).click();
  await expect(bruno.locator('#idadeValor-erro')).toContainText('até 12 anos');

  // Com o aceite e a idade certa, vai para a ficha.
  await bruno.fill('#idadeValor', '7');
  await bruno.getByLabel(/Sou mãe, pai ou responsável legal/).check();
  await bruno.getByRole('button', { name: 'Cadastrar criança' }).click();
  await bruno.waitForURL(/\/amigos-kids\/[0-9a-f-]{36}$/);
  await expect(bruno.locator('main h1')).toHaveText('Pedro');
  await expect(bruno.locator('main')).toContainText('7 anos');
  const criancaUrl = new URL(bruno.url()).pathname;
  await bruno.goto(`/grupos/${grupoId}`);
  await expect(bruno.locator('.cartao-kids')).toContainText('1 criança: Pedro.');
  await expect(bruno.locator('.cartao-kids').getByRole('link', { name: 'Ver o Amigos Kids' })).toBeVisible();

  // A auditoria guarda o id, nunca o nome da criança.
  const aud = await sql<{ alvo: string | null }[]>`select alvo from public.auditoria where acao like 'kids.%' and alvo is not null order by id desc limit 5`;
  expect(aud.map((a) => a.alvo ?? '').join(' ')).not.toContain('Pedro');

  // Spec 0005, RF-255: Bruno, responsável, escolhe o avatar de Pedro na ficha.
  await bruno.goto(criancaUrl);
  await expect(bruno.getByRole('heading', { name: 'Ficha' })).toBeVisible();
  const grade = bruno.getByRole('list', { name: 'Escolha o avatar de Pedro' });
  await expect(grade.getByRole('button', { name: 'Usar a inicial' })).toHaveAttribute('aria-pressed', 'true');
  await grade.getByRole('button', { name: 'Foguete' }).click();
  await expect(bruno.locator('main')).toContainText('Avatar salvo.');
  await expect.poll(async () => (await sql<{ avatar: string | null }[]>`select avatar from public.kids_criancas where grupo_id = ${grupoId}`)[0]?.avatar).toBe('foguete');

  // CT-083: Carla, sem criança, vê a lista com nome, idade e responsável, e o desenho de Pedro.
  await carla.goto(`/grupos/${grupoId}/amigos-kids`);
  await expect(carla.locator('main')).toContainText('Pedro, 7 anos');
  await expect(carla.locator('main')).toContainText('Responsável: Bruno');
  await expect(carla.locator('main .lista-criancas .avatar-pessoa.av-com-desenho svg')).toHaveCount(1);

  // Spec 0005, CT-238: o nome leva ao perfil de Pedro, com avatar, idade e "Filho(a) de",
  // sem a ficha, sem a grade e sem editar. Editar continua 404 para quem não é responsável.
  await carla.locator('main .lista-criancas').getByRole('link', { name: 'Pedro', exact: true }).click();
  await carla.waitForURL(criancaUrl);
  const perfil = carla.locator('main');
  await expect(perfil).toContainText('7 anos');
  await expect(perfil).toContainText('Filho(a) de Bruno');
  await expect(perfil.locator('.perfil-cabeca .avatar-pessoa.av-com-desenho')).toHaveCount(1);
  await expect(perfil.getByRole('heading', { name: 'Ficha' })).toHaveCount(0);
  await expect(perfil.getByRole('list', { name: /Escolha o avatar/ })).toHaveCount(0);
  await expect(perfil.getByRole('link', { name: /Editar dados/ })).toHaveCount(0);
  expect(await status(carla, `${criancaUrl}/editar`)).toBe(404);
  expect(await status(carla, `/grupos/${grupoId}/amigos-kids/00000000-0000-4000-8000-000000000000`)).toBe(404);

  // A página pública do convite não fala de criança.
  const publica = await browser.newPage();
  await publica.goto(`/convite/${codigo}`);
  const html = await publica.content();
  expect(html).not.toContain('Amigos Kids');
  expect(html).not.toContain('Pedro');
  await publica.close();

  // Editar a idade.
  await bruno.goto(`${criancaUrl}/editar`);
  await bruno.fill('#idadeValor', '8');
  await bruno.getByRole('button', { name: 'Salvar dados de Pedro' }).click();
  await expect(bruno.locator('main')).toContainText('Dados salvos.');
  await carla.goto(`/grupos/${grupoId}/amigos-kids`);
  await expect(carla.locator('main')).toContainText('Pedro, 8 anos');

  // Tirar a criança.
  await bruno.goto(`${criancaUrl}/editar`);
  await bruno.getByRole('button', { name: 'Tirar Pedro do Amigos Kids' }).click();
  await bruno.getByRole('button', { name: 'Tirar Pedro do Amigos Kids' }).click();
  await bruno.waitForURL(`/grupos/${grupoId}/amigos-kids`);
  await expect(bruno.locator('main')).toContainText('Nenhuma criança por aqui ainda.');

  // Desligar com a palavra "desligar"; depois, 404 de novo.
  await carla.goto(`/grupos/${grupoId}/amigos-kids/cadastrar-crianca`);
  await carla.fill('#nome', 'Lia');
  await carla.fill('#idadeValor', '4');
  await carla.getByLabel(/Sou mãe, pai ou responsável legal/).check();
  await carla.getByRole('button', { name: 'Cadastrar criança' }).click();
  await carla.waitForURL(/\/amigos-kids\/[0-9a-f-]{36}$/);

  await ana.goto(`/grupos/${grupoId}/organizacao`);
  await ana.getByRole('button', { name: 'Desligar o Amigos Kids' }).click();
  await ana.getByLabel('Digite desligar para confirmar').fill('desligar');
  await ana.getByRole('button', { name: 'Desligar o Amigos Kids' }).click();
  await expect(ana.getByRole('button', { name: 'Ligar o Amigos Kids', exact: true })).toBeVisible();
  expect((await sql`select id from public.kids_criancas where grupo_id = ${grupoId}`).length).toBe(0);
  await carla.goto('/avisos');
  await expect(carla.locator('main')).toContainText('foi desligado');
  expect(await status(carla, `/grupos/${grupoId}/amigos-kids`)).toBe(404);
});
