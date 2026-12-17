/**
 * Amigos Kids, fatia 4 (spec 0002, RF-091, RN-64, CT-SEC-136 e CT-SEC-139): a lista de desejos
 * da criança é lida só pelos responsáveis aceitos dela e, depois do sorteio das crianças,
 * pelos responsáveis de quem a tirou. Nunca pelo grupo, por quem organiza ou por convite
 * pendente. Nenhuma escrita pela API; os gatilhos seguram os limites.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import postgres from 'postgres';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => {
    const i = l.indexOf('=');
    return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')];
  }),
) as Record<string, string>;
const URL_API = env.NEXT_PUBLIC_SUPABASE_URL!;
const PUBLICA = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const SECRETA = env.SUPABASE_SECRET_KEY!;
const BANCO = env.POSTGRES_URL!;
if (!/127\.0\.0\.1|localhost/.test(URL_API) || !/127\.0\.0\.1|localhost/.test(BANCO)) {
  throw new Error('Os testes de RLS só rodam contra o Supabase local.');
}

const SENHA = 'Rls-kids-desejos-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
// org organiza; b cuida de Alice; c tem convite pendente para Alice; d cuida de Pedro;
// e não tem criança; fora é de outro grupo.
const NOMES = ['org', 'b', 'c', 'd', 'e', 'fora'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
let grupo = '';
let outroGrupo = '';
const crianca = { alice: '', pedro: '' };

async function novaCrianca(g: string, nome: string): Promise<string> {
  const [c] = await sql<{ id: string }[]>`
    insert into public.kids_criancas (grupo_id, nome, idade_valor, idade_unidade, consentimento_versao, consentimento_em)
    values (${g}, ${nome}, 5, 'anos', 'kids-2026-12', now()) returning id`;
  return c!.id;
}
async function desejo(c: string, titulo: string, g = grupo) {
  await sql`insert into public.kids_desejos (grupo_id, crianca_id, titulo) values (${g}, ${c}, ${titulo})`;
}
const leitura = (quem: SupabaseClient, c: string) => quem.from('kids_desejos').select('titulo').eq('crianca_id', c);

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-kids-desejos-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'pessoa-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS kids desejos', 'aberto', 5) returning id`;
  grupo = g!.id;
  for (const n of ['org', 'b', 'c', 'd', 'e'] as const) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'org' ? 'organizador' : 'participante'})`;
  }
  const [g2] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Outro grupo RLS kids desejos', 'aberto', 1) returning id`;
  outroGrupo = g2!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${outroGrupo}, ${id.fora}, 'organizador')`;
  await sql`insert into public.kids_rodas (grupo_id) values (${grupo}), (${outroGrupo})`;
  crianca.alice = await novaCrianca(grupo, 'Alice');
  crianca.pedro = await novaCrianca(grupo, 'Pedro');
  await sql`insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, aceito_em) values
    (${crianca.alice}, ${id.b}, ${grupo}, now()), (${crianca.pedro}, ${id.d}, ${grupo}, now())`;
  await sql`insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, convidado_por, aceito_em)
            values (${crianca.alice}, ${id.c}, ${grupo}, ${id.b}, null)`;
  await desejo(crianca.alice, 'Bicicleta');
  await desejo(crianca.alice, 'Massinha');
  await desejo(crianca.pedro, 'Bola');
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  if (outroGrupo) await sql`delete from public.grupos where id = ${outroGrupo}`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('quem lê a lista da criança (RF-091, CT-SEC-136, CT-SEC-139)', () => {
  it('o responsável aceito lê a lista da criança dele', async () => {
    const { data, error } = await leitura(cliente.b, crianca.alice).order('titulo');
    expect(error).toBeNull();
    expect(data).toEqual([{ titulo: 'Bicicleta' }, { titulo: 'Massinha' }]);
  });

  it('antes do sorteio, ninguém mais lê: nem o grupo, nem quem organiza, nem o convite pendente', async () => {
    for (const quem of ['org', 'c', 'd', 'e', 'fora'] as const) {
      const { data } = await leitura(cliente[quem], crianca.alice);
      expect(data ?? [], quem).toEqual([]);
    }
    const { data } = await anonimo.from('kids_desejos').select('titulo').limit(5);
    expect(data ?? []).toEqual([]);
  });

  it('o total de desejos acompanha a lista e não sai pela API', async () => {
    const [c] = await sql<{ total_desejos: number }[]>`select total_desejos from public.kids_criancas where id = ${crianca.alice}`;
    expect(c?.total_desejos).toBe(2);
    const { error } = await cliente.b.from('kids_criancas').select('total_desejos').eq('id', crianca.alice);
    expect(error).not.toBeNull();
  });

  it('depois do sorteio, só os responsáveis de quem tirou leem (com a fatia 3 no banco)', async () => {
    const [t] = await sql<{ ok: boolean }[]>`select to_regclass('public.kids_atribuicoes') is not null and to_regclass('public.kids_sorteios') is not null as ok`;
    if (!t?.ok) {
      // Sem as tabelas do sorteio kids, a função devolve falso e só os responsáveis leem.
      expect((await leitura(cliente.d, crianca.alice)).data).toEqual([]);
      return;
    }
    const [s] = await sql<{ id: string }[]>`insert into public.kids_sorteios (grupo_id, numero) values (${grupo}, 1) returning id`;
    // Pedro (de d) tirou Alice (de b); Alice tirou Pedro.
    await sql`insert into public.kids_atribuicoes (sorteio_id, grupo_id, quem_tira_id, quem_recebe_id) values
      (${s!.id}, ${grupo}, ${crianca.pedro}, ${crianca.alice}), (${s!.id}, ${grupo}, ${crianca.alice}, ${crianca.pedro})`;
    expect((await leitura(cliente.d, crianca.alice).order('titulo')).data).toEqual([{ titulo: 'Bicicleta' }, { titulo: 'Massinha' }]);
    expect((await leitura(cliente.b, crianca.pedro)).data).toEqual([{ titulo: 'Bola' }]);
    for (const quem of ['org', 'c', 'e', 'fora'] as const) {
      expect((await leitura(cliente[quem], crianca.alice)).data ?? [], quem).toEqual([]);
      expect((await leitura(cliente[quem], crianca.pedro)).data ?? [], quem).toEqual([]);
    }
    // Sorteio desfeito: a lista volta a ser só dos responsáveis.
    await sql`update public.kids_sorteios set status = 'cancelado', cancelado_em = now(), motivo_cancelamento = 'desfeito' where id = ${s!.id}`;
    expect((await leitura(cliente.d, crianca.alice)).data).toEqual([]);
    await sql`delete from public.kids_sorteios where id = ${s!.id}`;
  });
});

describe('escrita e gatilhos', () => {
  it('nenhuma escrita pela API, nem do responsável', async () => {
    const ins = await cliente.b.from('kids_desejos').insert({ grupo_id: grupo, crianca_id: crianca.alice, titulo: 'Intruso' });
    expect(ins.error).not.toBeNull();
    await cliente.b.from('kids_desejos').update({ titulo: 'Trocado' }).eq('crianca_id', crianca.alice);
    await cliente.b.from('kids_desejos').delete().eq('crianca_id', crianca.alice);
    const linhas = await sql<{ titulo: string }[]>`select titulo from public.kids_desejos where crianca_id = ${crianca.alice} order by titulo`;
    expect(linhas.map((l) => l.titulo)).toEqual(['Bicicleta', 'Massinha']);
  });

  it('RLS ligada, sem grant para anon e sem escrita para authenticated', async () => {
    const [r] = await sql<{ rls: boolean; anon: boolean; escrita: boolean }[]>`
      select c.relrowsecurity as rls,
             has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
             has_table_privilege('authenticated', c.oid, 'insert,update,delete') as escrita
        from pg_class c where c.oid = 'public.kids_desejos'::regclass`;
    expect(r).toEqual({ rls: true, anon: false, escrita: false });
  });

  it('recusa o 21º item, criança de outro grupo e grupo encerrado', async () => {
    for (let i = 0; i < 18; i++) await desejo(crianca.alice, `Item ${i}`);
    await expect(desejo(crianca.alice, 'Vigésimo primeiro')).rejects.toThrow(/limite_desejos/);
    await sql`delete from public.kids_desejos where crianca_id = ${crianca.alice} and titulo like 'Item %'`;
    await expect(desejo(crianca.alice, 'Errado', outroGrupo)).rejects.toThrow(/kids_grupo_diferente/);
    await sql`update public.grupos set status = 'encerrado', encerrado_em = now() where id = ${grupo}`;
    await expect(desejo(crianca.alice, 'Tarde')).rejects.toThrow(/grupo_encerrado/);
    // A retenção apaga a lista de grupo encerrado sem esbarrar na ficha travada da criança.
    await sql`delete from public.kids_desejos where crianca_id = ${crianca.pedro}`;
    await sql`update public.grupos set status = 'aberto', encerrado_em = null where id = ${grupo}`;
  });

  it('a lista sai junto com a criança', async () => {
    await sql`delete from public.kids_criancas where id = ${crianca.alice}`;
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_desejos where crianca_id = ${crianca.alice}`;
    expect(n?.n).toBe(0);
  });
});
