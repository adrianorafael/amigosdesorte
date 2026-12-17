import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirResponsavel } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarCriancas } from '@/lib/dados/kids';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { formatarIdade } from '@/lib/servicos/kids';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Ficha da criança' };

/**
 * Ficha da criança, só para os responsáveis aceitos (404 para os outros). Na fatia 1 mostra
 * nome, idade e responsáveis; porta, lista e conversas chegam nas fatias seguintes.
 */
export default async function FichaDaCrianca({ params }: { params: Promise<{ id: string; criancaId: string }> }) {
  const { id, criancaId } = await params;
  if (!ehUuid(id) || !ehUuid(criancaId)) notFound();
  const { sessao, crianca } = await exigirResponsavel(id, criancaId);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const daLista = (await listarCriancas(id, sessao.usuarioId)).find((c) => c.id === criancaId);
  const responsaveis = (daLista?.responsaveis ?? []).map((r) => (r.usuarioId === sessao.usuarioId ? 'você' : r.apelido));

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo={crianca.nome}
        quemVe="O nome e a idade aparecem para o grupo. Só os responsáveis abrem esta ficha." />
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section aria-labelledby="t-ficha">
            <h2 className="sr-only" id="t-ficha">Dados</h2>
            <div className="rows">
              <div><span>Idade</span><span className="v">{formatarIdade(crianca.idadeValor, crianca.idadeUnidade)}</span></div>
              <div><span>Responsável</span><span className="v">{responsaveis.join(' e ')}</span></div>
            </div>
            <p className="hint" style={{ marginTop: 14 }}>O sorteio das crianças chega em breve. Enquanto isso, confira se o nome e a idade de {crianca.nome} estão certos.</p>
          </section>
          <nav aria-label={`Atalhos de ${crianca.nome}`}>
            <ul className="rows atalhos">
              <li><Link href={rota.editarCrianca(id, criancaId)}><span className="nm">Editar dados de {crianca.nome}</span><span className="seta" aria-hidden="true">›</span></Link></li>
              <li><Link href={rota.amigosKids(id)}><span className="nm">Ver todas as crianças</span><span className="seta" aria-hidden="true">›</span></Link></li>
            </ul>
          </nav>
        </div>
      </div>
    </div>
  );
}
