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
  await expect(carla.getByRole('status')).toHaveText('Salvo.');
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
