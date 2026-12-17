/**
 * Seed do Amigos de Sorte.
 *
 *   npm run db:seed                  marca o ADMIN_EMAIL (se já tiver conta) como administrador e dono
 *   npm run db:seed -- --com-exemplos  cria os usuários sintéticos do roteiro de testes (nunca em produção)
 *
 * O administrador entra por login social como todo mundo; o papel fica em
 * app_metadata.papel, que só a chave secreta altera. O dono (spec 0003, RN-224) é a conta do
 * ADMIN_EMAIL, com app_metadata.dono = true: só este seed grava essa marca, e só o dono dá e
 * tira o papel de administrador dos outros, pela tela Equipe. Nenhuma senha é impressa.
 */
import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';
import { z } from 'zod';

const Esquema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().regex(/^(sb_secret_|eyJ)/),
  POSTGRES_URL: z.string().min(10),
  ADMIN_EMAIL: z.email().optional(),
  SENHA_USUARIOS_DE_TESTE: z.string().min(12).optional(),
  VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
});

const r = Esquema.safeParse(process.env);
if (!r.success) {
  console.error('Seed recusado. Variáveis com problema: ' + r.error.issues.map((i) => String(i.path[0])).join(', '));
  process.exit(1);
}
const cfg = r.data;
const comExemplos = process.argv.includes('--com-exemplos');
if (comExemplos && cfg.VERCEL_ENV === 'production') {
  console.error('--com-exemplos recusado em produção.');
  process.exit(1);
}
if (comExemplos && !cfg.SENHA_USUARIOS_DE_TESTE) {
  console.error('--com-exemplos precisa de SENHA_USUARIOS_DE_TESTE (12 caracteres ou mais) no .env.local.');
  process.exit(1);
}

const admin = createClient(cfg.NEXT_PUBLIC_SUPABASE_URL, cfg.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const sql = postgres(cfg.POSTGRES_URL, { prepare: false, max: 1 });

async function acharUsuario(email: string): Promise<string | null> {
  const [u] = await sql<{ id: string }[]>`select id from auth.users where lower(email) = lower(${email})`;
  return u?.id ?? null;
}

async function marcarAdmin(email: string, dono: boolean): Promise<void> {
  const id = await acharUsuario(email);
  if (!id) {
    console.log('O administrador ainda não tem conta. Entre uma vez no site e rode o seed de novo.');
    return;
  }
  const { error } = await admin.auth.admin.updateUserById(id, { app_metadata: dono ? { papel: 'admin', dono: true } : { papel: 'admin' } });
  if (error) throw new Error('admin: ' + error.message);
  console.log(dono ? 'Administrador marcado como dono.' : 'Administrador marcado.');
}

const EXEMPLOS = [
  { email: 'ana@example.com', nome: 'Ana Prado', apelido: 'Ana' },
  { email: 'bruno@example.com', nome: 'Bruno Teixeira', apelido: 'Bruno' },
  { email: 'carla@example.com', nome: 'Carla Ruas', apelido: 'Carla' },
  { email: 'davi@example.com', nome: 'Davi Fonseca', apelido: 'Davi' },
  { email: 'eva@example.com', nome: 'Eva Moura', apelido: 'Eva' },
  { email: 'fabio@example.com', nome: 'Fábio Lima', apelido: 'Fábio' },
  { email: 'novo@example.com', nome: null, apelido: null },
];

/**
 * Spec 0004, RN-243: toda conta completa tem celular. Os de teste ganham números fictícios
 * da faixa 11 98000-0001 em diante, na ordem da lista.
 */
async function darCelular(id: string, ordem: number): Promise<void> {
  const numero = `1198000${String(ordem).padStart(4, '0')}`;
  await sql`insert into public.celulares (usuario_id, numero) values (${id}, ${numero}) on conflict do nothing`;
}

async function criarExemplos(senha: string): Promise<void> {
  for (const [ordem, e] of EXEMPLOS.entries()) {
    let id = await acharUsuario(e.email);
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({ email: e.email, password: senha, email_confirm: true });
      if (error || !data.user) throw new Error(e.email + ': ' + (error?.message ?? 'sem usuário'));
      id = data.user.id;
      console.log('Usuário de teste criado: ' + e.email);
    }
    if (e.nome) {
      await sql`
        update public.perfis set nome_completo = ${e.nome}, apelido = ${e.apelido}, termos_versao = 'teste',
               termos_aceitos_em = coalesce(termos_aceitos_em, now()), cadastro_completo_em = coalesce(cadastro_completo_em, now())
         where id = ${id}
      `;
      await darCelular(id, ordem + 1);
    }
  }
  const adminEmail = 'admin@example.com';
  if (!(await acharUsuario(adminEmail))) {
    const { error } = await admin.auth.admin.createUser({ email: adminEmail, password: senha, email_confirm: true });
    if (error) throw new Error('admin de teste: ' + error.message);
  }
  const adminId = await acharUsuario(adminEmail);
  await sql`update public.perfis set nome_completo = 'Admin de Teste', apelido = 'Admin', cadastro_completo_em = coalesce(cadastro_completo_em, now()) where id = ${adminId}`;
  if (adminId) await darCelular(adminId, 99);
  // O administrador de teste é dono no ambiente local, para o roteiro da tela Equipe.
  await marcarAdmin(adminEmail, true);
}

async function principal() {
  if (cfg.ADMIN_EMAIL && !cfg.ADMIN_EMAIL.endsWith('@example.com')) await marcarAdmin(cfg.ADMIN_EMAIL, true);
  if (comExemplos) await criarExemplos(cfg.SENHA_USUARIOS_DE_TESTE as string);
  await sql.end();
}

principal().catch(async (erro: unknown) => {
  console.error('Seed falhou:', erro instanceof Error ? erro.message : erro);
  await sql.end();
  process.exit(1);
});
