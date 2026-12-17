/**
 * lib/servicos/segredos.ts: segredos derivados da SUPABASE_SECRET_KEY.
 *
 * HKDF-SHA256 com um rótulo por uso. Assim o segredo nasce no servidor e nunca é
 * digitado, colado ou exibido, e o rótulo separa os usos: o sal do IP não revela a
 * chave das mensagens, e vice-versa. Conferido em node:crypto (hkdfSync).
 *
 * Trocar a SUPABASE_SECRET_KEY troca os valores derivados: as mensagens anônimas já
 * gravadas deixam de abrir. Para desacoplar, defina SAL_DO_IP e CHAVE_CIFRA_MENSAGENS
 * na Vercel ANTES da primeira mensagem existir.
 */
import { hkdfSync } from 'node:crypto';

/** 32 bytes derivados de `chaveMestra` para o uso `rotulo`. */
export function derivar(chaveMestra: string, rotulo: string): Buffer {
  return Buffer.from(hkdfSync('sha256', chaveMestra, 'amigos-de-sorte', rotulo, 32));
}
