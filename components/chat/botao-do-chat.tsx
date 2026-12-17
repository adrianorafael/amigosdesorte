'use client';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { textoDeNovas } from '@/lib/chat';
import { IconeBalao } from './icones-do-chat';
import { EVENTO_NOVAS, pedirJanelaDoChat } from './sinais';

/**
 * Balão de mensagens no topo, ao lado do sino, com a bolinha de conversas com mensagem
 * nova. O toque abre a janela do chat onde ela estava, sem trocar de página. O endereço do
 * link (o antigo da caixa de mensagens) fica para o clique com Ctrl ou Cmd e para quem
 * navega sem JS: ele redireciona e abre a janela na lista.
 */
export function BotaoDoChat({ novas }: { novas: number }) {
  const [doServidor, setDoServidor] = useState(novas);
  const [vivo, setVivo] = useState<number | null>(null);
  // Página nova do servidor traz o número atualizado: ele volta a valer.
  if (doServidor !== novas) {
    setDoServidor(novas);
    setVivo(null);
  }

  useEffect(() => {
    const ouvir = (e: Event) => setVivo((e as CustomEvent<number>).detail);
    window.addEventListener(EVENTO_NOVAS, ouvir);
    return () => window.removeEventListener(EVENTO_NOVAS, ouvir);
  }, []);

  const n = vivo ?? novas;

  function tocar(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (pedirJanelaDoChat()) e.preventDefault();
  }

  return (
    <Link className="sino balao-chat" href={rota.caixaDeMensagens()} onClick={tocar}>
      <IconeBalao />
      <span className="rotulo">Mensagens</span>
      {n > 0 && (
        <>
          <span className="n" aria-hidden="true">{n > 9 ? '9+' : n}</span>
          <span className="sr-only">, {textoDeNovas(n)}</span>
        </>
      )}
    </Link>
  );
}
