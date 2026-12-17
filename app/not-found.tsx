import type { Metadata } from 'next';
import Link from '@/components/link';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Página não encontrada', robots: { index: false } };

/** 404 único do site. O convite inexistente e o revogado caem aqui, com a mesma frase (RN-10). */
export default function NaoEncontrada() {
  return (
    <PaginaInstitucional titulo="Essa porta não abre" chamada="Não achamos esta página.">
      <p>Se você veio por um convite, o código pode estar errado ou já ter sido trocado. Peça o link de novo para quem organiza o grupo.</p>
      <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link className="btn btn-green" href={rota.inicio()}>Ir para o início</Link>
        <Link className="btn btn-outline" href={rota.grupos()}>Meus grupos</Link>
      </p>
    </PaginaInstitucional>
  );
}
