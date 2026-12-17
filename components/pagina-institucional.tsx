import { Cabecalho, type Logado } from './cabecalho';
import { Rodape } from './rodape';
import { lerSessao } from '@/lib/acesso';
import { dadosDoCabecalho } from '@/lib/dados-do-cabecalho';

/**
 * Moldura das páginas públicas de texto: título sobre o verde, texto na folha branca.
 * Quem está logado vê o cabeçalho da área logada: a moldura lê a sessão quando `logado` não
 * vem pronto (por isso estas páginas são renderizadas a cada pedido). Com `dentroDaAreaLogada`, a moldura não
 * traz cabeçalho, `<main>` nem rodapé, porque o layout logado já tem os dois primeiros.
 */
export async function PaginaInstitucional({
  titulo,
  chamada,
  children,
  logado,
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
  const cabecalho = logado === undefined ? await dadosDoCabecalho(await lerSessao()) : logado;
  return (
    <>
      <Cabecalho logado={cabecalho} />
      <main id="conteudo" className={cabecalho ? 'pagina' : undefined}>{miolo}</main>
    </>
  );
}
