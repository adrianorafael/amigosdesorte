'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { EMOJIS_DO_MURAL } from '@/lib/emojis-do-mural';
import { envolverSelecao } from '@/lib/texto-do-mural';

/**
 * Campo de escrever do mural (spec 0006, RF-258 a RF-260): textarea com contador, os botões
 * B (negrito) e I (itálico), que envolvem o trecho selecionado com `**` e `_`, e o botão de
 * emoji, que abre uma grade de 64 emojis e insere no cursor. Ctrl+B e Ctrl+I também valem.
 * Sem JS, o textarea continua enviando o texto puro.
 *
 * @param id id do textarea (o rótulo fica com quem usa)
 * @param maximo caracteres que a pessoa vê no campo
 */
export function EditorDoMural({ id, maximo, placeholder, descricao, invalido, linhas = 3 }: {
  id: string; maximo: number; placeholder?: string; descricao?: string; invalido?: boolean; linhas?: number;
}) {
  const [valor, setValor] = useState('');
  const [gradeAberta, setGradeAberta] = useState(false);
  const campo = useRef<HTMLTextAreaElement>(null);
  const botaoEmoji = useRef<HTMLButtonElement>(null);
  const grade = useRef<HTMLDivElement>(null);
  const idContador = useId();
  const idGrade = useId();
  // Cursor a aplicar depois que o React desenhar o valor novo.
  const cursor = useRef<[number, number] | null>(null);

  useEffect(() => {
    const c = cursor.current;
    if (c && campo.current) {
      campo.current.setSelectionRange(c[0], c[1]);
      cursor.current = null;
    }
  });

  useEffect(() => {
    if (!gradeAberta) return;
    grade.current?.querySelector<HTMLButtonElement>('button')?.focus();
    function fora(e: PointerEvent) {
      if (!grade.current?.contains(e.target as Node) && e.target !== botaoEmoji.current) setGradeAberta(false);
    }
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [gradeAberta]);

  function marcar(marca: '**' | '_') {
    const t = campo.current;
    if (!t) return;
    const r = envolverSelecao(valor, t.selectionStart, t.selectionEnd, marca);
    if (r.texto.length > maximo) return;
    setValor(r.texto);
    cursor.current = [r.inicio, r.fim];
    t.focus();
  }

  function inserir(emoji: string) {
    const t = campo.current;
    if (!t) return;
    const ini = t.selectionStart;
    const fim = t.selectionEnd;
    const novo = valor.slice(0, ini) + emoji + valor.slice(fim);
    if (novo.length > maximo) return;
    setValor(novo);
    cursor.current = [ini + emoji.length, ini + emoji.length];
    setGradeAberta(false);
    t.focus();
  }

  function teclaNaGrade(e: React.KeyboardEvent<HTMLDivElement>) {
    const botoes = Array.from(grade.current?.querySelectorAll<HTMLButtonElement>('button') ?? []);
    const atual = botoes.indexOf(document.activeElement as HTMLButtonElement);
    const colunas = 8;
    const passos: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colunas, ArrowUp: -colunas };
    if (e.key === 'Escape') {
      e.preventDefault();
      setGradeAberta(false);
      botaoEmoji.current?.focus();
    } else if (e.key in passos && atual > -1) {
      e.preventDefault();
      botoes[Math.min(botoes.length - 1, Math.max(0, atual + passos[e.key]!))]?.focus();
    }
  }

  function teclaNoCampo(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'b' || e.key === 'i')) {
      e.preventDefault();
      marcar(e.key === 'b' ? '**' : '_');
    }
  }

  const perto = valor.length >= maximo * 0.9;
  return (
    <div className="editor-mural">
      <div className="editor-barra" role="toolbar" aria-label="Formatação do texto" aria-controls={id}>
        <button type="button" className="editor-botao" aria-label="Negrito" title="Negrito (Ctrl+B)" onClick={() => marcar('**')}><b aria-hidden="true">B</b></button>
        <button type="button" className="editor-botao" aria-label="Itálico" title="Itálico (Ctrl+I)" onClick={() => marcar('_')}><i aria-hidden="true">I</i></button>
        <button ref={botaoEmoji} type="button" className="editor-botao" aria-label="Emoji" title="Emoji"
          aria-expanded={gradeAberta} aria-controls={gradeAberta ? idGrade : undefined} onClick={() => setGradeAberta((a) => !a)}>
          <span aria-hidden="true">🙂</span>
        </button>
      </div>
      {gradeAberta && (
        <div ref={grade} id={idGrade} className="editor-emojis" role="group" aria-label="Emojis" onKeyDown={teclaNaGrade}>
          {EMOJIS_DO_MURAL.map(([emoji, nome]) => (
            <button key={nome} type="button" aria-label={nome} title={nome} onClick={() => inserir(emoji)}>{emoji}</button>
          ))}
        </div>
      )}
      <textarea ref={campo} id={id} name="texto" className="input" rows={linhas} maxLength={maximo} required
        placeholder={placeholder} value={valor} onChange={(e) => setValor(e.target.value)} onKeyDown={teclaNoCampo}
        aria-invalid={invalido || undefined} aria-describedby={[idContador, descricao].filter(Boolean).join(' ')} />
      <p id={idContador} className={perto ? 'editor-contador perto' : 'editor-contador'}>
        {valor.length.toLocaleString('pt-BR')} de {maximo.toLocaleString('pt-BR')} caracteres
      </p>
    </div>
  );
}
