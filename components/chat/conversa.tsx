'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { SeletorDeEmoji } from '@/components/seletor-de-emoji';
import { MenuDeOpcoes, type ItemDoMenu, type Resultado as ResultadoDoMenu } from '@/components/menu-de-opcoes';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeBandeira } from '@/components/icones';
import Link from '@/components/link';
import { abrirConversa } from '@/actions/chat';
import { enviarMensagemPrivada, bloquearNasMensagens, desbloquearNasMensagens } from '@/actions/mensagens-privadas';
import { enviarMensagemAnonima, silenciarConversa } from '@/actions/mensagens';
import { denunciarMensagem, denunciarMensagemPrivada } from '@/actions/denuncias';
import { horaDaMensagem, rotaDoAlvo, type Alvo, type ConversaDoChat, type MensagemDoChat } from '@/lib/chat';
import { IconeEnviar, IconeVoltar } from './icones-do-chat';
import { useAtualizacao } from './sinais';
import { SeloDaConversa } from './selo-da-conversa';

const ERRO = 'Não deu para concluir agora. Tente de novo em instantes.';


/** Os campos que as ações de sempre esperam para esta conversa. */
function camposDe(alvo: Alvo): Record<string, string> {
  return alvo.tipo === 'privada' ? { grupoId: alvo.grupoId, para: alvo.membroId } : { grupoId: alvo.grupoId, lado: alvo.lado };
}

function campos(alvo: Alvo, extra: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set('grupoId', alvo.grupoId);
  if (alvo.tipo === 'privada') fd.set('para', alvo.membroId);
  else fd.set('lado', alvo.lado);
  for (const [k, v] of Object.entries(extra)) fd.set(k, v);
  return fd;
}

/**
 * Uma conversa no formato de chat: topo com voltar, nome e o menu ⋮ (bloquear, desbloquear,
 * silenciar, com confirmação), balões com bandeira de denúncia nos recebidos, balões (os seus à direita, os da outra pessoa à esquerda) e o campo fixo no
 * rodapé. Serve à tela do celular e ao painel do computador. Envia pelas ações de sempre e
 * busca de novo a cada 15 s com a aba visível; mensagem nova da outra pessoa é anunciada
 * para leitor de tela. Na conversa anônima, nada aqui sabe quem é o outro lado.
 */
