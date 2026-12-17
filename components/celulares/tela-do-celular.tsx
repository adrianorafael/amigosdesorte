import Link from '@/components/link';
import { rota } from '@/lib/rotas';

/**
 * Moldura das telas de entrar pelo celular (spec 0004): o nome do grupo à esquerda e o
 * formulário na folha, como em Complete seu cadastro. Server Component.
 */
export function TelaDoCelular({ codigo, grupo, titulo, lead, children }: {
  codigo: string; grupo: string; titulo: string; lead: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="tela-cadastro tela-celular">
      <header className="wrap topbar">
        <Link className="logo" href={rota.inicio()}>Amigos de Sorte</Link>
        <Link className="cap" href={rota.convite(codigo)}>Voltar ao convite</Link>
      </header>
      <main id="conteudo" className="wrap split">
        <section className="intro">
          <p className="who">Convite para <b>{grupo}</b></p>
          <h1 className="slab h2">{titulo}</h1>
          <p className="lead">{lead}</p>
        </section>
        <section className="sheet">{children}</section>
      </main>
    </div>
  );
}
