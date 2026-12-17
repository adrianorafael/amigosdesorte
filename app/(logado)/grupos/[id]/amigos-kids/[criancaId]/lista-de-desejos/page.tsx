import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirResponsavel } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarDesejosDaCrianca } from '@/lib/dados/kids-desejos';
import { ListaDeDesejos } from '@/components/lista-de-desejos';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { apagarDesejoKids, reordenarDesejosKids, salvarDesejoKids } from '@/actions/kids-desejos';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Lista de desejos da criança' };

/**
 * RF-091, RN-64: o responsável aceito mantém a lista de desejos da criança, com até 20 itens,
 * os mesmos campos da lista dos adultos. Quem não cuida da criança (o resto do grupo, quem
 * organiza, convite pendente) recebe 404. Depois do sorteio das crianças, quem cuida da
 * criança que tirou esta lê a lista na página dela (fatia 3), pela RLS.
 */
export default async function ListaDaCrianca({ params }: { params: Promise<{ id: string; criancaId: string }> }) {
  const { id, criancaId } = await params;
  if (!ehUuid(id) || !ehUuid(criancaId)) notFound();
  const { sessao, crianca } = await exigirResponsavel(id, criancaId);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const desejos = await listarDesejosDaCrianca(id, criancaId, sessao.usuarioId);
  const n = crianca.nome;
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo={`Lista de ${n}`} voltar={{ href: rota.crianca(id, criancaId), rotulo: n }}
        quemVe={`Só os responsáveis por ${n} veem esta lista e, depois do sorteio das crianças, os responsáveis de quem tirar ${n}. Nem quem organiza vê.`} />
      <div className="sheet">
        <div className="wrap miolo">
          <p className="hint" style={{ marginBottom: 16 }}>Vale tamanho de roupa, personagem preferido, o que {n} já tem. Não escreva endereço nem dado de saúde.</p>
          <ListaDeDesejos grupoId={id} desejos={desejos} edita={grupo.status !== 'encerrado'}
            acoes={{ salvar: salvarDesejoKids, apagar: apagarDesejoKids, reordenar: reordenarDesejosKids }}
            campos={{ criancaId }}
            textos={{
              titulo: `Desejos de ${n}`,
              vazia: `A lista de ${n} está vazia. Quem tirar vai agradecer uma dica.`,
              primeiro: 'Adicionar um desejo',
              cheia: `A lista de ${n} chegou a 20 desejos, o máximo. Exclua algum para incluir outro.`,
              rotuloTitulo: `O que ${n} quer ganhar`,
              excluido: `Ele sai da lista de ${n} e quem tirar não vê mais.`,
            }} />
        </div>
      </div>
    </div>
  );
}
