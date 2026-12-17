/**
 * Entrar pelo celular (spec 0004): `celulares` e `grupo_celulares` são fechadas para a API.
 * CT-SEC-207 e CT-SEC-209: ninguém lê nem grava pela API, nem quem organiza, nem o dono do
 * número, nem o administrador. Tudo passa pelo servidor (via 2). Também: a conta de
 * convidado não troca o nome pela API (RF-239), o banco recusa número fora do formato e a
 * exclusão da conta leva o celular e a entrada da lista dela (RF-246). Números fictícios.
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

const SENHA = 'Rls-cel-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
const PESSOAS = ['organiza', 'participa', 'convidada', 'outraorg', 'adm'] as const;
type Pessoa = (typeof PESSOAS)[number];
const id = {} as Record<Pessoa, string>;
const cliente = {} as Record<Pessoa, SupabaseClient>;
let grupo = '';
let outroGrupo = '';
// Sufixo de 4 dígitos por execução: os números não colidem com dados locais.
const sufixo = String(Date.now()).slice(-4);
const NUM_CONVIDADA = `1190000${sufixo}`;
const NUM_LIVRE = `2190000${sufixo}`;

beforeAll(async () => {
  for (const n of PESSOAS) {
    const email = `rls-cel-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email, password: SENHA, email_confirm: true, app_metadata: n === 'adm' ? { papel: 'admin' } : {},
    });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'p-' + n}, cadastro_completo_em = now(),
                     conta_de_convidado = ${n === 'convidada'} where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g1] = await sql<{ id: string }[]>`insert into public.grupos (nome, total_membros, entrar_pelo_celular) values ('Grupo RLS celular', 3, true) returning id`;
  const [g2] = await sql<{ id: string }[]>`insert into public.grupos (nome, total_membros) values ('Outro grupo RLS celular', 1) returning id`;
  grupo = g1!.id;
  outroGrupo = g2!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupo}, ${id.organiza}, 'organizador'), (${grupo}, ${id.participa}, 'participante'), (${grupo}, ${id.convidada}, 'participante'),
    (${outroGrupo}, ${id.outraorg}, 'organizador')`;
  await sql`insert into public.celulares (usuario_id, numero, pin_hash) values (${id.convidada}, ${NUM_CONVIDADA}, extensions.crypt('274913', extensions.gen_salt('bf', 10)))`;
  await sql`insert into public.grupo_celulares (grupo_id, numero, usuario_id) values (${grupo}, ${NUM_CONVIDADA}, ${id.convidada}), (${grupo}, ${NUM_LIVRE}, null)`;
});

afterAll(async () => {
  for (const g of [grupo, outroGrupo]) if (g) await sql`delete from public.grupos where id = ${g}`;
  for (const n of PESSOAS) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('celulares e grupo_celulares fechadas para a API (CT-SEC-207, CT-SEC-209)', () => {
  it('sem login, não lê nada', async () => {
    for (const t of ['celulares', 'grupo_celulares']) {
      const { data } = await anonimo.from(t).select('*').limit(5);
      expect(data ?? [], t).toEqual([]);
    }
  });

  it('ninguém lê pela API: nem quem organiza, nem a dona do número, nem o administrador', async () => {
    for (const n of PESSOAS) {
      for (const t of ['celulares', 'grupo_celulares']) {
        const { data } = await cliente[n].from(t).select('*');
        expect(data ?? [], `${n} em ${t}`).toEqual([]);
      }
    }
  });

  it('ninguém grava, muda ou apaga pela API', async () => {
    const r1 = await cliente.organiza.from('grupo_celulares').insert({ grupo_id: grupo, numero: `3190000${sufixo}` });
    expect(r1.error).not.toBeNull();
    const r2 = await cliente.participa.from('celulares').insert({ usuario_id: id.participa, numero: `3190000${sufixo}` });
    expect(r2.error).not.toBeNull();
    await cliente.convidada.from('celulares').update({ pin_hash: null, pin_erros: 0 }).eq('usuario_id', id.convidada);
    await cliente.organiza.from('grupo_celulares').delete().eq('grupo_id', grupo);
    await anonimo.from('celulares').delete().eq('usuario_id', id.convidada);
    const [c] = await sql<{ tem: boolean }[]>`select pin_hash is not null as tem from public.celulares where usuario_id = ${id.convidada}`;
    expect(c?.tem).toBe(true);
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.grupo_celulares where grupo_id = ${grupo}`;
    expect(n!.n).toBe(2);
  });

  it('RLS ligada e nenhum grant para anon nem authenticated', async () => {
    for (const t of ['celulares', 'grupo_celulares']) {
      const [r] = await sql<{ rls: boolean }[]>`select relrowsecurity as rls from pg_class where oid = ${'public.' + t}::regclass`;
      expect(r!.rls, t).toBe(true);
      const grants = await sql`
        select grantee, privilege_type from information_schema.role_table_grants
         where table_schema = 'public' and table_name = ${t} and grantee in ('anon', 'authenticated')
      `;
      expect(grants, t).toEqual([]);
    }
  });

  it('a conta de convidado não troca o apelido pela API; a conta comum troca (RF-239)', async () => {
    await cliente.convidada.from('perfis').update({ apelido: 'trocado' }).eq('id', id.convidada);
    const [c] = await sql<{ apelido: string }[]>`select apelido from public.perfis where id = ${id.convidada}`;
    expect(c!.apelido).toBe('p-convidada');
    const r = await cliente.convidada.from('perfis').update({ conta_de_convidado: false }).eq('id', id.convidada);
    expect(r.error).not.toBeNull();
    await cliente.participa.from('perfis').update({ apelido: 'p-participa2' }).eq('id', id.participa);
    const [p] = await sql<{ apelido: string }[]>`select apelido from public.perfis where id = ${id.participa}`;
    expect(p!.apelido).toBe('p-participa2');
  });

  it('o PIN é guardado como bcrypt e só o banco confere', async () => {
    const [c] = await sql<{ certo: boolean; errado: boolean; hash: string }[]>`
      select pin_hash = extensions.crypt('274913', pin_hash) as certo, pin_hash = extensions.crypt('274914', pin_hash) as errado, pin_hash as hash
        from public.celulares where usuario_id = ${id.convidada}`;
    expect(c!.certo).toBe(true);
    expect(c!.errado).toBe(false);
    expect(c!.hash).toMatch(/^\$2a\$10\$/);
  });
});

describe('formato e unicidade no banco', () => {
  it('recusa DDD inexistente, sem nono dígito, 0 no começo e tamanho errado', async () => {
    for (const numero of [`2090000${sufixo}`, `1180000${sufixo}`, `0190000${sufixo}`, `119000${sufixo}`]) {
      await expect(sql`insert into public.grupo_celulares (grupo_id, numero) values (${grupo}, ${numero})`, numero).rejects.toThrow();
    }
  });

  it('um número tem um dono só', async () => {
    await expect(sql`insert into public.celulares (usuario_id, numero) values (${id.participa}, ${NUM_CONVIDADA})`).rejects.toThrow();
  });

  it('o mesmo número não entra duas vezes na lista do grupo', async () => {
    await expect(sql`insert into public.grupo_celulares (grupo_id, numero) values (${grupo}, ${NUM_LIVRE})`).rejects.toThrow();
  });
});

describe('exclusão da conta (RF-246)', () => {
  it('apaga o celular, o PIN e a entrada da lista que aponta para a conta', async () => {
    await admin.auth.admin.deleteUser(id.convidada);
    const [c] = await sql<{ n: number }[]>`select count(*)::int as n from public.celulares where numero = ${NUM_CONVIDADA}`;
    expect(c!.n).toBe(0);
    const [g] = await sql<{ n: number }[]>`select count(*)::int as n from public.grupo_celulares where grupo_id = ${grupo} and numero = ${NUM_CONVIDADA}`;
    expect(g!.n).toBe(0);
    const [l] = await sql<{ n: number }[]>`select count(*)::int as n from public.grupo_celulares where grupo_id = ${grupo} and numero = ${NUM_LIVRE}`;
    expect(l!.n).toBe(1);
    id.convidada = '';
  });

  it('a lista sai junto com o grupo', async () => {
    await sql`delete from public.grupos where id = ${grupo}`;
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.grupo_celulares where grupo_id = ${grupo}`;
    expect(n!.n).toBe(0);
    grupo = '';
  });
});
