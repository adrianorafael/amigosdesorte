/**
 * Prova no banco o que a spec promete (seção 2.5): quem não é do grupo não lê nada dele,
 * ninguém lê o par de outra pessoa nem descobre quem o tirou, e a API não aceita escrita
 * fora das colunas liberadas. Cada pessoa usa a publishable key com a própria sessão,
 * exatamente como o navegador faria.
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

const SENHA = 'Rls-teste-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const NOMES = ['org', 'b', 'c', 'd', 'fora', 'falso-admin', 'admin'] as const;
type Nome = (typeof NOMES)[number];
const id = {} as Record<Nome, string>;
const cliente = {} as Record<Nome, SupabaseClient>;
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
let grupo = '';
let sorteio = 0;

beforeAll(async () => {
  for (const n of NOMES) {
    const email = `rls-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email, password: SENHA, email_confirm: true,
      app_metadata: n === 'admin' ? { papel: 'admin' } : {},
      user_metadata: n === 'falso-admin' ? { papel: 'admin' } : {},
    });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'pessoa-' + n}, cadastro_completo_em = now() where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, status, total_membros) values ('Grupo RLS', 'sorteado', 4) returning id`;
  grupo = g!.id;
  for (const n of ['org', 'b', 'c', 'd'] as const) {
    await sql`insert into public.membros (grupo_id, usuario_id, papel) values (${grupo}, ${id[n]}, ${n === 'org' ? 'organizador' : 'participante'})`;
  }
  await sql`insert into public.convites (grupo_id, codigo, criado_por) values (${grupo}, 'RLSTESTE', ${id.org}) on conflict do nothing`;
  const [s] = await sql<{ id: string }[]>`insert into public.sorteios (grupo_id, numero, feito_por) values (${grupo}, 1, ${id.org}) returning id`;
  sorteio = Number(s!.id);
  const pares: [Nome, Nome][] = [['org', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'org']];
  for (const [a, r] of pares) {
    await sql`insert into public.atribuicoes (sorteio_id, grupo_id, quem_tira_id, quem_recebe_id) values (${sorteio}, ${grupo}, ${id[a]}, ${id[r]})`;
  }
  await sql`insert into public.desejos (grupo_id, usuario_id, titulo) values (${grupo}, ${id.b}, 'Livro')`;
  await sql`insert into public.mural_recados (grupo_id, autor_id, texto) values (${grupo}, ${id.c}, 'Oi turma')`;
  await sql`insert into public.mensagens_anonimas (grupo_id, sorteio_id, presenteado_id, sentido, texto_cifrado) values (${grupo}, ${sorteio}, ${id.b}, 'de_quem_tirou', 'cifrado')`;
  await sql`insert into public.denuncias (tipo, grupo_id, motivo) values ('grupo', ${grupo}, 'teste rls')`;
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  await sql`delete from public.denuncias where motivo = 'teste rls'`;
  for (const n of NOMES) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

const TABELAS_DO_GRUPO = ['grupos', 'membros', 'convites', 'sorteios', 'atribuicoes', 'desejos', 'mural_recados', 'mensagens_anonimas', 'exclusoes'] as const;

describe('quem está de fora', () => {
  it('sem login, a API não devolve nada de nenhuma tabela', async () => {
    for (const t of [...TABELAS_DO_GRUPO, 'perfis', 'notificacoes', 'denuncias', 'auditoria', 'eventos_limite']) {
      const { data } = await anonimo.from(t).select('*').limit(5);
      expect(data ?? [], t).toEqual([]);
    }
  });

  it('logado e fora do grupo, não lê o grupo nem os dados de quem participa', async () => {
    for (const t of TABELAS_DO_GRUPO) {
      const { data } = await cliente.fora.from(t).select('*').eq(t === 'grupos' ? 'id' : 'grupo_id', grupo);
      expect(data ?? [], t).toEqual([]);
    }
    const { data: perfis } = await cliente.fora.from('perfis').select('id').in('id', [id.org, id.b]);
    expect(perfis).toEqual([]);
  });

  it('não acha grupo nenhum por nome (ninguém pesquisa grupos)', async () => {
    const { data } = await cliente.fora.from('grupos').select('id').ilike('nome', '%RLS%');
    expect(data).toEqual([]);
  });
});

describe('dentro do grupo', () => {
  it('o membro vê o grupo, a lista de membros e os perfis da turma', async () => {
    const { data: g } = await cliente.c.from('grupos').select('id').eq('id', grupo);
    expect(g).toHaveLength(1);
    const { data: m } = await cliente.c.from('membros').select('usuario_id').eq('grupo_id', grupo);
    expect(m).toHaveLength(4);
    const { data: p } = await cliente.c.from('perfis').select('apelido').in('id', [id.org, id.b, id.d]);
    expect(p).toHaveLength(3);
  });

  it('cada pessoa lê só o próprio par: nem a organizadora vê os outros', async () => {
    for (const n of ['org', 'b', 'c', 'd'] as const) {
      const { data } = await cliente[n].from('atribuicoes').select('quem_tira_id, quem_recebe_id').eq('grupo_id', grupo);
      expect(data, n).toHaveLength(1);
      expect(data![0]!.quem_tira_id).toBe(id[n]);
    }
  });

  it('ninguém descobre quem o tirou', async () => {
    const { data } = await cliente.b.from('atribuicoes').select('quem_tira_id').eq('quem_recebe_id', id.b);
    expect(data).toEqual([]);
  });

  it('o administrador do site também não lê pares nem conversas', async () => {
    expect((await cliente.admin.from('atribuicoes').select('id, quem_tira_id, quem_recebe_id').eq('grupo_id', grupo)).data).toEqual([]);
    expect((await cliente.admin.from('mensagens_anonimas').select('id, texto_cifrado').eq('grupo_id', grupo)).data).toEqual([]);
  });

  it('a lista de desejos só aparece para a dona e para quem a tirou', async () => {
    expect((await cliente.b.from('desejos').select('id').eq('grupo_id', grupo)).data).toHaveLength(1);
    expect((await cliente.org.from('desejos').select('id').eq('grupo_id', grupo)).data).toHaveLength(1);
    expect((await cliente.c.from('desejos').select('id').eq('grupo_id', grupo)).data).toEqual([]);
    expect((await cliente.d.from('desejos').select('id').eq('grupo_id', grupo)).data).toEqual([]);
  });

  it('a conversa anônima é lida só pelos dois lados, e não traz quem escreveu', async () => {
    const b = await cliente.b.from('mensagens_anonimas').select('id, grupo_id, sorteio_id, presenteado_id, sentido, texto_cifrado, criado_em').eq('grupo_id', grupo);
    expect(b.data).toHaveLength(1);
    expect(Object.keys(b.data![0]!)).not.toContain('autor_id');
    expect(JSON.stringify(b.data)).not.toContain(id.org);
    expect((await cliente.org.from('mensagens_anonimas').select('id').eq('grupo_id', grupo)).data).toHaveLength(1);
    expect((await cliente.c.from('mensagens_anonimas').select('id').eq('grupo_id', grupo)).data).toEqual([]);
  });

  it('a leitura da conversa anônima (caixa de mensagens) não vira confirmação de leitura pela API', async () => {
    // O servidor marca lida_em quando a pessoa abre a conversa; o outro lado nunca vê nem grava isso.
    await sql`update public.mensagens_anonimas set lida_em = now() where grupo_id = ${grupo}`;
    for (const quem of [cliente.org, cliente.b]) {
      const r = await quem.from('mensagens_anonimas').select('lida_em').eq('grupo_id', grupo);
      expect(r.error).not.toBeNull();
      await quem.from('mensagens_anonimas').update({ lida_em: null }).eq('grupo_id', grupo);
    }
    const [m] = await sql<{ lida: boolean }[]>`select lida_em is not null as lida from public.mensagens_anonimas where grupo_id = ${grupo}`;
    expect(m!.lida).toBe(true);
  });
});

describe('escrita pela API', () => {
  it('ninguém cria grupo, entra em grupo ou sorteia pela API', async () => {
    expect((await cliente.fora.from('grupos').insert({ nome: 'Invasão' })).error).not.toBeNull();
    expect((await cliente.fora.from('membros').insert({ grupo_id: grupo, usuario_id: id.fora })).error).not.toBeNull();
    expect((await cliente.org.from('atribuicoes').insert({ sorteio_id: sorteio, grupo_id: grupo, quem_tira_id: id.org, quem_recebe_id: id.c })).error).not.toBeNull();
  });

  it('não troca o próprio par nem marca a porta de outra pessoa', async () => {
    const troca = await cliente.b.from('atribuicoes').update({ quem_recebe_id: id.d }).eq('quem_tira_id', id.b);
    expect(troca.error).not.toBeNull();
    const alheia = await cliente.b.from('atribuicoes').update({ revelado_em: new Date().toISOString() }).eq('quem_tira_id', id.c).select('id');
    expect(alheia.data ?? []).toEqual([]);
    const [linha] = await sql`select revelado_em from public.atribuicoes where quem_tira_id = ${id.c} and sorteio_id = ${sorteio}`;
    expect(linha!.revelado_em).toBeNull();
  });

  it('só muda nome e apelido do próprio perfil, nunca o aceite dos termos nem o de outra pessoa', async () => {
    expect((await cliente.b.from('perfis').update({ termos_versao: 'x' }).eq('id', id.b)).error).not.toBeNull();
    const alheio = await cliente.b.from('perfis').update({ apelido: 'hack' }).eq('id', id.c).select('id');
    expect(alheio.data ?? []).toEqual([]);
  });

  it('não escreve desejo na lista de outra pessoa', async () => {
    const r = await cliente.c.from('desejos').insert({ grupo_id: grupo, titulo: 'x', usuario_id: id.b });
    expect(r.error).not.toBeNull();
  });
});

describe('administração', () => {
  // Spec 0003, RN-226: nenhuma política confia na claim do token. Denúncias e auditoria
  // ficam sem grant: a API recusa todo mundo, inclusive o token de administrador. A
  // administração lê pela via 2, depois de conferir o papel no Supabase Auth.
  it('denúncias: a API não entrega a ninguém, nem a token de administrador', async () => {
    for (const c of [cliente.b, cliente['falso-admin'], cliente.admin]) {
      const r = await c.from('denuncias').select('id').eq('motivo', 'teste rls');
      expect(r.data ?? []).toEqual([]);
      expect(r.error).not.toBeNull();
    }
  });

  it('auditoria e limites de taxa não são lidos pela API', async () => {
    for (const c of [cliente.b, cliente.admin]) {
      expect((await c.from('auditoria').select('id')).data ?? []).toEqual([]);
      expect((await c.from('eventos_limite').select('id')).data ?? []).toEqual([]);
    }
  });
});

describe('storage', () => {
  it('quem está fora não baixa nem envia capa do grupo', async () => {
    const caminho = `${grupo}/teste.webp`;
    await admin.storage.from('capas').upload(caminho, new Uint8Array([1, 2, 3]), { contentType: 'image/webp', upsert: true });
    expect((await cliente.fora.storage.from('capas').download(caminho)).data).toBeNull();
    expect((await anonimo.storage.from('capas').download(caminho)).data).toBeNull();
    expect((await cliente.c.storage.from('capas').download(caminho)).data).not.toBeNull();
    const envio = await cliente.c.storage.from('capas').upload(`${grupo}/outra.webp`, new Uint8Array([1]), { contentType: 'image/webp' });
    expect(envio.error).not.toBeNull();
    await admin.storage.from('capas').remove([caminho]);
  });

  it('nem a organizadora escreve direto no bucket: envio, troca e remoção só pelo servidor', async () => {
    const caminho = `${grupo}/da-org.webp`;
    await admin.storage.from('capas').upload(caminho, new Uint8Array([1, 2, 3]), { contentType: 'image/webp', upsert: true });
    // Membro continua lendo.
    expect((await cliente.org.storage.from('capas').download(caminho)).data).not.toBeNull();
    // Envio novo na pasta do próprio grupo.
    const envio = await cliente.org.storage.from('capas').upload(`${grupo}/direto.webp`, new Uint8Array([1]), { contentType: 'image/webp' });
    expect(envio.error).not.toBeNull();
    // Sobrescrever o arquivo existente (upsert e update).
    const upsert = await cliente.org.storage.from('capas').upload(caminho, new Uint8Array([9]), { contentType: 'image/webp', upsert: true });
    expect(upsert.error).not.toBeNull();
    const troca = await cliente.org.storage.from('capas').update(caminho, new Uint8Array([9]), { contentType: 'image/webp' });
    expect(troca.error).not.toBeNull();
    // Remover: a API não acusa erro, mas não apaga nada.
    await cliente.org.storage.from('capas').remove([caminho]);
    const [ainda] = await sql<{ n: number }[]>`select count(*)::int as n from storage.objects where bucket_id = 'capas' and name in (${caminho}, ${`${grupo}/direto.webp`})`;
    expect(ainda!.n).toBe(1);
    const baixado = await admin.storage.from('capas').download(caminho);
    expect(Array.from(new Uint8Array(await baixado.data!.arrayBuffer()))).toEqual([1, 2, 3]);
    await admin.storage.from('capas').remove([caminho]);
  });

  it('o bucket não tem política de escrita para authenticated', async () => {
    const pol = await sql<{ policyname: string }[]>`
      select policyname from pg_policies
       where schemaname = 'storage' and tablename = 'objects' and policyname like 'capas%'
         and permissive = 'PERMISSIVE' order by 1`;
    // As restritivas de grupo bloqueado/suspenso só tiram acesso, nunca dão.
    expect(pol.map((p) => p.policyname)).toEqual(['capas_select_membro']);
  });
});

describe('privilégios padrão', () => {
  it('tabela, sequência e função novas em public nascem sem acesso para anon e authenticated', async () => {
    const r = await sql.begin(async (tx) => {
      await tx`create table public.rls_teste_padrao (id int)`;
      await tx`create sequence public.rls_teste_padrao_seq`;
      await tx`create function public.rls_teste_padrao_fn() returns int language sql as 'select 1'`;
      const [linha] = await tx<Record<string, boolean>[]>`
        select has_table_privilege('anon', 'public.rls_teste_padrao', 'select') as anon_tabela,
               has_table_privilege('authenticated', 'public.rls_teste_padrao', 'select,insert,update,delete') as auth_tabela,
               has_sequence_privilege('anon', 'public.rls_teste_padrao_seq', 'usage') as anon_seq,
               has_sequence_privilege('authenticated', 'public.rls_teste_padrao_seq', 'usage') as auth_seq,
               has_function_privilege('anon', 'public.rls_teste_padrao_fn()', 'execute') as anon_fn,
               has_function_privilege('authenticated', 'public.rls_teste_padrao_fn()', 'execute') as auth_fn`;
      throw Object.assign(new Error('desfazer'), { linha });
    }).catch((e: { linha?: Record<string, boolean> }) => {
      if (!e.linha) throw e;
      return e.linha;
    });
    expect(r).toEqual({ anon_tabela: false, auth_tabela: false, anon_seq: false, auth_seq: false, anon_fn: false, auth_fn: false });
  });
});
