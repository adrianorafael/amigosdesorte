'use client';
import NextLink, { useLinkStatus } from 'next/link';
import type { ComponentProps } from 'react';

/** Barra fina no topo enquanto o link espera a próxima página (só aparece se demorar). */
function Progresso() {
  const { pending } = useLinkStatus();
  return pending ? <span className="link-progresso" aria-hidden="true" /> : null;
}

/** O `Link` do Next com resposta visual enquanto a navegação não termina. */
export default function Link({ children, ...props }: ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      {children}
      <Progresso />
    </NextLink>
  );
}
