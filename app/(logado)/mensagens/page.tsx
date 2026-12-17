import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirSessao } from '@/lib/acesso';
import { listarConversas } from '@/lib/dados/chat';
import { CaixaDeMensagens } from '@/components/chat/lista-de-conversas';
import { IconeNovaMensagem } from '@/components/chat/icones-do-chat';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Mensagens' };
export const dynamic = 'force-dynamic';

/**
 * Caixa de mensagens: todas as conversas da pessoa, de todos os grupos, da mais recente
 * para a mais antiga. É a tela que o balão do topo abre no celular. As anônimas aparecem
 * como "Seu amigo secreto" ou com o nome de quem a pessoa tirou, só depois da porta aberta.
 */
export default async function Pagina() {
  const sessao = await exigirSessao();
  const conversas = await listarConversas(sessao.usuarioId);
  return (
    <div className="tela-caixa">
      <div className="wrap tela-caixa-topo">
        <h1 className="slab h2">Mensagens</h1>
        <Link className="chat-mais" href={rota.novaMensagem()} aria-label="Nova mensagem">
          <IconeNovaMensagem />
        </Link>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          <CaixaDeMensagens inicial={conversas} />
        </div>
      </div>
    </div>
  );
}
