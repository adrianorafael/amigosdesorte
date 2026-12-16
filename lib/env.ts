/**
 * lib/env.ts: toda variável de ambiente do servidor, validada na carga (R1, R9).
 *
 * O resto do código lê `env.NOME`, nunca o process.env direto. As exceções são
 * lib/supabase/browser.ts (as duas variáveis NEXT_PUBLIC_ escritas por extenso)
 * e lib/db.ts (POSTGRES_URL, conferida também aqui).
 *
 * Rodado direto pelo Node no `prebuild` (com --conditions=react-server), quebra o
 * build dizendo qual variável falta e onde configurar. Nunca imprime valor.
 * Conferido em zod@4.6.7 (z.url, z.email, regex, safeParse, error.issues).
 */

import 'server-only';
import { z } from 'zod';

const ONDE =
  'Configure no painel da Vercel (Project → Settings → Environment Variables), ' +
  'no ambiente certo (Production, Preview ou Development), e rode ' +
  '`vercel env pull .env.local` para trazer os valores de Development.';

const POSTGRES = { protocol: /^postgres(ql)?$/, error: 'precisa ser uma URL postgres:// ou postgresql://' };

const EsquemaServidor = z.object({
  // Supabase, criadas pela integração do Marketplace da Vercel.
  NEXT_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/, error: 'precisa ser a URL do projeto (https://SEU-PROJETO.supabase.co)' }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .regex(/^(sb_publishable_|eyJ)/, 'precisa ser a chave publishable (sb_publishable_...), nunca a secret'),
  // SECRETA: ignora a RLS. Só em criarClienteAdmin().
  SUPABASE_SECRET_KEY: z.string().regex(/^(sb_secret_|eyJ)/, 'precisa ser a chave secret (sb_secret_...)'),
  SUPABASE_URL: z.url({ protocol: /^https?$/ }).optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().regex(/^(sb_publishable_|eyJ)/).optional(),

  // Postgres direto (via 2 da spec). Obrigatória: entrar, sortear e mensagens dependem dela.
  POSTGRES_URL: z.url(POSTGRES),
  POSTGRES_URL_NON_POOLING: z.url(POSTGRES).optional(),
  POSTGRES_PRISMA_URL: z.url(POSTGRES).optional(),
  POSTGRES_USER: z.string().min(1).optional(),
  POSTGRES_HOST: z.string().min(1).optional(),
  POSTGRES_PASSWORD: z.string().min(1).optional(),
  POSTGRES_DATABASE: z.string().min(1).optional(),

  // Segredos do app.
  CRON_SECRET: z.string().min(32, 'precisa ter pelo menos 32 caracteres (openssl rand -hex 32)'),
  SAL_DO_IP: z.string().min(32, 'precisa ter pelo menos 32 caracteres (openssl rand -hex 32)'),
  CHAVE_CIFRA_MENSAGENS: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'precisa ser 32 bytes em base64 (openssl rand -base64 32)'),

  // Administrador: a conta social com este e-mail vira administradora pelo seed.
  ADMIN_EMAIL: z.email('precisa ser um e-mail válido').optional(),

  // Login de teste (só local e preview). Em produção a rota responde 404 de qualquer jeito.
  LOGIN_DE_TESTE: z.enum(['ligado', 'desligado']).optional(),
  SENHA_USUARIOS_DE_TESTE: z.string().min(12, 'precisa ter pelo menos 12 caracteres').optional(),

  // Público: vai para o navegador. Nunca segredo com este prefixo.
  NEXT_PUBLIC_SITE_URL: z.url({ protocol: /^https?$/, error: 'precisa ser uma URL http(s)' }),

  // Definida pela Vercel.
  VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
  VERCEL_TOKEN: z.string().min(1).optional(),
});

export type Env = z.infer<typeof EsquemaServidor>;

/** Os nomes de todas as variáveis, para o teste que compara com o .env.example. */
export const CHAVES_DO_AMBIENTE = Object.keys(EsquemaServidor.shape);

function carregar(): Env {
  const r = EsquemaServidor.safeParse(process.env);
  if (r.success) return r.data;
  const linhas = r.error.issues.map((problema) => {
    const nome = String(problema.path[0] ?? '(desconhecida)');
    const faltando = process.env[nome] === undefined || process.env[nome] === '';
    return faltando ? '  - ' + nome + ': não definida' : '  - ' + nome + ': ' + problema.message;
  });
  throw new Error(
    'Variáveis de ambiente inválidas:\n' + linhas.join('\n') + '\n\n' + ONDE +
      '\nA lista completa, com um comentário por chave, está no .env.example.',
  );
}

/** O ambiente do servidor, validado. */
export const env: Env = carregar();

/** Verdadeiro só no ambiente Production da Vercel. */
export const emProducao = env.VERCEL_ENV === 'production';
