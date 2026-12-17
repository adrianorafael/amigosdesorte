import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { marcarMuralVisto } from '@/lib/dados/membros';
import { lerPostFixado, listarPosts, pessoasDoGrupo } from '@/lib/dados/mural';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { FeedDoMural } from '@/components/mural/feed';

export const metadata: Metadata = { title: 'Mural' };

/** O mural como feed (spec 0006): posts, fixado no topo, 20 por vez. */
export default async function Mural({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const [pagina, fixado, pessoas] = await Promise.all([listarPosts(id, sessao.usuarioId), lerPostFixado(id, sessao.usuarioId), pessoasDoGrupo(id)]);
  await marcarMuralVisto(id, sessao.usuarioId);
  return (
    <div className="tela-grupo">
      <TopoDoGrupo naAba grupoId={id} nome={grupo.nome} titulo="Mural" quemVe="Post para todo mundo do grupo, com o seu nome." />
      <div className="sheet">
        <div className="wrap miolo">
          <FeedDoMural
            contexto={{ grupoId: id, eu: sessao.usuarioId, souOrganizador: membro.papel === 'organizador', encerrado: grupo.soLeitura, suspenso: grupo.situacao === 'suspenso', pessoas }}
            fixado={fixado} posts={pagina.posts} proximo={pagina.proximo} />
        </div>
      </div>
    </div>
  );
}
