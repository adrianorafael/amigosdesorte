'use client';
import { ViewTransition } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Anima a troca de página como nos apps de celular: avançar desliza da direita, voltar
 * desliza da esquerda (links com `transitionTypes={['nav-back']}`), e a barra do topo
 * troca com um esmaecer (`nav-fade`). A chave pela rota faz a página antiga sair e a nova
 * entrar na mesma transição; atualização na mesma rota (depois de salvar) não anima.
 */
const direcao = { 'nav-back': 'nav-back', 'nav-fade': 'nav-fade', default: 'nav-forward' };

export function TransicaoDePagina({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  return (
    <ViewTransition key={caminho} enter={direcao} exit={direcao} default="none">
      {children}
    </ViewTransition>
  );
}
