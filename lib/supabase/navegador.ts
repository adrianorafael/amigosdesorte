/** Cliente do Supabase no navegador: só a chave publicável, sujeito à RLS. */
import { createBrowserClient } from '@supabase/ssr';

export function criarClienteNavegador() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !chave) throw new Error('Configuração do Supabase ausente no navegador.');
  return createBrowserClient(url, chave);
}
