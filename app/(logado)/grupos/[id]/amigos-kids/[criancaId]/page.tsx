import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirKidsAtivo } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { lerCrianca } from '@/lib/dados/kids';
import { listarDesejosDaCrianca } from '@/lib/dados/kids-desejos';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { Avatar } from '@/components/avatar';
import { GradeDeAvatares } from '@/components/grade-de-avatares';
import { escolherAvatarDaCrianca } from '@/actions/kids';
import { filhoDe, formatarIdade } from '@/lib/servicos/kids';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Criança do Amigos Kids' };

/**
 * Perfil da criança (spec 0005, RF-252): para todo o grupo, o avatar, o primeiro nome, a
 * idade e "Filho(a) de", os mesmos dados da lista do Amigos Kids. Os responsáveis aceitos
 * veem, na mesma página, a ficha: editar os dados e o avatar da criança (RF-255). Criança de
 * outro grupo, apagada ou com o Amigos Kids desligado: 404.
 */
export default async function PerfilDaCrianca({ params }: { params: Promise<{ id: string; criancaId: string }> }) {
  const { id, criancaId } = await params;
  if (!ehUuid(id) || !ehUuid(criancaId)) notFound();
  const { sessao, roda } = await exigirKidsAtivo(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const crianca = await lerCrianca(id, criancaId, sessao.usuarioId);
  if (!crianca) notFound();
  const deQuem = filhoDe(crianca.responsaveis.map((r) => r.apelido));
  const responsaveis = crianca.responsaveis.map((r) => (r.usuarioId === sessao.usuarioId ? 'você' : r.apelido));
  const encerrado = grupo.status === 'encerrado';
  const pessoa = { id: crianca.id, nome: crianca.nome, apelido: null, avatar: crianca.avatar };
  // RF-091: só quem cuida vê a lista; para o resto do grupo, nem a contagem.
  const desejos = crianca.minha ? (await listarDesejosDaCrianca(id, criancaId, sessao.usuarioId)).length : 0;

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo={crianca.nome} voltar={{ href: rota.amigosKids(id), rotulo: 'Amigos Kids' }}
        quemVe={crianca.minha
          ? 'O avatar, o nome e a idade aparecem para o grupo. Só os responsáveis veem a ficha.'
          : 'Só quem está no grupo vê esta página.'} />
      <div className="sheet">
        <div className="wrap miolo secoes perfil">
          <section aria-labelledby="t-quem" className="perfil-cabeca">
            <h2 className="sr-only" id="t-quem">Quem é</h2>
            <Avatar {...pessoa} tamanho="g" />
            <div className="perfil-dados">
              <p className="perfil-nome">{crianca.nome}</p>
              <p className="perfil-sub">{formatarIdade(crianca.idadeValor, crianca.idadeUnidade)}</p>
              {deQuem && <p className="perfil-sub">{deQuem}</p>}
            </div>
          </section>

          {crianca.minha && (
            <>
              <section aria-labelledby="t-ficha">
                <h2 className="slab h3" id="t-ficha">Ficha</h2>
                <div className="rows">
                  <div><span>Idade</span><span className="v">{formatarIdade(crianca.idadeValor, crianca.idadeUnidade)}</span></div>
                  <div><span>Responsável</span><span className="v">{responsaveis.join(' e ')}</span></div>
                </div>
                {roda.status === 'sorteado' ? (
                  <div className="pilha" style={{ marginTop: 14 }}>
                    <Link className="btn btn-gold" href={rota.quemACriancaTirou(id, criancaId)}>Ver quem {crianca.nome} tirou</Link>
                    <span className="hint">Só os responsáveis por {crianca.nome} veem quem {crianca.nome} tirou. Nem quem organiza vê.</span>
                  </div>
                ) : (
                  <p className="hint" style={{ marginTop: 14 }}>O sorteio das crianças ainda não foi feito. Enquanto isso, confira se o nome e a idade de {crianca.nome} estão certos.</p>
                )}
              </section>
              {!encerrado && (
                <section aria-labelledby="t-avatar-crianca">
                  <h2 className="slab h3" id="t-avatar-crianca">Avatar de {crianca.nome}</h2>
                  <p className="hint">Um desenho para {crianca.nome} na lista de crianças. Nada de foto.</p>
                  <GradeDeAvatares acao={escolherAvatarDaCrianca} pessoa={pessoa} campos={{ grupoId: id, criancaId }}
                    rotulo={`Escolha o avatar de ${crianca.nome}`} rotuloDasIniciais="Usar a inicial" />
                </section>
              )}
              <nav aria-label={`Atalhos de ${crianca.nome}`}>
                <ul className="rows atalhos">
                  <li><Link href={rota.listaDaCrianca(id, criancaId)}><span className="nm">{desejos ? `Lista de desejos de ${crianca.nome}` : `Escrever a lista de ${crianca.nome}`}</span><span className="v">{desejos === 1 ? '1 desejo' : desejos ? `${desejos} desejos` : 'vazia'}</span><span className="seta" aria-hidden="true">›</span></Link></li>
                  <li><Link href={rota.editarCrianca(id, criancaId)}><span className="nm">Editar dados de {crianca.nome}</span><span className="seta" aria-hidden="true">›</span></Link></li>
                  <li><Link href={rota.amigosKids(id)}><span className="nm">Ver todas as crianças</span><span className="seta" aria-hidden="true">›</span></Link></li>
                </ul>
              </nav>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
