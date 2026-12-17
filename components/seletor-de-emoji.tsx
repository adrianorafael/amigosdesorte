'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { EMOJIS } from '@/lib/emojis';

/**
 * Botão de emoji com a grade de `lib/emojis.ts`. Insere o emoji onde está o cursor do campo
 * (`alvo`) e devolve o foco a ele. Esc ou um toque fora fecha. O teclado do celular continua
 * funcionando: a grade só ajuda quem está no computador ou prefere tocar.
 */
export function SeletorDeEmoji({ alvo, className }: { alvo: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDaGrade = useId();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    // Esc fecha de qualquer lugar: depois de escolher, o foco está no campo, fora da caixa.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      const dentro = caixa.current?.contains(document.activeElement);
      setAberto(false);
      if (dentro) botao.current?.focus();
    };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc, true); };
  }, [aberto]);

  function inserir(emoji: string) {
    const el = alvo.current;
    if (!el) return;
    const max = el.maxLength > 0 ? el.maxLength : Infinity;
    if (el.value.length + emoji.length > max) return;
    const ini = el.selectionStart ?? el.value.length;
    const fim = el.selectionEnd ?? el.value.length;
    el.setRangeText(emoji, ini, fim, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
  }

  return (
    <div className={`seletor-emoji${className ? ` ${className}` : ''}`} ref={caixa}>
      <button ref={botao} type="button" className="seletor-emoji-botao" aria-label="Emojis" title="Emojis"
        aria-expanded={aberto} aria-controls={idDaGrade} onClick={() => setAberto((a) => !a)}>
        <svg viewBox="0 0 22 22" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8.5" /><path d="M7.5 13c.9 1.4 2.1 2 3.5 2s2.6-.6 3.5-2" /><circle cx="8" cy="9" r=".6" fill="currentColor" /><circle cx="14" cy="9" r=".6" fill="currentColor" />
        </svg>
      </button>
      {aberto && (
        <div id={idDaGrade} className="seletor-emoji-grade" role="group" aria-label="Escolha um emoji">
          {EMOJIS.map(([e, nome]) => (
            <button key={e} type="button" className="seletor-emoji-item" aria-label={nome} title={nome} onClick={() => inserir(e)}>
              <span aria-hidden="true">{e}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
