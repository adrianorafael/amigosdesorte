/**
 * Administração (spec 0003): CT-SEC-200 a 203 e 206, e o Fale conosco (fatia 1b).
 * Tabelas da administração não respondem pela API a ninguém, nem a token de administrador;
 * suspensão corta a leitura na hora, com o token ainda válido; os `check` guardam o sigilo
 * do par e do autor anônimo; e cada pessoa lê só os próprios atendimentos, sem o e-mail.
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

const SENHA = 'Rls-admin-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const NOMES = ['admin', 'org', 'carla', 'b'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
let grupo = '';

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-admin-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email, password: SENHA, email_confirm: true, app_metadata: n === 'admin' ? { papel: 'admin' } : {},
    });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'adm-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS admin', 'aberto', 3) returning id`;
  grupo = g!.id;
  for (const n of ['org', 'carla', 'b'] as const) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'org' ? 'organizador' : 'participante'})`;
  }
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.org}, 'recado do teste admin')`;
  await sql`insert into public.sancoes (alvo_tipo, usuario_id, tipo, categoria, motivo, aplicada_por)
            values ('usuario', ${id.b}, 'restricao', 'spam', 'Teste de RLS da administração', ${id.admin})`;
  await sql`insert into public.identidades_banidas (identificador_hmac) values (${'teste-rls-' + 'x'.repeat(40)})`;
  await sql`insert into public.atendimentos (assunto, texto, usuario_id) values ('conta', 'Atendimento da Carla no teste', ${id.carla})`;
  await sql`insert into public.atendimentos (assunto, texto, usuario_id) values ('outro', 'Atendimento do B no teste', ${id.b})`;
  await sql`insert into public.atendimentos (assunto, pedido_lgpd, texto, email_contato) values ('lgpd', 'acesso', 'Pedido sem login no teste', 'semlogin@example.com')`;
});

afterAll(async () => {
  await sql`delete from public.atendimentos where texto in ('Pedido sem login no teste')`;
  await sql`delete from public.identidades_banidas where identificador_hmac like 'teste-rls-%'`;
  await sql`delete from public.denuncias where motivo = 'teste rls admin'`;
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('CT-SEC-200 e 201: tabelas da administração fora da API', () => {
  const TABELAS = ['sancoes', 'identidades_banidas', 'denuncias', 'auditoria'];

  it('anon, membro comum e token de administrador recebem vazio ou recusa', async () => {
    for (const c of [anonimo, cliente.carla, cliente.admin]) {
      for (const t of TABELAS) {
        const { data } = await c.from(t).select('*').limit(5);
        expect(data ?? [], t).toEqual([]);
      }
    }
  });

  it('ninguém grava, muda nem apaga pela API (inclusive a auditoria, CT-SEC-206)', async () => {
    const ins = await cliente.admin.from('sancoes').insert({ alvo_tipo: 'usuario', usuario_id: id.carla, tipo: 'banimento', categoria: 'spam', motivo: 'tentativa pela API' });
    expect(ins.error).not.toBeNull();
    const upd = await cliente.admin.from('auditoria').update({ acao: 'x' }).gte('id', 0);
    expect(upd.error).not.toBeNull();
    const del = await cliente.admin.from('auditoria').delete().gte('id', 0);
    expect(del.error).not.toBeNull();
  });

  it('nenhuma política confia na claim do token', async () => {
    const pol = await sql<{ policyname: string }[]>`
      select policyname from pg_policies where schemaname = 'public' and tablename in ('denuncias', 'auditoria', 'sancoes', 'identidades_banidas')`;
    expect(pol).toEqual([]);
  });
});

describe('CT-SEC-202: sigilo do par e do autor anônimo garantido pelo banco', () => {
  it('denúncia de mensagem anônima com denunciado é recusada', async () => {
    await expect(sql`insert into public.denuncias (tipo, grupo_id, motivo, denunciado_id) values ('mensagem_anonima', ${grupo}, 'teste rls admin', ${id.b})`)
      .rejects.toThrow(/denuncias_sem_autor_anonimo/);
  });

  it('denúncia de desejo não guarda quem denunciou nem de quem é a lista', async () => {
    await expect(sql`insert into public.denuncias (tipo, grupo_id, motivo, denunciante_id) values ('desejo', ${grupo}, 'teste rls admin', ${id.carla})`)
      .rejects.toThrow(/denuncias_desejo_sem_denunciante/);
    await expect(sql`insert into public.denuncias (tipo, grupo_id, motivo, denunciado_id) values ('desejo', ${grupo}, 'teste rls admin', ${id.b})`)
      .rejects.toThrow(/denuncias_sem_autor_anonimo/);
  });

  it('medida em pessoa nascida de denúncia de mensagem anônima é recusada', async () => {
    const [d] = await sql<{ id: string }[]>`insert into public.denuncias (tipo, grupo_id, motivo) values ('mensagem_anonima', ${grupo}, 'teste rls admin') returning id`;
    await expect(sql`insert into public.sancoes (alvo_tipo, usuario_id, tipo, categoria, motivo, denuncia_id)
                     values ('usuario', ${id.b}, 'restricao', 'assedio', 'Não pode nascer daqui', ${d!.id})`).rejects.toThrow(/sancao_de_mensagem_anonima/);
  });
});

describe('CT-SEC-203: suspensão corta a leitura na hora', () => {
  it('com suspensão ativa, a API não devolve grupo, membros nem mural, com o token ainda válido', async () => {
    expect((await cliente.carla.from('grupos').select('id').eq('id', grupo)).data).toHaveLength(1);
    const [s] = await sql<{ id: string }[]>`
      insert into public.sancoes (alvo_tipo, usuario_id, tipo, categoria, motivo, ate)
      values ('usuario', ${id.carla}, 'suspensao', 'spam', 'Teste de suspensão no RLS', now() + interval '7 days') returning id`;
    for (const t of ['grupos', 'membros', 'mural_recados', 'mensagens_privadas']) {
      const { data } = await cliente.carla.from(t).select('*').eq(t === 'grupos' ? 'id' : 'grupo_id', grupo);
      expect(data ?? [], t).toEqual([]);
    }
    // Restrição não corta a leitura.
    expect((await cliente.b.from('grupos').select('id').eq('id', grupo)).data).toHaveLength(1);
    await sql`update public.sancoes set desfeita_em = now() where id = ${s!.id}`;
    expect((await cliente.carla.from('grupos').select('id').eq('id', grupo)).data).toHaveLength(1);
  });
});

describe('Seção 15: conta suspensa (restricao) não grava pela API', () => {
  // `b` tem restrição ativa desde o beforeAll; `carla` não tem medida.
  it('não muda o perfil, não grava nem apaga desejo e não apaga recado', async () => {
    const perfil = await cliente.b.from('perfis').update({ apelido: 'mudou-pela-api' }).eq('id', id.b).select('apelido');
    expect(perfil.data ?? []).toEqual([]);
    const [p] = await sql<{ apelido: string }[]>`select apelido from public.perfis where id = ${id.b}`;
    expect(p!.apelido).toBe('adm-b');

    const ins = await cliente.b.from('desejos').insert({ grupo_id: grupo, titulo: 'Livro pela API' });
    expect(ins.error).not.toBeNull();

    const [d] = await sql<{ id: string }[]>`insert into public.desejos (grupo_id, usuario_id, titulo) values (${grupo}, ${id.b}, 'Desejo do teste') returning id`;
    const upd = await cliente.b.from('desejos').update({ titulo: 'trocado' }).eq('id', d!.id).select('id');
    expect(upd.data ?? []).toEqual([]);
    const del = await cliente.b.from('desejos').delete().eq('id', d!.id).select('id');
    expect(del.data ?? []).toEqual([]);
    expect(await sql`select 1 from public.desejos where id = ${d!.id} and titulo = 'Desejo do teste'`).toHaveLength(1);

    const [r] = await sql<{ id: string }[]>`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.b}, 'recado do b') returning id`;
    const apagar = await cliente.b.from('mural_recados').delete().eq('id', r!.id).select('id');
    expect(apagar.data ?? []).toEqual([]);
    expect(await sql`select 1 from public.mural_recados where id = ${r!.id}`).toHaveLength(1);
  });

  it('continua lendo o grupo e marcando aviso como lido', async () => {
    expect((await cliente.b.from('grupos').select('id').eq('id', grupo)).data).toHaveLength(1);
    const [n] = await sql<{ id: string }[]>`
      insert into public.notificacoes (usuario_id, tipo, dados) values (${id.b}, 'conta_restrita', '{}'::jsonb) returning id`;
    const lida = await cliente.b.from('notificacoes').update({ lida_em: new Date().toISOString() }).eq('id', n!.id).select('id');
    expect(lida.data).toHaveLength(1);
  });

  it('a conta sem medida grava normalmente', async () => {
    const perfil = await cliente.carla.from('perfis').update({ apelido: 'adm-carla' }).eq('id', id.carla).select('apelido');
    expect(perfil.data).toEqual([{ apelido: 'adm-carla' }]);
    const ins = await cliente.carla.from('desejos').insert({ grupo_id: grupo, titulo: 'Livro da Carla' }).select('id');
    expect(ins.data).toHaveLength(1);
  });

  it('a função da guarda não fica aberta para anon', async () => {
    const r = await anonimo.schema('privado' as 'public').rpc('conta_pode_escrever' as never, { p_usuario: id.b } as never);
    expect(r.error).not.toBeNull();
    const [x] = await sql<{ b: boolean; c: boolean }[]>`select privado.conta_pode_escrever(${id.b}) as b, privado.conta_pode_escrever(${id.carla}) as c`;
    expect(x).toEqual({ b: false, c: true });
  });

  it('identidade banida pode ficar sem prazo', async () => {
    await sql`insert into public.identidades_banidas (identificador_hmac, expira_em) values (${'teste-rls-sem-prazo-' + 'y'.repeat(30)}, 'infinity')`;
    const [x] = await sql<{ n: number }[]>`select count(*)::int as n from public.identidades_banidas where identificador_hmac like 'teste-rls-sem-prazo-%' and expira_em > now() + interval '100 years'`;
    expect(x!.n).toBe(1);
  });
});

describe('Fale conosco: atendimentos', () => {
  it('cada pessoa lê só os próprios; anon não lê nada', async () => {
    const c = await cliente.carla.from('atendimentos').select('id, texto');
    expect(c.data?.map((x) => x.texto)).toEqual(['Atendimento da Carla no teste']);
    expect((await anonimo.from('atendimentos').select('id')).data ?? []).toEqual([]);
    expect((await cliente.admin.from('atendimentos').select('id')).data ?? []).toEqual([]);
  });

  it('a API não entrega o e-mail de contato nem quem respondeu, e não grava', async () => {
    expect((await cliente.carla.from('atendimentos').select('email_contato')).error).not.toBeNull();
    expect((await cliente.carla.from('atendimentos').select('respondido_por')).error).not.toBeNull();
    const ins = await cliente.carla.from('atendimentos').insert({ assunto: 'conta', texto: 'pela API não pode', usuario_id: id.carla });
    expect(ins.error).not.toBeNull();
  });

  it('e-mail de contato só sem login e só nos assuntos conta e LGPD', async () => {
    await expect(sql`insert into public.atendimentos (assunto, texto, usuario_id, email_contato) values ('conta', 'com login e e-mail', ${id.b}, 'x@example.com')`)
      .rejects.toThrow(/atendimentos_email_so_sem_login/);
    await expect(sql`insert into public.atendimentos (assunto, texto, email_contato) values ('outro', 'sugestão sem login', 'x@example.com')`)
      .rejects.toThrow(/atendimentos_email_so_sem_login/);
  });
});

describe('equipe: o papel some do app_metadata sem apagar o resto', () => {
  it('papel null tira o papel e mantém as outras chaves', async () => {
    await admin.auth.admin.updateUserById(id.org, { app_metadata: { papel: 'admin' } });
    await admin.auth.admin.updateUserById(id.org, { app_metadata: { papel: null } });
    const { data } = await admin.auth.admin.getUserById(id.org);
    const meta = (data.user?.app_metadata ?? {}) as Record<string, unknown>;
    expect(meta.papel ?? null).toBeNull();
    expect(meta.provider).toBe('email');
  });
});
