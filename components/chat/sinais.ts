'use client';
import { useEffect, useEffectEvent } from 'react';

/** O balão do topo pede para o painel abrir. O painel cancela o evento quando atende. */
export const EVENTO_ABRIR = 'amigos:chat-abrir';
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
