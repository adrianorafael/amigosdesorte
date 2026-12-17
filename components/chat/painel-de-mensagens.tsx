'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { abrirConversa, carregarCaixa, carregarNovaMensagem } from '@/actions/chat';
import { alvoValido, chaveDoAlvo, conversasComNovas, textoDeNovas, type Alvo, type ConversaDoChat, type GrupoDaNovaMensagem, type ItemDaCaixa } from '@/lib/chat';
import { Conversa } from './conversa';
import { EscolherConversa, ListaDeConversas } from './lista-de-conversas';
import { IconeBalao, IconeFechar, IconeNovaMensagem, IconeRecolher, IconeVoltar } from './icones-do-chat';
import { avisarNovas, EVENTO_ABRIR, useAtualizacao } from './sinais';
import { pedirConviteDeAvisos } from '@/components/avisos-no-navegador/aparelho';

const LARGO = '(min-width: 900px)';
const CHAVE = 'amigos-de-sorte:chat';
const EVENTO_ESTADO = 'amigos:chat-estado';

type Guardado = { aberto: boolean; alvo: Alvo | null };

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
    const o = JSON.parse(bruto) as { aberto?: unknown; alvo?: unknown };
    return { aberto: o.aberto === true, alvo: alvoValido(o.alvo) };
  } catch {
    return { aberto: false, alvo: null };
  }
}

/** Telas que já são o chat: nelas o painel some, para não haver duas conversas iguais. */
function telaDoChat(caminho: string): boolean {
  return caminho === '/mensagens' || caminho.startsWith('/mensagens/') || /^\/grupos\/[^/]+\/mensagens\/(com\/|para-quem-tirei|de-quem-me-tirou)/.test(caminho);
}

/**
 * Painel de mensagens no canto inferior direito, só para quem está logado (fica no layout da
 * área logada). No computador (a partir de 900 px), recolhido é uma barra com o contador; no
 * celular, um botão redondo flutuante, que abre o chat na tela toda com um X para fechar.
 * Aberto, mostra a lista, a conversa ou a nova mensagem, sem sair da página.
 * Lembra se estava aberto e qual conversa (localStorage). Busca de novo a cada 15 s só
 * aberto e com a aba visível. Esc recolhe e devolve o foco à barra.
 */
export function PainelDeMensagens({ novas }: { novas: number }) {
  const largo = useSyncExternalStore(assinarLargura, () => window.matchMedia(LARGO).matches, () => false);
  const montado = useSyncExternalStore(assinarLargura, () => true, () => false);
  const bruto = useSyncExternalStore(assinarGuardado, lerGuardado, () => '');
  const { aberto, alvo } = useMemo(() => interpretar(bruto), [bruto]);
  const caminho = usePathname();
  const visivel = montado && !telaDoChat(caminho);

  const [itens, setItens] = useState<ItemDaCaixa[] | null>(null);
  const [conversa, setConversa] = useState<ConversaDoChat | null>(null);
  const [grupos, setGrupos] = useState<GrupoDaNovaMensagem[] | null>(null);
  const [nova, setNova] = useState(false);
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
          guardar({ aberto: true, alvo: null });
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

  const abrir = useCallback(() => {
    guardar({ aberto: true, alvo });
    pedirConviteDeAvisos();
    requestAnimationFrame(() => corpo.current?.focus({ preventScroll: true }));
  }, [alvo]);

  // O balão do topo abre o painel (e o painel avisa que atendeu).
  useEffect(() => {
    if (!visivel) return;
    function pedido(e: Event) {
      e.preventDefault();
      abrir();
    }
    window.addEventListener(EVENTO_ABRIR, pedido);
    return () => window.removeEventListener(EVENTO_ABRIR, pedido);
  }, [visivel, abrir]);

  if (!visivel) return null;

  function alternar() {
    guardar({ aberto: !aberto, alvo });
    // Abrir o chat é um bom momento para o convite dos avisos no navegador.
    if (!aberto) pedirConviteDeAvisos();
  }
  function recolher() {
    guardar({ aberto: false, alvo });
    barra.current?.focus();
  }
  function abrirConversaNoPainel(a: Alvo) {
    setConversa(null);
    setAviso('');
    setNova(false);
    guardar({ aberto: true, alvo: a });
  }
  function voltarParaLista() {
    ultimaChave.current = chave;
    setConversa(null);
    guardar({ aberto: true, alvo: null });
    void atualizarLista();
  }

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
          <button type="button" className="chat-icone" aria-label="Nova mensagem" onClick={() => setNova(true)}>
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
              <button type="button" className="chat-icone" aria-label="Voltar para as conversas" onClick={() => setNova(false)}>
                <IconeVoltar />
              </button>
              <h3 className="chat-titulo">Nova mensagem</h3>
            </div>
            <div className="chat-rolagem">
              {grupos ? <EscolherConversa grupos={grupos} aoEscolher={abrirConversaNoPainel} nivel={3} /> : <p className="chat-carregando">Carregando os grupos</p>}
            </div>
          </div>
        )}
        {aberto && vista === 'conversa' && (
          conversa && chave && chaveDoAlvo(conversa.alvo) === chave ? (
            <Conversa key={chave} inicial={conversa} modo="painel" idDoCampo="chat-painel-texto" voltar={{ aoVoltar: voltarParaLista }} aoTrocar={abrirConversaNoPainel} focarAoAbrir />
          ) : (
            <p className="chat-carregando">Abrindo a conversa</p>
          )
        )}
      </div>
    </section>
  );
}
