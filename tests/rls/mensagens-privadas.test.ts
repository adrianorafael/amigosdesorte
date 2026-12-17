/**
 * Mensagens privadas com nome (spec 0001, adendo 1, CT-SEC-127 a 129): só os dois lados
 * leem, e só enquanto são do grupo; quem foi bloqueado não descobre o bloqueio; a API não
 * escreve nada; e o gatilho do banco recusa mensagem com bloqueio ou com gente de fora,
 * mesmo pela via 2, que ignora a RLS.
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

const SENHA = 'Rls-privada-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const NOMES = ['org', 'b', 'c', 'd', 'fora'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
let grupo = '';
let outroGrupo = '';

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-privada-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'pessoa-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS privadas', 'aberto', 4) returning id`;
  grupo = g!.id;
  for (const n of ['org', 'b', 'c', 'd'] as const) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'org' ? 'organizador' : 'participante'})`;
  }
  const [g2] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Outro grupo RLS privadas', 'aberto', 1) returning id`;
  outroGrupo = g2!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${outroGrupo}, ${id.fora}, 'organizador')`;
  await sql`
    insert into public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, texto_cifrado)
    values (${grupo}, ${id.c}, ${id.b}, 'cifrado-c-para-b'), (${grupo}, ${id.d}, ${id.b}, 'cifrado-d-para-b')
  `;
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  if (outroGrupo) await sql`delete from public.grupos where id = ${outroGrupo}`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('leitura das mensagens com nome', () => {
  it('sem login, a API não devolve mensagem nem bloqueio', async () => {
    for (const t of ['mensagens_privadas', 'bloqueios_mensagens']) {
      const { data } = await anonimo.from(t).select('*').limit(5);
      expect(data ?? [], t).toEqual([]);
    }
  });

  it('quem é de fora do grupo não lê a conversa', async () => {
    const { data } = await cliente.fora.from('mensagens_privadas').select('id').eq('grupo_id', grupo);
    expect(data ?? []).toEqual([]);
  });

  it('os dois lados leem a conversa; um terceiro membro e a organizadora não', async () => {
    const b = await cliente.b.from('mensagens_privadas').select('id, remetente_id').eq('grupo_id', grupo).eq('remetente_id', id.c);
    expect(b.data).toHaveLength(1);
    const c = await cliente.c.from('mensagens_privadas').select('id').eq('grupo_id', grupo);
    expect(c.data).toHaveLength(1);
    // d só vê a mensagem que ele mesmo mandou, nunca a de c para b.
    const d = await cliente.d.from('mensagens_privadas').select('remetente_id').eq('grupo_id', grupo);
    expect(d.data).toEqual([{ remetente_id: id.d }]);
    expect((await cliente.org.from('mensagens_privadas').select('id').eq('grupo_id', grupo)).data).toEqual([]);
  });

  it('a API não entrega lida_em nem tem coluna de sorteio', async () => {
    const lida = await cliente.b.from('mensagens_privadas').select('lida_em').eq('grupo_id', grupo);
    expect(lida.error).not.toBeNull();
    const colunas = await sql<{ column_name: string }[]>`
      select column_name from information_schema.columns where table_schema = 'public' and table_name = 'mensagens_privadas'`;
    expect(colunas.map((c) => c.column_name).filter((c) => /sorteio|atribui|tira|recebe/.test(c))).toEqual([]);
  });

  it('quem sai do grupo deixa de ler as conversas dele', async () => {
    await sql`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.d}`;
    expect((await cliente.d.from('mensagens_privadas').select('id').eq('grupo_id', grupo)).data).toEqual([]);
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id.d}, 'participante')`;
  });
});

describe('escrita e bloqueio', () => {
  it('a API não grava mensagem nem bloqueio', async () => {
    const m = await cliente.c.from('mensagens_privadas').insert({ grupo_id: grupo, remetente_id: id.c, destinatario_id: id.b, texto_cifrado: 'x' });
    expect(m.error).not.toBeNull();
    const b = await cliente.b.from('bloqueios_mensagens').insert({ grupo_id: grupo, quem_bloqueou: id.b, bloqueado: id.c });
    expect(b.error).not.toBeNull();
  });

  it('o gatilho recusa mensagem para quem é de fora do grupo, mesmo pela via 2', async () => {
    await expect(sql`
      insert into public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, texto_cifrado)
      values (${grupo}, ${id.c}, ${id.fora}, 'x')`).rejects.toThrow(/mensagem_privada_fora_do_grupo/);
  });

  it('com o bloqueio, quem foi bloqueado não grava mensagem, e quem bloqueou também não', async () => {
    await sql`insert into public.bloqueios_mensagens (grupo_id, quem_bloqueou, bloqueado) values (${grupo}, ${id.b}, ${id.c})`;
    await expect(sql`
      insert into public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, texto_cifrado)
      values (${grupo}, ${id.c}, ${id.b}, 'x')`).rejects.toThrow(/mensagem_privada_bloqueada/);
    await expect(sql`
      insert into public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, texto_cifrado)
      values (${grupo}, ${id.b}, ${id.c}, 'x')`).rejects.toThrow(/mensagem_privada_bloqueada/);
    // Outras conversas seguem normais.
    await sql`
      insert into public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, texto_cifrado)
      values (${grupo}, ${id.c}, ${id.d}, 'cifrado-c-para-d')`;
  });

  it('quem bloqueou lê o próprio bloqueio; quem foi bloqueado não descobre', async () => {
    expect((await cliente.b.from('bloqueios_mensagens').select('bloqueado').eq('grupo_id', grupo)).data).toEqual([{ bloqueado: id.c }]);
    expect((await cliente.c.from('bloqueios_mensagens').select('*').eq('grupo_id', grupo)).data ?? []).toEqual([]);
    expect((await cliente.org.from('bloqueios_mensagens').select('*').eq('grupo_id', grupo)).data ?? []).toEqual([]);
  });

  it('as duas tabelas têm RLS ligada e nenhum grant para anon', async () => {
    const r = await sql<{ relname: string; relrowsecurity: boolean; anon: boolean }[]>`
      select c.relname, c.relrowsecurity,
             has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname in ('mensagens_privadas', 'bloqueios_mensagens') order by 1`;
    expect(r).toEqual([
      { relname: 'bloqueios_mensagens', relrowsecurity: true, anon: false },
      { relname: 'mensagens_privadas', relrowsecurity: true, anon: false },
    ]);
  });
});
