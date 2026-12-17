/** Endereço antigo da caixa de mensagens: abre a janela do chat na lista, em Meus grupos. */
import type { NextRequest } from 'next/server';
import { abrirNoChat } from '@/lib/abrir-chat';
import { rota } from '@/lib/rotas';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  return abrirNoChat(request, { tipo: 'lista' }, rota.grupos());
}
