/**
 * Adendo 1 (CT-081 a CT-085, CT-SEC-130): mensagem com nome entre duas pessoas do grupo,
 * bloqueio com recusa neutra e, depois do sorteio, a linha de quem a pessoa tirou levando ao
 * canal anônimo, sem marca nenhuma para os outros. CT-089: o chat, com o balão do topo e a
 * caixa de mensagens no celular e o painel do canto no computador.
 */
import { test, expect, type Browser, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { conectar, entrar } from './ajuda';

const sql = conectar();

let grupoId = '';

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'criar-grupo:%' or chave like 'sorteio:%' or chave like 'msg-privada:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E Privadas %'`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  await sql.end();
});

/** Contexto de computador (1280 px), para o painel do canto. */
async function entrarNoComputador(browser: Browser, email: string): Promise<Page> {
  const senha = readFileSync('.env.local', 'utf8').split('\n').find((l) => l.startsWith('SENHA_USUARIOS_DE_TESTE='))!.split('=').slice(1).join('=').replace(/^"|"$/g, '');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { throw new Error(`Erro de JavaScript para ${email}: ${e.message}`); });
  await p.goto('/entrar-de-teste');
  await p.fill('#email', email);
  await p.fill('#senha', senha);
  await p.click('button[type=submit]');
  await p.waitForURL(/\/grupos$/);
  return p;
}

async function entrarNoGrupo(p: Page, codigo: string) {
  await p.goto(`/convite/${codigo}`);
  await p.getByRole('button', { name: /Entrar no grupo/ }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
}

test('mensagem com nome, bloqueio e a linha de quem eu tirei', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  const nomeDoGrupo = `Teste E2E Privadas ${Date.now() % 100000}`;
  await ana.fill('#nome', nomeDoGrupo);
  await ana.fill('#limite', '5');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = ana.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;

  const bruno = await entrar(browser, 'bruno@example.com');
  await entrarNoGrupo(bruno, c!.codigo);
  const carla = await entrar(browser, 'carla@example.com');
  await entrarNoGrupo(carla, c!.codigo);

  // Antes do sorteio já dá para escrever com nome.
  await carla.goto(`/grupos/${grupoId}/mensagens`);
  await expect(carla.locator('main')).toContainText('As conversas anônimas com o seu amigo secreto abrem depois do sorteio.');
  // CT-089: no celular o chat é um botão flutuante no canto, que abre na tela toda e fecha no X.
  await expect(carla.locator('.topbar .balao-chat')).toBeHidden();
  await carla.locator('.chat-painel-alternar').click();
  await expect(carla.locator('.chat-painel.aberto')).toBeVisible();
  await carla.getByRole('button', { name: 'Fechar as mensagens' }).click();
  await expect(carla.locator('.chat-painel-alternar')).toHaveAttribute('aria-expanded', 'false');
  // Pela caixa de mensagens: Nova mensagem, o grupo e a pessoa.
  await carla.goto('/mensagens');
  await carla.getByRole('link', { name: 'Nova mensagem' }).click();
  await carla.waitForURL('/mensagens/nova');
  await carla.locator('main section', { has: carla.getByRole('heading', { name: nomeDoGrupo }) }).getByRole('link', { name: /^Bruno/ }).click();
  await carla.waitForURL(/\/mensagens\/com\/[0-9a-f-]{36}$/);
  await carla.fill('#mensagem', 'Vai ter chocolate na troca? ');
  // O menu de emoji põe o emoji onde está o cursor, e Esc fecha a grade.
  await carla.getByRole('button', { name: 'Emojis' }).click();
  await carla.getByRole('group', { name: 'Escolha um emoji' }).getByRole('button', { name: 'presente' }).click();
  await expect(carla.locator('#mensagem')).toHaveValue('Vai ter chocolate na troca? 🎁');
  await carla.keyboard.press('Escape');
  await expect(carla.getByRole('group', { name: 'Escolha um emoji' })).toHaveCount(0);
  await carla.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(carla.locator('.msg')).toContainText('chocolate na troca? 🎁');
  await expect(carla.locator('.msg.pendente')).toHaveCount(0);
  await expect(carla.locator('.chat-rodape .erro')).toBeEmpty();
  // Na tela da conversa o botão flutuante some, para não haver duas conversas iguais.
  await expect(carla.locator('.chat-painel')).toHaveCount(0);

  // CT-SEC-130: o texto fica cifrado no banco.
  const linhas = await sql<{ texto_cifrado: string }[]>`select texto_cifrado from public.mensagens_privadas where grupo_id = ${grupoId}`;
  expect(linhas).toHaveLength(1);
  expect(linhas[0]!.texto_cifrado).not.toContain('chocolate');

  // Bruno recebe o aviso e vê a mensagem com o apelido da Carla.
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('Carla te mandou mensagem em');

  // CT-089: o botão flutuante mostra a conversa nova e abre a lista na tela toda.
  await expect(bruno.locator('.chat-painel-alternar .n')).toBeVisible();
  await bruno.locator('.chat-painel-alternar').click();
  await expect(bruno.locator('.chat-painel .chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Carla' })).toContainText('Vai ter chocolate na troca?');
  await bruno.getByRole('button', { name: 'Fechar as mensagens' }).click();
  await bruno.goto('/mensagens');
  const daCarlaNaCaixa = bruno.locator('main .chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Carla' });
  await expect(daCarlaNaCaixa).toContainText('Vai ter chocolate na troca?');
  await expect(daCarlaNaCaixa).toContainText('1 mensagem nova');
  await expect(daCarlaNaCaixa).not.toContainText('Anônimo');
  await bruno.goto(`/grupos/${grupoId}/mensagens`);
  await expect(bruno.locator('main').getByRole('link', { name: /^Carla/ })).toContainText('1 nova');
  await bruno.locator('main').getByRole('link', { name: /^Carla/ }).click();
  await expect(bruno.locator('.msg.them')).toContainText('chocolate');
  await expect(bruno.locator('.msg.them small')).toContainText('Carla');

  // A organizadora não lê a conversa dos dois.
  await ana.goto(`/grupos/${grupoId}/mensagens`);
  await ana.locator('main').getByRole('link', { name: /^Bruno/ }).click();
  await expect(ana.locator('main')).not.toContainText('chocolate');

  // Bruno bloqueia a Carla pelo menu ⋮ da conversa; o envio dela falha sem dizer por quê.
  await bruno.getByRole('button', { name: 'Opções da conversa com Carla' }).click();
  await bruno.getByRole('menuitem', { name: 'Bloquear Carla' }).click();
  await bruno.getByRole('button', { name: 'Bloquear', exact: true }).click();
  await expect(bruno.locator('main')).toContainText('Você bloqueou Carla neste grupo.');
  await carla.reload();
  await carla.fill('#mensagem', 'Oi de novo');
  await carla.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(carla.locator('.erro')).toHaveText('Não deu para enviar.');
  await expect(carla.locator('main')).not.toContainText('bloque');
  const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.mensagens_privadas where grupo_id = ${grupoId}`;
  expect(n!.n).toBe(1);

  // Sorteio.
  await ana.goto(`/grupos/${grupoId}/organizacao`);
  await ana.getByRole('button', { name: /Fazer o sorteio agora/ }).click();
  await ana.getByRole('button', { name: /Sortear agora para/ }).click();
  await expect(ana.locator('.sucesso')).toContainText('Sorteio número 1');

  // Antes de abrir a porta, a lista da Carla não tem linha diferente.
  await carla.goto(`/grupos/${grupoId}/mensagens`);
  await expect(carla.locator('.contatos li.duplo')).toHaveCount(0);
  await carla.goto(`/grupos/${grupoId}/quem-tirei`);
  await carla.locator('button.leaf').click();
  const tirado = (await carla.locator('.inside .nm').textContent())!.trim();
  expect(['Ana', 'Bruno']).toContain(tirado);

  // Depois da porta: a linha de quem ela tirou vai para o anônimo, com "Mandar com meu nome".
  await carla.goto(`/grupos/${grupoId}/mensagens`);
  const linha = carla.locator('.contatos li.duplo');
  await expect(linha).toHaveCount(1);
  await expect(linha).toContainText(tirado);
  await expect(linha.locator('a').first()).toHaveAttribute('href', `/grupos/${grupoId}/mensagens/para-quem-tirei`);
  await expect(linha.getByRole('link', { name: /Mandar com meu nome/ })).toHaveAttribute('href', /\/mensagens\/com\/[0-9a-f-]{36}$/);
  await linha.getByRole('link', { name: /Mandar com meu nome/ }).click();
  await expect(carla.locator('.alerta')).toContainText('Isso não revela que você tirou essa pessoa, mas o que você escrever pode.');

  // Quem foi tirado pela Carla não vê marca nenhuma na linha dela.
  const destino = tirado === 'Ana' ? ana : bruno;
  await destino.goto(`/grupos/${grupoId}/mensagens`);
  const daCarla = destino.locator('.contatos li', { hasText: 'Carla' });
  await expect(daCarla).not.toHaveClass(/duplo/);
  await expect(daCarla).not.toContainText('Anônimo');

  // Na caixa de mensagens, as conversas anônimas de quem foi tirado não trazem o nome da Carla.
  await destino.goto('/mensagens');
  const anonimasDoDestino = destino.locator('main .chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Anônimo' });
  await expect(anonimasDoDestino.filter({ hasText: 'Seu amigo secreto' })).toHaveCount(1);
  for (const t of await anonimasDoDestino.allInnerTexts()) expect(t).not.toContain('Carla');
  // E a Carla vê a conversa anônima com o nome de quem ela tirou, porque abriu a porta.
  await carla.goto('/mensagens');
  await expect(carla.locator('main .chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Anônimo' }).filter({ hasText: tirado })).toHaveCount(1);

  // CT-089, computador: painel no canto, recolhível, com nova mensagem e envio sem sair da página.
  const anaPc = await entrarNoComputador(browser, 'ana@example.com');
  await anaPc.goto(`/grupos/${grupoId}`);
  const painel = anaPc.locator('.chat-painel');
  const barra = painel.locator('.chat-painel-alternar');
  if ((await barra.getAttribute('aria-expanded')) === 'true') await barra.click();
  await expect(barra).toHaveAttribute('aria-expanded', 'false');
  await barra.click();
  await expect(barra).toHaveAttribute('aria-expanded', 'true');
  await painel.getByRole('button', { name: 'Nova mensagem' }).click();
  const doGrupo = painel.locator('section', { has: anaPc.getByRole('heading', { name: /^Teste E2E Privadas/ }) });
  await doGrupo.getByRole('button', { name: /^Bruno/ }).click();
  await expect(painel.locator('.chat-titulo')).toHaveText('Bruno');
  await anaPc.fill('#chat-painel-texto', 'Mensagem pelo painel');
  await anaPc.keyboard.press('Enter');
  await expect(painel.locator('.msg.me').last()).toContainText('Mensagem pelo painel');
  await expect(anaPc).toHaveURL(`/grupos/${grupoId}`);
  // O painel lembra que estava aberto e em qual conversa.
  await anaPc.reload();
  await expect(painel.locator('.chat-titulo')).toHaveText('Bruno');
  // Esc recolhe e devolve o foco à barra; o balão do topo abre de novo sem trocar de página.
  await anaPc.locator('#chat-painel-texto').focus();
  await anaPc.keyboard.press('Escape');
  await expect(barra).toHaveAttribute('aria-expanded', 'false');
  await expect(barra).toBeFocused();
  await anaPc.locator('.balao-chat').click();
  await expect(barra).toHaveAttribute('aria-expanded', 'true');
  await expect(anaPc).toHaveURL(`/grupos/${grupoId}`);
  await painel.getByRole('button', { name: 'Voltar para as conversas' }).click();
  await expect(painel.locator('.chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Bruno' })).toContainText('Você: Mensagem pelo painel');
  await anaPc.context().close();

  // Bruno recebe pelo celular, na caixa de mensagens.
  await bruno.goto('/mensagens');
  await expect(bruno.locator('main .chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Ana' })).toContainText('Mensagem pelo painel');
});
