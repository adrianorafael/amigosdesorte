/**
 * Amigos Kids, fatia 1 (spec 0002, CT-SEC-132 e a parte de banco da RN-56): a lista de
 * crianças é lida por todo o grupo e por ninguém de fora; o aceite e quem cadastrou não
 * saem pela API; nenhuma tabela kids_* aceita escrita pela API; e os gatilhos seguram os
 * limites e as saídas mesmo pela via 2, que ignora a RLS.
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

const SENHA = 'Rls-kids-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
// org organiza; b cuida de Alice e Theo; c divide o cuidado de Alice e tem um convite
// pendente para Pedro; d cuida de Pedro; e não tem criança; fora é de outro grupo.
const NOMES = ['org', 'b', 'c', 'd', 'e', 'fora'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
const TABELAS = ['kids_rodas', 'kids_criancas', 'kids_responsaveis'] as const;
let grupo = '';
let outroGrupo = '';
const crianca = { alice: '', theo: '', pedro: '' };

async function novaCrianca(g: string, nome: string, valor = 5, unidade = 'anos'): Promise<string> {
  const [c] = await sql<{ id: string }[]>`
    insert into public.kids_criancas (grupo_id, nome, idade_valor, idade_unidade, consentimento_versao, consentimento_em)
    values (${g}, ${nome}, ${valor}, ${unidade}, 'kids-2026-12', now()) returning id`;
  return c!.id;
}
async function cuida(c: string, u: string, g = grupo, aceito = true) {
  await sql`insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, aceito_em)
            values (${c}, ${u}, ${g}, ${aceito ? new Date() : null})`;
}

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-kids-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'pessoa-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS kids', 'aberto', 5) returning id`;
  grupo = g!.id;
  for (const n of ['org', 'b', 'c', 'd', 'e'] as const) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'org' ? 'organizador' : 'participante'})`;
  }
  const [g2] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Outro grupo RLS kids', 'aberto', 1) returning id`;
  outroGrupo = g2!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${outroGrupo}, ${id.fora}, 'organizador')`;
  await sql`insert into public.kids_rodas (grupo_id) values (${grupo}), (${outroGrupo})`;
  crianca.alice = await novaCrianca(grupo, 'Alice');
  crianca.theo = await novaCrianca(grupo, 'Theo', 8, 'meses');
  crianca.pedro = await novaCrianca(grupo, 'Pedro', 7);
  await cuida(crianca.alice, id.b);
  await cuida(crianca.alice, id.c);
  await cuida(crianca.theo, id.b);
  await cuida(crianca.pedro, id.d);
  await cuida(crianca.pedro, id.c, grupo, false);
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  if (outroGrupo) await sql`delete from public.grupos where id = ${outroGrupo}`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('leitura pela API (CT-SEC-132)', () => {
  it('sem login, nenhuma tabela kids_* devolve nada', async () => {
    for (const t of TABELAS) {
      const { data } = await anonimo.from(t).select('*').limit(5);
      expect(data ?? [], t).toEqual([]);
    }
  });

  it('logado e fora do grupo, não lê a roda, as crianças nem os responsáveis', async () => {
    for (const t of TABELAS) {
      const { data } = await cliente.fora.from(t).select('grupo_id').eq('grupo_id', grupo);
      expect(data ?? [], t).toEqual([]);
    }
  });

  it('o membro sem criança vê a lista inteira, só com nome e idade', async () => {
    const { data, error } = await cliente.e.from('kids_criancas').select('nome, idade_valor, idade_unidade').eq('grupo_id', grupo).order('nome');
    expect(error).toBeNull();
    expect(data).toEqual([
      { nome: 'Alice', idade_valor: 5, idade_unidade: 'anos' },
      { nome: 'Pedro', idade_valor: 7, idade_unidade: 'anos' },
      { nome: 'Theo', idade_valor: 8, idade_unidade: 'meses' },
    ]);
    const roda = await cliente.e.from('kids_rodas').select('status, total_criancas').eq('grupo_id', grupo);
    expect(roda.data).toEqual([{ status: 'aberto', total_criancas: 3 }]);
  });

  it('o aceite, quem cadastrou, a origem e o total de desejos ficam fora do grant', async () => {
    for (const col of ['consentimento_versao', 'consentimento_em', 'cadastrada_por', 'origem_id', 'total_desejos']) {
      const { error } = await cliente.b.from('kids_criancas').select(col).eq('grupo_id', grupo);
      expect(error, col).not.toBeNull();
    }
    // convidado_por (fatia 1) e a versão do aceite de quem aceitou dividir o cuidado (fatia 2).
    for (const col of ['convidado_por', 'consentimento_versao']) {
      const { error } = await cliente.b.from('kids_responsaveis').select(col).eq('grupo_id', grupo);
      expect(error, col).not.toBeNull();
    }
  });

  it('o grupo vê os responsáveis aceitos; o convite pendente só quem foi convidado vê', async () => {
    const e = await cliente.e.from('kids_responsaveis').select('usuario_id').eq('crianca_id', crianca.pedro);
    expect(e.data).toEqual([{ usuario_id: id.d }]);
    const d = await cliente.d.from('kids_responsaveis').select('usuario_id').eq('crianca_id', crianca.pedro);
    expect(d.data).toEqual([{ usuario_id: id.d }]);
    const c = await cliente.c.from('kids_responsaveis').select('usuario_id, aceito_em').eq('crianca_id', crianca.pedro).eq('usuario_id', id.c);
    expect(c.data).toHaveLength(1);
    expect(c.data?.[0]?.aceito_em).toBeNull();
  });

  it('quem sai do grupo deixa de ler a lista', async () => {
    await sql`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.e}`;
    expect((await cliente.e.from('kids_criancas').select('id').eq('grupo_id', grupo)).data).toEqual([]);
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id.e}, 'participante')`;
  });
});

describe('escrita', () => {
  it('nenhuma tabela kids_* aceita escrita pela API, nem do responsável nem de quem organiza', async () => {
    for (const quem of ['org', 'b'] as const) {
      const c = cliente[quem];
      const ins = await c.from('kids_criancas').insert({ grupo_id: grupo, nome: 'Intrusa', idade_valor: 3, idade_unidade: 'anos', consentimento_versao: 'x', consentimento_em: new Date().toISOString() });
      expect(ins.error, quem).not.toBeNull();
      await c.from('kids_criancas').update({ nome: 'Trocada' }).eq('id', crianca.alice);
      await c.from('kids_criancas').delete().eq('id', crianca.theo);
      const resp = await c.from('kids_responsaveis').insert({ crianca_id: crianca.pedro, usuario_id: id[quem], grupo_id: grupo, aceito_em: new Date().toISOString() });
      expect(resp.error, quem).not.toBeNull();
      await c.from('kids_responsaveis').delete().eq('crianca_id', crianca.pedro);
      const roda = await c.from('kids_rodas').insert({ grupo_id: outroGrupo });
      expect(roda.error, quem).not.toBeNull();
      await c.from('kids_rodas').update({ status: 'sorteado' }).eq('grupo_id', grupo);
      await c.from('kids_rodas').delete().eq('grupo_id', grupo);
    }
    const [a] = await sql<{ nome: string }[]>`select nome from public.kids_criancas where id = ${crianca.alice}`;
    expect(a?.nome).toBe('Alice');
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_criancas where grupo_id = ${grupo}`;
    expect(n?.n).toBe(3);
    const [r] = await sql<{ status: string }[]>`select status from public.kids_rodas where grupo_id = ${grupo}`;
    expect(r?.status).toBe('aberto');
    const [p] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_responsaveis where crianca_id = ${crianca.pedro}`;
    expect(p?.n).toBe(2);
  });

  it('as tabelas têm RLS ligada e nenhum grant para anon', async () => {
    const r = await sql<{ relname: string; relrowsecurity: boolean; anon: boolean; escrita: boolean }[]>`
      select c.relname, c.relrowsecurity,
             has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
             has_table_privilege('authenticated', c.oid, 'insert,update,delete') as escrita
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'kids\\_%' order by 1`;
    // Toda tabela kids_* (as desta fatia e as das fatias seguintes): RLS ligada, sem anon, sem escrita.
    expect(r.map((t) => t.relname)).toEqual(expect.arrayContaining([...TABELAS]));
    for (const t of r) expect(t, t.relname).toEqual({ relname: t.relname, relrowsecurity: true, anon: false, escrita: false });
  });
});

describe('gatilhos e limites (via 2)', () => {
  it('a idade passa de 12 anos ou de 23 meses é recusada pelo check', async () => {
    await expect(novaCrianca(grupo, 'Grande', 13, 'anos')).rejects.toThrow(/kids_criancas_idade/);
    await expect(novaCrianca(grupo, 'Bebê', 24, 'meses')).rejects.toThrow(/kids_criancas_idade/);
  });

  it('recusa a 3ª linha de responsável da criança e o vínculo com grupo diferente', async () => {
    await expect(cuida(crianca.alice, id.e)).rejects.toThrow(/kids_responsaveis_cheio/);
    const pequena = await novaCrianca(outroGrupo, 'Lia', 4);
    await expect(cuida(pequena, id.fora, grupo)).rejects.toThrow(/kids_grupo_diferente|violates foreign key/);
    // Quem não é do grupo não vira responsável (FK para membros).
    await expect(cuida(crianca.theo, id.fora)).rejects.toThrow(/foreign key|kids_responsaveis_membro_fk/);
    await sql`delete from public.kids_criancas where id = ${pequena}`;
  });

  it('recusa a 7ª criança da mesma pessoa no grupo', async () => {
    const extras: string[] = [];
    for (const letra of 'abcdef') {
      const c = await novaCrianca(grupo, `Extra ${letra}`);
      extras.push(c);
      await cuida(c, id.e);
    }
    const sete = await novaCrianca(grupo, 'Extra sete');
    await expect(cuida(sete, id.e)).rejects.toThrow(/kids_limite_por_responsavel/);
    await sql`delete from public.kids_criancas where grupo_id = ${grupo} and nome like 'Extra %'`;
    expect(extras).toHaveLength(6);
  });

  it('total_criancas acompanha o cadastro e a saída', async () => {
    const [r] = await sql<{ total_criancas: number }[]>`select total_criancas from public.kids_rodas where grupo_id = ${grupo}`;
    expect(r?.total_criancas).toBe(3);
  });

  it('grupo encerrado não recebe criança nem edição', async () => {
    await sql`update public.grupos set status = 'encerrado', encerrado_em = now() where id = ${outroGrupo}`;
    await expect(novaCrianca(outroGrupo, 'Tarde', 3)).rejects.toThrow(/grupo_encerrado/);
    await sql`update public.grupos set status = 'aberto', encerrado_em = null where id = ${outroGrupo}`;
  });

  it('com um segundo responsável aceito, a saída do primeiro mantém a criança (CT-INT-013)', async () => {
    await sql`update public.kids_rodas set organizador_id = ${id.c} where grupo_id = ${grupo}`;
    await sql`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.b}`;
    const restantes = await sql<{ nome: string }[]>`select nome from public.kids_criancas where grupo_id = ${grupo} order by nome`;
    // Alice fica com c; Theo, que só tinha b, sai junto.
    expect(restantes.map((r) => r.nome)).toEqual(['Alice', 'Pedro']);
    const [r] = await sql<{ total_criancas: number; organizador_id: string | null }[]>`select total_criancas, organizador_id from public.kids_rodas where grupo_id = ${grupo}`;
    expect(r).toEqual({ total_criancas: 2, organizador_id: id.c });
  });

  it('o convite pendente não segura a criança: sem responsável aceito, ela sai (RN-56)', async () => {
    await sql`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.d}`;
    const [p] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_criancas where id = ${crianca.pedro}`;
    expect(p?.n).toBe(0);
    const [c] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_responsaveis where usuario_id = ${id.c} and crianca_id = ${crianca.pedro}`;
    expect(c?.n).toBe(0);
  });

  it('quem deixa de cuidar de todas as crianças deixa de organizar o Amigos Kids (RN-48)', async () => {
    await sql`delete from public.kids_responsaveis where crianca_id = ${crianca.alice} and usuario_id = ${id.c}`;
    const [r] = await sql<{ organizador_id: string | null; total_criancas: number }[]>`select organizador_id, total_criancas from public.kids_rodas where grupo_id = ${grupo}`;
    expect(r).toEqual({ organizador_id: null, total_criancas: 0 });
  });

  it('desligar apaga a roda e tudo o que é kids_* do grupo (RN-47)', async () => {
    const nova = await novaCrianca(grupo, 'Caio', 9);
    await cuida(nova, id.e);
    await sql`delete from public.kids_rodas where grupo_id = ${grupo}`;
    const [n] = await sql<{ c: number; r: number }[]>`
      select (select count(*)::int from public.kids_criancas where grupo_id = ${grupo}) as c,
             (select count(*)::int from public.kids_responsaveis where grupo_id = ${grupo}) as r`;
    expect(n).toEqual({ c: 0, r: 0 });
    expect((await cliente.e.from('kids_rodas').select('grupo_id').eq('grupo_id', grupo)).data).toEqual([]);
  });

  it('os avisos novos cabem no check de notificacoes', async () => {
    await sql`insert into public.notificacoes (usuario_id, grupo_id, tipo, dados) values (${id.e}, ${grupo}, 'kids_ligado', ${sql.json({ grupo: 'x' })})`;
    await sql`insert into public.notificacoes (usuario_id, grupo_id, tipo, dados) values (${id.e}, ${grupo}, 'kids_desligado', ${sql.json({ grupo: 'x' })})`;
    // Fatia 2: os avisos do convite para dividir o cuidado.
    for (const tipo of ['kids_convite_responsavel', 'kids_convite_aceito', 'kids_convite_recusado']) {
      await sql`insert into public.notificacoes (usuario_id, grupo_id, tipo, dados) values (${id.e}, ${grupo}, ${tipo}, ${sql.json({ grupo: 'x' })})`;
    }
    await sql`delete from public.notificacoes where usuario_id = ${id.e} and tipo like 'kids\\_%'`;
  });
});
