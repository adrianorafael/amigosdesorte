/**
 * Amigos Kids, fatia 1 (spec 0002, CT-080, CT-081, CT-083 e CT-SEC-131): ligar, linha no
 * Início do grupo; cadastrar com e sem aceite; a lista vista por todo o grupo; editar e tirar a
 * criança; 404 fora do grupo e com o Amigos Kids desligado; desligar com confirmação.
 * Spec 0005 (CT-238 e RF-255): o perfil da criança para todo o grupo e o avatar dela,
 * escolhido só pelo responsável.
 * Fatia 3 (CT-084, CT-085, CT-087, CT-SEC-134 e CT-SEC-137): irmãos em "Quem não se tira",
 * sorteio impossível explicado, sorteio com 5 crianças, quem a criança tirou só no toque e só
 * para o responsável, sortear de novo com o número no aviso, e remover a única responsável
 * por uma criança desfaz o sorteio das crianças.
 * Sorteio das crianças mais à mão: a caixa "Sortear as crianças do Amigos Kids junto" no
 * sorteio dos adultos, e o botão "Sortear as crianças" no início do Amigos Kids.
 */
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();

let grupoId = '';
let codigo = '';
let grupo2Id = '';
const outrosGrupos: string[] = [];

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'criar-grupo:%' or chave like 'kids-cadastro:%' or chave like 'kids-sorteio:%' or chave like 'kids-desfazer:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E Kids %'`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  if (grupo2Id) await sql`delete from public.grupos where id = ${grupo2Id}`;
  for (const g of outrosGrupos) await sql`delete from public.grupos where id = ${g}`;
  await sql.end();
});

async function entrarNoGrupo(p: Page, c = codigo, g = grupoId) {
  await p.goto(`/convite/${c}`);
  await p.getByRole('button', { name: /Entrar no grupo/ }).click();
  await p.waitForURL(`/grupos/${g}`);
}

async function cadastrar(p: Page, g: string, nome: string, idade: string, unidade: 'anos' | 'meses' = 'anos'): Promise<string> {
  await p.goto(`/grupos/${g}/amigos-kids/cadastrar-crianca`);
  await p.fill('#nome', nome);
  await p.fill('#idadeValor', idade);
  await p.locator(`input[name=idadeUnidade][value=${unidade}]`).check();
  await p.getByLabel(/Sou mãe, pai ou responsável legal/).check();
  await p.getByRole('button', { name: 'Cadastrar criança' }).click();
  await p.waitForURL(/\/amigos-kids\/[0-9a-f-]{36}$/);
  return new URL(p.url()).pathname.split('/').pop()!;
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

test('quem não se tira, sorteio das crianças, quem a criança tirou, sortear de novo e remover a responsável', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', `Teste E2E Kids sorteio ${Date.now() % 100000}`);
  await ana.fill('#limite', '6');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupo2Id = ana.url().split('/').pop()!;
  const g = grupo2Id;
  const [cv] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${g} and revogado_em is null`;
  const bruno = await entrar(browser, 'bruno@example.com');
  await entrarNoGrupo(bruno, cv!.codigo, g);
  const carla = await entrar(browser, 'carla@example.com');
  await entrarNoGrupo(carla, cv!.codigo, g);
  const eva = await entrar(browser, 'eva@example.com');
  await entrarNoGrupo(eva, cv!.codigo, g);

  await ana.goto(`/grupos/${g}/organizacao`);
  await ana.getByRole('button', { name: 'Ligar o Amigos Kids', exact: true }).click();
  await expect(ana.getByRole('link', { name: 'Organizar o Amigos Kids' })).toBeVisible();

  // Ana cuida de Alice e Theo (irmãos); Bruno, de Pedro.
  const alice = await cadastrar(ana, g, 'Alice', '5');
  await cadastrar(ana, g, 'Theo', '8', 'meses');
  const pedro = await cadastrar(bruno, g, 'Pedro', '7');

  // CT-084: todo o grupo vê os irmãos em "Quem não se tira", com "da mesma casa".
  await carla.goto(`/grupos/${g}/amigos-kids`);
  await expect(carla.locator('main')).toContainText('O sorteio das crianças ainda não foi feito.');
  await carla.getByRole('link', { name: 'Quem não se tira' }).click();
  await carla.waitForURL(`/grupos/${g}/amigos-kids/quem-nao-se-tira`);
  await expect(carla.locator('main')).toContainText('Alice e Theo');
  await expect(carla.locator('main')).toContainText('da mesma casa');
  await expect(carla.getByRole('button', { name: 'Marcar o par' })).toHaveCount(0);
  // Só quem organiza entra na organização do Amigos Kids.
  expect(await status(carla, `/grupos/${g}/amigos-kids/organizacao`)).toBe(404);

  // Sorteio impossível: 2 irmãos e 1 primo. Explicado, e nada é gravado.
  await ana.goto(`/grupos/${g}/amigos-kids/organizacao`);
  await ana.getByRole('button', { name: 'Sortear as crianças agora' }).click();
  await ana.getByRole('button', { name: 'Sortear 3 crianças' }).click();
  await expect(ana.locator('main')).toContainText('só teria uma criança para tirar');
  expect((await sql`select id from public.kids_sorteios where grupo_id = ${g}`).length).toBe(0);

  // Com Lia e Caio, o sorteio sai com 5 crianças, sem par de irmãos.
  await cadastrar(carla, g, 'Lia', '4');
  await cadastrar(eva, g, 'Caio', '9');
  await ana.goto(`/grupos/${g}/amigos-kids/organizacao`);
  await ana.getByRole('button', { name: 'Sortear as crianças agora' }).click();
  await ana.getByRole('button', { name: 'Sortear 5 crianças' }).click();
  await expect(ana.locator('main')).toContainText('Sorteio feito. Avise as famílias.');
  await expect(ana.getByRole('link', { name: 'Avisar as famílias no WhatsApp' })).toBeVisible();
  const pares = await sql<{ tira: string; recebe: string; recebeId: string }[]>`
    select t.nome as tira, r.nome as recebe, r.id as "recebeId" from public.kids_atribuicoes a
      join public.kids_sorteios s on s.id = a.sorteio_id and s.status = 'ativo'
      join public.kids_criancas t on t.id = a.quem_tira_id join public.kids_criancas r on r.id = a.quem_recebe_id
     where a.grupo_id = ${g}`;
  expect(pares).toHaveLength(5);
  for (const p of pares) expect([p.tira, p.recebe].sort().join()).not.toBe('Alice,Theo');
  const dePedro = pares.find((p) => p.tira === 'Pedro')!.recebe;
  const deAlice = pares.find((p) => p.tira === 'Alice')!.recebe;
  // A lista de quem Pedro tirou (fatia 4) aparece junto, no toque.
  const idDePedro = pares.find((p) => p.tira === 'Pedro')!.recebeId;
  await sql`insert into public.kids_desejos (grupo_id, crianca_id, titulo) values (${g}, ${idDePedro}, 'Quebra-cabeça de dinossauro')`;

  // CT-SEC-134: a organização não mostra par nenhum, nem o que as crianças de Ana tiraram.
  const htmlOrg = await ana.locator('main').innerText();
  expect(htmlOrg).not.toMatch(/(Alice|Theo|Pedro|Lia|Caio) tirou/);

  // CT-SEC-137 e CT-085: o nome sorteado não vem no HTML; aparece só no toque, e fecha de novo.
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('sorteio do Amigos Kids');
  await bruno.goto(`/grupos/${g}/amigos-kids`);
  await bruno.getByRole('link', { name: 'Ver quem Pedro tirou' }).click();
  await bruno.waitForURL(`/grupos/${g}/amigos-kids/${pedro}/quem-tirou`);
  expect(await bruno.locator('.split').innerText()).not.toContain(dePedro);
  const htmlInicial = await (await bruno.request.get(`/grupos/${g}/amigos-kids/${pedro}/quem-tirou`)).text();
  expect(htmlInicial).not.toContain(`>${dePedro}<`);
  await bruno.getByRole('button', { name: 'Ver quem Pedro tirou' }).click();
  await expect(bruno.locator('.wl h2').first()).toContainText(`Pedro tirou ${dePedro}`);
  await expect(bruno.locator('.wl')).toContainText(`A lista de ${dePedro}`);
  await expect(bruno.locator('.wl')).toContainText('Quebra-cabeça de dinossauro');
  await expect(bruno.locator('main')).toContainText('Nem quem organiza vê.');
  await bruno.getByRole('button', { name: 'Esconder de novo' }).click();
  await expect(bruno.getByRole('button', { name: 'Ver quem Pedro tirou' })).toBeEnabled();
  const [rev] = await sql<{ r: Date | null }[]>`select revelado_em as r from public.kids_atribuicoes where quem_tira_id = ${pedro}`;
  expect(rev?.r).not.toBeNull();

  // Só o responsável abre: Carla e Ana recebem 404 na página de Pedro.
  expect(await status(carla, `/grupos/${g}/amigos-kids/${pedro}/quem-tirou`)).toBe(404);
  expect(await status(ana, `/grupos/${g}/amigos-kids/${pedro}/quem-tirou`)).toBe(404);
  // Ana, responsável por Alice, vê quem Alice tirou.
  await ana.goto(`/grupos/${g}/amigos-kids/${alice}/quem-tirou`);
  await ana.getByRole('button', { name: 'Ver quem Alice tirou' }).click();
  await expect(ana.locator('.wl h2').first()).toContainText(`Alice tirou ${deAlice}`);
  if (deAlice !== dePedro) await expect(ana.locator('.wl')).not.toContainText('Quebra-cabeça de dinossauro');

  // Depois do sorteio, cadastro e quem não se tira ficam travados; desligar também.
  await carla.goto(`/grupos/${g}/amigos-kids`);
  await expect(carla.getByRole('link', { name: 'Cadastrar uma criança' })).toHaveCount(0);
  await ana.goto(`/grupos/${g}/organizacao`);
  await expect(ana.locator('main')).toContainText('Desfaça o sorteio antes de desligar.');
  await expect(ana.getByRole('button', { name: 'Desligar o Amigos Kids' })).toHaveCount(0);

  // CT-087: sortear de novo avisa o número do sorteio.
  await ana.goto(`/grupos/${g}/amigos-kids/organizacao`);
  await ana.getByRole('button', { name: 'Sortear as crianças de novo' }).click();
  await ana.getByRole('button', { name: 'Sortear as crianças de novo' }).click();
  await expect.poll(async () => (await sql<{ numero: number }[]>`select numero from public.kids_sorteios where grupo_id = ${g} and status = 'ativo'`)[0]?.numero).toBe(2);
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('foi feito de novo (sorteio 2)');

  // RF-096: Ana remove Eva, única responsável por Caio. A confirmação avisa; o sorteio das crianças é desfeito.
  await ana.goto(`/grupos/${g}/participantes`);
  await ana.getByRole('button', { name: 'Opções para Eva' }).click();
  await ana.getByRole('menuitem', { name: 'Remover do grupo' }).click();
  await expect(ana.locator('dialog[open]')).toContainText('Isso também tira Caio do Amigos Kids e desfaz o sorteio das crianças.');
  await ana.locator('dialog[open]').getByRole('button', { name: 'Remover' }).click();
  await expect.poll(async () => (await sql`select id from public.kids_criancas where grupo_id = ${g} and nome = 'Caio'`).length).toBe(0);
  const [roda] = await sql<{ status: string }[]>`select status from public.kids_rodas where grupo_id = ${g}`;
  expect(roda?.status).toBe('aberto');
  expect((await sql`select id from public.kids_atribuicoes where grupo_id = ${g}`).length).toBe(0);
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('O sorteio número 2 do Amigos Kids');

  // CT-SEC-138 (parte): avisos e auditoria não guardam nome de criança.
  const textos = await sql<{ t: string }[]>`
    select dados::text as t from public.notificacoes where grupo_id = ${g}
    union all select coalesce(alvo, '') from public.auditoria where acao like 'kids.%' and criado_em > now() - interval '1 hour'`;
  for (const nome of ['Alice', 'Theo', 'Pedro', 'Lia', 'Caio']) expect(textos.map((x) => x.t).join(' ')).not.toContain(nome);
});

