'use client';
import { createContext, useContext } from 'react';
import { usePathname } from 'next/navigation';
import { ehCaminhoDeLeitura, rotaDeLeitura } from '@/lib/rotas';

/**
 * Modo "Ver como organizador" (spec 0003, seção 17): o administrador vê o grupo como quem
 * organiza vê, só para leitura. Dentro deste contexto, cada botão de ação, formulário, ⋮,
 * curtir, comentar, postar, denunciar e copiar sai desabilitado e sem ação; os links das
 * telas do grupo vão para as páginas espelhadas, e o que não tem espelho vira texto.
 *
 * A guarda de verdade é no servidor: as ações exigem membro do grupo, e o administrador não é.
 */
type Leitura = { grupoId: string } | null;

const Contexto = createContext<Leitura>(null);

export function SomenteLeitura({ grupoId, children }: { grupoId: string; children: React.ReactNode }) {
  return <Contexto.Provider value={{ grupoId }}>{children}</Contexto.Provider>;
}

/** O grupo da leitura do administrador, ou null fora dela. */
export function useSomenteLeitura(): Leitura {
  return useContext(Contexto);
}

/** Traduz um endereço do grupo para a página espelhada (identidade fora da leitura). */
export function useRotaNaLeitura(): (href: string) => string | null {
  const leitura = useSomenteLeitura();
  return (href) => (leitura ? rotaDeLeitura(href, leitura.grupoId) : href);
}

/** A frase das dicas dos controles desabilitados. */
export const SO_LEITURA = 'Só leitura: a administração não age no grupo';

/** Um botão que aparece, mas não faz nada (aria-disabled e disabled, sem formulário). */
export function BotaoInativo({ className, rotulo, children }: { className?: string; rotulo?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} disabled aria-disabled="true" aria-label={rotulo} title={rotulo ? `${rotulo}. ${SO_LEITURA}.` : SO_LEITURA}>
      {children}
    </button>
  );
}

/** Esconde o que está dentro nas páginas de "Ver como organizador" (a janela e o balão do chat). */
export function ForaDaLeitura({ children }: { children: React.ReactNode }) {
  const caminho = usePathname();
  return ehCaminhoDeLeitura(caminho) ? null : <>{children}</>;
}
