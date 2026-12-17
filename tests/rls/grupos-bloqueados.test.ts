/**
 * Administração > Grupos (spec 0003, seção 16): grupo bloqueado não responde a ninguém pela
 * API e não recebe nada novo nem pela via 2; grupo suspenso continua legível e recusa
 * escrita; a auditoria do grupo não responde a ninguém pela API (só o servidor lê) e nunca
 * guarda o par do sorteio.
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

const SENHA = 'Rls-grupos-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const NOMES = ['admin', 'org', 'ana', 'bia', 'sai'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
let grupo = '';
let post = 0;

const LEITURAS = ['grupos', 'membros', 'mural_recados', 'sorteios', 'atribuicoes', 'desejos'] as const;

async function ler(c: SupabaseClient, t: (typeof LEITURAS)[number]) {
  const { data } = await c.from(t).select('id').eq(t === 'grupos' ? 'id' : 'grupo_id', grupo);
  return data ?? [];
}

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-grupos-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email, password: SENHA, email_confirm: true, app_metadata: n === 'admin' ? { papel: 'admin' } : {},
    });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'grp-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS bloqueio', 'aberto', 4) returning id`;
  grupo = g!.id;
  for (const n of ['org', 'ana', 'bia', 'sai'] as const) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'org' ? 'organizador' : 'participante'})`;
  }
  const [p] = await sql<{ id: string }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.ana}, 'post do teste de bloqueio') returning id`;
  post = Number(p!.id);
  await sql`insert into public.desejos (grupo_id, usuario_id, titulo) values (${grupo}, ${id.ana}, 'Livro')`;
  const [s] = await sql<{ id: string }[]>`insert into public.sorteios (grupo_id, numero, feito_por) values (${grupo}, 1, ${id.org}) returning id`;
  await sql`insert into public.atribuicoes (sorteio_id, grupo_id, quem_tira_id, quem_recebe_id) values
            (${s!.id}, ${grupo}, ${id.ana}, ${id.bia}), (${s!.id}, ${grupo}, ${id.bia}, ${id.org}),
            (${s!.id}, ${grupo}, ${id.org}, ${id.sai}), (${s!.id}, ${grupo}, ${id.sai}, ${id.ana})`;
  await sql`update public.grupos set status = 'sorteado' where id = ${grupo}`;
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('grupo normal', () => {
  it('o membro lê o grupo, a turma, o mural e o próprio par', async () => {
    for (const t of ['grupos', 'membros', 'mural_recados', 'sorteios'] as const) expect((await ler(cliente.ana, t)).length, t).toBeGreaterThan(0);
    expect(await ler(cliente.ana, 'atribuicoes')).toHaveLength(1);
  });
});

describe('grupo suspenso: lê tudo, não grava nada', () => {
  beforeAll(async () => { await sql`update public.grupos set suspenso_em = now() where id = ${grupo}`; });
  afterAll(async () => { await sql`update public.grupos set suspenso_em = null where id = ${grupo}`; });

  it('a leitura continua, inclusive o próprio par', async () => {
    for (const t of ['grupos', 'membros', 'mural_recados', 'sorteios', 'desejos'] as const) expect((await ler(cliente.ana, t)).length, t).toBeGreaterThan(0);
    expect(await ler(cliente.ana, 'atribuicoes')).toHaveLength(1);
  });

  it('a API recusa lista nova, mudança e apagar, e o post não sai', async () => {
    const ins = await cliente.ana.from('desejos').insert({ grupo_id: grupo, titulo: 'Bicicleta' }).select('id');
    expect(ins.error).not.toBeNull();
    const upd = await cliente.ana.from('desejos').update({ titulo: 'Outro' }).eq('grupo_id', grupo).select('id');
    expect(upd.data ?? []).toEqual([]);
    const del = await cliente.ana.from('desejos').delete().eq('grupo_id', grupo).select('id');
    expect(del.data ?? []).toEqual([]);
    const apagar = await cliente.org.from('mural_recados').delete().eq('id', post).select('id');
    expect(apagar.data ?? []).toEqual([]);
    const [ainda] = await sql`select 1 from public.mural_recados where id = ${post}`;
    expect(ainda).toBeTruthy();
  });

  it('marcar o mural como visto e abrir a porta continuam (são leitura)', async () => {
    const visto = await cliente.ana.from('membros').update({ mural_visto_em: new Date().toISOString() }).eq('grupo_id', grupo).eq('usuario_id', id.ana).select('id');
    expect(visto.error).toBeNull();
    expect(visto.data).toHaveLength(1);
  });

  it('nem a via 2 grava post, comentário, entrada ou convite', async () => {
    await expect(sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.bia}, 'não pode')`).rejects.toThrow(/grupo_suspenso/);
    await expect(sql`insert into public.mural_comentarios (recado_id, autor_id, texto) values (${post}, ${id.bia}, 'não pode')`).rejects.toThrow(/grupo_suspenso/);
    await expect(sql`insert into public.membros (grupo_id, usuario_id) values (${grupo}, ${id.admin})`).rejects.toThrow(/grupo_suspenso/);
    await expect(sql`insert into public.convites (grupo_id, codigo) values (${grupo}, 'SUSP1234')`).rejects.toThrow(/grupo_suspenso/);
  });
});

describe('grupo bloqueado: ninguém lê nem grava', () => {
  beforeAll(async () => { await sql`update public.grupos set bloqueado_em = now() where id = ${grupo}`; });
  afterAll(async () => { await sql`update public.grupos set bloqueado_em = null where id = ${grupo}`; });

  it('a API devolve vazio para membro e organizador, com o token ainda válido', async () => {
    for (const c of [cliente.ana, cliente.org]) {
      for (const t of LEITURAS) expect(await ler(c, t), t).toEqual([]);
    }
  });

  it('nem marcar o mural como visto passa', async () => {
    const visto = await cliente.ana.from('membros').update({ mural_visto_em: new Date().toISOString() }).eq('grupo_id', grupo).select('id');
    expect(visto.data ?? []).toEqual([]);
  });

  it('a via 2 não grava nada novo', async () => {
    await expect(sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.bia}, 'não pode')`).rejects.toThrow(/grupo_bloqueado/);
    await expect(sql`insert into public.desejos (grupo_id, usuario_id, titulo) values (${grupo}, ${id.bia}, 'não pode')`).rejects.toThrow(/grupo_bloqueado/);
  });

  it('excluir a conta continua funcionando e a saída fica na auditoria do grupo', async () => {
    const { error } = await admin.auth.admin.deleteUser(id.sai);
    expect(error).toBeNull();
    id.sai = '';
    const [m] = await sql`select 1 from public.membros where grupo_id = ${grupo} and usuario_id not in (${id.org}, ${id.ana}, ${id.bia})`;
    expect(m).toBeUndefined();
    const [e] = await sql<{ n: number }[]>`select count(*)::int as n from public.eventos_dos_grupos where grupo_id = ${grupo} and tipo = 'membro.saiu'`;
    expect(e!.n).toBe(1);
  });

  it('desbloqueado, tudo volta', async () => {
    await sql`update public.grupos set bloqueado_em = null where id = ${grupo}`;
    expect(await ler(cliente.ana, 'grupos')).toHaveLength(1);
    await sql`update public.grupos set bloqueado_em = now() where id = ${grupo}`;
  });
});

describe('auditoria do grupo', () => {
  it('ninguém lê nem grava pela API, nem com token de administrador', async () => {
    for (const c of [anonimo, cliente.ana, cliente.org, cliente.admin]) {
      const { data } = await c.from('eventos_dos_grupos').select('*').limit(5);
      expect(data ?? []).toEqual([]);
    }
    const ins = await cliente.admin.from('eventos_dos_grupos').insert({ grupo_id: grupo, tipo: 'admin.teste' });
    expect(ins.error).not.toBeNull();
    const pol = await sql`select 1 from pg_policies where schemaname = 'public' and tablename = 'eventos_dos_grupos'`;
    expect(pol).toEqual([]);
  });

  it('registra criação, entradas, sorteio e post, com quem fez', async () => {
    const ev = await sql<{ tipo: string; ator_id: string | null; alvo_id: string | null }[]>`
      select tipo, ator_id, alvo_id from public.eventos_dos_grupos where grupo_id = ${grupo} order by id`;
    const tipos = ev.map((e) => e.tipo);
    expect(tipos).toEqual(expect.arrayContaining(['grupo.criado', 'membro.entrou', 'mural.post', 'sorteio.feito']));
    expect(ev.find((e) => e.tipo === 'grupo.criado')!.ator_id).toBe(id.org);
    expect(ev.find((e) => e.tipo === 'mural.post')!.ator_id).toBe(id.ana);
    expect(ev.find((e) => e.tipo === 'sorteio.feito')!.ator_id).toBe(id.org);
  });

  it('nunca guarda o par: nenhum evento liga quem tira a quem recebe', async () => {
    const ev = await sql<{ tipo: string; detalhes: Record<string, unknown> }[]>`
      select tipo, detalhes from public.eventos_dos_grupos where grupo_id = ${grupo}`;
    expect(ev.some((e) => e.tipo.includes('atribu'))).toBe(false);
    const chaves = new Set(ev.flatMap((e) => Object.keys(e.detalhes)));
    for (const k of chaves) expect(['numero', 'motivo', 'campos', 'post', 'tipo', 'crianca', 'ligado']).toContain(k);
    const texto = JSON.stringify(ev);
    expect(texto).not.toContain('post do teste de bloqueio');
  });

  it('remoção pela organização aparece como remoção, com quem removeu', async () => {
    await sql`update public.grupos set bloqueado_em = null where id = ${grupo}`;
    await sql.begin(async (tx) => {
      await tx`select set_config('app.ator', ${id.org}, true)`;
      await tx`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.bia}`;
      await tx`insert into public.grupo_bloqueios (grupo_id, usuario_id) values (${grupo}, ${id.bia})`;
    });
    const [e] = await sql<{ tipo: string; ator_id: string; alvo_id: string }[]>`
      select tipo, ator_id, alvo_id from public.eventos_dos_grupos where grupo_id = ${grupo} and alvo_id = ${id.bia} order by id desc limit 1`;
    expect(e).toEqual({ tipo: 'membro.removido', ator_id: id.org, alvo_id: id.bia });
  });

  it('os eventos saem junto com o grupo', async () => {
    const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS efêmero', 'aberto', 1) returning id`;
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${g!.id}, ${id.org}, 'organizador')`;
    await sql`delete from public.grupos where id = ${g!.id}`;
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.eventos_dos_grupos where grupo_id = ${g!.id}`;
    expect(n!.n).toBe(0);
  });
});
