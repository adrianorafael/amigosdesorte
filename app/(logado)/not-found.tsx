import { NaoEncontrada as Miolo } from '@/components/nao-encontrada';
import { PaginaInstitucional } from '@/components/pagina-institucional';

/** 404 de dentro da área logada: o layout logado já põe o cabeçalho, então a moldura vem sem ele. */
export default function NaoEncontradaLogada() {
  return (
    <PaginaInstitucional titulo="Página não encontrada" chamada="Não achamos esta página." dentroDaAreaLogada>
      <Miolo logada />
    </PaginaInstitucional>
  );
}
