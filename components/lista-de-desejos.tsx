'use client';
import { useActionState, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { apagarDesejo, reordenarDesejos } from '@/actions/conteudo';
import type { Desejo } from '@/lib/dados/membros';
import { BotaoDeIcone } from './botao-de-icone';
import { BotaoEnviar } from './botao-enviar';
import { FormDesejo, type AcaoDeDesejo } from './form-desejo';
import { IconeDescer, IconeLapis, IconeLixeira, IconeMais, IconeSubir } from './icones';
import { ItemDeDesejo } from './item-de-desejo';

const MAXIMO = 20;
const nada = () => () => {};
const reais = (c: number | null) => (c === null ? '' : (c / 100).toFixed(2).replace('.', ',').replace(',00', ''));
const NOVO = 'novo';
const editar = (id: number) => `editar-${id}`;
const excluir = (id: number) => `excluir-${id}`;
const idDaFolha = (chave: string) => `desejo-${chave}`;

/**
 * A lista da própria pessoa, editável. "+" e o lápis abrem a mesma folha (um <dialog> modal,
 * que sobe do rodapé no celular); a lixeira abre a confirmação. Ao fechar, o foco volta ao botão
 * que abriu. Sem JS, os botões são âncoras e a folha aparece no fim da página (:target).
 */
export type TextosDaLista = {
  titulo: string;
  vazia: string;
  primeiro: string;
  cheia: string;
  rotuloTitulo: string;
  excluido: string;
};

const TEXTOS_DA_PESSOA: TextosDaLista = {
  titulo: 'Seus desejos',
  vazia: 'Sua lista está vazia. Quem tirar você vai usar ela como dica.',
  primeiro: 'Adicionar o primeiro desejo',
  cheia: 'Sua lista chegou a 20 desejos, o máximo. Exclua algum para incluir outro.',
  rotuloTitulo: 'O que você quer ganhar',
  excluido: 'Ele sai da sua lista e quem tirar você não vê mais.',
};

/**
 * Sem `acoes`, é a lista da própria pessoa (actions/conteudo.ts). O Amigos Kids passa as
 * ações da lista da criança, o id dela em `campos` e os próprios textos (RN-64).
 */
export function ListaDeDesejos({
  grupoId,
  desejos,
  edita,
  acoes,
  campos = {},
  textos = TEXTOS_DA_PESSOA,
}: {
  grupoId: string;
  desejos: Desejo[];
  edita: boolean;
  acoes?: { salvar: AcaoDeDesejo; apagar: AcaoDeDesejo; reordenar: AcaoDeDesejo };
  campos?: Record<string, string>;
  textos?: TextosDaLista;
}) {
  const apagar = acoes?.apagar ?? apagarDesejo;
  const reordenar = acoes?.reordenar ?? reordenarDesejos;
  const hidratado = useSyncExternalStore(nada, () => true, () => false);
  const folhas = useRef(new Map<string, HTMLDialogElement>());
  const gatilho = useRef<HTMLElement | null>(null);
  const adicionar = useRef<HTMLElement | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const total = useRef(desejos.length);
  const [versoes, setVersoes] = useState<Record<string, number>>({});
  const [aviso, setAviso] = useState('');
  const cheia = desejos.length >= MAXIMO;
  const vazia = desejos.length === 0;

  /** Devolve o foco a quem abriu a folha; se ele saiu da tela, ao botão de adicionar. */
  const devolverFoco = useCallback(() => {
    requestAnimationFrame(() => {
      const volta = gatilho.current?.isConnected ? gatilho.current : (adicionar.current?.isConnected ? adicionar.current : titulo.current);
      volta?.focus();
    });
  }, []);

  // A lista cresceu ou encolheu: avisa. A folha que estava aberta pode ter saído junto com o item.
  useEffect(() => {
    const antes = total.current;
    total.current = desejos.length;
    if (desejos.length === antes) return;
    setAviso(desejos.length > antes ? 'Desejo adicionado.' : 'Desejo excluído.');
    devolverFoco();
  }, [desejos.length, devolverFoco]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(''), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  const registrar = useCallback((chave: string) => (el: HTMLDialogElement | null) => {
    if (el) folhas.current.set(chave, el);
    else folhas.current.delete(chave);
  }, []);

  function abrir(chave: string, origem: HTMLElement) {
    const el = folhas.current.get(chave);
    if (!el || el.open) return;
    gatilho.current = origem;
    el.showModal();
    el.querySelector<HTMLElement>('input[name="titulo"], [data-foco-inicial]')?.focus();
  }

  const fechar = useCallback((chave: string, mensagem?: string) => {
    folhas.current.get(chave)?.close();
    if (mensagem) setAviso(mensagem);
    devolverFoco();
  }, [devolverFoco]);

  /** Fechou (Salvar, Cancelar, Esc ou fundo): na próxima vez a folha abre limpa. */
  function aoFechar(chave: string) {
    setVersoes((v) => ({ ...v, [chave]: (v[chave] ?? 0) + 1 }));
  }

  function fecharSeFundo(e: React.MouseEvent<HTMLDialogElement>) {
    const el = e.currentTarget;
    if (e.target !== el) return;
    const r = el.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) el.close();
  }

  /** Antes de hidratar, uma âncora para a folha; depois, um botão que abre o modal. */
  function botao(chave: string, className: string, conteudo: React.ReactNode, rotulo?: string, ehAdicionar = false) {
    const ref = ehAdicionar ? (el: HTMLElement | null) => { adicionar.current = el; } : undefined;
    if (!hidratado) return <a href={`#${idDaFolha(chave)}`} className={className} aria-label={rotulo} ref={ref}>{conteudo}</a>;
    return (
      <button type="button" className={className} aria-label={rotulo} aria-haspopup="dialog" ref={ref}
        onClick={(e) => abrir(chave, e.currentTarget)}>
        {conteudo}
      </button>
    );
  }

  function folha(chave: string, tituloDaFolha: string, conteudo: React.ReactNode, classe = '') {
    const id = idDaFolha(chave);
    return (
      <dialog key={chave} id={id} className={`ld-folha ${classe}`} ref={registrar(chave)} aria-labelledby={`${id}-t`}
        onClose={() => aoFechar(chave)} onClick={fecharSeFundo}>
        <h2 className="slab h3" id={`${id}-t`}>{tituloDaFolha}</h2>
        <div key={versoes[chave] ?? 0}>{conteudo}</div>
      </dialog>
    );
  }

  // As folhas ficam fora da lista, em ordem fixa: mudar a ordem dos itens não as move no DOM.
  const porId = [...desejos].sort((a, b) => a.id - b.id);

  return (
    <section aria-labelledby="t-lista" className="ld">
      <div className="ld-topo">
        <h2 className="slab h3" id="t-lista" ref={titulo} tabIndex={-1}>{textos.titulo}</h2>
        <span className="ld-contador">{desejos.length} de {MAXIMO}</span>
        {edita && !cheia && !vazia && botao(NOVO, 'ld-mais', <IconeMais />, 'Adicionar desejo', true)}
      </div>
      <p className="ld-aviso" role="status" aria-live="polite">{aviso}</p>

      {vazia ? (
        <div className="ld-vazia">
          <p>{textos.vazia}</p>
          {edita && botao(NOVO, 'btn btn-green', textos.primeiro, undefined, true)}
        </div>
      ) : (
        <ul className="ld-lista">
          {desejos.map((d) => (
            <li key={d.id}>
              <ItemDeDesejo d={d}>
                {edita ? (
                  <>
                    {botao(editar(d.id), 'ld-icone', <IconeLapis />, `Editar ${d.titulo}`)}
                    {botao(excluir(d.id), 'ld-icone ld-lixeira', <IconeLixeira />, `Excluir ${d.titulo}`)}
                  </>
                ) : null}
              </ItemDeDesejo>
            </li>
          ))}
        </ul>
      )}

      {cheia && edita && <p className="hint ld-dica">{textos.cheia}</p>}
      {!edita && <p className="hint ld-dica">Este grupo já foi encerrado. A lista fica só para leitura.</p>}

      {edita && (
        <div className="ld-folhas">
          {!cheia && folha(NOVO, 'Novo desejo',
            <FormDesejo grupoId={grupoId} salvar={acoes?.salvar} campos={campos} rotuloTitulo={textos.rotuloTitulo}
              aoSalvar={() => fechar(NOVO)} aoCancelar={() => fechar(NOVO)} />)}
          {porId.map((d) => {
            const i = desejos.findIndex((x) => x.id === d.id);
            return [
              folha(editar(d.id), 'Editar desejo',
                <>
                  <FormDesejo grupoId={grupoId} salvar={acoes?.salvar} campos={campos} rotuloTitulo={textos.rotuloTitulo}
                    desejo={{ id: d.id, titulo: d.titulo, observacao: d.observacao ?? '', preco: reais(d.precoCentavos), link: d.link ?? '' }}
                    aoSalvar={() => fechar(editar(d.id), 'Desejo salvo.')} aoCancelar={() => fechar(editar(d.id))} />
                  {desejos.length > 1 && (
                    <div className="ld-ordem">
                      <span className="hint">Posição na lista: {i + 1} de {desejos.length}</span>
                      <div>
                        {i > 0 && <BotaoDeIcone acao={reordenar} campos={{ ...campos, grupoId, id: String(d.id), direcao: 'cima' }} rotulo="Subir na lista" icone={<IconeSubir />} />}
                        {i < desejos.length - 1 && <BotaoDeIcone acao={reordenar} campos={{ ...campos, grupoId, id: String(d.id), direcao: 'baixo' }} rotulo="Descer na lista" icone={<IconeDescer />} />}
                      </div>
                    </div>
                  )}
                </>),
              folha(excluir(d.id), `Excluir “${d.titulo}”?`,
                <ConfirmarExclusao grupoId={grupoId} id={d.id} acao={apagar} campos={campos} texto={textos.excluido} aoExcluir={() => fechar(excluir(d.id))} aoCancelar={() => fechar(excluir(d.id))} />,
                'ld-confirmar'),
            ];
          })}
        </div>
      )}
    </section>
  );
}

/** A confirmação da lixeira. Usa a mesma ação de antes; o foco começa em Cancelar. */
function ConfirmarExclusao({ grupoId, id, acao, campos, texto, aoExcluir, aoCancelar }: {
  grupoId: string; id: number; acao: AcaoDeDesejo; campos: Record<string, string>; texto: string; aoExcluir: () => void; aoCancelar: () => void;
}) {
  const [estado, executar] = useActionState(acao, null);
  const ultimo = useRef(estado);
  useEffect(() => {
    if (estado === ultimo.current) return;
    ultimo.current = estado;
    if (estado?.ok) aoExcluir();
  }, [estado, aoExcluir]);
  return (
    <form action={executar} className="pilha">
      <input type="hidden" name="grupoId" value={grupoId} />
      <input type="hidden" name="id" value={id} />
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <p>{texto}</p>
      <div role="status" aria-live="polite">{estado && !estado.ok ? <p className="alerta">{estado.erro}</p> : null}</div>
      <div className="ld-botoes">
        <button type="button" className="btn btn-outline" onClick={aoCancelar} data-foco-inicial>Cancelar</button>
        <BotaoEnviar className="btn btn-red" enviando="Excluindo">Excluir</BotaoEnviar>
      </div>
    </form>
  );
}
