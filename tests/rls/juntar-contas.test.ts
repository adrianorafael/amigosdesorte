/**
 * Juntar contas (spec 0004, RN-245 e RN-246): `privado.juntar_contas` move tudo da conta de
 * convidado para a conta com Google dentro do banco. Ninguém chama a função pela API. Com as
 * duas contas no mesmo grupo, nada se move. Depois da junção, o par do sorteio continua
 * visível só para a pessoa (CT-SEC-212), pela mesma política de sempre. Números fictícios.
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

const SENHA = 'Rls-junta-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const PESSOAS = ['google', 'convidada', 'org', 'c'] as const;
type Pessoa = (typeof PESSOAS)[number];
const id = {} as Record<Pessoa, string>;
const cliente = {} as Record<Pessoa, SupabaseClient>;
const grupos: string[] = [];
let grupo = '';
let encerrado = '';
let comum = '';
let sorteio = '';
let crianca = '';
const sufixo = String(Date.now()).slice(-4);
const NUM_CONVIDADA = `1190001${sufixo}`;

async function novoGrupo(nome: string, status = 'aberto'): Promise<string> {
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values (${nome}, ${status}, 3) returning id`;
  grupos.push(g!.id);
  return g!.id;
}

beforeAll(async () => {
  for (const n of PESSOAS) {
    const email = `rls-junta-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'j-' + n}, cadastro_completo_em = now(),
                     conta_de_convidado = ${n === 'convidada'} where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  grupo = await novoGrupo('Grupo RLS junção');
  encerrado = await novoGrupo('Grupo RLS junção encerrado');
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupo}, ${id.org}, 'organizador'), (${grupo}, ${id.convidada}, 'participante'), (${grupo}, ${id.c}, 'participante'),
    (${encerrado}, ${id.org}, 'organizador'), (${encerrado}, ${id.convidada}, 'participante')`;
  const [s] = await sql<{ id: string }[]>`insert into public.sorteios (grupo_id, numero, feito_por) values (${grupo}, 1, ${id.org}) returning id`;
  sorteio = s!.id;
  for (const [a, r] of [['org', 'convidada'], ['convidada', 'c'], ['c', 'org']] as const) {
    await sql`insert into public.atribuicoes (sorteio_id, grupo_id, quem_tira_id, quem_recebe_id) values (${sorteio}, ${grupo}, ${id[a]}, ${id[r]})`;
  }
  await sql`insert into public.desejos (grupo_id, usuario_id, titulo) values (${grupo}, ${id.convidada}, 'Livro'), (${encerrado}, ${id.convidada}, 'Caneca')`;
  await sql`update public.grupos set status = 'encerrado' where id = ${encerrado}`;
  await sql`insert into public.mensagens_anonimas (grupo_id, sorteio_id, presenteado_id, sentido, texto_cifrado) values (${grupo}, ${sorteio}, ${id.convidada}, 'de_quem_tirou', 'cifrado')`;
  await sql`insert into public.kids_rodas (grupo_id) values (${grupo})`;
  const [k] = await sql<{ id: string }[]>`
    insert into public.kids_criancas (grupo_id, nome, idade_valor, idade_unidade, consentimento_versao, consentimento_em, cadastrada_por)
    values (${grupo}, 'Pedrinho', 5, 'anos', 'teste', now(), ${id.convidada}) returning id`;
  crianca = k!.id;
  await sql`insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, aceito_em) values (${crianca}, ${id.convidada}, ${grupo}, now())`;
  await sql`insert into public.celulares (usuario_id, numero, pin_hash) values (${id.convidada}, ${NUM_CONVIDADA}, extensions.crypt('274913', extensions.gen_salt('bf', 10)))`;
  await sql`insert into public.grupo_celulares (grupo_id, numero, usuario_id) values (${grupo}, ${NUM_CONVIDADA}, ${id.convidada})`;
});

afterAll(async () => {
  await sql`update public.grupos set status = 'aberto' where id = any (${grupos})`;
  for (const g of grupos) await sql`delete from public.grupos where id = ${g}`;
  for (const n of PESSOAS) if (id[n]) await admin.auth.admin.deleteUser(id[n]).catch(() => undefined);
  await sql.end();
});

describe('privado.juntar_contas', () => {
  it('não é chamada pela API, nem por quem está logado nem sem login', async () => {
    const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
    for (const c of [anonimo, cliente.google]) {
      const r = await c.rpc('juntar_contas', { p_origem: id.convidada, p_destino: id.google });
      expect(r.error).not.toBeNull();
    }
    const [p] = await sql<{ pode: boolean }[]>`
      select has_function_privilege('authenticated', 'privado.juntar_contas(uuid, uuid)', 'execute')
          or has_function_privilege('anon', 'privado.juntar_contas(uuid, uuid)', 'execute') as pode`;
    expect(p!.pode).toBe(false);
    const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.membros where usuario_id = ${id.convidada}`;
    expect(m!.n).toBe(2);
  });

  it('com as duas contas no mesmo grupo, devolve o nome do grupo e não move nada (RN-246)', async () => {
    comum = await novoGrupo('Grupo RLS junção em comum');
    await sql`insert into public.membros (grupo_id, usuario_id) values (${comum}, ${id.convidada}), (${comum}, ${id.google})`;
    const [r] = await sql<{ conflito: string | null }[]>`select privado.juntar_contas(${id.convidada}, ${id.google}) as conflito`;
    expect(r!.conflito).toBe('Grupo RLS junção em comum');
    const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.membros where usuario_id = ${id.convidada}`;
    expect(m!.n).toBe(3);
    const [c] = await sql<{ dono: string }[]>`select usuario_id as dono from public.celulares where numero = ${NUM_CONVIDADA}`;
    expect(c!.dono).toBe(id.convidada);
    await sql`delete from public.membros where grupo_id = ${comum} and usuario_id = ${id.convidada}`;
  });

  it('recusa juntar duas contas completas ou juntar na conta de convidado (RN-244)', async () => {
    await expect(sql`select privado.juntar_contas(${id.c}, ${id.google})`).rejects.toThrow(/juntar_contas_invalido/);
    await expect(sql`select privado.juntar_contas(${id.google}, ${id.convidada})`).rejects.toThrow(/juntar_contas_invalido/);
  });

  it('move grupos, par, lista, mensagens, criança e número para a conta com Google (RN-245)', async () => {
    const [r] = await sql<{ conflito: string | null }[]>`select privado.juntar_contas(${id.convidada}, ${id.google}) as conflito`;
    expect(r!.conflito).toBeNull();
    const membros = await sql<{ grupo_id: string }[]>`select grupo_id from public.membros where usuario_id = ${id.google} order by grupo_id`;
    expect(membros.map((m) => m.grupo_id).sort()).toEqual([grupo, encerrado, comum].sort());
    const [resto] = await sql<{ n: number }[]>`
      select ((select count(*) from public.membros where usuario_id = ${id.convidada})
           + (select count(*) from public.desejos where usuario_id = ${id.convidada})
           + (select count(*) from public.atribuicoes where ${id.convidada} in (quem_tira_id, quem_recebe_id))
           + (select count(*) from public.mensagens_anonimas where presenteado_id = ${id.convidada})
           + (select count(*) from public.kids_responsaveis where usuario_id = ${id.convidada})
           + (select count(*) from public.celulares where usuario_id = ${id.convidada})
           + (select count(*) from public.grupo_celulares where usuario_id = ${id.convidada}))::int as n`;
    expect(resto!.n).toBe(0);
    const [d] = await sql<{ n: number; total: number }[]>`
      select count(*)::int as n, (select total_desejos from public.membros where grupo_id = ${grupo} and usuario_id = ${id.google}) as total
        from public.desejos where usuario_id = ${id.google}`;
    expect(d!.n).toBe(2);
    expect(d!.total).toBe(1);
    const [k] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_criancas where id = ${crianca} and cadastrada_por = ${id.google}`;
    expect(k!.n).toBe(1);
    const [c] = await sql<{ dono: string; sem_pin: boolean }[]>`select usuario_id as dono, pin_hash is null as sem_pin from public.celulares where numero = ${NUM_CONVIDADA}`;
    expect(c!.dono).toBe(id.google);
    expect(c!.sem_pin).toBe(true);
    const [l] = await sql<{ dono: string }[]>`select usuario_id as dono from public.grupo_celulares where numero = ${NUM_CONVIDADA}`;
    expect(l!.dono).toBe(id.google);
  });

  it('depois da junção, o par continua visível só para quem tira (CT-SEC-212)', async () => {
    const meu = await cliente.google.from('atribuicoes').select('quem_tira_id, quem_recebe_id').eq('sorteio_id', sorteio);
    expect(meu.data).toEqual([{ quem_tira_id: id.google, quem_recebe_id: id.c }]);
    for (const n of ['org', 'c'] as const) {
      const r = await cliente[n].from('atribuicoes').select('quem_tira_id, quem_recebe_id').eq('sorteio_id', sorteio);
      expect(r.data ?? [], n).toHaveLength(1);
      expect(r.data?.[0]?.quem_tira_id, n).toBe(id[n]);
    }
    const msg = await cliente.google.from('mensagens_anonimas').select('id').eq('grupo_id', grupo);
    expect(msg.data ?? []).toHaveLength(1);
  });

  it('a conta de origem sai do Auth sem levar nada do destino', async () => {
    await admin.auth.admin.deleteUser(id.convidada);
    const [m] = await sql<{ n: number }[]>`select count(*)::int as n from public.membros where usuario_id = ${id.google}`;
    expect(m!.n).toBe(3);
    const [k] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_criancas where id = ${crianca}`;
    expect(k!.n).toBe(1);
  });
});
