/** Endereço antigo de Nova mensagem: abre a janela do chat na escolha do grupo e da pessoa. */
import type { NextRequest } from 'next/server';
import { abrirNoChat } from '@/lib/abrir-chat';
import { rota } from '@/lib/rotas';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  return abrirNoChat(request, { tipo: 'nova', grupoId: null }, rota.grupos());
}
