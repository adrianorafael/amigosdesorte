/**
 * Amigos Kids, fatia 3 (spec 0002): o par do sorteio das crianças pela API (CT-SEC-133), o
 * sorteio e quem não se tira (RN-57), nenhuma escrita pela API, e os gatilhos de segurança
 * no banco (CT-INT-011, CT-INT-012, CT-INT-013, CT-INT-014), que valem mesmo pela via 2.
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

const SENHA = 'Rls-kidss-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
// Personagens da spec: Marina organiza e cuida de Alice e Theo com Bruno; Juliana cuida de
// Pedro; Rafael, de Lia; Camila, de Caio; Diego não tem criança; fora é de outro grupo.
const NOMES = ['marina', 'bruno', 'juliana', 'rafael', 'camila', 'diego', 'fora'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const NOVAS = ['kids_exclusoes', 'kids_sorteios', 'kids_atribuicoes'] as const;
let grupo = '';
let grupo2 = '';
let sorteio = '';
const c = { alice: '', theo: '', pedro: '', lia: '', caio: '' };

async function novaCrianca(g: string, nome: string): Promise<string> {
  const [x] = await sql<{ id: string }[]>`
    insert into public.kids_criancas (grupo_id, nome, idade_valor, idade_unidade, consentimento_versao, consentimento_em)
    values (${g}, ${nome}, 5, 'anos', 'kids-2026-12', now()) returning id`;
  return x!.id;
}
async function cuida(crianca: string, u: string, g = grupo) {
  await sql`insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, aceito_em) values (${crianca}, ${u}, ${g}, now())`;
}
async function novoSorteio(g: string, numero: number, irmaos = false): Promise<string> {
  const [s] = await sql<{ id: string }[]>`
    insert into public.kids_sorteios (grupo_id, numero, irmaos_podem_se_tirar) values (${g}, ${numero}, ${irmaos}) returning id`;
  return s!.id;
}
async function par(s: string, tira: string, recebe: string, g = grupo) {
  await sql`insert into public.kids_atribuicoes (sorteio_id, grupo_id, quem_tira_id, quem_recebe_id) values (${s}, ${g}, ${tira}, ${recebe})`;
}

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-kidss-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const cl = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await cl.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = cl;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS kids sorteio', 'aberto', 6) returning id`;
  grupo = g!.id;
  for (const n of NOMES.filter((x) => x !== 'fora')) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'marina' ? 'organizador' : 'participante'})`;
  }
  const [g2] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Outro grupo RLS kids sorteio', 'aberto', 1) returning id`;
  grupo2 = g2!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo2}, ${id.fora}, 'organizador')`;
  await sql`insert into public.kids_rodas (grupo_id) values (${grupo}), (${grupo2})`;
  c.alice = await novaCrianca(grupo, 'Alice');
  c.theo = await novaCrianca(grupo, 'Theo');
  c.pedro = await novaCrianca(grupo, 'Pedro');
  c.lia = await novaCrianca(grupo, 'Lia');
  c.caio = await novaCrianca(grupo, 'Caio');
  await cuida(c.alice, id.marina);
  await cuida(c.alice, id.bruno);
  await cuida(c.theo, id.marina);
  await cuida(c.theo, id.bruno);
  await cuida(c.pedro, id.juliana);
  await cuida(c.lia, id.rafael);
  await cuida(c.caio, id.camila);
  await sql`insert into public.kids_exclusoes (grupo_id, crianca_a_id, crianca_b_id)
            values (${grupo}, ${c.lia < c.caio ? c.lia : c.caio}, ${c.lia < c.caio ? c.caio : c.lia})`;
  // Roda: Alice → Pedro → Lia → Theo → Caio → Alice. Nenhum par de irmãos.
  sorteio = await novoSorteio(grupo, 1);
  await par(sorteio, c.alice, c.pedro);
  await par(sorteio, c.pedro, c.lia);
  await par(sorteio, c.lia, c.theo);
  await par(sorteio, c.theo, c.caio);
  await par(sorteio, c.caio, c.alice);
  await sql`update public.kids_rodas set status = 'sorteado' where grupo_id = ${grupo}`;
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  if (grupo2) await sql`delete from public.grupos where id = ${grupo2}`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('o par pela API (CT-SEC-133, RF-088)', () => {
  it('quem organiza e cuida de Alice e Theo lê só as linhas das duas', async () => {
    const { data, error } = await cliente.marina.from('kids_atribuicoes').select('quem_tira_id, quem_recebe_id').eq('grupo_id', grupo);
    expect(error).toBeNull();
    expect((data ?? []).map((l) => l.quem_tira_id).sort()).toEqual([c.alice, c.theo].sort());
  });

  it('o outro responsável vê o mesmo lado; quem cuida da criança sorteada não vê a linha em que ela é tirada', async () => {
    const b = await cliente.bruno.from('kids_atribuicoes').select('quem_tira_id').eq('grupo_id', grupo);
    expect((b.data ?? []).map((l) => l.quem_tira_id).sort()).toEqual([c.alice, c.theo].sort());
    const j = await cliente.juliana.from('kids_atribuicoes').select('quem_tira_id, quem_recebe_id').eq('grupo_id', grupo);
    expect(j.data).toEqual([{ quem_tira_id: c.pedro, quem_recebe_id: c.lia }]);
    const recebe = await cliente.juliana.from('kids_atribuicoes').select('id').eq('quem_recebe_id', c.pedro);
    expect(recebe.data).toEqual([]);
  });

  it('membro sem criança, pessoa de fora e anon não leem par nenhum', async () => {
    for (const quem of [cliente.diego, cliente.fora, anonimo]) {
      const { data } = await quem.from('kids_atribuicoes').select('id').eq('grupo_id', grupo);
      expect(data ?? []).toEqual([]);
    }
  });

  it('silenciada_em fica fora do grant', async () => {
    const { error } = await cliente.marina.from('kids_atribuicoes').select('silenciada_em').eq('grupo_id', grupo);
    expect(error).not.toBeNull();
  });
});

describe('sorteio e quem não se tira pela API', () => {
  it('o sorteio (sem pares) é lido por responsáveis e quem organiza; não por quem não tem criança', async () => {
    expect((await cliente.juliana.from('kids_sorteios').select('numero, status').eq('grupo_id', grupo)).data).toEqual([{ numero: 1, status: 'ativo' }]);
    expect((await cliente.marina.from('kids_sorteios').select('numero').eq('grupo_id', grupo)).data).toHaveLength(1);
    expect((await cliente.diego.from('kids_sorteios').select('numero').eq('grupo_id', grupo)).data).toEqual([]);
    expect((await cliente.fora.from('kids_sorteios').select('numero').eq('grupo_id', grupo)).data).toEqual([]);
    for (const col of ['feito_por', 'cancelado_em', 'motivo_cancelamento']) {
      const { error } = await cliente.marina.from('kids_sorteios').select(col).eq('grupo_id', grupo);
      expect(error, col).not.toBeNull();
    }
  });

  it('quem não se tira é visto por todo o grupo e por ninguém de fora (RN-57)', async () => {
    expect((await cliente.diego.from('kids_exclusoes').select('id').eq('grupo_id', grupo)).data).toHaveLength(1);
    expect((await cliente.fora.from('kids_exclusoes').select('id').eq('grupo_id', grupo)).data).toEqual([]);
    expect((await anonimo.from('kids_exclusoes').select('id').eq('grupo_id', grupo)).data ?? []).toEqual([]);
  });

  it('nenhuma tabela nova aceita escrita pela API, nem de quem organiza', async () => {
    const m = cliente.marina;
    expect((await m.from('kids_sorteios').insert({ grupo_id: grupo, numero: 9 })).error).not.toBeNull();
    expect((await m.from('kids_atribuicoes').insert({ sorteio_id: Number(sorteio), grupo_id: grupo, quem_tira_id: c.alice, quem_recebe_id: c.lia })).error).not.toBeNull();
    expect((await m.from('kids_exclusoes').insert({ grupo_id: grupo, crianca_a_id: c.alice, crianca_b_id: c.pedro })).error).not.toBeNull();
    await m.from('kids_atribuicoes').update({ revelado_em: new Date().toISOString() }).eq('quem_tira_id', c.alice);
    await m.from('kids_atribuicoes').delete().eq('grupo_id', grupo);
    await m.from('kids_sorteios').update({ status: 'cancelado' }).eq('grupo_id', grupo);
    await m.from('kids_exclusoes').delete().eq('grupo_id', grupo);
    const [n] = await sql<{ a: number; r: number; s: string; e: number }[]>`
      select (select count(*)::int from public.kids_atribuicoes where sorteio_id = ${sorteio}) as a,
             (select count(*)::int from public.kids_atribuicoes where sorteio_id = ${sorteio} and revelado_em is not null) as r,
             (select status from public.kids_sorteios where id = ${sorteio}) as s,
             (select count(*)::int from public.kids_exclusoes where grupo_id = ${grupo}) as e`;
    expect(n).toEqual({ a: 5, r: 0, s: 'ativo', e: 1 });
  });

  it('as tabelas novas têm RLS, nenhum grant para anon e nenhuma escrita para authenticated', async () => {
    const r = await sql<{ relname: string; relrowsecurity: boolean; anon: boolean; escrita: boolean }[]>`
      select c.relname, c.relrowsecurity,
             has_table_privilege('anon', c.oid, 'select,insert,update,delete') as anon,
             has_table_privilege('authenticated', c.oid, 'insert,update,delete') as escrita
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname = any(${NOVAS as unknown as string[]}) order by 1`;
    expect(r).toEqual([...NOVAS].sort().map((t) => ({ relname: t, relrowsecurity: true, anon: false, escrita: false })));
  });
});

describe('gatilhos (via 2)', () => {
  it('só um sorteio kids ativo por grupo (CT-INT-011)', async () => {
    await expect(novoSorteio(grupo, 2)).rejects.toThrow(/kids_sorteios_um_ativo/);
  });

  it('par de irmãos é recusado com a chave desligada e aceito com ela ligada (CT-INT-014)', async () => {
    const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('RLS kids irmãos', 'aberto', 1) returning id`;
    try {
      await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${g!.id}, ${id.marina}, 'organizador')`;
      await sql`insert into public.kids_rodas (grupo_id) values (${g!.id})`;
      const a = await novaCrianca(g!.id, 'Ana');
      const b = await novaCrianca(g!.id, 'Bia');
      await cuida(a, id.marina, g!.id);
      await cuida(b, id.marina, g!.id);
      const s1 = await novoSorteio(g!.id, 1, false);
      await expect(par(s1, a, b, g!.id)).rejects.toThrow(/kids_irmaos/);
      await sql`update public.kids_sorteios set status = 'cancelado' where id = ${s1}`;
      const s2 = await novoSorteio(g!.id, 2, true);
      await par(s2, a, b, g!.id);
      // Criança de outro grupo nunca entra no par.
      await expect(par(s2, b, c.pedro, g!.id)).rejects.toThrow(/kids_grupo_diferente/);
    } finally {
      await sql`delete from public.grupos where id = ${g!.id}`;
    }
  });

  it('par marcado com criança de outro grupo é recusado', async () => {
    const outra = await novaCrianca(grupo2, 'Zeca');
    const [x, y] = c.alice < outra ? [c.alice, outra] : [outra, c.alice];
    await expect(sql`insert into public.kids_exclusoes (grupo_id, crianca_a_id, crianca_b_id) values (${grupo}, ${x}, ${y})`).rejects.toThrow(/kids_grupo_diferente|violates foreign key/);
    await sql`delete from public.kids_criancas where id = ${outra}`;
  });

  it('com segundo responsável aceito, a saída do primeiro mantém a criança e o sorteio (CT-INT-013)', async () => {
    await sql`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.bruno}`;
    const [s] = await sql<{ status: string }[]>`select status from public.kids_sorteios where id = ${sorteio}`;
    expect(s?.status).toBe('ativo');
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_atribuicoes where sorteio_id = ${sorteio}`;
    expect(n?.n).toBe(5);
  });

  it('apagar o membro único responsável apaga a criança e cancela o sorteio, sem sobrar par (CT-INT-012)', async () => {
    await sql`delete from public.membros where grupo_id = ${grupo} and usuario_id = ${id.juliana}`;
    const [r] = await sql<{ pedro: number; status: string; motivo: string; pares: number; roda: string }[]>`
      select (select count(*)::int from public.kids_criancas where id = ${c.pedro}) as pedro,
             s.status, s.motivo_cancelamento as motivo,
             (select count(*)::int from public.kids_atribuicoes where sorteio_id = s.id) as pares,
             (select status from public.kids_rodas where grupo_id = ${grupo}) as roda
        from public.kids_sorteios s where s.id = ${sorteio}`;
    expect(r).toEqual({ pedro: 0, status: 'cancelado', motivo: 'crianca_saiu', pares: 0, roda: 'aberto' });
    expect((await cliente.marina.from('kids_atribuicoes').select('id').eq('grupo_id', grupo)).data).toEqual([]);
  });

  it('com o grupo encerrado, apagar uma criança não desfaz o sorteio', async () => {
    const s2 = await novoSorteio(grupo, 2);
    await par(s2, c.alice, c.lia);
    await par(s2, c.lia, c.theo);
    await par(s2, c.theo, c.caio);
    await par(s2, c.caio, c.alice);
    await sql`update public.kids_rodas set status = 'sorteado' where grupo_id = ${grupo}`;
    await sql`update public.grupos set status = 'encerrado', encerrado_em = now() where id = ${grupo}`;
    await sql`delete from public.kids_criancas where id = ${c.caio}`;
    const [s] = await sql<{ status: string; pares: number }[]>`
      select status, (select count(*)::int from public.kids_atribuicoes where sorteio_id = ${s2}) as pares
        from public.kids_sorteios where id = ${s2}`;
    expect(s).toEqual({ status: 'ativo', pares: 2 });
  });

  it('excluir o grupo com sorteio kids ativo apaga tudo em cascata, sem erro', async () => {
    const a = await novaCrianca(grupo2, 'Duda');
    const b = await novaCrianca(grupo2, 'Edu');
    const d = await novaCrianca(grupo2, 'Fafa');
    for (const x of [a, b, d]) await cuida(x, id.fora, grupo2);
    const s = await novoSorteio(grupo2, 1, true);
    await par(s, a, b, grupo2);
    await par(s, b, d, grupo2);
    await par(s, d, a, grupo2);
    await sql`delete from public.grupos where id = ${grupo2}`;
    const [n] = await sql<{ n: number }[]>`select count(*)::int as n from public.kids_sorteios where grupo_id = ${grupo2}`;
    expect(n?.n).toBe(0);
    grupo2 = '';
  });

  it('os avisos novos cabem no check de notificacoes', async () => {
    for (const tipo of ['kids_sorteio_feito', 'kids_sorteio_refeito', 'kids_sorteio_desfeito', 'kids_crianca_removida']) {
      await sql`insert into public.notificacoes (usuario_id, grupo_id, tipo, dados) values (${id.diego}, ${grupo}, ${tipo}, ${sql.json({ grupo: 'x', numero: 1 })})`;
    }
    await sql`delete from public.notificacoes where usuario_id = ${id.diego} and tipo like 'kids_%'`;
  });
});
