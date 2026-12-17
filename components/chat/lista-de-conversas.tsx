'use client';
import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { carregarCaixa } from '@/actions/chat';
import { conversasComNovas, horaCurta, rotaDoAlvo, type Alvo, type GrupoDaNovaMensagem, type ItemDaCaixa } from '@/lib/chat';
import { avisarNovas, useAtualizacao } from './sinais';

function Avatar({ titulo, anonima }: { titulo: string; anonima: boolean }) {
  return (
    <span className={`chat-avatar${anonima ? ' anonimo' : ''}`} aria-hidden="true">
      {anonima && (titulo === 'Seu amigo secreto' || titulo === 'Quem você tirou') ? '?' : titulo.slice(0, 1).toUpperCase()}
    </span>
  );
}

/**
 * As conversas, da mais recente para a mais antiga: nome (ou "Seu amigo secreto"), grupo,
 * prévia, hora e quantas mensagens novas. Com `aoAbrir` (painel), cada linha é um botão;
 * sem, é um link para a tela da conversa.
 */
export function ListaDeConversas({ itens, aoAbrir }: { itens: ItemDaCaixa[]; aoAbrir?: (alvo: Alvo, chave: string) => void }) {
  if (itens.length === 0) {
    return <p className="chat-vazio">Nenhuma conversa ainda. Use o lápis para escrever para alguém dos seus grupos.</p>;
  }
  return (
    <ul className="chat-lista">
      {itens.map((c) => {
        const miolo = (
          <>
            <Avatar titulo={c.titulo} anonima={c.anonima} />
            <span className="chat-linha-meio">
              <span className="chat-linha-topo">
                <span className="chat-linha-nome">{c.titulo}</span>
                {c.anonima && <span className="chat-pilula">Anônimo</span>}
              </span>
              <span className="chat-linha-grupo">{c.grupoNome}</span>
              <span className={`chat-linha-previa${c.novas > 0 ? ' nova' : ''}`}>
                {c.previa ? (c.minha ? `Você: ${c.previa}` : c.previa) : 'Nenhuma mensagem ainda'}
              </span>
            </span>
            <span className="chat-linha-lado">
              {c.quando && <time dateTime={c.quando} suppressHydrationWarning>{horaCurta(c.quando)}</time>}
              {c.novas > 0 && (
                <>
                  <span className="n" aria-hidden="true">{c.novas > 9 ? '9+' : c.novas}</span>
                  <span className="sr-only">, {c.novas === 1 ? '1 mensagem nova' : `${c.novas} mensagens novas`}</span>
                </>
              )}
            </span>
          </>
        );
        return (
          <li key={c.chave}>
            {aoAbrir ? (
              <button type="button" className="chat-linha" data-chave={c.chave} onClick={() => aoAbrir(c.alvo, c.chave)}>{miolo}</button>
            ) : (
              <Link className="chat-linha" href={rotaDoAlvo(c.alvo)}>{miolo}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A caixa de mensagens da tela do celular, com a busca leve enquanto está aberta. */
export function CaixaDeMensagens({ inicial }: { inicial: ItemDaCaixa[] }) {
  const [itens, setItens] = useState(inicial);
  useEffect(() => {
    avisarNovas(conversasComNovas(itens));
  }, [itens]);
  useAtualizacao(async () => {
    try {
      const r = await carregarCaixa();
      if (r.ok) setItens(r.dados);
    } catch {
      // Sem rede: a próxima busca tenta de novo.
    }
  }, true);
  return <ListaDeConversas itens={itens} />;
}

/**
 * Nova mensagem: os grupos da pessoa, cada um com as conversas anônimas (se há sorteio) e
 * as outras pessoas. Com `aoEscolher` (painel), cada opção é um botão; sem, um link.
 */
export function EscolherConversa({ grupos, aoEscolher, nivel = 2 }: { grupos: GrupoDaNovaMensagem[]; aoEscolher?: (alvo: Alvo) => void; nivel?: 2 | 3 }) {
  if (grupos.length === 0) return <p className="chat-vazio">Você ainda não está em nenhum grupo aberto.</p>;
  const H = nivel === 2 ? 'h2' : 'h3';
  return (
    <div className="chat-escolher">
      {grupos.map((g) => (
        <section key={g.grupoId} aria-labelledby={`nova-${g.grupoId}`}>
          <H className="chat-escolher-grupo" id={`nova-${g.grupoId}`}>{g.nome}</H>
          {g.opcoes.length === 0 ? (
            <p className="chat-vazio">Só você por enquanto.</p>
          ) : (
            <ul className="chat-lista">
              {g.opcoes.map((o) => {
                const anonima = o.alvo.tipo === 'anonima';
                const miolo = (
                  <>
                    <Avatar titulo={o.titulo} anonima={anonima} />
                    <span className="chat-linha-meio">
                      <span className="chat-linha-topo">
                        <span className="chat-linha-nome">{o.titulo}</span>
                        {anonima && <span className="chat-pilula">Anônimo</span>}
                      </span>
                      <span className="chat-linha-grupo">{o.detalhe ?? 'Com o seu nome'}</span>
                    </span>
                  </>
                );
                const chave = o.alvo.tipo === 'privada' ? o.alvo.membroId : o.alvo.lado;
                return (
                  <li key={chave}>
                    {aoEscolher ? (
                      <button type="button" className="chat-linha" onClick={() => aoEscolher(o.alvo)}>{miolo}</button>
                    ) : (
                      <Link className="chat-linha" href={rotaDoAlvo(o.alvo)}>{miolo}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
