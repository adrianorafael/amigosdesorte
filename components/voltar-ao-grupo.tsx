import Link from '@/components/link';
import { rota } from '@/lib/rotas';

/** Cabeçalho das subpáginas do grupo: volta, título e a linha de quem vê. */
export function TopoDoGrupo({ grupoId, nome, titulo, quemVe }: { grupoId: string; nome: string; titulo: string; quemVe?: string }) {
  return (
    <div className="wrap" style={{ paddingTop: 8, paddingBottom: 26 }}>
      <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupo(grupoId)} aria-label={`Voltar para ${nome}`}><span aria-hidden="true">‹</span>&nbsp;{nome}</Link>
      <h1 className="slab h2" style={{ marginTop: 10 }}>{titulo}</h1>
      {quemVe && <p className="cap" style={{ marginTop: 8 }}>{quemVe}</p>}
    </div>
  );
}
