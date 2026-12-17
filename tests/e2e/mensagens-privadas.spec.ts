/**
 * Adendo 1 (CT-081 a CT-085, CT-SEC-130): mensagem com nome entre duas pessoas do grupo,
 * bloqueio com recusa neutra e, depois do sorteio, a linha de quem a pessoa tirou levando ao
 * canal anônimo, sem marca nenhuma para os outros. CT-089: o chat vive só na janela do balão
 * (tela cheia no celular, painel do canto no computador). CT-089a: os endereços antigos das
 * telas de mensagens redirecionam para uma página que existe e abrem a janela na conversa certa.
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

async function idDe(email: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  return u!.id;
}

/**
 * A janela do chat aberta (no celular, a tela toda). O botão do chat só aparece depois da
 * hidratação: antes dele, um clique num link do chat segue o endereço (que também abre a
 * janela, mas trocando de página).
 */
const janela = (p: Page) => p.locator('.chat-painel.aberto');

/** Fecha a janela do chat no celular, pelo X. */
async function fecharNoCelular(p: Page) {
  await p.getByRole('button', { name: 'Fechar as mensagens' }).click();
  await expect(p.locator('.chat-painel-alternar')).toHaveAttribute('aria-expanded', 'false');
}

async function entrarNoGrupo(p: Page, codigo: string) {
  await p.goto(`/convite/${codigo}`);
  await p.getByRole('button', { name: /Entrar no grupo/ }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
}

test('mensagem com nome, bloqueio e a linha de quem eu tirei', async ({ browser }) => {
  test.setTimeout(180_000);
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  const nomeDoGrupo = `Teste E2E Privadas ${Date.now() % 100000}`;
  await ana.fill('#nome', nomeDoGrupo);
  await ana.fill('#limite', '5');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = ana.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;
  const [idDaAna, idDoBruno, idDaCarla] = [await idDe('ana@example.com'), await idDe('bruno@example.com'), await idDe('carla@example.com')];

  const bruno = await entrar(browser, 'bruno@example.com');
  await entrarNoGrupo(bruno, c!.codigo);
  const carla = await entrar(browser, 'carla@example.com');
  await entrarNoGrupo(carla, c!.codigo);

  // CT-089a: o endereço antigo das mensagens do grupo vai para o início do grupo e abre a
  // janela na nova mensagem só deste grupo. Antes do sorteio já dá para escrever com nome.
  await carla.goto(`/grupos/${grupoId}/mensagens`);
  await expect(carla).toHaveURL(`/grupos/${grupoId}`);
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Nova mensagem');
  await expect(janela(carla).locator('.chat-escolher section')).toHaveCount(1);
  await expect(janela(carla)).toContainText('As conversas anônimas com o seu amigo secreto abrem depois do sorteio.');
  // CT-089: no celular o chat é um botão flutuante no canto, que abre na tela toda e fecha no X.
  await expect(carla.locator('.topbar .balao-chat')).toBeHidden();
  await fecharNoCelular(carla);
  await carla.locator('.chat-painel-alternar').click();
  await expect(janela(carla)).toBeVisible();
  await fecharNoCelular(carla);
  // CT-089a: o endereço antigo da caixa vai para Meus grupos e abre a lista; dali, Nova mensagem, o grupo e a pessoa.
  await carla.goto('/mensagens');
  await expect(carla).toHaveURL('/grupos');
  await expect(janela(carla)).toBeVisible();
  await janela(carla).getByRole('button', { name: 'Nova mensagem' }).click();
  await janela(carla).locator('section', { has: carla.getByRole('heading', { name: nomeDoGrupo }) }).getByRole('button', { name: /^Bruno/ }).click();
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Bruno');
  await carla.fill('#chat-painel-texto', 'Vai ter chocolate na troca? ');
  // O menu de emoji põe o emoji onde está o cursor, e Esc fecha a grade.
  await carla.getByRole('button', { name: 'Emojis' }).click();
  await carla.getByRole('group', { name: 'Escolha um emoji' }).getByRole('button', { name: 'presente' }).click();
  await expect(carla.locator('#chat-painel-texto')).toHaveValue('Vai ter chocolate na troca? 🎁');
  await carla.keyboard.press('Escape');
  await expect(carla.getByRole('group', { name: 'Escolha um emoji' })).toHaveCount(0);
  await expect(janela(carla)).toBeVisible();
  await carla.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(carla.locator('.msg')).toContainText('chocolate na troca? 🎁');
  await expect(carla.locator('.msg.pendente')).toHaveCount(0);
  await expect(carla.locator('.chat-rodape .erro')).toBeEmpty();
  await expect(carla).toHaveURL('/grupos');

  // CT-SEC-130: o texto fica cifrado no banco.
  const linhas = await sql<{ texto_cifrado: string }[]>`select texto_cifrado from public.mensagens_privadas where grupo_id = ${grupoId}`;
  expect(linhas).toHaveLength(1);
  expect(linhas[0]!.texto_cifrado).not.toContain('chocolate');

  // Bruno recebe o aviso.
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('Carla te mandou mensagem em');

  // CT-089: o botão flutuante mostra a conversa nova e abre a lista na tela toda.
  await expect(bruno.locator('.chat-painel-alternar .n')).toBeVisible();
  await bruno.locator('.chat-painel-alternar').click();
  const daCarlaNaCaixa = janela(bruno).locator('.chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Carla' });
  await expect(daCarlaNaCaixa).toContainText('Vai ter chocolate na troca?');
  await expect(daCarlaNaCaixa).toContainText('1 mensagem nova');
  await expect(daCarlaNaCaixa).not.toContainText('Anônimo');
  await fecharNoCelular(bruno);
  // Na nova mensagem do grupo, a conversa com a Carla mostra a mensagem nova.
  await bruno.goto(`/grupos/${grupoId}/mensagens`);
  await expect(janela(bruno).getByRole('button', { name: /^Carla/ })).toContainText('1 mensagem nova');
  await fecharNoCelular(bruno);
  // O link do aviso abre a janela na conversa, sem sair da página de avisos.
  await bruno.goto('/avisos');
  await expect(bruno.locator('.chat-painel-alternar')).toBeVisible();
  await bruno.locator('main .aviso-link', { hasText: `Carla te mandou mensagem em ${nomeDoGrupo}` }).first().click();
  await expect(janela(bruno).locator('.chat-titulo')).toHaveText('Carla');
  await expect(bruno).toHaveURL('/avisos');
  await expect(bruno.locator('.msg.them')).toContainText('chocolate');
  await expect(bruno.locator('.msg.them small')).toContainText('Carla');

  // A organizadora não lê a conversa dos dois.
  await ana.goto(`/grupos/${grupoId}/mensagens`);
  await janela(ana).getByRole('button', { name: /^Bruno/ }).click();
  await expect(janela(ana).locator('.chat-titulo')).toHaveText('Bruno');
  await expect(janela(ana)).not.toContainText('chocolate');
  await fecharNoCelular(ana);

  // Bruno bloqueia a Carla pelo menu ⋮ da conversa; o envio dela falha sem dizer por quê.
  await bruno.getByRole('button', { name: 'Opções da conversa com Carla' }).click();
  await bruno.getByRole('menuitem', { name: 'Bloquear Carla' }).click();
  await bruno.getByRole('button', { name: 'Bloquear', exact: true }).click();
  await expect(janela(bruno)).toContainText('Você bloqueou Carla neste grupo.');
  // No celular, cada página começa com a janela recolhida; o botão volta na conversa de antes.
  await carla.reload();
  await expect(carla.locator('.chat-painel-alternar')).toHaveAttribute('aria-expanded', 'false');
  await carla.locator('.chat-painel-alternar').click();
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Bruno');
  await carla.fill('#chat-painel-texto', 'Oi de novo');
  await carla.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(carla.locator('.chat-rodape .erro')).toHaveText('Não deu para enviar.');
  await expect(janela(carla)).not.toContainText('bloque');
  const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.mensagens_privadas where grupo_id = ${grupoId}`;
  expect(n!.n).toBe(1);
  await fecharNoCelular(carla);

  // Sorteio.
  await ana.goto(`/grupos/${grupoId}/organizacao`);
  await ana.getByRole('button', { name: /Fazer o sorteio agora/ }).click();
  await ana.getByRole('button', { name: /Sortear agora para/ }).click();
  await expect(ana.locator('.sucesso')).toContainText('Sorteio número 1');

  // Antes de abrir a porta, a conversa anônima da Carla não diz quem é.
  await carla.goto(`/grupos/${grupoId}/mensagens`);
  await expect(janela(carla).getByRole('button', { name: /^Quem você tirou/ })).toContainText('Veja quem você tirou para saber quem é');
  await fecharNoCelular(carla);
  await carla.goto(`/grupos/${grupoId}/quem-tirei`);
  await carla.locator('button.leaf').click();
  const tirado = (await carla.locator('.inside .nm').textContent())!.trim();
  expect(['Ana', 'Bruno']).toContain(tirado);
  await expect(carla.locator('.chat-painel-alternar')).toBeVisible();
  // Quem eu tirei: "Mandar mensagem anônima" abre a conversa na janela, sem sair da página.
  await carla.locator('main').getByRole('link', { name: 'Mandar mensagem anônima' }).click();
  await expect(janela(carla).locator('.chat-titulo')).toHaveText(tirado);
  await expect(janela(carla)).toContainText('Anônimo');
  await expect(carla).toHaveURL(`/grupos/${grupoId}/quem-tirei`);
  // Da conversa anônima, "Mandar com meu nome" troca para a conversa com nome, com o alerta.
  await janela(carla).getByRole('button', { name: 'Mandar com meu nome' }).click();
  await expect(janela(carla).locator('.alerta')).toContainText('Isso não revela que você tirou essa pessoa, mas o que você escrever pode.');
  await fecharNoCelular(carla);

  // Depois da porta: na nova mensagem do grupo, a opção anônima leva o nome de quem ela tirou.
  await carla.goto(`/grupos/${grupoId}/mensagens`);
  const anonimaDaCarla = janela(carla).locator('.chat-linha').filter({ hasText: 'Anônimo' }).filter({ hasText: tirado });
  await expect(anonimaDaCarla).toHaveCount(1);
  await fecharNoCelular(carla);

  // Quem foi tirado pela Carla não vê marca nenhuma na linha dela.
  const destino = tirado === 'Ana' ? ana : bruno;
  await destino.goto(`/grupos/${grupoId}/mensagens`);
  const daCarla = janela(destino).locator('.chat-linha', { hasText: 'Carla' });
  await expect(daCarla).toHaveCount(1);
  await expect(daCarla).not.toContainText('Anônimo');
  await fecharNoCelular(destino);

  // Na lista, as conversas anônimas de quem foi tirado não trazem o nome da Carla.
  await destino.goto('/mensagens');
  const anonimasDoDestino = janela(destino).locator('.chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Anônimo' });
  await expect(anonimasDoDestino.filter({ hasText: 'Seu amigo secreto' })).toHaveCount(1);
  for (const t of await anonimasDoDestino.allInnerTexts()) expect(t).not.toContain('Carla');
  await fecharNoCelular(destino);
  // E a Carla vê a conversa anônima com o nome de quem ela tirou, porque abriu a porta.
  await carla.goto('/mensagens');
  await expect(janela(carla).locator('.chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Anônimo' }).filter({ hasText: tirado })).toHaveCount(1);
  await fecharNoCelular(carla);

  // CT-089a: cada endereço antigo de conversa abre a janela na conversa certa, no início do grupo.
  await carla.goto(`/grupos/${grupoId}/mensagens/para-quem-tirei`);
  await expect(carla).toHaveURL(`/grupos/${grupoId}`);
  await expect(janela(carla).locator('.chat-titulo')).toHaveText(tirado);
  await expect(janela(carla).locator('.chat-sub')).toContainText('Anônimo');
  await fecharNoCelular(carla);
  await carla.goto(`/grupos/${grupoId}/mensagens/de-quem-me-tirou`);
  await expect(carla).toHaveURL(`/grupos/${grupoId}`);
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Seu amigo secreto');
  await fecharNoCelular(carla);
  await carla.goto(`/grupos/${grupoId}/mensagens/com/${idDoBruno}`);
  await expect(carla).toHaveURL(`/grupos/${grupoId}`);
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Bruno');
  await expect(carla.locator('.msg.me')).toContainText('chocolate');
  await fecharNoCelular(carla);
  // O cookie da intenção é lido uma vez só: a página seguinte não abre a janela de novo.
  await carla.goto(`/grupos/${grupoId}`);
  await expect(carla.locator('.chat-painel-alternar')).toHaveAttribute('aria-expanded', 'false');
  expect((await carla.context().cookies()).some((k) => k.name === 'abrir-chat')).toBe(false);
  // Endereço com id de pessoa fora do formato vai para o início do grupo, sem abrir nada.
  await carla.goto(`/grupos/${grupoId}/mensagens/com/fulano`);
  await expect(carla).toHaveURL(`/grupos/${grupoId}`);
  await expect(carla.locator('.chat-painel-alternar')).toHaveAttribute('aria-expanded', 'false');

  // Perfil da pessoa: "Mandar mensagem" abre a conversa com nome na janela, sem sair do perfil.
  await carla.goto(`/grupos/${grupoId}/participantes/${idDaAna}`);
  await expect(carla.locator('.chat-painel-alternar')).toBeVisible();
  await carla.getByRole('link', { name: 'Mandar mensagem' }).click();
  await expect(janela(carla).locator('.chat-titulo')).toHaveText('Ana');
  await expect(carla).toHaveURL(`/grupos/${grupoId}/participantes/${idDaAna}`);
  await fecharNoCelular(carla);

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
  const doGrupo = painel.locator('section', { has: anaPc.getByRole('heading', { name: nomeDoGrupo }) });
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
  // CT-089a, computador: o endereço antigo abre o painel do canto na conversa certa.
  await anaPc.goto(`/grupos/${grupoId}/mensagens/com/${idDaCarla}`);
  await expect(anaPc).toHaveURL(`/grupos/${grupoId}`);
  await expect(painel.locator('.chat-titulo')).toHaveText('Carla');
  // Turma: o botão de mensagem ao lado da pessoa abre o painel nela, sem sair da página.
  await anaPc.goto(`/grupos/${grupoId}/participantes`);
  await expect(barra).toBeVisible();
  await anaPc.getByRole('link', { name: 'Mandar mensagem para Bruno' }).click();
  await expect(painel.locator('.chat-titulo')).toHaveText('Bruno');
  await expect(anaPc).toHaveURL(`/grupos/${grupoId}/participantes`);
  await anaPc.context().close();

  // Bruno recebe pelo celular, na lista da janela.
  await bruno.goto('/mensagens');
  await expect(janela(bruno).locator('.chat-linha', { hasText: nomeDoGrupo }).filter({ hasText: 'Ana' })).toContainText('Mensagem pelo painel');
});
