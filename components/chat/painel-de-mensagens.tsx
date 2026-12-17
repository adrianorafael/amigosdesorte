'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { abrirConversa, carregarCaixa, carregarNovaMensagem } from '@/actions/chat';
import { alvoValido, chaveDoAlvo, conversasComNovas, grupoValido, textoDeNovas, type Alvo, type ConversaDoChat, type GrupoDaNovaMensagem, type Intencao, type ItemDaCaixa } from '@/lib/chat';
import { Conversa } from './conversa';
import { EscolherConversa, ListaDeConversas } from './lista-de-conversas';
import { IconeBalao, IconeFechar, IconeNovaMensagem, IconeRecolher, IconeVoltar } from './icones-do-chat';
import { avisarNovas, EVENTO_ABRIR, tomarIntencaoDoCookie, useAtualizacao } from './sinais';
import { pedirConviteDeAvisos } from '@/components/avisos-no-navegador/aparelho';

const LARGO = '(min-width: 900px)';
const CHAVE = 'amigos-de-sorte:chat';
const EVENTO_ESTADO = 'amigos:chat-estado';

/** O estado da janela: aberta ou não, e o que mostra (conversa, nova mensagem de um grupo ou de todos, ou a lista). */
type Guardado = { aberto: boolean; alvo: Alvo | null; nova: boolean; grupo: string | null };

function assinarLargura(avisar: () => void) {
  const m = window.matchMedia(LARGO);
  m.addEventListener('change', avisar);
  return () => m.removeEventListener('change', avisar);
}
function assinarGuardado(avisar: () => void) {
  window.addEventListener('storage', avisar);
  window.addEventListener(EVENTO_ESTADO, avisar);
  return () => {
    window.removeEventListener('storage', avisar);
    window.removeEventListener(EVENTO_ESTADO, avisar);
  };
}
function lerGuardado(): string {
  try {
    return localStorage.getItem(CHAVE) ?? '';
  } catch {
    return '';
  }
}
function guardar(g: Guardado) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(g));
  } catch {
    // Sem localStorage (modo privado): o painel só não lembra o estado.
  }
  window.dispatchEvent(new Event(EVENTO_ESTADO));
}
function interpretar(bruto: string): Guardado {
  try {
    const o = JSON.parse(bruto) as { aberto?: unknown; alvo?: unknown; nova?: unknown; grupo?: unknown };
    return { aberto: o.aberto === true, alvo: alvoValido(o.alvo), nova: o.nova === true, grupo: grupoValido(o.grupo) ? o.grupo : null };
  } catch {
    return { aberto: false, alvo: null, nova: false, grupo: null };
  }
}

/** O estado guardado depois de atender uma intenção (sem intenção, só abre onde estava). */
function estadoDa(intencao: Intencao | null, atual: Guardado): Guardado {
  if (!intencao) return { ...atual, aberto: true };
  if (intencao.tipo === 'lista') return { aberto: true, alvo: null, nova: false, grupo: null };
  if (intencao.tipo === 'nova') return { aberto: true, alvo: null, nova: true, grupo: intencao.grupoId };
  return { aberto: true, alvo: intencao, nova: false, grupo: null };
}

/**
 * A janela do chat, só para quem está logado (fica no layout da área logada). O chat não tem
 * tela própria: lista de conversas, nova mensagem (de todos os grupos ou de um só), conversa
 * com nome, conversas anônimas, bloquear, silenciar e denunciar acontecem aqui, sem sair da
 * página. No computador (a partir de 900 px), recolhida é uma barra com o contador no canto;
 * no celular, um botão redondo flutuante, que abre o chat na tela toda com um X para fechar.
 *
 * Abre pelo balão do topo, pelo botão do canto, por qualquer link para um endereço do chat
 * (`pedirJanelaDoChat`) e pelos endereços antigos das telas de mensagens, que redirecionam
 * e deixam a intenção num cookie de um minuto (lib/abrir-chat.ts). Lembra se estava aberta
 * e o que mostrava (localStorage). Busca de novo a cada 15 s só aberta e com a aba visível.
 * Esc recolhe e devolve o foco à barra. No celular, cada página começa com a janela recolhida.
 */
