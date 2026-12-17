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
let codigo = '';
const NUMERO_A = numero('11', '0000');
const PIN = '274913';
const PIN_NOVO = '815302';
let convidadaId = '';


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
  codigo = g.codigo;
});

// A página do convite (20 por minuto por IP) e o login de teste (5 por e-mail) têm limite; o teste abre muitas seguidas.
test.beforeEach(async () => {
  await sql`delete from public.eventos_limite where chave like 'convite:%' or chave like 'teste:%'`;
});

test.afterAll(async () => {
  await sql`delete from public.grupos where nome like 'Celular E2E %'`;
  // Contas de convidado criadas por esta execução (e-mail interno, nunca enviado).
  // scan-secrets:allow (domínio interno fictício, não é e-mail de ninguém)
  await sql`delete from auth.users u using public.celulares c where c.usuario_id = u.id and c.numero like ${'%' + sufixo} and u.email like '%@celular.invalid'`;
  if (convidadaId) await sql`delete from auth.users where id = ${convidadaId}`;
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

  const a = NUMERO_A;
  const b = numero('21', '0000');
  // Um celular por linha: o + e o Enter abrem a próxima linha, já com a máscara.
  await ana.getByLabel('Celular 1', { exact: true }).fill(a);
  await expect(ana.getByLabel('Celular 1', { exact: true })).toHaveValue(formatar(a));
  // O + amarelo logo depois do campo abre a linha de baixo; a de cima ganha o X de tirar.
  const mais = ana.getByRole('button', { name: 'Adicionar mais um celular' });
  await mais.click();
  await expect(ana.getByLabel('Celular 2', { exact: true })).toBeFocused();
  await expect(mais).toHaveCount(1);
  await expect(ana.getByRole('button', { name: 'Tirar o celular 1' })).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Tirar o celular 2' })).toHaveCount(0);
  await ana.keyboard.type(b);
  await ana.keyboard.press('Enter');
  await ana.getByLabel('Celular 3', { exact: true }).fill('20900001234');
  await ana.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(ana.getByRole('status').filter({ hasText: 'Lista salva: 2 números entraram.' })).toBeVisible();
  await expect(ana.getByRole('status').filter({ hasText: 'Esse DDD não existe.' })).toBeVisible();
  await expect(ana.getByLabel(/^Celular \d$/)).toHaveCount(1);
  await expect(ana.getByLabel('Celular 1', { exact: true })).toHaveValue('(20) 90000-1234'); // scan-secrets:allow DDD 20 não existe
  const lista = ana.locator('.lista-celulares');
  await expect(lista.locator('li')).toHaveCount(2);
  await expect(lista).toContainText(formatar(a));
  await expect(lista).toContainText('Ainda não entrou');

  // Repetido é ignorado com o aviso (RN-232).
  await ana.getByLabel('Celular 1', { exact: true }).fill(b);
  await ana.getByRole('button', { name: 'Salvar', exact: true }).click();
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

test('CT-253: enviar arquivo de telefones põe cada número numa linha para conferir', async ({ browser }) => {
  const g = await novoGrupo(`Celular E2E arquivo ${sufixo}`, true);
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${g.id}/organizacao/celulares`);
  const enviar = async (nome: string, texto: string) => {
    const [escolha] = await Promise.all([ana.waitForEvent('filechooser'), ana.getByRole('button', { name: 'Enviar arquivo' }).click()]);
    await escolha.setFiles({ name: nome, mimeType: 'text/plain', buffer: Buffer.from(texto) });
  };
  // Letra no arquivo: recusado inteiro, com a linha.
  await enviar('ruim.txt', `${numero('31', '0101')}\nTia Cida ${numero('31', '0102')}`);
  await expect(ana.getByRole('status').filter({ hasText: 'Confira a linha 2.' })).toBeVisible();
  await expect(ana.getByLabel(/^Celular \d+$/)).toHaveCount(1);

  // Separadores misturados, +55 na frente, máscara e um número curto.
  const c = numero('31', '0201');
  const d = numero('41', '0202');
  const e = numero('51', '0203');
  const mascarado = `(${e.slice(0, 2)}) ${e.slice(2, 7)}-${e.slice(7)}`;
  await enviar('lista.csv', `${c}; +55 ${d}\r\n${mascarado}, 12345\n${c}`);
  await expect(ana.getByRole('status').filter({ hasText: '4 números lidos do arquivo. 1 precisa de correção' })).toBeVisible();
  await expect(ana.getByLabel('Celular 1', { exact: true })).toHaveValue(formatar(c));
  await expect(ana.getByLabel('Celular 2', { exact: true })).toHaveValue(formatar(d));
  await expect(ana.getByLabel('Celular 3', { exact: true })).toHaveValue(formatar(e));
  await expect(ana.getByLabel('Celular 4', { exact: true })).toHaveValue('12345');
  await expect(ana.getByText('Use 11 dígitos (DDD e número) ou 13 começando com 55.')).toBeVisible();
  // Dá para corrigir na tela antes de adicionar.
  const f = numero('61', '0204');
  await ana.getByLabel('Celular 4', { exact: true }).fill(f);
  await expect(ana.getByText('Use 11 dígitos (DDD e número) ou 13 começando com 55.')).toHaveCount(0);
  await ana.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(ana.getByRole('status').filter({ hasText: 'Lista salva: 4 números entraram.' })).toBeVisible();
  await expect(ana.locator('.lista-celulares li')).toHaveCount(4);
  await ana.context().close();
  await sql`delete from public.grupos where id = ${g.id}`;
});

test('CT-223: sem a opção ligada, o convite não mostra a entrada pelo celular', async ({ browser }) => {
  const g = await novoGrupo(`Celular E2E desligado ${sufixo}`, false);
  const p = await semLogin(browser);
  await p.goto(`/convite/${g.codigo}`);
  await expect(p.getByRole('button', { name: 'Entrar com email' })).toBeVisible();
  await expect(p.getByText('Entrar com número de telefone')).toHaveCount(0);
  expect((await p.goto(`/convite/${g.codigo}/celular`))?.status()).toBe(404);
  for (const caminho of ['/', '/entrar']) {
    await p.goto(caminho);
    await expect(p.getByText('Entrar com número de telefone')).toHaveCount(0);
  }
  await p.context().close();
});


/** Envia um PIN e espera a resposta (o botão volta de "Entrando" para "Entrar"). */
async function tentarPin(p: Page, pin: string) {
  await p.getByLabel('Digite o seu PIN').fill(pin);
  await p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(p.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled();
}

async function digitarNumero(p: Page, n: string) {
  await p.goto(`/convite/${codigo}`);
  await p.getByRole('link', { name: 'Entrar com número de telefone' }).click();
  await p.waitForURL(`/convite/${codigo}/celular`);
  await p.getByLabel('Seu celular').fill(n);
  await expect(p.getByLabel('Seu celular')).toHaveValue(formatar(n));
  await p.getByRole('button', { name: 'Continuar' }).click();
}

const avisosDeTodosEntraram = async () => {
  const [n] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.notificacoes where grupo_id = ${grupoId} and tipo = 'todos_entraram'
       and usuario_id = (select usuario_id from public.membros where grupo_id = ${grupoId} and papel = 'organizador')`;
  return n!.n;
};

test('CT-224: primeiro acesso com número da lista entra no grupo e quem organiza vê o nome', async ({ browser }) => {
  // Lista com um número ainda fora: nada de aviso de sorteio (RN-248).
  expect(await avisosDeTodosEntraram()).toBe(0);
  const p = await semLogin(browser);
  await digitarNumero(p, NUMERO_A);
  await p.waitForURL(`/convite/${codigo}/celular/primeiro-acesso`);
  await expect(p.getByText(formatar(NUMERO_A))).toBeVisible();
  await p.getByLabel('Como você quer ser chamado?').fill('Bia');
  // PIN fraco e PINs diferentes voltam com o motivo (RN-237).
  await p.getByLabel('Crie um PIN de 6 números').fill('123456');
  await p.getByLabel('Repita o PIN').fill('123456');
  await p.getByRole('button', { name: 'Entrar no grupo' }).click();
  await expect(p.getByText('Esse PIN é fácil de adivinhar.', { exact: false })).toBeVisible();
  await expect(p.getByText('Para continuar, aceite os Termos')).toBeVisible();
  await p.getByLabel('Crie um PIN de 6 números').fill(PIN);
  await p.getByLabel('Repita o PIN').fill(PIN);
  await p.getByRole('checkbox').check();
  await p.getByRole('button', { name: 'Entrar no grupo' }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
  const [u] = await sql<{ id: string; convidado: boolean; apelido: string; email: string }[]>`
    select p.id, p.conta_de_convidado as convidado, p.apelido, u.email from public.celulares c
      join public.perfis p on p.id = c.usuario_id join auth.users u on u.id = p.id where c.numero = ${NUMERO_A}`;
  expect(u?.convidado).toBe(true);
  expect(u?.apelido).toBe('Bia');
  expect(u?.email).toMatch(/@celular\.invalid$/);
  convidadaId = u!.id;
  const [l] = await sql<{ usuario_id: string }[]>`select usuario_id from public.grupo_celulares where grupo_id = ${grupoId} and numero = ${NUMERO_A}`;
  expect(l?.usuario_id).toBe(convidadaId);
  // O PIN só existe como bcrypt no banco.
  const [h] = await sql<{ pin_hash: string }[]>`select pin_hash from public.celulares where usuario_id = ${convidadaId}`;
  expect(h?.pin_hash).toMatch(/^\$2a\$10\$/);
  expect(h?.pin_hash).not.toContain(PIN);

  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/organizacao/celulares`);
  await expect(ana.locator('.lista-celulares')).toContainText('Entrou como Bia');
  // CT-234: era o último número da lista e o grupo tem 3 pessoas: quem organiza recebe um aviso só.
  expect(await avisosDeTodosEntraram()).toBe(1);
  await ana.goto('/avisos');
  await expect(ana.getByText('Está na hora de fazer o sorteio.', { exact: false }).first()).toBeVisible();
  await ana.context().close();
  await p.context().close();
});

test('CT-225: número fora da lista e número já usado recebem a mesma mensagem', async ({ browser }) => {
  const carla = await idDe('carla@example.com');
  const usado = numero('31', '0000');
  await sql`insert into public.grupo_celulares (grupo_id, numero, usuario_id) values (${grupoId}, ${usado}, ${carla})`;
  const p = await semLogin(browser);
  const frase = 'Esse número não está na lista deste grupo. Fale com quem organiza.';
  for (const n of [numero('41', '0000'), usado]) {
    await digitarNumero(p, n);
    await expect(p.getByRole('status').filter({ hasText: frase })).toBeVisible();
    await expect(p).toHaveURL(`/convite/${codigo}/celular`);
  }
  // Formato errado: as mensagens de RN-231.
  await p.getByLabel('Seu celular').fill('11800000000');
  await p.getByRole('button', { name: 'Continuar' }).click();
  await expect(p.getByRole('status').filter({ hasText: 'Celular começa com 9 depois do DDD.' })).toBeVisible();
  await sql`delete from public.grupo_celulares where grupo_id = ${grupoId} and numero = ${usado}`;
  await p.context().close();
});

test('CT-226: segundo acesso em outro navegador entra na mesma conta com o PIN', async ({ browser }) => {
  const p = await semLogin(browser);
  await digitarNumero(p, NUMERO_A);
  await p.waitForURL(`/convite/${codigo}/celular/pin`);
  await p.getByRole('button', { name: 'Esqueci meu PIN' }).click();
  await expect(p.getByText('Peça para quem organiza o grupo zerar o seu PIN.')).toBeVisible();
  await p.getByLabel('Digite o seu PIN').fill('999111');
  await p.getByRole('button', { name: 'Entrar' }).click();
  await expect(p.getByRole('status').filter({ hasText: 'Não deu para entrar com esse celular e PIN.' })).toBeVisible();
  await p.getByLabel('Digite o seu PIN').fill(PIN);
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
  await p.goto('/minha-conta');
  await expect(p.getByText(`Você entra pelo celular ${formatar(NUMERO_A)}`)).toBeVisible();
  await expect(p.getByText('@celular.invalid')).toHaveCount(0);
  // CT-228 (parte local): a conta de convidado vê "Completar a conta com Google". O Google
  // de verdade só existe no preview; aqui o Supabase local recusa, e a conta fica como estava.
  await expect(p.getByRole('heading', { name: 'Completar a conta' })).toBeVisible();
  await p.getByRole('button', { name: 'Completar a conta com Google' }).click();
  await expect(p.getByRole('status').filter({ hasText: 'Não conseguimos abrir o Google agora.' })).toBeVisible();
  await p.goto('/minha-conta/nao-deu-certo');
  await expect(p.getByRole('heading', { name: 'Não deu para completar a conta' })).toBeVisible();
  await p.context().close();
});

test('CT-SEC-208: 5 PINs errados bloqueiam o número; o limite por IP recusa a 31ª tentativa', async ({ browser }) => {
  const p = await semLogin(browser);
  await digitarNumero(p, NUMERO_A);
  await p.waitForURL(`/convite/${codigo}/celular/pin`);
  for (let i = 0; i < 5; i++) {
    await tentarPin(p, `90812${i}`);
    await expect(p.getByRole('status').filter({ hasText: 'Não deu para entrar com esse celular e PIN.' })).toBeVisible();
  }
  const [b] = await sql<{ bloqueado: boolean }[]>`select bloqueado_ate > now() + interval '14 minutes' as bloqueado from public.celulares where numero = ${NUMERO_A}`;
  expect(b?.bloqueado).toBe(true);
  // Bloqueado, nem o PIN certo entra, e a mensagem é a mesma.
  await tentarPin(p, PIN);
  await expect(p.getByRole('status').filter({ hasText: 'Não deu para entrar com esse celular e PIN.' })).toBeVisible();
  await expect(p).toHaveURL(`/convite/${codigo}/celular/pin`);
  await sql`update public.celulares set bloqueado_ate = null, pin_erros = 0 where numero = ${NUMERO_A}`;

  // Limite por IP: completa 30 eventos na chave deste IP e tenta de novo.
  const [c] = await sql<{ chave: string; n: number }[]>`
    select chave, count(*)::int as n from public.eventos_limite where chave like 'celular:ip:%' group by chave order by max(criado_em) desc limit 1`;
  for (let i = c!.n; i < 30; i++) await sql`insert into public.eventos_limite (chave) values (${c!.chave})`;
  await tentarPin(p, PIN);
  await expect(p.getByRole('status').filter({ hasText: 'Muitas tentativas.' })).toBeVisible();
  await sql`delete from public.eventos_limite where chave like 'celular:ip:%'`;
  await p.context().close();
});

test('CT-227 e CT-SEC-211: a conta de convidado não cria grupo, não organiza e não muda o nome', async ({ browser }) => {
  const p = await semLogin(browser);
  await digitarNumero(p, NUMERO_A);
  await p.getByLabel('Digite o seu PIN').fill(PIN);
  await p.getByRole('button', { name: 'Entrar' }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
  await expect(p.getByRole('link', { name: 'Organizar o grupo' })).toHaveCount(0);
  await p.getByRole('button', { name: 'Menu' }).click();
  await expect(p.getByRole('link', { name: 'Meus grupos' }).first()).toBeVisible();
  await expect(p.getByRole('link', { name: 'Criar grupo' })).toHaveCount(0);
  await p.keyboard.press('Escape');
  await p.goto('/criar-grupo');
  await expect(p.getByText('Para criar um grupo, complete a sua conta com o Google.')).toBeVisible();
  await expect(p.locator('#nome')).toHaveCount(0);
  expect((await p.goto(`/grupos/${grupoId}/organizacao`))?.status()).toBe(404);
  await p.goto('/minha-conta');
  await expect(p.locator('input[name=apelido]')).toHaveCount(0);

  // A ação chamada direto pela conta de convidado: o formulário da Ana, enviado com a sessão da convidada.
  const sessaoDaConvidada = await p.context().cookies();
  const casos = [
    { caminho: '/criar-grupo', campo: '#nome', valor: `Celular E2E proibido ${sufixo}`, botao: 'main button[type=submit]' },
    { caminho: '/minha-conta', campo: 'input[name=apelido]', valor: 'Invasora', botao: 'form:has(input[name=apelido]) button[type=submit]' },
  ];
  for (const c of casos) {
    const ana = await entrar(browser, 'ana@example.com');
    await ana.goto(c.caminho);
    await ana.fill(c.campo, c.valor);
    await ana.context().clearCookies();
    await ana.context().addCookies(sessaoDaConvidada);
    await ana.locator(c.botao).click();
    await expect(ana.getByRole('status').filter({ hasText: 'Para isso, complete a sua conta com o Google em Minha conta.' })).toBeVisible();
    await ana.context().close();
  }
  const [g] = await sql<{ n: number }[]>`select count(*)::int as n from public.grupos where nome = ${`Celular E2E proibido ${sufixo}`}`;
  expect(g!.n).toBe(0);
  const [pf] = await sql<{ apelido: string }[]>`select apelido from public.perfis where id = ${convidadaId}`;
  expect(pf?.apelido).toBe('Bia');
  await p.context().close();
});

test('CT-233: zerar o PIN; o próximo acesso cria um PIN novo e a conta é a mesma', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/organizacao/celulares`);
  await ana.getByRole('button', { name: `Opções para ${formatar(NUMERO_A)}` }).click();
  await ana.getByRole('menuitem', { name: 'Zerar o PIN' }).click();
  await ana.locator('dialog[open]').getByRole('button', { name: 'Zerar o PIN' }).click();
  await expect(ana.locator('dialog[open]')).toHaveCount(0);
  await ana.context().close();

  const p = await semLogin(browser);
  await digitarNumero(p, NUMERO_A);
  await p.waitForURL(`/convite/${codigo}/celular/primeiro-acesso`);
  await expect(p.getByRole('heading', { name: 'Crie um PIN novo' })).toBeVisible();
  await expect(p.getByLabel('Como você quer ser chamado?')).toHaveCount(0);
  await p.getByLabel('Crie um PIN de 6 números').fill(PIN_NOVO);
  await p.getByLabel('Repita o PIN').fill(PIN_NOVO);
  await p.getByRole('button', { name: 'Salvar o PIN e entrar' }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
  const [c] = await sql<{ usuario_id: string }[]>`select usuario_id from public.celulares where numero = ${NUMERO_A}`;
  expect(c?.usuario_id).toBe(convidadaId);
  await p.context().close();
});

test('CT-232: liberar o número de novo tira a pessoa do grupo e o número volta para a lista', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${grupoId}/organizacao/celulares`);
  await ana.getByRole('button', { name: `Opções para ${formatar(NUMERO_A)}` }).click();
  await ana.getByRole('menuitem', { name: 'Liberar o número de novo' }).click();
  const dialogo = ana.locator('dialog[open]');
  await expect(dialogo).toContainText('Bia sai do grupo e o número volta para a lista.');
  await dialogo.getByRole('button', { name: 'Liberar o número' }).click();
  await expect(dialogo).toHaveCount(0);
  await expect(ana.locator('.lista-celulares')).toContainText('Ainda não entrou');
  const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.membros where grupo_id = ${grupoId} and usuario_id = ${convidadaId}`;
  expect(m!.n).toBe(0);
  const [c] = await sql<{ n: number }[]>`select count(*)::int as n from public.celulares where numero = ${NUMERO_A}`;
  expect(c!.n).toBe(0);
  await ana.context().close();
});

test('CT-222b: com a opção ligada, quem organiza adiciona em Convidar e vê a lista na Turma', async ({ browser }) => {
  const g = await novoGrupo(`Celular E2E paginas ${sufixo}`, true);
  const n = numero('31', '0000');
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto(`/grupos/${g.id}/chamar-a-turma`);
  await expect(ana.getByRole('heading', { name: 'Adicionar números' })).toBeVisible();
  await expect(ana.getByRole('button', { name: 'Enviar arquivo' })).toBeVisible();
  await ana.getByLabel('Celular 1', { exact: true }).fill(n);
  await expect(ana.getByRole('button', { name: 'Adicionar mais um celular' })).toBeVisible();
  await ana.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(ana.getByRole('status').filter({ hasText: 'Lista salva: 1 número entrou.' })).toBeVisible();
  // Convidar não mostra a lista.
  await expect(ana.locator('.lista-celulares')).toHaveCount(0);

  await ana.goto(`/grupos/${g.id}/participantes`);
  await expect(ana.getByRole('heading', { name: 'Lista de celulares' })).toBeVisible();
  await expect(ana.getByText('1 número, ninguém entrou ainda.')).toBeVisible();
  const lista = ana.locator('.lista-celulares');
  await expect(lista.locator('li')).toHaveCount(1);
  await expect(lista).toContainText(formatar(n));
  await expect(lista).toContainText('Ainda não entrou');
  // A Turma não oferece adicionar.
  await expect(ana.getByRole('heading', { name: 'Adicionar números' })).toHaveCount(0);

  await ana.getByRole('button', { name: `Opções para ${formatar(n)}` }).click();
  await ana.getByRole('menuitem', { name: 'Remover da lista' }).click();
  await ana.locator('dialog[open]').getByRole('button', { name: 'Remover' }).click();
  await expect(ana.getByText('Nenhum número ainda.')).toBeVisible();
  await expect(lista.locator('li')).toHaveCount(0);
  await ana.context().close();

  // CT-SEC-209: participante não vê nenhuma das duas seções, nem números.
  await sql`insert into public.grupo_celulares (grupo_id, numero) values (${g.id}, ${n})`;
  const carla = await entrar(browser, 'carla@example.com');
  for (const caminho of [`/grupos/${g.id}/chamar-a-turma`, `/grupos/${g.id}/participantes`]) {
    await carla.goto(caminho);
    await expect(carla.locator('main')).toBeVisible();
    await expect(carla.getByRole('heading', { name: 'Adicionar números' })).toHaveCount(0);
    await expect(carla.getByRole('heading', { name: 'Lista de celulares' })).toHaveCount(0);
    await expect(carla.locator('.lista-celulares')).toHaveCount(0);
    expect(await carla.content()).not.toContain(formatar(n));
  }
  await carla.context().close();
});

test('CT-222b: com a opção desligada, Convidar e Turma não mostram números', async ({ browser }) => {
  const g = await novoGrupo(`Celular E2E paginas off ${sufixo}`, false);
  const n = numero('41', '0000');
  await sql`insert into public.grupo_celulares (grupo_id, numero) values (${g.id}, ${n})`;
  const ana = await entrar(browser, 'ana@example.com');
  for (const caminho of [`/grupos/${g.id}/chamar-a-turma`, `/grupos/${g.id}/participantes`]) {
    await ana.goto(caminho);
    await expect(ana.locator('main')).toBeVisible();
    await expect(ana.getByRole('heading', { name: 'Adicionar números' })).toHaveCount(0);
    await expect(ana.getByRole('heading', { name: 'Lista de celulares' })).toHaveCount(0);
    await expect(ana.locator('.lista-celulares')).toHaveCount(0);
  }
  await ana.context().close();
});
