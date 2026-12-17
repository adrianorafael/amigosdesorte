import Link from '@/components/link';
import { rota } from '@/lib/rotas';

/**
 * Topo das páginas do grupo: título e a linha de quem vê. Nas subpáginas (organizar, casais,
 * convidar...) vem com Voltar para o grupo, ou para `voltar` quando a subpágina sai de outra
 * (o perfil volta para Turma). Nas abas (`naAba`), o layout do grupo já mostra o nome e as
 * abas, então não há Voltar.
 */
export function TopoDoGrupo({ grupoId, nome, titulo, quemVe, naAba, voltar }: {
  grupoId: string; nome: string; titulo: string; quemVe?: string; naAba?: boolean; voltar?: { href: string; rotulo: string };
}) {
  const destino = voltar ?? { href: rota.grupo(grupoId), rotulo: nome };
  return (
    <div className={`wrap ${naAba ? 'topo-da-aba' : 'topo-da-subpagina'}`}>
      {!naAba && (
        <Link className="cap voltar" transitionTypes={['nav-back']} href={destino.href} aria-label={`Voltar para ${destino.rotulo}`}><span aria-hidden="true">‹</span>&nbsp;{destino.rotulo}</Link>
      )}
      <h1 className="slab h2">{titulo}</h1>
      {quemVe && <p className="cap">{quemVe}</p>}
    </div>
  );
}
