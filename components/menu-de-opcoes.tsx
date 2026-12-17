'use client';
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { BotaoEnviar } from './botao-enviar';
import { IconeMaisOpcoes } from './icones';
import { BotaoInativo, useSomenteLeitura } from './somente-leitura';

export type Resultado = { ok?: boolean; erro?: string } | null;

/**
 * Uma ação destrutiva ou importante que pede confirmação num diálogo modal.
 * `acao` é uma Server Action; a autorização continua nela, no servidor.
 */
export type Confirmacao = {
  // Sintaxe de método de propósito: aceita ações com estado mais estreito que Resultado.
  acao(estado: Resultado, dados: FormData): Promise<Resultado>;
  campos: Record<string, string>;
  titulo: string;
  texto: React.ReactNode;
  botao: string;
  enviando: string;
  /** Padrão: btn btn-red. */
  classeBotao?: string;
  /** Com ele, o diálogo não fecha sozinho ao dar certo: mostra a frase e o botão Fechar. */
  sucesso?: string;
};

/** `separar` põe um fio antes do item (por exemplo, antes de Denunciar). */
export type ItemDoMenu = { rotulo: string; perigo?: boolean; separar?: boolean; confirmar: Confirmacao };

/**
 * Botão de mais opções (⋮) com um menu pequeno ancorado a ele. Escape fecha e devolve o
 * foco, setas, Home e End navegam, Tab e toque fora fecham. Cada item abre uma confirmação
 * em <dialog> modal. Serve para juntar ações secundárias de uma linha num lugar só.
 *
 * @param rotulo nome acessível do botão e do menu, por exemplo "Opções para Caetano".
 * Na leitura do administrador, o ⋮ aparece desabilitado e não abre.
 */
export function MenuDeOpcoes({ rotulo, itens }: { rotulo: string; itens: ItemDoMenu[] }) {
  const leitura = useSomenteLeitura();
  if (leitura) return <div className="opcoes"><BotaoInativo className="opcoes-botao" rotulo={rotulo}><IconeMaisOpcoes /></BotaoInativo></div>;
  return <MenuQueAbre rotulo={rotulo} itens={itens} />;
}

function MenuQueAbre({ rotulo, itens }: { rotulo: string; itens: ItemDoMenu[] }) {
  const [aberto, setAberto] = useState(false);
  const [escolha, setEscolha] = useState<number | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const idMenu = useId();

  useEffect(() => {
    if (!aberto) return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    function fora(e: PointerEvent) {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    }
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);

  function teclaNoMenu(e: React.KeyboardEvent<HTMLUListElement>) {
    const lista = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const atual = lista.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      setAberto(false);
      botao.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      lista[(atual + passo + lista.length) % lista.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      (e.key === 'Home' ? lista[0] : lista[lista.length - 1])?.focus();
    } else if (e.key === 'Tab') {
      setAberto(false);
    }
  }

  const item = escolha === null ? null : itens[escolha];

  return (
    <div className="opcoes" ref={caixa}>
      <button
        ref={botao}
        type="button"
        className="opcoes-botao"
        aria-label={rotulo}
        title={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? idMenu : undefined}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !aberto) {
            e.preventDefault();
            setAberto(true);
          }
        }}
      >
        <IconeMaisOpcoes />
      </button>
      {aberto && (
        <ul id={idMenu} ref={menu} role="menu" aria-label={rotulo} className="opcoes-menu" onKeyDown={teclaNoMenu}>
          {itens.map((it, i) => [
            it.separar && i > 0 ? <li role="separator" key={`${it.rotulo}-fio`} className="opcoes-fio" /> : null,
            <li role="none" key={it.rotulo}>
              <button type="button" role="menuitem" tabIndex={-1} className={it.perigo ? 'perigo' : undefined}
                onClick={() => { setAberto(false); setEscolha(i); }}>
                {it.rotulo}
              </button>
            </li>,
          ])}
        </ul>
      )}
      {item && (
        <DialogoDeConfirmacao confirmar={item.confirmar} aoFechar={() => { setEscolha(null); botao.current?.focus(); }} />
      )}
    </div>
  );
}

/**
 * Confirmação em <dialog> modal: Escape e Cancelar fecham. Fecha sozinha quando a ação dá
 * certo; o erro aparece dentro do diálogo. Quem abre devolve o foco em `aoFechar`.
 */
export function DialogoDeConfirmacao({ confirmar, aoFechar }: { confirmar: Confirmacao; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [estado, executar] = useActionState<Resultado, FormData>(confirmar.acao, null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(() => {
    if (estado?.ok && !confirmar.sucesso) ref.current?.close();
  }, [estado, confirmar.sucesso]);

  if (estado?.ok && confirmar.sucesso) {
    return (
      <dialog ref={ref} className="dialogo-confirmar" aria-labelledby={idTitulo} onClose={aoFechar}>
        <div className="pilha">
          <p id={idTitulo} className="sucesso" role="status">{confirmar.sucesso}</p>
          <div className="acoes">
            <button type="button" className="btn btn-outline" autoFocus onClick={() => ref.current?.close()}>Fechar</button>
          </div>
        </div>
      </dialog>
    );
  }

  return (
    <dialog ref={ref} className="dialogo-confirmar" aria-labelledby={idTitulo} onClose={aoFechar}>
      <form action={executar} className="pilha">
        {Object.entries(confirmar.campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <h2 id={idTitulo} className="slab h3">{confirmar.titulo}</h2>
        {confirmar.texto}
        <div aria-live="polite" role="status">
          {estado?.erro ? <p className="alerta">{estado.erro}</p> : null}
        </div>
        <div className="acoes">
          <button type="button" className="btn btn-outline" onClick={() => ref.current?.close()}>Cancelar</button>
          <BotaoEnviar className={confirmar.classeBotao ?? 'btn btn-red'} enviando={confirmar.enviando}>{confirmar.botao}</BotaoEnviar>
        </div>
      </form>
    </dialog>
  );
}
