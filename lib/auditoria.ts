/** Registro de ações sensíveis. Nunca grava par de sorteio, texto de mensagem nem código. */
import 'server-only';
import type { Transacao } from '@/lib/db';
import { sql } from '@/lib/db';

export async function auditar(
  usuarioId: string | null,
  acao: string,
  alvo: string | null,
  tx?: Transacao,
): Promise<void> {
  const q = tx ?? sql;
  await q`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${acao}, ${alvo})`;
}
