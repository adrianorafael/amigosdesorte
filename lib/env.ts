/**
 * lib/env.ts: toda variável de ambiente do servidor, validada na carga (R1, R9).
 *
 * O resto do código lê `env.NOME`, nunca o process.env direto. As exceções são
 * lib/supabase/server.ts e proxy.ts (as duas variáveis NEXT_PUBLIC_ escritas por extenso)
 * e lib/db.ts (POSTGRES_URL, conferida também aqui).
 *
 * Rodado direto pelo Node no `prebuild` (com --conditions=react-server), quebra o
 * build dizendo qual variável falta e onde configurar. Nunca imprime valor.
 * Conferido em zod@4.6.7 (z.url, z.email, regex, safeParse, error.issues).
 */

import 'server-only';
import { z } from 'zod';
import { derivar } from './servicos/segredos.ts';

const ONDE =
  'Configure no painel da Vercel (Project → Settings → Environment Variables), ' +
  'no ambiente certo (Production, Preview ou Development), e rode ' +
  '`vercel env pull .env.local` para trazer os valores de Development.';

/** Variável opcional em que o valor vazio ("") conta como não definida. */
const opcional = <T extends z.ZodType>(esquema: T) => z.preprocess((v) => (v === '' ? undefined : v), esquema.optional());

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

  // Segredos do app. SAL_DO_IP e CHAVE_CIFRA_MENSAGENS são opcionais: sem eles, cada um é
  // derivado da SUPABASE_SECRET_KEY (veja derivar(), abaixo). CRON_SECRET é opcional: sem
  // ele, a tarefa diária fica desligada (a rota responde 503).
  CRON_SECRET: z.string().min(32, 'precisa ter pelo menos 32 caracteres (openssl rand -hex 32)').optional(),
  SAL_DO_IP: z.string().min(32, 'precisa ter pelo menos 32 caracteres (openssl rand -hex 32)').optional(),
  CHAVE_CIFRA_MENSAGENS: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'precisa ser 32 bytes em base64 (openssl rand -base64 32)')
    .optional(),

  // Avisos no navegador (Web Push). Opcionais: sem a pública, a privada e o assunto, o
  // recurso fica desligado e a interface não oferece. A pública pode vir com qualquer um
  // dos dois nomes; ela chega ao navegador pela página, não pelo bundle.
  // Gere o par com: npx web-push generate-vapid-keys
  VAPID_PUBLIC_KEY: opcional(z.string().regex(/^[A-Za-z0-9_-]{87}$/, 'precisa ser a chave pública VAPID (87 caracteres base64url)')),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: opcional(z.string().regex(/^[A-Za-z0-9_-]{87}$/, 'precisa ser a chave pública VAPID (87 caracteres base64url)')),
  // SECRETA: assina os envios. Nunca com o prefixo NEXT_PUBLIC_.
  VAPID_PRIVATE_KEY: opcional(z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'precisa ser a chave privada VAPID (43 caracteres base64url)')),
  VAPID_SUBJECT: opcional(z.string().regex(/^(mailto:[^\s@]+@[^\s@]+|https:\/\/\S+)$/, 'precisa ser mailto:seu@email ou https://seu-site')),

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

type Lido = z.infer<typeof EsquemaServidor>;

/** O ambiente validado, com os dois segredos derivados sempre presentes. */
export type Env = Omit<Lido, 'SAL_DO_IP' | 'CHAVE_CIFRA_MENSAGENS'> & {
  SAL_DO_IP: string;
  CHAVE_CIFRA_MENSAGENS: string;
};

function completar(lido: Lido): Env {
  return {
    ...lido,
    SAL_DO_IP: lido.SAL_DO_IP ?? derivar(lido.SUPABASE_SECRET_KEY, 'sal-do-ip/v1').toString('hex'),
    CHAVE_CIFRA_MENSAGENS:
      lido.CHAVE_CIFRA_MENSAGENS ?? derivar(lido.SUPABASE_SECRET_KEY, 'chave-cifra-mensagens/v1').toString('base64'),
  };
}

/** Os nomes de todas as variáveis, para o teste que compara com o .env.example. */
export const CHAVES_DO_AMBIENTE = Object.keys(EsquemaServidor.shape);

function carregar(): Env {
  const r = EsquemaServidor.safeParse(process.env);
  if (r.success) return completar(r.data);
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
