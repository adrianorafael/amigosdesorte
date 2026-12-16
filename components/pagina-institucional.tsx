import { Cabecalho } from './cabecalho';
import { Rodape } from './rodape';

/** Moldura das páginas públicas de texto: título sobre o verde, texto na folha branca. */
export function PaginaInstitucional({
  titulo,
  chamada,
  ativo,
  children,
}: {
  titulo: string;
  chamada: string;
  ativo?: 'ajuda' | 'como-funciona';
  children: React.ReactNode;
}) {
  return (
    <>
      <Cabecalho ativo={ativo} />
      <main id="conteudo">
        <div className="wrap" style={{ padding: '16px 22px 32px' }}>
          <h1 className="slab h1" style={{ maxWidth: '18ch' }}>{titulo}</h1>
          <p className="lead" style={{ marginTop: 14 }}>{chamada}</p>
        </div>
        <section className="sheet">
          <div className="wrap institucional">{children}<Rodape /></div>
        </section>
      </main>
    </>
  );
}
