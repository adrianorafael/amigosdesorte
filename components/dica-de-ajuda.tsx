'use client';
import { useEffect, useRef, useState } from 'react';
import { IconeAjuda } from './icones-de-navegacao';

/**
 * Ícone de ajuda (?) ao lado de um rótulo, com a explicação num balão. Abre ao passar o
 * mouse, ao focar com o teclado e ao tocar; Esc, tocar fora ou tocar de novo fecham.
 * O texto fica sempre no DOM, para o campo poder apontar para ele com aria-describedby.
 */
export function DicaDeAjuda({ id, sobre, children }: { id: string; sobre: string; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberta(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(false);
    };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberta]);

  return (
    <span className="dica-ajuda" ref={ref} data-aberta={aberta ? '' : undefined}>
      <button
        type="button"
        className="dica-ajuda-botao"
        aria-label={`Ajuda: ${sobre}`}
        aria-expanded={aberta}
        aria-describedby={id}
        onClick={() => setAberta((a) => !a)}
      >
        <IconeAjuda />
      </button>
      <span role="tooltip" id={id} className="dica-ajuda-balao">
        {children}
      </span>
    </span>
  );
}
