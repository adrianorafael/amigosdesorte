/**
 * Endereço antigo das mensagens do grupo: vai para o início do grupo e abre a janela do chat
 * na nova mensagem só deste grupo (as conversas anônimas e as pessoas da turma).
 */
import type { NextRequest } from 'next/server';
import { abrirNoChatDoGrupo } from '@/lib/abrir-chat';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return abrirNoChatDoGrupo(request, id, (grupoId) => ({ tipo: 'nova', grupoId }));
}
