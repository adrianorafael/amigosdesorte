import { Cabecalho } from '@/components/cabecalho';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { contarNaoLidos } from '@/lib/dados/avisos';

/** Área logada: exige sessão e cadastro completo (RN-05). */
export default async function LayoutLogado({ children }: { children: React.ReactNode }) {
  const sessao = await exigirSessao();
  const perfil = await lerPerfil(sessao.usuarioId);
  const naoLidos = await contarNaoLidos(sessao.usuarioId);
  return (
    <>
      <Cabecalho logado={{ apelido: perfil.apelido ?? 'Minha conta', naoLidos }} ativo="grupos" />
      <main id="conteudo" className="pagina">{children}</main>
    </>
  );
}