export function PainelDeMensagens({ novas }: { novas: number }) {
  const largo = useSyncExternalStore(assinarLargura, () => window.matchMedia(LARGO).matches, () => false);
  const montado = useSyncExternalStore(assinarLargura, () => true, () => false);
  const bruto = useSyncExternalStore(assinarGuardado, lerGuardado, () => '');
  const guardado = useMemo(() => interpretar(bruto), [bruto]);
  const { aberto, alvo, nova, grupo } = guardado;
  const caminho = usePathname();
  const visivel = montado;

  const [itens, setItens] = useState<ItemDaCaixa[] | null>(null);
  const [conversa, setConversa] = useState<ConversaDoChat | null>(null);
  const [grupos, setGrupos] = useState<GrupoDaNovaMensagem[] | null>(null);
  const [aviso, setAviso] = useState('');
  const [contagem, setContagem] = useState<number | null>(null);
  const [doServidor, setDoServidor] = useState(novas);
  if (doServidor !== novas) {
    setDoServidor(novas);
    setContagem(null);
  }
  const n = contagem ?? novas;

  const barra = useRef<HTMLButtonElement>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const ultimaChave = useRef<string | null>(null);
  const vista = alvo ? 'conversa' : nova ? 'nova' : 'lista';
  const chave = alvo ? chaveDoAlvo(alvo) : null;

  const aplicarLista = useCallback((dados: ItemDaCaixa[]) => {
    setItens(dados);
    const total = conversasComNovas(dados);
    setContagem(total);
    avisarNovas(total);
  }, []);
  const atualizarLista = useCallback(async () => {
    try {
      const r = await carregarCaixa();
      if (r.ok) aplicarLista(r.dados);
    } catch {
      // Sem rede: a próxima busca tenta de novo.
    }
  }, [aplicarLista]);

  // Lista: carrega ao abrir e de novo a cada 15 s (a conversa aberta busca por conta própria).
  useEffect(() => {
    if (!visivel || !aberto || vista !== 'lista') return;
    let valendo = true;
    carregarCaixa()
      .then((r) => {
        if (valendo && r.ok) aplicarLista(r.dados);
      })
      .catch(() => {});
    return () => {
      valendo = false;
    };
  }, [visivel, aberto, vista, aplicarLista]);
  useAtualizacao(atualizarLista, visivel && aberto && vista === 'lista');

  // Conversa: carrega quando muda o alvo.
  useEffect(() => {
    if (!visivel || !aberto || !alvo) return;
    let valendo = true;
    abrirConversa(alvo)
      .then((r) => {
        if (!valendo) return;
        if (r.ok) setConversa(r.dados);
        else {
          setAviso(r.erro);
          guardar({ aberto: true, alvo: null, nova: false, grupo: null });
        }
      })
      .catch(() => {
        if (valendo) setAviso('Não deu para abrir a conversa agora.');
      });
    return () => {
      valendo = false;
    };
    // `chave` resume o alvo: o objeto muda a cada leitura do localStorage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visivel, aberto, chave]);

  // Nova mensagem: carrega as opções quando abre.
  useEffect(() => {
    if (!visivel || !aberto || vista !== 'nova') return;
    let valendo = true;
    carregarNovaMensagem()
      .then((r) => {
        if (valendo && r.ok) setGrupos(r.dados);
      })
      .catch(() => {});
    return () => {
      valendo = false;
    };
  }, [visivel, aberto, vista]);

  // Ao voltar para a lista, o foco volta para a conversa de onde a pessoa saiu.
  useEffect(() => {
    if (vista !== 'lista' || !itens || !ultimaChave.current) return;
    const el = corpo.current?.querySelector<HTMLElement>(`[data-chave="${CSS.escape(ultimaChave.current)}"]`);
    ultimaChave.current = null;
    el?.focus();
  }, [vista, itens]);

  /** Abre a janela no que a intenção pede. Lê o estado guardado na hora, para servir a eventos e efeitos. */
  const abrir = useCallback((intencao: Intencao | null) => {
    guardar(estadoDa(intencao, interpretar(lerGuardado())));
    pedirConviteDeAvisos();
    // A conversa põe o foco no campo dela; nas outras vistas, o foco vai para o corpo.
    if (!intencao || intencao.tipo === 'lista' || intencao.tipo === 'nova') {
      requestAnimationFrame(() => corpo.current?.focus({ preventScroll: true }));
    }
  }, []);

  // Balão do topo e links para endereços do chat pedem a janela (e ela avisa que atendeu).
  useEffect(() => {
    if (!visivel) return;
    function pedido(e: Event) {
      e.preventDefault();
      abrir((e as CustomEvent<Intencao | null>).detail ?? null);
    }
    window.addEventListener(EVENTO_ABRIR, pedido);
    return () => window.removeEventListener(EVENTO_ABRIR, pedido);
  }, [visivel, abrir]);

  // A cada página: um endereço antigo do chat pode ter deixado a intenção no cookie. Sem
  // ela, no celular, a janela começa recolhida (ela ocupa a tela toda e cobriria a página
  // nova, inclusive depois de um link de dentro dela); o toque no botão volta onde estava.
  useEffect(() => {
    if (!visivel) return;
    const intencao = tomarIntencaoDoCookie();
    if (intencao) {
      abrir(intencao);
      return;
    }
    const atual = interpretar(lerGuardado());
    if (atual.aberto && !window.matchMedia(LARGO).matches) guardar({ ...atual, aberto: false });
  }, [visivel, caminho, abrir]);

  if (!visivel) return null;

  function alternar() {
    guardar({ ...guardado, aberto: !aberto });
    // Abrir o chat é um bom momento para o convite dos avisos no navegador.
    if (!aberto) pedirConviteDeAvisos();
  }
  function recolher() {
    guardar({ ...guardado, aberto: false });
    barra.current?.focus();
  }
  function abrirConversaNoPainel(a: Alvo) {
    setConversa(null);
    setAviso('');
    guardar({ aberto: true, alvo: a, nova: false, grupo: null });
  }
  function abrirNova(grupoId: string | null) {
    setAviso('');
    guardar({ aberto: true, alvo: null, nova: true, grupo: grupoId });
  }
  function voltarParaLista() {
    ultimaChave.current = chave;
    setConversa(null);
    guardar({ aberto: true, alvo: null, nova: false, grupo: null });
    void atualizarLista();
  }
  const doGrupo = grupo && grupos ? grupos.filter((g) => g.grupoId === grupo) : [];
  const gruposDaNova = doGrupo.length > 0 ? doGrupo : grupos;

  return (
    <section
      className={`chat-painel${aberto ? ' aberto' : ''}${largo ? '' : ' no-celular'}`}
      aria-labelledby="chat-painel-titulo"
      style={{ viewTransitionName: 'chat-painel' }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && aberto && !e.defaultPrevented && !(e.target as Element).closest('dialog')) {
          e.preventDefault();
          recolher();
        }
      }}
    >
      <div className="chat-painel-barra">
        <h2 className="chat-painel-h">
          <button ref={barra} type="button" className="chat-painel-alternar" aria-expanded={aberto} aria-controls="chat-painel-corpo" onClick={alternar}>
            <IconeBalao />
            <span id="chat-painel-titulo">Mensagens</span>
            {n > 0 && <span className="n" aria-hidden="true">{n > 9 ? '9+' : n}</span>}
            {n > 0 && <span className="sr-only">, {textoDeNovas(n)}</span>}
            <IconeRecolher className="seta" />
          </button>
        </h2>
        {aberto && vista === 'lista' && (
          <button type="button" className="chat-icone" aria-label="Nova mensagem" onClick={() => abrirNova(null)}>
            <IconeNovaMensagem />
          </button>
        )}
        {aberto && !largo && (
          <button type="button" className="chat-icone chat-fechar" aria-label="Fechar as mensagens" onClick={recolher}>
            <IconeFechar />
          </button>
        )}
      </div>
      <div id="chat-painel-corpo" className="chat-painel-corpo" ref={corpo} tabIndex={-1} inert={!aberto}>
        {aberto && vista === 'lista' && (
          <>
            {aviso && <p className="chat-status" role="status">{aviso}</p>}
            {itens ? <ListaDeConversas itens={itens} aoAbrir={(a, c) => { ultimaChave.current = c; abrirConversaNoPainel(a); }} /> : <p className="chat-carregando">Carregando as conversas</p>}
          </>
        )}
        {aberto && vista === 'nova' && (
          <div className="chat-nova">
            <div className="chat-topo">
              <button type="button" className="chat-icone" aria-label="Voltar para as conversas" onClick={voltarParaLista}>
                <IconeVoltar />
              </button>
              <h3 className="chat-titulo">Nova mensagem</h3>
            </div>
            <div className="chat-rolagem">
              {gruposDaNova ? (
                <>
                  <EscolherConversa grupos={gruposDaNova} aoEscolher={abrirConversaNoPainel} />
                  {doGrupo.length > 0 && grupos && grupos.length > 1 && (
                    <button type="button" className="btn btn-outline btn-small chat-trocar" onClick={() => abrirNova(null)}>Ver todos os grupos</button>
                  )}
                </>
              ) : (
                <p className="chat-carregando">Carregando os grupos</p>
              )}
            </div>
          </div>
        )}
        {aberto && vista === 'conversa' && (
          conversa && chave && chaveDoAlvo(conversa.alvo) === chave ? (
            <Conversa key={chave} inicial={conversa} idDoCampo="chat-painel-texto" aoVoltar={voltarParaLista} aoTrocar={abrirConversaNoPainel} focarAoAbrir />
          ) : (
            <p className="chat-carregando">Abrindo a conversa</p>
          )
        )}
      </div>
    </section>
  );
}
