/**
 * Perfil e avatar (spec 0005, seção 6): `perfis.avatar` e `kids_criancas.avatar`. Só a dona
 * troca o próprio avatar; ninguém troca o de outra pessoa; chave fora da lista é recusada pelo
 * banco (CT-SEC-215); a conta de convidado troca o avatar pelo servidor e continua sem trocar o
 * nome, nem pela API nem pelo servidor (RN-252). O avatar da criança só muda pelo servidor.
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

const SENHA = 'Rls-av-' + Math.random().toString(36).slice(2) + 'A1!'; // scan-secrets:allow (sorteada a cada execução)
const sql = postgres(BANCO, { prepare: false, max: 1 });
const admin = createClient(URL_API, SECRETA, { auth: { persistSession: false, autoRefreshToken: false } });
const anonimo = createClient(URL_API, PUBLICA, { auth: { persistSession: false } });
const PESSOAS = ['dona', 'colega', 'convidada', 'fora'] as const;
type Pessoa = (typeof PESSOAS)[number];
const id = {} as Record<Pessoa, string>;
const cliente = {} as Record<Pessoa, SupabaseClient>;
let grupo = '';
let crianca = '';

const avatarDe = async (p: Pessoa) => (await sql<{ avatar: string | null }[]>`select avatar from public.perfis where id = ${id[p]}`)[0]!.avatar;

beforeAll(async () => {
  for (const n of PESSOAS) {
    const email = `rls-av-${n}-${Date.now()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: SENHA, email_confirm: true });
    if (error || !data.user) throw error ?? new Error('sem usuário');
    id[n] = data.user.id;
    await sql`update public.perfis set nome_completo = ${'Pessoa ' + n}, apelido = ${'p-' + n}, cadastro_completo_em = now(),
                     conta_de_convidado = ${n === 'convidada'} where id = ${id[n]}`;
    const c = createClient(URL_API, PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const s = await c.auth.signInWithPassword({ email, password: SENHA });
    if (s.error) throw s.error;
    cliente[n] = c;
  }
  const [g] = await sql<{ id: string }[]>`insert into public.grupos (nome, total_membros) values ('Grupo RLS avatar', 3) returning id`;
  grupo = g!.id;
  await sql`insert into public.membros (grupo_id, usuario_id, papel) values
    (${grupo}, ${id.dona}, 'organizador'), (${grupo}, ${id.colega}, 'participante'), (${grupo}, ${id.convidada}, 'participante')`;
  await sql`insert into public.kids_rodas (grupo_id) values (${grupo})`;
  const [c] = await sql<{ id: string }[]>`
    insert into public.kids_criancas (grupo_id, nome, idade_valor, idade_unidade, cadastrada_por, consentimento_versao, consentimento_em, avatar)
    values (${grupo}, 'Lia', 5, 'anos', ${id.dona}, 'teste', now(), 'pipa') returning id`;
  crianca = c!.id;
  await sql`insert into public.kids_responsaveis (crianca_id, usuario_id, grupo_id, aceito_em) values (${crianca}, ${id.dona}, ${grupo}, now())`;
});

afterAll(async () => {
  if (grupo) await sql`delete from public.grupos where id = ${grupo}`;
  for (const n of PESSOAS) if (id[n]) await admin.auth.admin.deleteUser(id[n]);
  await sql.end();
});

describe('perfis.avatar (spec 0005, seção 6)', () => {
  it('a dona troca o próprio avatar pela API e volta às iniciais', async () => {
    const r = await cliente.dona.from('perfis').update({ avatar: 'gorro' }).eq('id', id.dona);
    expect(r.error).toBeNull();
    expect(await avatarDe('dona')).toBe('gorro');
    await cliente.dona.from('perfis').update({ avatar: null }).eq('id', id.dona);
    expect(await avatarDe('dona')).toBeNull();
  });

  it('ninguém troca o avatar de outra pessoa, nem de dentro do grupo, nem de fora, nem sem login', async () => {
    await sql`update public.perfis set avatar = 'livro' where id = ${id.colega}`;
    for (const c of [cliente.dona, cliente.fora, anonimo]) {
      await c.from('perfis').update({ avatar: 'pizza' }).eq('id', id.colega);
    }
    expect(await avatarDe('colega')).toBe('livro');
  });

  it('CT-SEC-215: chave fora da lista é recusada pelo banco, pela API e pelo servidor', async () => {
    for (const valor of ['unicornio', 'https://exemplo.com/foto.png', '<svg onload=alert(1)>', 'Gorro']) {
      const r = await cliente.dona.from('perfis').update({ avatar: valor }).eq('id', id.dona);
      expect(r.error, valor).not.toBeNull();
    }
    await expect(sql`update public.perfis set avatar = 'unicornio' where id = ${id.dona}`).rejects.toThrow(/perfis_avatar_check/);
    expect(await avatarDe('dona')).toBeNull();
  });

  it('quem divide grupo lê o avatar; quem está fora, não', async () => {
    await sql`update public.perfis set avatar = 'skate' where id = ${id.dona}`;
    const { data } = await cliente.colega.from('perfis').select('avatar').eq('id', id.dona).maybeSingle();
    expect(data?.avatar).toBe('skate');
    const fora = await cliente.fora.from('perfis').select('avatar').eq('id', id.dona);
    expect(fora.data ?? []).toEqual([]);
  });

  it('o grant novo é só da coluna avatar: a dona continua sem mudar a marca de convidado nem os termos', async () => {
    const r1 = await cliente.dona.from('perfis').update({ conta_de_convidado: true }).eq('id', id.dona);
    expect(r1.error).not.toBeNull();
    const r2 = await cliente.dona.from('perfis').update({ termos_versao: 'outra' }).eq('id', id.dona);
    expect(r2.error).not.toBeNull();
  });
});

describe('conta de convidado (RN-252)', () => {
  it('pela API, continua sem trocar o nome (a política segue fechada para ela)', async () => {
    await cliente.convidada.from('perfis').update({ apelido: 'trocado' }).eq('id', id.convidada);
    await cliente.convidada.from('perfis').update({ nome_completo: 'Outro Nome' }).eq('id', id.convidada);
    const [p] = await sql<{ apelido: string; nome_completo: string }[]>`select apelido, nome_completo from public.perfis where id = ${id.convidada}`;
    expect(p).toEqual({ apelido: 'p-convidada', nome_completo: 'Pessoa convidada' });
  });

  it('pelo servidor, troca o avatar; o gatilho recusa trocar apelido, nome ou termos', async () => {
    await sql`update public.perfis set avatar = 'bicicleta' where id = ${id.convidada}`;
    expect(await avatarDe('convidada')).toBe('bicicleta');
    await expect(sql`update public.perfis set apelido = 'trocado' where id = ${id.convidada}`).rejects.toThrow(/convidado_nao_muda_nome/);
    await expect(sql`update public.perfis set nome_completo = 'Outro Nome' where id = ${id.convidada}`).rejects.toThrow(/convidado_nao_muda_nome/);
    await expect(sql`update public.perfis set termos_versao = 'outra' where id = ${id.convidada}`).rejects.toThrow(/convidado_nao_muda_nome/);
  });

  it('completar a conta com o Google continua passando: a marca sai junto com o nome novo', async () => {
    await sql`update public.perfis set conta_de_convidado = false, nome_completo = 'Nome do Google' where id = ${id.convidada}`;
    const [p] = await sql<{ conta_de_convidado: boolean; nome_completo: string }[]>`select conta_de_convidado, nome_completo from public.perfis where id = ${id.convidada}`;
    expect(p).toEqual({ conta_de_convidado: false, nome_completo: 'Nome do Google' });
    await sql`update public.perfis set conta_de_convidado = true, nome_completo = 'Pessoa convidada' where id = ${id.convidada}`;
  });
});

describe('kids_criancas.avatar (RF-255)', () => {
  it('os membros do grupo leem o avatar da criança; quem está fora, não', async () => {
    const { data } = await cliente.colega.from('kids_criancas').select('avatar').eq('id', crianca).maybeSingle();
    expect(data?.avatar).toBe('pipa');
    const fora = await cliente.fora.from('kids_criancas').select('avatar').eq('id', crianca);
    expect(fora.data ?? []).toEqual([]);
  });

  it('ninguém troca o avatar da criança pela API, nem o responsável (só pelo servidor)', async () => {
    for (const c of [cliente.dona, cliente.colega, anonimo]) {
      const r = await c.from('kids_criancas').update({ avatar: 'foguete' }).eq('id', crianca);
      expect(r.error).not.toBeNull();
    }
    const [c] = await sql<{ avatar: string }[]>`select avatar from public.kids_criancas where id = ${crianca}`;
    expect(c!.avatar).toBe('pipa');
  });

  it('chave fora da lista é recusada também na criança', async () => {
    await expect(sql`update public.kids_criancas set avatar = 'unicornio' where id = ${crianca}`).rejects.toThrow(/kids_criancas_avatar_check/);
  });
});
