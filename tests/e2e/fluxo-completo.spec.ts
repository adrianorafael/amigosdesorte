/**
 * CT-001 a CT-040 resumidos num fluxo: criar, convidar, entrar pelo link sem estar logado,
 * sortear, abrir a porta, conversar anonimamente, e conferir que nada vaza.
 */
import { test, expect } from '@playwright/test';
import { entrar, sql } from './ajuda';

const TURMA = { bruno: 'Bruno', carla: 'Carla', davi: 'Davi' } as const;
let grupoId = '';

// O login de teste tem limite por IP; rodadas seguidas da suíte esbarram nele.
test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'criar-grupo:%' or chave like 'sorteio:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E %' or nome like 'Descartável %'`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  await sql.end();
});

test('fluxo completo do amigo secreto', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', `Teste E2E ${Date.now() % 100000}`);
  await ana.fill('#limite', '5');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = ana.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;
  const codigo = c!.codigo;
  expect(codigo).toMatch(/^[A-Z2-9]{8}$/);

  // Convite público mostra só nome, capa, descrição e número de participantes.
  const anonimo = await (await browser.newContext()).newPage();
  await anonimo.goto(`/convite/${codigo.slice(0, 4).toLowerCase()}-${codigo.slice(4)}`);
  await expect(anonimo).toHaveURL(new RegExp(`/convite/${codigo}$`));
  await expect(anonimo.locator('main')).not.toContainText('Ana Prado');

  for (const quem of Object.keys(TURMA)) {
    const p = await entrar(browser, `${quem}@example.com`);
    await p.goto(`/convite/${codigo}`);
    await p.getByRole('button', { name: /Entrar no grupo/ }).click();
    await p.waitForURL(`/grupos/${grupoId}`);
    await p.context().close();
  }
  const [g] = await sql<{ total_membros: number }[]>`select total_membros from public.grupos where id = ${grupoId}`;
  expect(g!.total_membros).toBe(4);

  // Quem está fora do grupo não abre a página dele.
  const eva = await entrar(browser, 'eva@example.com');
  const resposta = await eva.goto(`/grupos/${grupoId}`);
  expect(resposta?.status()).toBe(404);
  // O layout do grupo faz a mesma checagem: as abas e as subpáginas também dão 404, sem o nome.
  for (const sub of ['mural', 'participantes', 'lista-de-desejos', 'organizacao']) {
    const r = await eva.goto(`/grupos/${grupoId}/${sub}`);
    expect(r?.status()).toBe(404);
    expect(await eva.locator('body').innerText()).not.toContain('Teste E2E');
  }

  // Participante não abre a organização.
  const carla = await entrar(browser, 'carla@example.com');
  expect((await carla.goto(`/grupos/${grupoId}/organizacao`))?.status()).toBe(404);

  // Lista de desejos a partir do próximo passo, em dois toques.
  await carla.goto(`/grupos/${grupoId}`);
  await carla.getByRole('link', { name: 'Criar minha lista de desejos' }).click();
  // Lista vazia: o botão do primeiro desejo abre a folha; Salvar fecha e o item aparece.
  await carla.getByRole('button', { name: 'Adicionar o primeiro desejo' }).click();
  const folha = carla.locator('dialog.ld-folha[open]');
  await folha.getByLabel('O que você quer ganhar').fill('Caneca térmica');
  await folha.getByRole('button', { name: 'Salvar' }).click();
  await expect(folha).toBeHidden();
  await expect(carla.locator('.ld-aviso')).toHaveText('Desejo adicionado.');
  await expect(carla.locator('.ld-contador')).toHaveText('1 de 20');
  await expect(carla.getByRole('button', { name: 'Adicionar desejo' })).toBeFocused();
  await expect(carla.getByRole('button', { name: 'Excluir Caneca térmica' })).toBeVisible();
  // O "+" abre a mesma folha para o segundo desejo.
  await carla.getByRole('button', { name: 'Adicionar desejo' }).click();
  await folha.getByLabel('O que você quer ganhar').fill('Livro de receitas');
  await folha.getByRole('button', { name: 'Salvar' }).click();
  await expect(carla.locator('.ld-contador')).toHaveText('2 de 20');
  // O lápis edita.
  await carla.getByRole('button', { name: 'Editar Livro de receitas' }).click();
  await expect(folha.getByLabel('O que você quer ganhar')).toHaveValue('Livro de receitas');
  await folha.getByLabel('O que você quer ganhar').fill('Livro de contos');
  await folha.getByLabel('Preço aproximado').fill('59,90');
  await folha.getByRole('button', { name: 'Salvar' }).click();
  await expect(folha).toBeHidden();
  await expect(carla.locator('.ld-lista')).toContainText('Livro de contos');
  await expect(carla.locator('.ld-lista')).toContainText('59,90');
  // A lixeira pede confirmação; Cancelar não apaga, Excluir apaga.
  await carla.getByRole('button', { name: 'Excluir Livro de contos' }).click();
  await folha.getByRole('button', { name: 'Cancelar' }).click();
  await expect(carla.locator('.ld-contador')).toHaveText('2 de 20');
  await carla.getByRole('button', { name: 'Excluir Livro de contos' }).click();
  await folha.getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(carla.locator('.ld-contador')).toHaveText('1 de 20');
  await expect(carla.locator('.ld-lista')).not.toContainText('Livro de contos');
  // As abas do grupo: Início marcado, Quem tirei trancada antes do sorteio, sem engrenagem para quem participa.
  await carla.goto(`/grupos/${grupoId}`);
  const abas = carla.getByRole('navigation', { name: 'Páginas do grupo' });
  await expect(abas.getByRole('link', { name: 'Início' })).toHaveAttribute('aria-current', 'page');
  await expect(carla.getByRole('link', { name: 'Organizar o grupo' })).toHaveCount(0);
  await abas.getByRole('link', { name: /Quem tirei/ }).click();
  await carla.waitForURL(/\/quem-tirei$/);
  await expect(carla.locator('main')).toContainText('Abre depois do sorteio');
  await abas.getByRole('link', { name: 'Minha lista' }).click();
  await carla.waitForURL(/\/lista-de-desejos$/);
  await expect(abas.getByRole('link', { name: 'Minha lista' })).toHaveAttribute('aria-current', 'page');

  // A gaveta só troca de contexto: Meus grupos, os grupos (o atual marcado), Criar grupo,
  // Entrar com código, Ajuda e Fale conosco. Nada das páginas do grupo, nada de Avisos.
  await carla.locator('.botao-menu').click();
  const gaveta = carla.locator('dialog.gaveta');
  await expect(gaveta).toBeVisible();
  await expect(gaveta.locator('a.on', { hasText: 'Teste E2E' })).toHaveAttribute('aria-current', 'true');
  for (const nome of ['Meus grupos', 'Criar grupo', 'Entrar com código', 'Ajuda', 'Fale conosco']) {
    await expect(gaveta.getByRole('link', { name: nome })).toBeVisible();
  }
  for (const nome of ['Avisos', 'Mural', 'Minha lista', 'Organizar o grupo']) {
    await expect(gaveta.getByRole('link', { name: nome })).toHaveCount(0);
  }
  await carla.keyboard.press('Escape');
  await expect(gaveta).toBeHidden();

  // Mural em página própria.
  await carla.goto(`/grupos/${grupoId}/mural`);
  await carla.getByLabel('Escrever no mural').fill('Troca no sábado?');
  await carla.getByRole('button', { name: 'Publicar' }).click();
  await expect(carla.locator('.lista-posts')).toContainText('Troca no sábado?');
  await carla.context().close();

  // Sorteio, na página da organização.
  await ana.goto(`/grupos/${grupoId}/organizacao`);
  await ana.getByRole('button', { name: /Fazer o sorteio agora/ }).click();
  await ana.getByRole('button', { name: /Sortear agora para/ }).click();
  await expect(ana.locator('.sucesso')).toContainText('Sorteio número 1');

  // Bruno abre a porta: o nome não vem no HTML antes do toque.
  const bruno = await entrar(browser, 'bruno@example.com');
  await bruno.goto(`/grupos/${grupoId}/quem-tirei`);
  const antes = await bruno.content();
  for (const nome of ['Carla', 'Davi', 'Ana Prado']) expect(antes).not.toContain(nome);
  await bruno.locator('button.leaf').click();
  const tirado = (await bruno.locator('.inside .nm').textContent())!.trim();
  expect(['Ana', 'Carla', 'Davi']).toContain(tirado);

  // Mensagem anônima: chega como "Seu amigo secreto", sem o nome de quem escreveu. O endereço
  // antigo da conversa abre a janela do chat nela, no início do grupo.
  await bruno.goto(`/grupos/${grupoId}/mensagens/para-quem-tirei`);
  await expect(bruno).toHaveURL(`/grupos/${grupoId}`);
  await expect(bruno.locator('.chat-painel.aberto .chat-titulo')).toHaveText(tirado);
  await bruno.fill('#chat-painel-texto', 'Qual o seu tamanho de camiseta?');
  await bruno.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(bruno.locator('.msg')).toContainText('camiseta');
  await expect(bruno.locator('.msg.pendente')).toHaveCount(0);
  const email = tirado === 'Ana' ? 'ana' : tirado.toLowerCase();
  const destino = tirado === 'Ana' ? ana : await entrar(browser, `${email}@example.com`);
  await destino.goto(`/grupos/${grupoId}/mensagens/de-quem-me-tirou`);
  const janela = destino.locator('.chat-painel.aberto');
  await expect(janela.locator('.chat-titulo')).toHaveText('Seu amigo secreto');
  await expect(janela.locator('.msg')).toContainText('camiseta');
  expect(await janela.innerText()).not.toContain('Bruno');

  // A organizadora não vê quem tirou quem.
  await ana.goto(`/grupos/${grupoId}/participantes`);
  const lista = await ana.locator('main').innerText();
  expect(lista).not.toMatch(/tirou|→/i);
});

test('código inexistente e formato inválido dão o mesmo 404', async ({ page }) => {
  const a = await page.goto('/convite/ABCD2345');
  const textoA = await page.locator('main').innerText();
  const b = await page.goto('/convite/xx');
  const textoB = await page.locator('main').innerText();
  expect(a?.status()).toBe(404);
  expect(b?.status()).toBe(404);
  expect(textoA).toBe(textoB);
});

test('organizadora exclui o grupo digitando o nome', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  const nome = `Descartável ${Date.now() % 100000}`;
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', nome);
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  const id = ana.url().split('/').pop()!;
  await ana.getByRole('link', { name: 'Organizar o grupo' }).click();
  await ana.waitForURL(/\/organizacao$/);
  await ana.getByRole('button', { name: 'Excluir o grupo' }).click();
  const confirmar = ana.getByRole('button', { name: 'Excluir para sempre' });
  await expect(confirmar).toBeDisabled();
  await ana.getByLabel(`Digite ${nome} para confirmar`).fill(nome);
  await confirmar.click();
  await ana.waitForURL(/\/grupos$/);
  const [g] = await sql`select 1 from public.grupos where id = ${id}`;
  expect(g).toBeUndefined();
});

test('menu da conta: abre, fecha com Escape e só mostra a Administração ao admin', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.setViewportSize({ width: 390, height: 800 });
  await ana.goto('/grupos');
  const gatilho = ana.locator('.menu-conta > summary');
  await gatilho.focus();
  await ana.keyboard.press('Enter');
  await expect(ana.getByRole('link', { name: /Minha conta/ })).toBeVisible();
  await expect(ana.locator('.menu-conta')).not.toContainText('Atendimentos');
  await ana.keyboard.press('Escape');
  await expect(ana.locator('.menu-conta')).not.toHaveAttribute('open', '');
  await expect(gatilho).toBeFocused();
  await gatilho.click();
  await ana.getByRole('link', { name: /Minha conta/ }).click();
  await ana.waitForURL(/\/minha-conta$/);
  await expect(ana.locator('.menu-conta')).not.toHaveAttribute('open', '');
  // O nome fica sempre à direita, visível no celular.
  await expect(gatilho).toContainText('Ana');

  // Gaveta à esquerda: Escape fecha e o foco volta ao botão.
  const botao = ana.locator('.botao-menu');
  await botao.click();
  await expect(ana.locator('dialog.gaveta')).toBeVisible();
  await ana.keyboard.press('Escape');
  await expect(ana.locator('dialog.gaveta')).toBeHidden();
  await expect(botao).toBeFocused();
  await ana.context().close();

  const admin = await entrar(browser, 'admin@example.com');
  await admin.goto('/grupos');
  await admin.locator('.menu-conta > summary').click();
  await expect(admin.getByRole('link', { name: 'Administração: Painel' })).toBeVisible();
  await expect(admin.getByRole('link', { name: 'Administração: Atendimentos' })).toBeVisible();
  await admin.context().close();
});

test('área logada exige login', async ({ page }) => {
  await page.goto('/grupos');
  await expect(page).toHaveURL(/\/entrar$/);
});
