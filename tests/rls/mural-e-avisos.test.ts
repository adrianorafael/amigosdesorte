/**
 * Mural como feed e escolha dos avisos (spec 0006, seção 5). Só contra o Supabase local.
 * CT-SEC-218: ninguém lê nem muda as escolhas de avisos de outra pessoa.
 * CT-SEC-217: comentários e curtidas só para quem é do grupo; marcações para ninguém pela API;
 * escrita só pelo servidor.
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
let post = 0;
let comentarioDaColega = 0;
let comentarioDaAutora = 0;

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
  const [r] = await sql<{ id: number }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.autora}, 'Post do teste') returning id`;
  post = Number(r!.id);
  const [c1] = await sql<{ id: number }[]>`insert into public.mural_comentarios (recado_id, autor_id, texto) values (${post}, ${id.colega}, 'Da colega') returning id`;
  const [c2] = await sql<{ id: number }[]>`insert into public.mural_comentarios (recado_id, autor_id, texto) values (${post}, ${id.autora}, 'Da autora') returning id`;
  comentarioDaColega = Number(c1!.id);
  comentarioDaAutora = Number(c2!.id);
  await sql`insert into public.mural_curtidas (recado_id, usuario_id) values (${post}, ${id.colega})`;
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

describe('mural_comentarios e mural_curtidas (CT-SEC-217)', () => {
  it('o grupo do comentário e da curtida vem do post, e os totais andam juntos', async () => {
    const [c] = await sql<{ grupo_id: string }[]>`select grupo_id from public.mural_comentarios where id = ${comentarioDaColega}`;
    expect(c!.grupo_id).toBe(grupo);
    const [r] = await sql<{ total_curtidas: number; total_comentarios: number }[]>`select total_curtidas, total_comentarios from public.mural_recados where id = ${post}`;
    expect(r).toEqual({ total_curtidas: 1, total_comentarios: 2 });
  });

  it('quem é do grupo lê; quem é de fora e anon não', async () => {
    expect((await cliente.org.from('mural_comentarios').select('id').eq('recado_id', post)).data).toHaveLength(2);
    expect((await cliente.autora.from('mural_curtidas').select('usuario_id').eq('recado_id', post)).data).toEqual([{ usuario_id: id.colega }]);
    expect((await cliente.fora.from('mural_comentarios').select('id').eq('recado_id', post)).data).toEqual([]);
    expect((await cliente.fora.from('mural_curtidas').select('usuario_id').eq('recado_id', post)).data).toEqual([]);
    expect((await anonimo.from('mural_comentarios').select('id')).data ?? []).toEqual([]);
    expect((await anonimo.from('mural_curtidas').select('usuario_id')).data ?? []).toEqual([]);
  });

  it('ninguém comenta, curte ou edita pela API', async () => {
    const com = await cliente.colega.from('mural_comentarios').insert({ recado_id: post, autor_id: id.colega, texto: 'direto' });
    expect(com.error).not.toBeNull();
    const cur = await cliente.autora.from('mural_curtidas').insert({ recado_id: post, usuario_id: id.autora });
    expect(cur.error).not.toBeNull();
    const ed = await cliente.colega.from('mural_comentarios').update({ texto: 'mudado' }).eq('id', comentarioDaColega);
    expect(ed.error).not.toBeNull();
    const tira = await cliente.colega.from('mural_curtidas').delete().eq('recado_id', post);
    expect(tira.error).not.toBeNull();
    const [r] = await sql<{ total_curtidas: number }[]>`select total_curtidas from public.mural_recados where id = ${post}`;
    expect(r!.total_curtidas).toBe(1);
  });

  it('apagar comentário alheio não pega; quem organiza apaga', async () => {
    const alheio = await cliente.autora.from('mural_comentarios').delete().eq('id', comentarioDaColega).select('id');
    expect(alheio.data ?? []).toEqual([]);
    const fora = await cliente.fora.from('mural_comentarios').delete().eq('id', comentarioDaColega).select('id');
    expect(fora.data ?? []).toEqual([]);
    const org = await cliente.org.from('mural_comentarios').delete().eq('id', comentarioDaColega).select('id');
    expect(org.data).toEqual([{ id: comentarioDaColega }]);
    const meu = await cliente.autora.from('mural_comentarios').delete().eq('id', comentarioDaAutora).select('id');
    expect(meu.data).toEqual([{ id: comentarioDaAutora }]);
    const [r] = await sql<{ total_comentarios: number }[]>`select total_comentarios from public.mural_recados where id = ${post}`;
    expect(r!.total_comentarios).toBe(0);
  });

  it('apagar o post leva os comentários e as curtidas', async () => {
    const [x] = await sql<{ id: number }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.colega}, 'Outro') returning id`;
    await sql`insert into public.mural_comentarios (recado_id, autor_id, texto) values (${x!.id}, ${id.org}, 'oi')`;
    await sql`insert into public.mural_curtidas (recado_id, usuario_id) values (${x!.id}, ${id.org})`;
    await sql`delete from public.mural_recados where id = ${x!.id}`;
    const [n] = await sql<{ c: number; k: number }[]>`
      select (select count(*)::int from public.mural_comentarios where recado_id = ${x!.id}) as c,
             (select count(*)::int from public.mural_curtidas where recado_id = ${x!.id}) as k`;
    expect(n).toEqual({ c: 0, k: 0 });
  });

  it('RLS ligada e nada para anon', async () => {
    const t = await sql<{ rls: boolean; anon: boolean }[]>`
      select relrowsecurity as rls, has_table_privilege('anon', c.oid, 'select') as anon
        from pg_class c where c.oid in ('public.mural_comentarios'::regclass, 'public.mural_curtidas'::regclass)`;
    expect(t).toEqual([{ rls: true, anon: false }, { rls: true, anon: false }]);
  });
});

describe('mural_mencoes (CT-SEC-217)', () => {
  it('ninguém lê nem grava marcação pela API, nem quem foi marcado', async () => {
    const [r] = await sql<{ id: string }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.org}, ${'oi @[' + id.colega + ']'}) returning id`;
    await sql`insert into public.mural_mencoes (recado_id, usuario_id) values (${r!.id}, ${id.colega})`;
    const [m] = await sql<{ grupo_id: string }[]>`select grupo_id from public.mural_mencoes where recado_id = ${r!.id}`;
    expect(m!.grupo_id).toBe(grupo);
    for (const n of ['colega', 'org', 'fora'] as const) {
      const lido = await cliente[n].from('mural_mencoes').select('*');
      expect(lido.data ?? []).toEqual([]);
    }
    const ins = await cliente.colega.from('mural_mencoes').insert({ recado_id: Number(r!.id), usuario_id: id.colega });
    expect(ins.error).not.toBeNull();
    const t = await sql<{ rls: boolean; anon: boolean; logado: boolean }[]>`
      select relrowsecurity as rls, has_table_privilege('anon', 'public.mural_mencoes', 'select') as anon,
             has_table_privilege('authenticated', 'public.mural_mencoes', 'select') as logado
        from pg_class where oid = 'public.mural_mencoes'::regclass`;
    expect(t).toEqual([{ rls: true, anon: false, logado: false }]);
    await sql`delete from public.mural_recados where id = ${r!.id}`;
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.mural_mencoes where recado_id = ${r!.id}`;
    expect(n!.n).toBe(0);
  });
});
