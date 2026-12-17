import { Cabecalho } from '@/components/cabecalho';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { fraseDaRestricao } from '@/lib/dados/medidas';
import { dadosDoCabecalho } from '@/lib/dados-do-cabecalho';
import { PainelDeMensagens } from '@/components/chat/painel-de-mensagens';
import { ConviteAvisosNoNavegador } from '@/components/avisos-no-navegador/convite';
import { chavePublicaDoPush } from '@/lib/push';
import { ForaDaLeitura } from '@/components/somente-leitura';

/** Área logada: exige sessão e cadastro completo (RN-05). A janela do chat some em "Ver como organizador". */
export default async function LayoutLogado({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao();
  const [logado, perfil] = await Promise.all([dadosDoCabecalho(sessao), lerPerfil(sessao.usuarioId)]);
  return (
    <>
      <Cabecalho logado={logado} />
      <main id="conteudo" className="pagina">
        {perfil.medida?.tipo === 'restricao' && (
          <p className="faixa-restricao" role="status">{fraseDaRestricao(perfil.medida.ate)}</p>
        )}
        {children}
      </main>
      {logado && <ForaDaLeitura><PainelDeMensagens novas={logado.conversasNovas} /></ForaDaLeitura>}
      <ConviteAvisosNoNavegador chave={chavePublicaDoPush()} />
    </>
  );
}
