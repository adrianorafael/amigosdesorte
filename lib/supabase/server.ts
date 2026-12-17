/**
 * Clientes do Supabase que rodam no servidor.
 *
 * criarClienteServidor(): via 1, com a sessão de quem pediu; a RLS vale.
 * criarClienteAdmin(): chave secreta, ignora a RLS. Só depois de conferir
 * quem pede (exigirPapel ou a própria sessão), e nunca no navegador.
 */
import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { env } from '@/lib/env';
import { OPCOES_COOKIE_SESSAO } from '@/lib/supabase/cookies';

export async function criarClienteServidor() {
  const loja = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: OPCOES_COOKIE_SESSAO,
    cookies: {
      getAll() {
        return loja.getAll();
      },
      setAll(cookiesParaGravar) {
        try {
          for (const { name, value, options } of cookiesParaGravar) loja.set(name, value, options);
        } catch {
          // Server Component não grava cookie; o proxy.ts renova a sessão a cada requisição.
        }
      },
    },
  });
}

export function criarClienteAdmin() {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
