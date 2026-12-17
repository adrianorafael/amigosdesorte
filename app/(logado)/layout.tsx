import { Cabecalho } from '@/components/cabecalho';
import { exigirSessao } from '@/lib/acesso';
import { dadosDoCabecalho } from '@/lib/dados-do-cabecalho';

/** Área logada: exige sessão e cadastro completo (RN-05). */
export default async function LayoutLogado({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao();
  const logado = await dadosDoCabecalho(sessao);
  return (
    <>
      <Cabecalho logado={logado} />
      <main id="conteudo" className="pagina">{children}</main>
    </>
  );
}
