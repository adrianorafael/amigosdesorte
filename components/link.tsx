'use client';
import NextLink, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';
import { intencaoDoCaminho } from '@/lib/chat';
import { pedirJanelaDoChat } from '@/components/chat/sinais';
import { useSomenteLeitura } from '@/components/somente-leitura';
import { rotaDeLeitura } from '@/lib/rotas';

/** Barra fina no topo enquanto o link espera a próxima página (só aparece se demorar). */
function Progresso() {
  const { pending } = useLinkStatus();
  return pending ? <span className="link-progresso" aria-hidden="true" /> : null;
}

/**
 * O `Link` do Next com resposta visual enquanto a navegação não termina.
 *
 * Link para um endereço do chat (avisos, perfil, Quem eu tirei, a porta) não navega: abre a
 * janela do chat na conversa certa, sem sair da página. Sem pré-carregamento, porque o
 * endereço só redireciona. Com Ctrl, Cmd, Shift, botão do meio, ou sem a janela na página,
 * segue o endereço, que redireciona e abre a janela do mesmo jeito.
 *
 * Na leitura do administrador ("Ver como organizador"), o link do grupo vai para a página
 * espelhada; sem espelho (chat, Quem tirei, lista, perfil...), vira texto sem link.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  const leitura = useSomenteLeitura();
  if (leitura && typeof props.href === 'string') {
    const destino = rotaDeLeitura(props.href, leitura.grupoId);
    if (!destino) return <span className={props.className}>{props.children}</span>;
    return <LinkDoSite {...props} href={destino} />;
  }
  return <LinkDoSite {...props} />;
}

function LinkDoSite({ children, onClick, prefetch, ...props }: ComponentProps<typeof NextLink>) {
  const intencao = typeof props.href === 'string' ? intencaoDoCaminho(props.href) : null;
  return (
    <NextLink
      {...props}
      prefetch={intencao ? false : prefetch}
      onClick={(e) => {
        onClick?.(e);
        if (!intencao || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (pedirJanelaDoChat(intencao)) e.preventDefault();
      }}
    >
      {children}
      <Progresso />
    </NextLink>
  );
}
