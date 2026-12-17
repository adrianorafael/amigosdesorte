import { Cabecalho, type Logado } from './cabecalho';
import { Rodape } from './rodape';

/**
 * Moldura das páginas públicas de texto: título sobre o verde, texto na folha branca.
 * Com `logado`, o cabeçalho é o da área logada. Com `dentroDaAreaLogada`, a moldura não
 * traz cabeçalho, `<main>` nem rodapé, porque o layout logado já tem os dois primeiros.
 */
export function PaginaInstitucional({
  titulo,
  chamada,
  children,
  logado = null,
  dentroDaAreaLogada = false,
}: {
  titulo: string;
  chamada: string;
  children: React.ReactNode;
  logado?: Logado | null;
  dentroDaAreaLogada?: boolean;
}) {
  const miolo = (
    <>
      <div className="wrap" style={{ padding: '16px 22px 32px' }}>
        <h1 className="slab h1" style={{ maxWidth: '18ch' }}>{titulo}</h1>
        <p className="lead" style={{ marginTop: 14 }}>{chamada}</p>
      </div>
      <section className="sheet">
        <div className="wrap institucional">{children}{!dentroDaAreaLogada && <Rodape />}</div>
      </section>
    </>
  );
  if (dentroDaAreaLogada) return miolo;
  return (
    <>
      <Cabecalho logado={logado} />
      <main id="conteudo" className={logado ? 'pagina' : undefined}>{miolo}</main>
    </>
  );
}
