import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirSessao } from '@/lib/acesso';
import { opcoesDeNovaMensagem } from '@/lib/dados/chat';
import { EscolherConversa } from '@/components/chat/lista-de-conversas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Nova mensagem' };
export const dynamic = 'force-dynamic';

/** Nova mensagem: escolha o grupo e a pessoa (ou a conversa anônima do sorteio). */
export default async function Pagina() {
  const sessao = await exigirSessao();
  const grupos = await opcoesDeNovaMensagem(sessao.usuarioId);
  return (
    <div className="tela-caixa">
      <div className="wrap">
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.caixaDeMensagens()} aria-label="Voltar para Mensagens"><span aria-hidden="true">‹</span>&nbsp;Mensagens</Link>
        <h1 className="slab h2" style={{ margin: '6px 0 20px' }}>Nova mensagem</h1>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          <EscolherConversa grupos={grupos} />
        </div>
      </div>
    </div>
  );
}
