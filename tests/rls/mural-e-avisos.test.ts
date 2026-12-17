/**
 * Mural como feed e escolha dos avisos (spec 0006, seção 5). Só contra o Supabase local.
 * CT-SEC-218: ninguém lê nem muda as escolhas de avisos de outra pessoa.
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

const SENHA = 'Rls-mu-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
const PESSOAS = ['org', 'autora', 'colega', 'fora'] as const;
type Pessoa = (typeof PESSOAS)[number];
const id = {} as Record<Pessoa, string>;
const cliente = {} as Record<Pessoa, SupabaseClient>;
let grupo = '';

beforeAll(async () => {
  for (const n of PESSOAS) {
    const email = `rls-mu-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'p-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, total_membros) values ('Grupo RLS mural', 3) returning id`;
  grupo = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupo}, ${id.org}, 'organizador'), (${grupo}, ${id.autora}, 'participante'), (${grupo}, ${id.colega}, 'participante')`;
  await sql`insert into public.preferencias_avisos (usuario_id, categoria, no_site, no_navegador) values (${id.colega}, 'mural_post', false, true)`;
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  for (const n of PESSOAS) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('preferencias_avisos (CT-SEC-218)', () => {
  it('cada pessoa lê só as próprias escolhas', async () => {
    expect((await cliente.colega.from('preferencias_avisos').select('categoria, no_site')).data).toEqual([{ categoria: 'mural_post', no_site: false }]);
    expect((await cliente.org.from('preferencias_avisos').select('*').eq('usuario_id', id.colega)).data).toEqual([]);
    expect((await anonimo.from('preferencias_avisos').select('*')).data ?? []).toEqual([]);
  });

  it('ninguém grava nem muda a escolha de outra pessoa', async () => {
    const ins = await cliente.org.from('preferencias_avisos').insert({ usuario_id: id.colega, categoria: 'sorteio', no_site: false, no_navegador: false });
    expect(ins.error).not.toBeNull();
    await cliente.org.from('preferencias_avisos').update({ no_site: true }).eq('usuario_id', id.colega);
    const [p] = await sql<{ no_site: boolean }[]>`select no_site from public.preferencias_avisos where usuario_id = ${id.colega} and categoria = 'mural_post'`;
    expect(p!.no_site).toBe(false);
    const del = await cliente.colega.from('preferencias_avisos').delete().eq('usuario_id', id.colega);
    expect(del.error).not.toBeNull();
  });

  it('a própria pessoa muda a sua, só com categoria da lista', async () => {
    const ok = await cliente.autora.from('preferencias_avisos').insert({ usuario_id: id.autora, categoria: 'mural_curtida', no_site: true, no_navegador: true });
    expect(ok.error).toBeNull();
    const ruim = await cliente.autora.from('preferencias_avisos').insert({ usuario_id: id.autora, categoria: 'removido', no_site: false, no_navegador: false });
    expect(ruim.error).not.toBeNull();
  });

  it('RLS ligada e nada para anon', async () => {
    const [t] = await sql<{ rls: boolean; anon: boolean }[]>`
      select relrowsecurity as rls, has_table_privilege('anon', 'public.preferencias_avisos', 'select') as anon
        from pg_class where oid = 'public.preferencias_avisos'::regclass`;
    expect(t).toEqual({ rls: true, anon: false });
  });
});
