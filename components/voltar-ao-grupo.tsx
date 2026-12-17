import Link from '@/components/link';
import { rota } from '@/lib/rotas';

/**
 * Topo das páginas do grupo: título e a linha de quem vê. Nas subpáginas (organizar, casais,
 * convidar...) vem com Voltar para o grupo. Nas abas (`naAba`), o layout do grupo já mostra o
 * nome e as abas, então não há Voltar.
 */
export function TopoDoGrupo({ grupoId, nome, titulo, quemVe, naAba }: { grupoId: string; nome: string; titulo: string; quemVe?: string; naAba?: boolean }) {
  return (
    <div className={`wrap ${naAba ? 'topo-da-aba' : 'topo-da-subpagina'}`}>
      {!naAba && (
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupo(grupoId)} aria-label={`Voltar para ${nome}`}><span aria-hidden="true">‹</span>&nbsp;{nome}</Link>
      )}
      <h1 className="slab h2">{titulo}</h1>
      {quemVe && <p className="cap">{quemVe}</p>}
    </div>
  );
}
