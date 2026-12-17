'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { textoDeNovas } from '@/lib/chat';
import { IconeBalao } from './icones-do-chat';
import { EVENTO_ABRIR, EVENTO_NOVAS } from './sinais';

/**
 * Balão de mensagens no topo, ao lado do sino, com a bolinha de conversas com mensagem
 * nova. É um link para a caixa de mensagens (a tela do celular, e o caminho sem JS). No
 * computador, se o painel do canto está na página, o toque só abre o painel.
 */
export function BotaoDoChat({ novas }: { novas: number }) {
  const caminho = usePathname();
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
  const on = caminho === rota.caixaDeMensagens() || caminho.startsWith(rota.caixaDeMensagens() + '/');

  function tocar(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const atendido = !window.dispatchEvent(new CustomEvent(EVENTO_ABRIR, { cancelable: true }));
    if (atendido) e.preventDefault();
  }

  return (
    <Link
      className={`sino balao-chat${on ? ' on' : ''}`}
      href={rota.caixaDeMensagens()}
      transitionTypes={['nav-fade']}
      aria-current={on ? 'page' : undefined}
      onClick={tocar}
    >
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