export function Conversa({
  inicial,
  modo,
  idDoCampo,
  voltar,
  aoTrocar,
  focarAoAbrir = false,
}: {
  inicial: ConversaDoChat;
  modo: 'tela' | 'painel';
  idDoCampo: string;
  voltar: { href: string } | { aoVoltar: () => void };
  /** No painel, abre outra conversa sem sair dele. Sem isto, vira link para a tela da conversa. */
  aoTrocar?: (alvo: Alvo) => void;
  focarAoAbrir?: boolean;
}) {
  const [base, setBase] = useState(inicial);
  const [conversa, setConversa] = useState(inicial);
  if (base !== inicial) {
    setBase(inicial);
    setConversa(inicial);
  }
  const [pendente, setPendente] = useState<MensagemDoChat | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [anuncio, setAnuncio] = useState('');

  const atual = useRef(conversa);
  useEffect(() => {
    atual.current = conversa;
  }, [conversa]);
  const rolagem = useRef<HTMLDivElement>(null);
  const pertoDoFim = useRef(true);
  const campo = useRef<HTMLInputElement>(null);
  const idTitulo = useId();
  const { alvo } = conversa;
  const Titulo = modo === 'tela' ? 'h1' : 'h3';

  async function recarregar() {
    try {
      const r = await abrirConversa(alvo);
      if (!r.ok) return;
      const vistos = new Set(atual.current.mensagens.map((m) => m.id));
      const ultima = r.dados.mensagens.filter((m) => !m.minha && !vistos.has(m.id)).at(-1);
      if (ultima) setAnuncio(`Nova mensagem de ${r.dados.nomeDoOutro}: ${ultima.texto}`);
      atual.current = r.dados;
      setConversa(r.dados);
    } catch {
      // Sem rede: a próxima busca tenta de novo.
    }
  }
  useAtualizacao(recarregar, true);

  // Depois de bloquear, desbloquear ou silenciar, a conversa é lida de novo.
  const [versao, setVersao] = useState(0);
  useEffect(() => {
    if (versao === 0) return;
    abrirConversa(alvo)
      .then((r) => {
        if (r.ok) setConversa(r.dados);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao]);
  /** A ação de sempre; quando dá certo, pede a releitura da conversa. */
  function eDepoisRecarrega<T extends { ok?: boolean }>(acao: (estado: null, dados: FormData) => Promise<T>) {
    return async (_: ResultadoDoMenu, dados: FormData): Promise<ResultadoDoMenu> => {
      const r = await acao(null, dados);
      if (r.ok) setVersao((v) => v + 1);
      return r as ResultadoDoMenu;
    };
  }

  const mensagens = pendente ? [...conversa.mensagens, pendente] : conversa.mensagens;

  useLayoutEffect(() => {
    const el = rolagem.current;
    if (el && pertoDoFim.current) el.scrollTop = el.scrollHeight;
  }, [mensagens.length]);

  useEffect(() => {
    if (focarAoAbrir) campo.current?.focus({ preventScroll: true });
  }, [focarAoAbrir]);

  function aoRolar() {
    const el = rolagem.current;
    if (el) pertoDoFim.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = campo.current;
    const texto = (input?.value ?? '').trim();
    if (!texto || enviando) {
      if (!texto) setErro('Escreva a mensagem antes de enviar.');
      return;
    }
    setErro('');
    setEnviando(true);
    pertoDoFim.current = true;
    setPendente({ id: -1, texto, quando: new Date().toISOString(), minha: true });
    if (input) input.value = '';
    try {
      const fd = campos(alvo, { texto });
      const r = alvo.tipo === 'privada' ? await enviarMensagemPrivada(null, fd) : await enviarMensagemAnonima(null, fd);
      if (r.ok) await recarregar();
      else {
        setErro(r.erro);
        if (input) input.value = texto;
      }
    } catch {
      setErro(ERRO);
      if (input) input.value = texto;
    } finally {
      setPendente(null);
      setEnviando(false);
      input?.focus({ preventScroll: true });
    }
  }

  const { acoes } = conversa;
  const nome = conversa.titulo;
  const itensDoMenu: ItemDoMenu[] = [];
  if (acoes.bloquear) {
    itensDoMenu.push({
      rotulo: `Bloquear ${nome}`,
      perigo: true,
      confirmar: {
        acao: eDepoisRecarrega(bloquearNasMensagens),
        campos: camposDe(alvo),
        titulo: `Bloquear ${nome}?`,
        texto: <p>{nome} não consegue mais te mandar mensagem com nome neste grupo. A pessoa não fica sabendo do bloqueio. Dá para desbloquear depois.</p>,
        botao: 'Bloquear',
        enviando: 'Bloqueando',
      },
    });
  }
  if (acoes.desbloquear) {
    itensDoMenu.push({
      rotulo: `Desbloquear ${nome}`,
      confirmar: {
        acao: eDepoisRecarrega(desbloquearNasMensagens),
        campos: camposDe(alvo),
        titulo: `Desbloquear ${nome}?`,
        texto: <p>Vocês dois voltam a poder mandar mensagem com nome neste grupo.</p>,
        botao: 'Desbloquear',
        enviando: 'Desbloqueando',
        classeBotao: 'btn btn-green',
      },
    });
  }
  if (acoes.silenciar) {
    itensDoMenu.push({
      rotulo: 'Silenciar esta conversa',
      perigo: true,
      confirmar: {
        acao: eDepoisRecarrega(silenciarConversa),
        campos: { grupoId: alvo.grupoId },
        titulo: 'Silenciar esta conversa?',
        texto: <p>Seu amigo secreto não consegue mais te mandar mensagens neste sorteio. Não dá para desfazer.</p>,
        botao: 'Silenciar',
        enviando: 'Silenciando',
      },
    });
  }

  const linkDeTroca = (a: Alvo, texto: string) =>
    aoTrocar ? (
      <button type="button" className="btn btn-outline btn-small chat-trocar" onClick={() => aoTrocar(a)}>{texto}</button>
    ) : (
      <Link className="btn btn-outline btn-small chat-trocar" href={rotaDoAlvo(a)}>{texto}</Link>
    );

  return (
    <div className={`chat-conversa chat-modo-${modo}`} {...(modo === 'painel' ? { role: 'group', 'aria-labelledby': idTitulo } : {})}>
      <div className="chat-topo">
        {'href' in voltar ? (
          <Link className="chat-icone" href={voltar.href} transitionTypes={['nav-back']} aria-label="Voltar para as conversas" title="Voltar para as conversas">
            <IconeVoltar />
          </Link>
        ) : (
          <button type="button" className="chat-icone" onClick={voltar.aoVoltar} aria-label="Voltar para as conversas" title="Voltar para as conversas">
            <IconeVoltar />
          </button>
        )}
        <SeloDaConversa titulo={nome} anonima={conversa.anonima} pessoa={conversa.pessoa} />
        <div className="chat-quem">
          <Titulo className="chat-titulo" id={idTitulo}>{nome}</Titulo>
          <span className="chat-sub">{conversa.anonima ? 'Anônimo · ' : ''}{conversa.grupoNome}</span>
        </div>
        {itensDoMenu.length > 0 && (
          <div className="chat-menu" onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}>
            <MenuDeOpcoes rotulo={`Opções da conversa com ${nome}`} itens={itensDoMenu} />
          </div>
        )}
      </div>

      <div className="chat-rolagem" ref={rolagem} onScroll={aoRolar}>
        <div className="chat-intro">
          <p>{conversa.explicacao}</p>
          {conversa.alerta && (
            <div className="alerta">
              <p>{conversa.alerta.texto}</p>
              {conversa.alerta.link && (conversa.alerta.link.alvo
                ? linkDeTroca(conversa.alerta.link.alvo, conversa.alerta.link.texto)
                : <Link className="btn btn-outline btn-small chat-trocar" href={conversa.alerta.link.href}>{conversa.alerta.link.texto}</Link>)}
            </div>
          )}
          {conversa.trocar && linkDeTroca(conversa.trocar.alvo, conversa.trocar.texto)}
          {conversa.lembrete && <p className="chat-lembrete">{conversa.lembrete}</p>}
        </div>
        {mensagens.length === 0 ? (
          <p className="chat-vazio">Nenhuma mensagem ainda. {conversa.anonima ? 'Pergunte o tamanho, a cor, o que a pessoa já tem.' : 'Combine o que quiser, só vocês dois leem.'}</p>
        ) : (
          <ol className="chat-msgs" aria-label={`Mensagens com ${nome}`}>
            {mensagens.map((m) => (
              <li key={m.id} className={`chat-linha-msg ${m.minha ? 'me' : 'them'}`}>
                <div className={`msg ${m.minha ? 'me' : 'them'}${m.id < 0 ? ' pendente' : ''}`}>
                  <span className="chat-texto">{m.texto}</span>
                  <small>
                    {m.minha ? 'Você' : conversa.nomeDoOutro} · {m.id < 0 ? 'enviando' : <time dateTime={m.quando} suppressHydrationWarning>{horaDaMensagem(m.quando)}</time>}
                  </small>
                </div>
                {!m.minha && acoes.denunciar && (
                  <BotaoDeIcone
                    rotulo={`Denunciar a mensagem de ${conversa.nomeDoOutro}`}
                    icone={<IconeBandeira />}
                    perigo
                    acao={conversa.anonima ? denunciarMensagem : denunciarMensagemPrivada}
                    campos={{ grupoId: alvo.grupoId, id: String(m.id) }}
                    confirmar={{
                      titulo: 'Denunciar mensagem',
                      texto: <p>{conversa.anonima
                        ? 'O texto desta mensagem vai para a equipe do site. Ninguém fica sabendo quem escreveu, nem você.'
                        : 'O texto desta mensagem vai para a equipe do site, sem o nome de quem escreveu nem o seu.'}</p>,
                      botao: 'Denunciar mensagem',
                      enviando: 'Enviando',
                    }}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <p className="sr-only" aria-live="polite">{anuncio}</p>

      <div className="chat-rodape">
        {conversa.aviso && <p className="chat-aviso">{conversa.aviso}</p>}
        {conversa.podeEscrever && (
          <form className="chat-escrever" onSubmit={enviar} noValidate>
            <label className="sr-only" htmlFor={idDoCampo}>{conversa.placeholder}</label>
            <SeletorDeEmoji alvo={campo} />
            <input
              ref={campo}
              id={idDoCampo}
              name="texto"
              className="input"
              placeholder={conversa.placeholder}
              maxLength={500}
              autoComplete="off"
              enterKeyHint="send"
            />
            <button type="submit" className="chat-enviar" aria-label={enviando ? 'Enviando' : 'Enviar mensagem'} title="Enviar mensagem" disabled={enviando}>
              <IconeEnviar />
            </button>
          </form>
        )}
        <p className="erro" aria-live="polite">{erro}</p>
      </div>
    </div>
  );
}
