/**
 * Perfil na turma e avatar (spec 0005). O grupo é montado direto no banco local, com a Ana
 * (organiza), a Carla e o Bruno do seed, e apagado no fim. Nada aqui mexe em grupo de outro
 * teste.
 */
import { test, expect } from '@playwright/test';
import { conectar, entrar } from './ajuda';

// Conexão própria: o arquivo não pode encerrar a `sql` compartilhada de ./ajuda.
const sql = conectar();

const sufixo = String(Date.now()).slice(-6);
const NOME_DO_GRUPO = `Perfil E2E ${sufixo}`;
let grupoId = '';
const ids: Record<'ana' | 'carla' | 'bruno', string> = { ana: '', carla: '', bruno: '' };

async function idDe(email: string): Promise<string> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where email = ${email}`;
  return u!.id;
}

test.beforeAll(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%' or chave like 'convite:%'`;
  await sql`delete from public.grupos where nome like 'Perfil E2E %'`;
  for (const n of ['ana', 'carla', 'bruno'] as const) ids[n] = await idDe(`${n}@example.com`);
  const [g] = await sql<{ id: string }[]>`
    insert into public.grupos (nome, total_membros, limite) values (${NOME_DO_GRUPO}, 3, 10) returning id`;
  grupoId = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupoId}, ${ids.ana}, 'organizador'), (${grupoId}, ${ids.carla}, 'participante'), (${grupoId}, ${ids.bruno}, 'participante')`;
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupoId}, ${ids.carla}, 'Eu levo o panetone')`;
});

// O login de teste tem limite por e-mail; o arquivo entra muitas vezes seguidas.
test.beforeEach(async () => {
  await sql`delete from public.eventos_limite where chave like 'teste:%' or chave like 'entrar:%'`;
});

test.afterAll(async () => {
  await sql`delete from public.grupos where nome like 'Perfil E2E %'`;
  await sql.end();
});

test.describe.configure({ mode: 'serial' });

/** As iniciais que a página mostra para cada pessoa, pelo nome completo do seed. */
async function iniciaisDe(n: 'ana' | 'carla' | 'bruno'): Promise<string> {
  const [p] = await sql<{ nome_completo: string }[]>`select nome_completo from public.perfis where id = ${ids[n]}`;
  return p!.nome_completo.split(/\s+/).filter((x) => !['da', 'de', 'do', 'das', 'dos', 'e'].includes(x.toLowerCase())).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');
}

test('RF-256: as iniciais aparecem em Turma, no menu da conta, no mural e no chat', async ({ browser }) => {
  const ana = await entrar(browser, 'ana@example.com');
  const [daAna, daCarla] = [await iniciaisDe('ana'), await iniciaisDe('carla')];

  await ana.goto(`/grupos/${grupoId}/participantes`);
  const carla = ana.locator('.lista-pessoas li').filter({ hasText: 'Carla' });
  await expect(carla.locator('.avatar-pessoa')).toHaveText(daCarla);
  await expect(carla.locator('.avatar-pessoa')).toHaveAttribute('aria-hidden', 'true');
  await expect(ana.locator('.menu-conta summary .avatar-pessoa')).toHaveText(daAna);

  await ana.goto(`/grupos/${grupoId}/mural`);
  await expect(ana.locator('.recado').filter({ hasText: 'Eu levo o panetone' }).locator('.avatar-pessoa')).toHaveText(daCarla);

  await ana.goto('/mensagens/nova');
  const secao = ana.locator('section').filter({ has: ana.getByRole('heading', { name: NOME_DO_GRUPO }) });
  await expect(secao.getByRole('link', { name: /Carla/ }).locator('.avatar-pessoa')).toHaveText(daCarla);
  await ana.context().close();
});
