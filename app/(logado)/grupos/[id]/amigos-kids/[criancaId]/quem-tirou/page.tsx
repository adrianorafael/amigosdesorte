import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirResponsavel } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { lerSorteioKidsAtivo } from '@/lib/dados/kids-sorteio';
import { RevelacaoKids } from '@/components/revelacao-kids';
import { formatarData, hojeEmSaoPaulo } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';
import { IconeCadeado } from '@/components/icones';

export const metadata: Metadata = { title: 'Quem tirou' };
export const dynamic = 'force-dynamic';

/**
 * Quem a criança tirou (spec 0002, RF-090, RN-63): só os responsáveis aceitos dela; para os
 * outros, 404. O nome sorteado não vem no HTML: sai da ação, no toque.
 */
export default async function QuemACriancaTirou({ params }: { params: Promise<{ id: string; criancaId: string }> }) {
  const { id, criancaId } = await params;
  if (!ehUuid(id) || !ehUuid(criancaId)) notFound();
  const { crianca } = await exigirResponsavel(id, criancaId);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const sorteio = await lerSorteioKidsAtivo(id);
  const hoje = hojeEmSaoPaulo();
  const numero = grupo.dataTroca ? Number(grupo.dataTroca.slice(8, 10)) : Number(hoje.slice(8, 10));
  const n = crianca.nome;
  return (
    <div className="tela-porta wrap">
      {sorteio && <div className="bar"><span>{grupo.nome}</span><span>{formatarData(hoje)}</span></div>}
      {sorteio ? (
        <div className="split">
          <h1 className="sr-only">Quem {n} tirou</h1>
          <RevelacaoKids grupoId={id} criancaId={criancaId} nome={n} numero={numero} />
        </div>
      ) : (
        <div className="porta-trancada">
          <span className="porta-trancada-icone" aria-hidden="true"><IconeCadeado /></span>
          <h1 className="slab h2">Quem {n} tirou</h1>
          <p className="lead">O sorteio das crianças ainda não foi feito. Quando quem organiza sortear, você recebe um aviso e descobre aqui quem {n} tirou.</p>
          <Link className="btn btn-gold auto" href={rota.crianca(id, criancaId)}>Ver a ficha de {n}</Link>
        </div>
      )}
    </div>
  );
}
