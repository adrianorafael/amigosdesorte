/**
 * Os endereços antigos das telas de mensagens (/mensagens, /mensagens/nova e
 * /grupos/[id]/mensagens/...). O chat não tem mais tela própria: ele vive na janela do
 * balão. Estes endereços continuam valendo para links salvos, avisos antigos, notificações
 * do navegador e quem navega sem JS: gravam a intenção num cookie de um minuto e
 * redirecionam para uma página que existe (o início do grupo, ou Meus grupos). Lá a janela
 * lê o cookie, apaga e abre na conversa certa.
 *
 * Por que cookie: o redirecionamento sai do servidor, que não alcança o sessionStorage, e a
 * navegação não pode levar query string (R15). O cookie leva só o que já estava no endereço
 * (ids e o lado da conversa anônima), nunca dado de outra pessoa; a janela confere o formato
 * e o servidor confere de novo, ao abrir, se a conversa é da pessoa.
 */
import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_ABRIR_CHAT, DURACAO_DO_COOKIE_S, type Intencao } from '@/lib/chat';
import { ehUuid } from '@/lib/acesso';
import { rota } from '@/lib/rotas';
import { OPCOES_COOKIE_SESSAO } from '@/lib/supabase/cookies';

/** Pré-carregamento do navegador ou do roteador: não pode abrir a janela de ninguém. */
function ehPreCarregamento(request: NextRequest): boolean {
  const h = request.headers;
  return h.has('next-router-prefetch') || /prefetch/i.test(h.get('sec-purpose') ?? '') || /prefetch/i.test(h.get('purpose') ?? '');
}

/** Redireciona para `destino` e, fora de pré-carregamento, deixa a intenção para a janela. */
export function abrirNoChat(request: NextRequest, intencao: Intencao | null, destino: string): NextResponse {
  const resposta = NextResponse.redirect(new URL(destino, request.nextUrl.origin));
  resposta.headers.set('Cache-Control', 'private, no-store');
  if (intencao && !ehPreCarregamento(request)) {
    // O cookie leva também a página de destino: só a janela dessa página o lê, nunca a da
    // página que ainda está aberta enquanto o navegador segue o redirecionamento.
    // A biblioteca codifica o valor (encodeURIComponent); a janela decodifica.
    resposta.cookies.set(COOKIE_ABRIR_CHAT, JSON.stringify({ intencao, em: destino }), {
      // A janela do chat lê e apaga o cookie no navegador.
      httpOnly: false,
      secure: OPCOES_COOKIE_SESSAO.secure,
      sameSite: 'lax',
      path: '/',
      maxAge: DURACAO_DO_COOKIE_S,
    });
  }
  return resposta;
}

/** Endereço de uma conversa do grupo: ids fora do formato vão para Meus grupos, sem intenção. */
export function abrirNoChatDoGrupo(request: NextRequest, grupoId: string, intencao: (grupoId: string) => Intencao | null): NextResponse {
  if (!ehUuid(grupoId)) return abrirNoChat(request, null, rota.grupos());
  return abrirNoChat(request, intencao(grupoId), rota.grupo(grupoId));
}
