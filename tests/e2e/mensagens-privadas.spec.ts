/**
 * Adendo 1 (CT-081 a CT-085, CT-SEC-130): mensagem com nome entre duas pessoas do grupo,
 * bloqueio com recusa neutra e, depois do sorteio, a linha de quem a pessoa tirou levando ao
 * canal anônimo, sem marca nenhuma para os outros.
 */
import { test, expect, type Page } from '@playwright/test';
import { conectar, entrar } from './ajuda';

const sql = conectar();

let grupoId = '';

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'criar-grupo:%' or chave like 'sorteio:%' or chave like 'msg-privada:%'`;
  await sql`delete from public.grupos where nome like 'Teste E2E Privadas %'`;
});

test.afterAll(async () => {
  if (grupoId) await sql`delete from public.grupos where id = ${grupoId}`;
  await sql.end();
});

async function entrarNoGrupo(p: Page, codigo: string) {
  await p.goto(`/convite/${codigo}`);
  await p.getByRole('button', { name: /Entrar no grupo/ }).click();
  await p.waitForURL(`/grupos/${grupoId}`);
}

test('mensagem com nome, bloqueio e a linha de quem eu tirei', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  await ana.goto('/criar-grupo');
  await ana.fill('#nome', `Teste E2E Privadas ${Date.now() % 100000}`);
  await ana.fill('#limite', '5');
  await ana.locator('main button[type=submit]').click();
  await ana.waitForURL(/\/grupos\/[0-9a-f-]{36}$/);
  grupoId = ana.url().split('/').pop()!;
  const [c] = await sql<{ codigo: string }[]>`select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null`;

  const bruno = await entrar(browser, 'bruno@example.com');
  await entrarNoGrupo(bruno, c!.codigo);
  const carla = await entrar(browser, 'carla@example.com');
  await entrarNoGrupo(carla, c!.codigo);

  // Antes do sorteio já dá para escrever com nome; a gaveta mostra "Mensagens".
  await carla.locator('.botao-menu').click();
  await carla.locator('dialog.gaveta').getByRole('link', { name: 'Mensagens' }).click();
  await carla.waitForURL(`/grupos/${grupoId}/mensagens`);
  await expect(carla.locator('main')).toContainText('As conversas anônimas com o seu amigo secreto abrem depois do sorteio.');
  await carla.locator('main').getByRole('link', { name: /^Bruno/ }).click();
  await carla.waitForURL(/\/mensagens\/com\/[0-9a-f-]{36}$/);
  await carla.fill('#mensagem', 'Vai ter chocolate na troca?');
  await carla.getByRole('button', { name: 'Enviar mensagem' }).click();
  await expect(carla.locator('.msg')).toContainText('chocolate');

  // CT-SEC-130: o texto fica cifrado no banco.
  const linhas = await sql<{ texto_cifrado: string }[]>`select texto_cifrado from public.mensagens_privadas where grupo_id = ${grupoId}`;
  expect(linhas).toHaveLength(1);
  expect(linhas[0]!.texto_cifrado).not.toContain('chocolate');

  // Bruno recebe o aviso e vê a mensagem com o apelido da Carla.
  await bruno.goto('/avisos');
  await expect(bruno.locator('main')).toContainText('Carla te mandou mensagem em');
  await bruno.goto(`/grupos/${grupoId}/mensagens`);
  await expect(bruno.locator('main').getByRole('link', { name: /^Carla/ })).toContainText('1 nova');
  await bruno.locator('main').getByRole('link', { name: /^Carla/ }).click();
  await expect(bruno.locator('.msg.them')).toContainText('chocolate');
  await expect(bruno.locator('.msg.them small')).toContainText('Carla');

  // A organizadora não lê a conversa dos dois.
  await ana.goto(`/grupos/${grupoId}/mensagens`);
  await ana.locator('main').getByRole('link', { name: /^Bruno/ }).click();
  await expect(ana.locator('main')).not.toContainText('chocolate');

  // Bruno bloqueia a Carla; o envio dela falha sem dizer por quê.
  await bruno.getByRole('button', { name: 'Bloquear Carla' }).click();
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
  await carla.goto(`/grupos/${grupoId}/minha-porta`);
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
});
