'use client';
import Link from '@/components/link';
import { horaCurta, type Alvo, type GrupoDaNovaMensagem, type ItemDaCaixa } from '@/lib/chat';
import { rota } from '@/lib/rotas';
import { SeloDaConversa } from './selo-da-conversa';

/**
 * As conversas, da mais recente para a mais antiga: nome (ou "Seu amigo secreto"), grupo,
 * prévia, hora e quantas mensagens novas. Cada linha abre a conversa na janela do chat.
 */
export function ListaDeConversas({ itens, aoAbrir }: { itens: ItemDaCaixa[]; aoAbrir: (alvo: Alvo, chave: string) => void }) {
  if (itens.length === 0) {
    return <p className="chat-vazio">Nenhuma conversa ainda. Use o lápis para escrever para alguém dos seus grupos.</p>;
  }
  return (
    <ul className="chat-lista">
      {itens.map((c) => {
        const miolo = (
          <>
            <SeloDaConversa titulo={c.titulo} anonima={c.anonima} pessoa={c.pessoa} />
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
            <button type="button" className="chat-linha" data-chave={c.chave} onClick={() => aoAbrir(c.alvo, c.chave)}>{miolo}</button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Nova mensagem: os grupos da pessoa, cada um com as conversas anônimas (se há sorteio) e
 * as outras pessoas. Cada opção abre a conversa na janela do chat. Grupo só com a pessoa
 * mostra o atalho para convidar a turma.
 */
export function EscolherConversa({ grupos, aoEscolher }: { grupos: GrupoDaNovaMensagem[]; aoEscolher: (alvo: Alvo) => void }) {
  if (grupos.length === 0) return <p className="chat-vazio">Você ainda não está em nenhum grupo aberto.</p>;
  return (
    <div className="chat-escolher">
      {grupos.map((g) => (
        <section key={g.grupoId} aria-labelledby={`nova-${g.grupoId}`}>
          <h3 className="chat-escolher-grupo" id={`nova-${g.grupoId}`}>{g.nome}</h3>
          {g.anonimasDepois && <p className="chat-vazio">As conversas anônimas com o seu amigo secreto abrem depois do sorteio.</p>}
          {g.opcoes.length === 0 ? (
            <div className="chat-vazio chat-convidar">
              <p>Só você por enquanto. Mande o link ou o código do grupo.</p>
              <Link className="btn btn-gold btn-small" href={rota.chamarATurma(g.grupoId)}>Convidar</Link>
            </div>
          ) : (
            <ul className="chat-lista">
              {g.opcoes.map((o) => {
                const anonima = o.alvo.tipo === 'anonima';
                const miolo = (
                  <>
                    <SeloDaConversa titulo={o.titulo} anonima={anonima} pessoa={o.pessoa} />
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
                    <button type="button" className="chat-linha" onClick={() => aoEscolher(o.alvo)}>{miolo}</button>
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
