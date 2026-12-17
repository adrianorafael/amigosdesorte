import type { Metadata } from 'next';
import { NaoEncontrada as Miolo } from '@/components/nao-encontrada';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { lerSessao } from '@/lib/acesso';
import { dadosDoCabecalho } from '@/lib/dados-do-cabecalho';

export const metadata: Metadata = { title: 'Página não encontrada', robots: { index: false } };

/**
 * 404 do site para endereço que não existe. O convite inexistente e o revogado caem aqui, com a
 * mesma frase (RN-10). Com sessão, mostra o cabeçalho logado no lugar do público. O `notFound()`
 * das páginas logadas cai em `app/(logado)/not-found.tsx`, dentro do layout logado.
 */
export default async function NaoEncontrada() {
  const logado = await dadosDoCabecalho(await lerSessao());
  return (
    <PaginaInstitucional titulo="Página não encontrada" chamada="Não achamos esta página." logado={logado}>
      <Miolo logada={Boolean(logado)} />
    </PaginaInstitucional>
  );
}
