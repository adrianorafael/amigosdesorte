/**
 * Avisos no navegador (spec 0001, seção 2.8): a tabela de inscrições é fechada para a API.
 * Nem anon nem authenticated leem, gravam, mudam ou apagam linha nenhuma, nem a própria:
 * tudo passa pelo servidor (via 2). A inscrição sai junto com a conta.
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

const SENHA = 'Rls-push-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
const id = { dona: '', outra: '' };
const cliente = {} as Record<keyof typeof id, SupabaseClient>;
const ENDERECO = `https://fcm.googleapis.com/fcm/send/rls-${Date.now()}`;
const P256DH = 'B' + 'a'.repeat(86);

beforeAll(async () => {
  for (const n of ['dona', 'outra'] as const) {
    const email = `rls-push-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'pessoa-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  await sql`
    insert into public.inscricoes_push (usuario_id, endpoint, p256dh, auth, user_agent)
    values (${id.dona}, ${ENDERECO}, ${P256DH}, 'auth-rls-teste-1234', 'Chrome no Android')
  `;
});

afterAll(async () => {
  await sql`delete from public.inscricoes_push where endpoint like 'https://fcm.googleapis.com/fcm/send/rls-%'`;
  for (const n of ['dona', 'outra'] as const) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('inscricoes_push fechada para a API', () => {
  it('sem login, não lê nada', async () => {
    const { data } = await anonimo.from('inscricoes_push').select('*').limit(5);
    expect(data ?? []).toEqual([]);
  });

  it('nem a dona lê a própria inscrição, e a outra pessoa muito menos', async () => {
    for (const n of ['dona', 'outra'] as const) {
      const { data } = await cliente[n].from('inscricoes_push').select('endpoint, p256dh, auth');
      expect(data ?? [], n).toEqual([]);
    }
  });

  it('ninguém grava pela API, nem para si', async () => {
    const linha = { usuario_id: id.outra, endpoint: `${ENDERECO}-api`, p256dh: P256DH, auth: 'auth-rls-teste-1234' };
    const r1 = await cliente.outra.from('inscricoes_push').insert(linha);
    expect(r1.error).not.toBeNull();
    const r2 = await anonimo.from('inscricoes_push').insert(linha);
    expect(r2.error).not.toBeNull();
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.inscricoes_push where endpoint = ${`${ENDERECO}-api`}`;
    expect(n!.n).toBe(0);
  });

  it('ninguém muda nem apaga pela API', async () => {
    await cliente.dona.from('inscricoes_push').update({ usuario_id: id.outra }).eq('endpoint', ENDERECO);
    await cliente.outra.from('inscricoes_push').delete().eq('endpoint', ENDERECO);
    await anonimo.from('inscricoes_push').delete().eq('endpoint', ENDERECO);
    const [l] = await sql<{ usuario_id: string }[]>`select usuario_id from public.inscricoes_push where endpoint = ${ENDERECO}`;
    expect(l?.usuario_id).toBe(id.dona);
  });

  it('a RLS está ligada e não há grant para anon nem authenticated', async () => {
    const [t] = await sql<{ rls: boolean }[]>`select relrowsecurity as rls from pg_class where oid = 'public.inscricoes_push'::regclass`;
    expect(t!.rls).toBe(true);
    const grants = await sql`
      select grantee, privilege_type from information_schema.role_table_grants
       where table_schema = 'public' and table_name = 'inscricoes_push' and grantee in ('anon', 'authenticated')
    `;
    expect(grants).toEqual([]);
  });

  it('o endereço é único e precisa ser https', async () => {
    await expect(sql`insert into public.inscricoes_push (usuario_id, endpoint, p256dh, auth) values (${id.outra}, ${ENDERECO}, ${P256DH}, 'auth-rls-teste-1234')`).rejects.toThrow();
    await expect(sql`insert into public.inscricoes_push (usuario_id, endpoint, p256dh, auth) values (${id.outra}, 'http://fcm.googleapis.com/fcm/send/rls-x', ${P256DH}, 'auth-rls-teste-1234')`).rejects.toThrow();
  });

  it('a inscrição sai junto com a conta', async () => {
    await admin.auth.admin.deleteUser(id.dona);
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.inscricoes_push where endpoint = ${ENDERECO}`;
    expect(n!.n).toBe(0);
    id.dona = '';
  });
});
