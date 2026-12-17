/** Endereço antigo de uma conversa anônima: vai para o início do grupo e abre a conversa na janela do chat. */
import type { NextRequest } from 'next/server';
import { abrirNoChatDoGrupo } from '@/lib/abrir-chat';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return abrirNoChatDoGrupo(request, id, (grupoId) => ({ tipo: 'anonima', grupoId, lado: 'de-quem-me-tirou' }));
}
