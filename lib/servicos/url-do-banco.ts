/**
 * Limpa a URL do Postgres antes de entregar ao driver `postgres`.
 *
 * O driver manda ao servidor, como parâmetro de conexão, todo item da query string que
 * ele não reconhece. A URL criada pela integração Vercel e Supabase pode trazer extras
 * (como `supa=base-pooler.x`), que o banco recusaria. Fica só o `sslmode`.
 */
export function urlDoBanco(bruta: string): string {
  const url = new URL(bruta);
  for (const chave of [...url.searchParams.keys()]) {
    if (chave !== 'sslmode') url.searchParams.delete(chave);
  }
  return url.toString();
}
