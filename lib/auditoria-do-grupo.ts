/**
 * Auditoria do grupo (spec 0003, seção 16). Os gatilhos do banco gravam os eventos em
 * `eventos_dos_grupos`; pela via 2 o banco não sabe quem está na sessão, então a ação marca
 * quem faz na própria transação. Sem a marca, o gatilho usa o autor da linha ou quem organiza.
 */
import 'server-only';
import type { Transacao } from '@/lib/db';

/** Marca, só nesta transação, quem faz a ação. O id vem sempre da sessão. */
export async function marcarQuemFaz(tx: Transacao, usuarioId: string): Promise<void> {
  await tx`select set_config('app.ator', ${usuarioId}, true)`;
}
