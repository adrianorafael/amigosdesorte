'use client';
import { useEffect, useEffectEvent } from 'react';
import { COOKIE_ABRIR_CHAT, intencaoValida, type Intencao } from '@/lib/chat';

/**
 * Pedido para a janela do chat abrir, com a intenção (lista, nova mensagem ou conversa) ou
 * sem nada (abre onde estava). A janela cancela o evento quando atende.
 */
export const EVENTO_ABRIR = 'amigos:chat-abrir';

/** Pede à janela do chat para abrir. Devolve true quando ela atendeu (e a página não precisa navegar). */
export function pedirJanelaDoChat(intencao: Intencao | null = null): boolean {
  return !window.dispatchEvent(new CustomEvent<Intencao | null>(EVENTO_ABRIR, { cancelable: true, detail: intencao }));
}

/**
 * A intenção que um endereço antigo do chat deixou no cookie de um minuto (lib/abrir-chat.ts).
 * Só a página para onde o endereço redirecionou (no mesmo caminho e carregada por
 * redirecionamento) toma o cookie: lê e apaga na mesma hora,
 * para não abrir de novo na próxima página.
 */
export function tomarIntencaoDoCookie(): Intencao | null {
  const par = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE_ABRIR_CHAT}=`));
  if (!par) return null;
  let valor: { intencao?: unknown; em?: unknown };
  try {
    valor = JSON.parse(decodeURIComponent(par.slice(COOKIE_ABRIR_CHAT.length + 1))) as typeof valor;
  } catch {
    valor = {};
  }
  if (typeof valor.em === 'string' && valor.em !== window.location.pathname) return null;
  // A página nova chegou por redirecionamento; a antiga, que ainda pode estar montando a janela
  // no mesmo endereço enquanto o navegador segue o redirecionamento, não.
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (nav && nav.redirectCount === 0) return null;
  document.cookie = `${COOKIE_ABRIR_CHAT}=; Max-Age=0; Path=/; SameSite=Lax`;
  return intencaoValida(valor.intencao);
}
/** Quem carregou a caixa avisa o novo número de conversas com mensagem nova. */
export const EVENTO_NOVAS = 'amigos:chat-novas';

export function avisarNovas(n: number) {
  window.dispatchEvent(new CustomEvent<number>(EVENTO_NOVAS, { detail: n }));
}

/** Intervalo da busca leve enquanto o chat está aberto. */
export const INTERVALO = 15_000;

/**
 * Chama `atualizar` a cada `intervalo` enquanto `ativo` e a aba está visível, e de novo
 * quando a aba volta a ficar visível. Nada roda com a aba escondida.
 */
export function useAtualizacao(atualizar: () => unknown, ativo: boolean, intervalo = INTERVALO) {
  const tique = useEffectEvent(() => {
    if (document.visibilityState === 'visible') void atualizar();
  });
  useEffect(() => {
    if (!ativo) return;
    const id = window.setInterval(tique, intervalo);
    document.addEventListener('visibilitychange', tique);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tique);
    };
  }, [ativo, intervalo]);
}
