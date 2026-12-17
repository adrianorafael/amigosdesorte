'use client';
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { removerParticipante, transferirOrganizacao } from '@/actions/membros';
import { BotaoEnviar } from './botao-enviar';

type Resultado = { ok?: boolean; erro?: string } | null;
type Escolha = 'remover' | 'passar' | null;

/**
 * Botão de opções (⋮) de uma pessoa na lista de participantes, só para quem organiza.
 * Abre um menu pequeno ancorado ao botão (Escape fecha e devolve o foco, setas navegam)
 * com "Passar a organização" e "Remover do grupo". Cada item abre uma confirmação em
 * <dialog> modal, que chama as mesmas Server Actions de antes. A autorização continua
 * no servidor (exigirOrganizador); este componente só organiza a tela.
 */
export function OpcoesDoParticipante({
  grupoId,
  usuarioId,
  apelido,
  sorteado,
}: {
  grupoId: string;
  usuarioId: string;
  apelido: string;
  sorteado: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [escolha, setEscolha] = useState<Escolha>(null);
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
    const itens = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const atual = itens.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      setAberto(false);
      botao.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      itens[(atual + passo + itens.length) % itens.length]?.focus();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      (e.key === 'Home' ? itens[0] : itens[itens.length - 1])?.focus();
    } else if (e.key === 'Tab') {
      setAberto(false);
    }
  }

  function escolher(qual: Exclude<Escolha, null>) {
    setAberto(false);
    setEscolha(qual);
  }

  function fecharDialogo() {
    setEscolha(null);
    botao.current?.focus();
  }

  return (
    <div className="opcoes" ref={caixa}>
      <button
        ref={botao}
        type="button"
        className="opcoes-botao"
        aria-label={`Opções para ${apelido}`}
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
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
          <circle cx="12" cy="5" r="2" fill="currentColor" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <circle cx="12" cy="19" r="2" fill="currentColor" />
        </svg>
      </button>
      {aberto && (
        <ul id={idMenu} ref={menu} role="menu" aria-label={`Opções para ${apelido}`} className="opcoes-menu" onKeyDown={teclaNoMenu}>
          <li role="none">
            <button type="button" role="menuitem" tabIndex={-1} onClick={() => escolher('passar')}>Passar a organização</button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" tabIndex={-1} className="perigo" onClick={() => escolher('remover')}>Remover do grupo</button>
          </li>
        </ul>
      )}
      {escolha === 'remover' && (
        <Confirmacao
          acao={removerParticipante}
          campos={{ grupoId, usuarioId }}
          titulo={`Remover ${apelido} do grupo?`}
          botao="Remover"
          enviando="Removendo"
          classeBotao="btn btn-red"
          aoFechar={fecharDialogo}
        >
          {sorteado ? (
            <p>Isso desfaz o sorteio. Você vai precisar sortear de novo, e todo mundo é avisado. A lista de desejos de {apelido} neste grupo é apagada.</p>
          ) : (
            <p>{apelido} sai do grupo e a lista de desejos neste grupo é apagada. A pessoa não volta pelo mesmo convite até você liberar. Se quiser, gere um código novo depois.</p>
          )}
        </Confirmacao>
      )}
      {escolha === 'passar' && (
        <Confirmacao
          acao={transferirOrganizacao}
          campos={{ grupoId, usuarioId }}
          titulo={`Passar a organização para ${apelido}?`}
          botao="Passar a organização"
          enviando="Passando"
          classeBotao="btn btn-green"
          aoFechar={fecharDialogo}
        >
          <p>{apelido} passa a organizar o grupo e você vira participante. Só {apelido} poderá desfazer isso.</p>
        </Confirmacao>
      )}
    </div>
  );
}

/** Confirmação em <dialog> modal: Escape e Cancelar fecham, e o foco volta ao botão ⋮. */
function Confirmacao<E extends Resultado>({
  acao,
  campos,
  titulo,
  botao,
  enviando,
  classeBotao,
  aoFechar,
  children,
}: {
  acao: (estado: E | null, dados: FormData) => Promise<E>;
  campos: Record<string, string>;
  titulo: string;
  botao: string;
  enviando: string;
  classeBotao: string;
  aoFechar: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [estado, executar] = useActionState<E | null, FormData>(acao, null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(() => {
    if (estado?.ok) ref.current?.close();
  }, [estado]);

  return (
    <dialog ref={ref} className="dialogo-confirmar" aria-labelledby={idTitulo} onClose={aoFechar}>
      <form action={executar} className="pilha">
        {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <h2 id={idTitulo} className="slab h3">{titulo}</h2>
        {children}
        <div aria-live="polite" role="status">
          {estado?.erro ? <p className="alerta">{estado.erro}</p> : null}
        </div>
        <div className="acoes">
          <button type="button" className="btn btn-outline" onClick={() => ref.current?.close()}>Cancelar</button>
          <BotaoEnviar className={classeBotao} enviando={enviando}>{botao}</BotaoEnviar>
        </div>
      </form>
    </dialog>
  );
}