/** Grupo novo de Ana com Bruno, Carla e Eva, o Amigos Kids ligado e uma criança de Ana e outra de Bruno. */
async function grupoComKids(browser: import('@playwright/test').Browser, nome: string) {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', `Teste E2E Kids ${nome} ${Date.now() % 100000}`);
  await ana.fill('#limite', '6');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  const g = ana.url().split('/').pop()!;
  outrosGrupos.push(g);
  const [cv] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${g} and revogado_em is null`;
  const bruno = await entrar(browser, 'bruno@example.com');
  await entrarNoGrupo(bruno, cv!.codigo, g);
  const carla = await entrar(browser, 'carla@example.com');
  await entrarNoGrupo(carla, cv!.codigo, g);
  const eva = await entrar(browser, 'eva@example.com');
  await entrarNoGrupo(eva, cv!.codigo, g);
  await ana.goto(`/grupos/${g}/organizacao`);
  await ana.getByRole('button', { name: 'Ligar o Amigos Kids', exact: true }).click();
  await expect(ana.getByRole('link', { name: 'Organizar o Amigos Kids' })).toBeVisible();
  await cadastrar(ana, g, 'Alice', '5');
  await cadastrar(bruno, g, 'Pedro', '7');
  return { g, ana, bruno, carla };
}

test('a caixa no sorteio dos adultos sorteia as crianças junto', async ({ browser }) => {
  const { g, ana, carla } = await grupoComKids(browser, 'junto');
  const caixa = ana.getByRole('checkbox', { name: 'Sortear as crianças do Amigos Kids junto' });

  // Com 2 crianças, a caixa aparece desmarcada e travada, com o motivo.
  await ana.goto(`/grupos/${g}`);
  await ana.getByRole('button', { name: 'Fazer o sorteio agora' }).click();
  await expect(caixa).toBeDisabled();
  await expect(caixa).not.toBeChecked();
  await expect(ana.locator('main')).toContainText('2 crianças até agora. Precisa de pelo menos 3 crianças para sortear.');
  await ana.getByRole('button', { name: 'Voltar' }).click();

  // Com 3 crianças de casas diferentes, vem marcada; os dois sorteios saem de uma vez.
  await cadastrar(carla, g, 'Lia', '4');
  await ana.goto(`/grupos/${g}`);
  await ana.getByRole('button', { name: 'Fazer o sorteio agora' }).click();
  await expect(caixa).toBeEnabled();
  await expect(caixa).toBeChecked();
  await ana.getByRole('button', { name: /^Sortear agora para/ }).click();
  await expect(ana.locator('main')).toContainText('Sorteio feito');
  await expect.poll(async () => (await sql<{ status: string }[]>`select status from public.kids_rodas where grupo_id = ${g}`)[0]?.status).toBe('sorteado');
  const [grupo] = await sql<{ status: string }[]>`select status from public.grupos where id = ${g}`;
  expect(grupo?.status).toBe('sorteado');
  expect((await sql`select id from public.kids_atribuicoes where grupo_id = ${g}`).length).toBe(3);
  await expect(ana.locator('main')).not.toContainText('As crianças do Amigos Kids ainda não foram sorteadas.');

  // Sem par na tela de quem organiza.
  expect(await ana.locator('main').innerText()).not.toMatch(/(Alice|Pedro|Lia) tirou/);
});

test('o botão Sortear as crianças no início do Amigos Kids', async ({ browser }) => {
  const { g, ana, bruno, carla } = await grupoComKids(browser, 'botao');
  await cadastrar(carla, g, 'Lia', '4');
  const sortear = ana.getByRole('button', { name: 'Sortear as crianças', exact: true });

  // Quem não organiza o Amigos Kids não vê o botão.
  await bruno.goto(`/grupos/${g}/amigos-kids`);
  await expect(bruno.getByRole('button', { name: 'Sortear as crianças', exact: true })).toHaveCount(0);
  await expect(bruno.getByRole('button', { name: 'Desfazer o sorteio das crianças' })).toHaveCount(0);

  await ana.goto(`/grupos/${g}/amigos-kids`);
  await expect(sortear).toHaveClass(/btn-gold/);
  await sortear.click();
  await ana.getByRole('button', { name: 'Sortear 3 crianças' }).click();
  await expect(ana.locator('main')).toContainText('Sorteio feito. Avise as famílias.');
  await expect.poll(async () => (await sql<{ status: string }[]>`select status from public.kids_rodas where grupo_id = ${g}`)[0]?.status).toBe('sorteado');
  // O sorteio dos adultos não foi tocado.
  const [grupo] = await sql<{ status: string }[]>`select status from public.grupos where id = ${g}`;
  expect(grupo?.status).toBe('aberto');

  // Depois do sorteio: sortear de novo e desfazer, ali mesmo.
  await ana.goto(`/grupos/${g}/amigos-kids`);
  await expect(ana.getByRole('button', { name: 'Sortear as crianças de novo' })).toBeVisible();
  await ana.getByRole('button', { name: 'Desfazer o sorteio das crianças' }).click();
  await ana.getByRole('button', { name: 'Desfazer o sorteio das crianças' }).click();
  await expect.poll(async () => (await sql<{ status: string }[]>`select status from public.kids_rodas where grupo_id = ${g}`)[0]?.status).toBe('aberto');
  await ana.goto(`/grupos/${g}/amigos-kids`);
  await expect(sortear).toBeVisible();
});
