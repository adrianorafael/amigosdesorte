/**
 * Endereço antigo de uma conversa com nome: vai para o início do grupo e abre a conversa na
 * janela do chat. O servidor confere, ao abrir, se a pessoa é do mesmo grupo.
 */
import type { NextRequest } from 'next/server';
import { abrirNoChatDoGrupo } from '@/lib/abrir-chat';
import { ehUuid } from '@/lib/acesso';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string; membroId: string }> }) {
  const { id, membroId } = await ctx.params;
  return abrirNoChatDoGrupo(request, id, (grupoId) => (ehUuid(membroId) ? { tipo: 'privada', grupoId, membroId } : null));
}
