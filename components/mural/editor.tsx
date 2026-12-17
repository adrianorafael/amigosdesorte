'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Avatar } from '@/components/avatar';
import { EMOJIS_DO_MURAL } from '@/lib/emojis-do-mural';
import { arrobaNoCursor, envolverSelecao, filtrarPorApelido, type Marcacao } from '@/lib/texto-do-mural';
import type { PessoaDoMural } from '@/lib/dados/mural';

/**
 * Campo de escrever do mural (spec 0006, RF-258 a RF-260): textarea com contador, os botões
 * B (negrito) e I (itálico), que envolvem o trecho selecionado com `**` e `_`, e o botão de
 * emoji, que abre uma grade de 64 emojis e insere no cursor. Ctrl+B e Ctrl+I também valem.
 * Digitar `@` abre a lista de quem está no grupo (RF-261), um `listbox` ligado ao campo por
 * `aria-controls` e `aria-activedescendant`: setas andam, Enter, Tab ou toque escolhe, Escape
 * fecha. Quem foi escolhido vai no campo escondido `marcacoes`, e o servidor troca o
 * "@Apelido" por `@[id]` se a pessoa ainda é do grupo (RN-256).
 * Sem JS, o textarea continua enviando o texto puro.
 *
 * @param id id do textarea (o rótulo fica com quem usa)
 * @param maximo caracteres que a pessoa vê no campo
 * @param pessoas quem pode ser marcado (o grupo, sem quem escreve)
 */
export function EditorDoMural({ id, maximo, placeholder, descricao, invalido, linhas = 3, pessoas = [] }: {
  id: string; maximo: number; placeholder?: string; descricao?: string; invalido?: boolean; linhas?: number;
  pessoas?: readonly PessoaDoMural[];
}) {
  const [valor, setValor] = useState('');
  const [gradeAberta, setGradeAberta] = useState(false);
  const [arroba, setArroba] = useState<{ inicio: number; busca: string } | null>(null);
  const [dispensado, setDispensado] = useState<number | null>(null);
  const [ativo, setAtivo] = useState(0);
  const [marcacoes, setMarcacoes] = useState<Marcacao[]>([]);
  const idLista = useId();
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
      if (!grade.current?.contains(e.target as Node) && !botaoEmoji.current?.contains(e.target as Node)) setGradeAberta(false);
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

  // A lista do @: aberta enquanto o cursor está num @ que a pessoa não fechou com Escape.
  const opcoes = arroba && arroba.inicio !== dispensado ? filtrarPorApelido(pessoas, arroba.busca) : [];
  const listaAberta = opcoes.length > 0;
  const indiceAtivo = Math.min(ativo, opcoes.length - 1);
  const idDaOpcao = (i: number) => `${idLista}-${i}`;
  // Só vão as marcações cujo "@Apelido" ainda está no texto.
  const marcacoesNoTexto = marcacoes.filter((m) => valor.includes(`@${m.apelido}`));

  function olharArroba(texto: string, t: HTMLTextAreaElement) {
    const a = t.selectionStart === t.selectionEnd ? arrobaNoCursor(texto, t.selectionStart) : null;
    if (arroba?.inicio !== a?.inicio || arroba?.busca !== a?.busca) setAtivo(0);
    setArroba(a);
  }

  function escolher(p: PessoaDoMural) {
    const t = campo.current;
    if (!t || !arroba) return;
    const fim = arroba.inicio + 1 + arroba.busca.length;
    const trecho = `@${p.apelido} `;
    const novo = valor.slice(0, arroba.inicio) + trecho + valor.slice(fim);
    if (novo.length > maximo) return;
    setValor(novo);
    const c = arroba.inicio + trecho.length;
    cursor.current = [c, c];
    setArroba(null);
    // O "@Apelido " escolhido não reabre a lista quando o cursor volta para depois dele.
    setDispensado(arroba.inicio);
    setMarcacoes((ms) => (ms.some((m) => m.id === p.id) ? ms : [...ms, { id: p.id, apelido: p.apelido }]));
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
    if (listaAberta) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const passo = e.key === 'ArrowDown' ? 1 : -1;
        setAtivo((indiceAtivo + passo + opcoes.length) % opcoes.length);
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey) {
        e.preventDefault();
        escolher(opcoes[indiceAtivo]!);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDispensado(arroba!.inicio);
        return;
      }
    }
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
        placeholder={placeholder} value={valor} onKeyDown={teclaNoCampo}
        onChange={(e) => {
          setValor(e.target.value);
          setDispensado(null);
          olharArroba(e.target.value, e.target);
        }}
        onSelect={(e) => olharArroba(e.currentTarget.value, e.currentTarget)}
        onBlur={() => setArroba(null)}
        aria-autocomplete={pessoas.length > 0 ? 'list' : undefined}
        aria-controls={listaAberta ? idLista : undefined}
        aria-activedescendant={listaAberta ? idDaOpcao(indiceAtivo) : undefined}
        aria-invalid={invalido || undefined} aria-describedby={[idContador, descricao].filter(Boolean).join(' ')} />
      {listaAberta && (
        <ul id={idLista} className="editor-arroba" role="listbox" aria-label="Marcar alguém do grupo">
          {opcoes.map((p, i) => (
            <li key={p.id} id={idDaOpcao(i)} role="option" aria-selected={i === indiceAtivo}
              onMouseDown={(e) => e.preventDefault()} onClick={() => escolher(p)}>
              <Avatar id={p.id} nome={p.nome} apelido={p.apelido} avatar={p.avatar} tamanho="p" />
              <span>{p.apelido}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="sr-only" aria-live="polite">
        {listaAberta ? `${opcoes.length === 1 ? '1 pessoa' : `${opcoes.length} pessoas`} para marcar. Setas para andar, Enter para escolher.` : ''}
      </p>
      {pessoas.length > 0 && <input type="hidden" name="marcacoes" value={JSON.stringify(marcacoesNoTexto)} />}
      <p id={idContador} className={perto ? 'editor-contador perto' : 'editor-contador'}>
        {valor.length.toLocaleString('pt-BR')} de {maximo.toLocaleString('pt-BR')} caracteres
      </p>
    </div>
  );
}
