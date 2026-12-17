import type { Grupo } from '@/lib/dados/grupos';
import { marcarMuralVisto } from '@/lib/dados/membros';
import { lerPostFixado, listarComentarios, listarPosts, pessoasDoGrupo, type PostDoMural } from '@/lib/dados/mural';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { FeedDoMural } from '@/components/mural/feed';
import type { VisaoDoGrupo } from '@/lib/visao-do-grupo';
import { rota } from '@/lib/rotas';

/**
 * O mural como feed (spec 0006): posts, fixado no topo, 20 por vez. `antesDe` só na leitura
 * do administrador, que pede os posts anteriores por página própria.
 *
 * Na leitura (`visao.leitura`): o mural não fica marcado como visto para ninguém, e cada
 * post já vem com todos os comentários, porque as ações do mural recusam quem não é do grupo.
 */
export async function TelaMural({ visao, grupo, antesDe = null }: { visao: VisaoDoGrupo; grupo: Grupo; antesDe?: number | null }) {
  const id = visao.grupoId;
  const [pagina, fixado, pessoas] = await Promise.all([
    listarPosts(id, visao.eu, antesDe),
    antesDe === null ? lerPostFixado(id, visao.eu) : Promise.resolve(null),
    pessoasDoGrupo(id),
  ]);
  if (!visao.leitura) await marcarMuralVisto(id, visao.eu);
  const comTudo = async (p: PostDoMural): Promise<PostDoMural> => {
    if (!visao.leitura || p.totalComentarios <= p.ultimosComentarios.length) return p;
    const todos = await listarComentarios(id, p.id);
    return { ...p, ultimosComentarios: todos.comentarios, totalComentarios: todos.total };
  };
  const [posts, fixadoCompleto] = await Promise.all([
    Promise.all(pagina.posts.map(comTudo)),
    fixado ? comTudo(fixado) : Promise.resolve(null),
  ]);
  return (
    <div className="tela-grupo">
      {antesDe === null
        ? <TopoDoGrupo naAba grupoId={id} nome={grupo.nome} titulo="Mural" quemVe="Post para todo mundo do grupo, com o seu nome." />
        : <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Posts anteriores" voltar={{ href: rota.mural(id), rotulo: 'Mural' }} />}
      <div className="sheet">
        <div className="wrap miolo">
          <FeedDoMural
            contexto={{ grupoId: id, eu: visao.eu, souOrganizador: visao.organizo, encerrado: grupo.soLeitura, suspenso: grupo.situacao === 'suspenso', pessoas }}
            fixado={fixadoCompleto} posts={posts} proximo={pagina.proximo} />
        </div>
      </div>
    </div>
  );
}
