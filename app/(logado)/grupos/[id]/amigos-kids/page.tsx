import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirKidsAtivo, papelNoKids } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { contarQuemNaoSeTira, listarCriancas, type Crianca } from '@/lib/dados/kids';
import { SorteioKids } from '@/components/sorteio-kids';
import { env } from '@/lib/env';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeLixeira } from '@/components/icones';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { Avatar } from '@/components/avatar';
import { tirarCrianca } from '@/actions/kids';
import { ConviteParaCuidar } from '@/components/convite-para-cuidar';
import { convitesParaCuidar } from '@/lib/dados/kids-cuidado';
import { criancas, formatarIdade } from '@/lib/servicos/kids';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Amigos Kids' };

const nomes = (c: Crianca) => c.responsaveis.map((r) => r.apelido).join(' e ') || 'sem responsável';

/**
 * Início do Amigos Kids (spec 0002, RF-085): minhas crianças no topo, depois a lista de
 * todas, com primeiro nome, idade e responsáveis. Todo o grupo vê a lista (decisão do
 * dono); fora do grupo, 404. Cada nome leva ao perfil da criança (spec 0005, RF-252).
 * Depois do sorteio das crianças, cada criança minha ganha o atalho "Ver quem ela tirou".
 * Nada aqui mostra par: o nome sorteado só aparece na página de quem tirou, no toque.
 * Quem organiza o Amigos Kids tem aqui o botão "Sortear as crianças", com sortear de novo e
 * desfazer depois do sorteio; para os outros, nada muda.
 */
export default async function AmigosKids({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro, roda } = await exigirKidsAtivo(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const lista = await listarCriancas(id, sessao.usuarioId);
  // RN-54: convites para dividir o cuidado que a pessoa ainda não respondeu.
  const convites = !(grupo.status === 'encerrado') && roda.status === 'aberto' ? await convitesParaCuidar(sessao.usuarioId, id) : [];
  const minhas = lista.filter((c) => c.minha);
  const outras = lista.filter((c) => !c.minha);
  const encerrado = grupo.status === 'encerrado';
  const podeCadastrar = !encerrado && roda.status === 'aberto';
  const souOrg = membro.papel === 'organizador';
  const { organizoOKids } = papelNoKids(sessao, membro, roda);
  const sorteado = roda.status === 'sorteado';
  // Quem organiza o Amigos Kids sorteia as crianças daqui mesmo (RF-087), sem ir à organização.
  const sorteiaAqui = organizoOKids && !encerrado;
  const naoSeTiram = sorteiaAqui ? await contarQuemNaoSeTira(id, roda.irmaosPodemSeTirar) : 0;
  const prontas = lista.filter((c) => c.responsaveis.length > 0).length;

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Amigos Kids"
        quemVe="Só as pessoas deste grupo veem esta lista. Fora do grupo, ninguém." />
      <div className="sheet">
        <div className="wrap miolo secoes amigos-kids">
          <section aria-labelledby="t-kids-sobre">
            <h2 className="sr-only" id="t-kids-sobre">Sobre o Amigos Kids</h2>
            <p>O amigo secreto das crianças deste grupo. Cada responsável cadastra as crianças da casa e, depois do sorteio, vê por elas quem elas tiraram.</p>
            <p className="hint">{criancas(roda.totalCriancas)} até agora. {sorteado ? 'O sorteio das crianças já foi feito.' : 'O sorteio das crianças ainda não foi feito.'}</p>
            {grupo.status === 'sorteado' && podeCadastrar && (
              <p className="hint">O convite do grupo já fechou, mas quem está no grupo ainda cadastra crianças.</p>
            )}
            {podeCadastrar && (
              <div className="pilha" style={{ marginTop: 14 }}>
                <Link className="btn btn-gold" href={rota.cadastrarCrianca(id)}>Cadastrar uma criança</Link>
              </div>
            )}
            <ul className="rows atalhos" style={{ marginTop: 14 }}>
              <li><Link href={rota.kidsQuemNaoSeTira(id)}><span className="nm">Quem não se tira</span><span className="seta" aria-hidden="true">›</span></Link></li>
              {(organizoOKids || souOrg) && (
                <li><Link href={rota.organizacaoKids(id)}><span className="nm">Organizar o Amigos Kids</span><span className="seta" aria-hidden="true">›</span></Link></li>
              )}
            </ul>
            <p className="hint" style={{ marginTop: 10 }}>Com poucas crianças, sobra pouco mistério. Quanto mais famílias, melhor o segredo.</p>
          </section>

          {sorteiaAqui && (
            <section aria-labelledby="t-sorteio-kids" className="sortear">
              <h2 className="slab h3" id="t-sorteio-kids">Sorteio das crianças</h2>
              <div className="pilha">
                <SorteioKids grupoId={id} nomeDoGrupo={grupo.nome} link={`${env.NEXT_PUBLIC_SITE_URL}${rota.amigosKids(id)}`} aberto={!sorteado}
                  prontas={prontas} naoSeTiram={naoSeTiram} rotulo="Sortear as crianças" className="btn btn-gold" />
              </div>
            </section>
          )}

          {convites.length > 0 && (
            <section aria-labelledby="t-convites">
              <h2 className="slab h3" id="t-convites">Convites para você</h2>
              <ul className="rows">
                {convites.map((c) => (
                  <li key={c.criancaId} className="aviso aviso-convite">
                    <p>{c.convidadoPor ?? 'Alguém do grupo'} quer dividir com você o cuidado de <b>{c.nome}</b>, {formatarIdade(c.idadeValor, c.idadeUnidade)}.</p>
                    <ConviteParaCuidar grupoId={id} criancaId={c.criancaId} nome={c.nome} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {lista.length === 0 ? (
            <p>Nenhuma criança por aqui ainda. Cadastre a primeira e chame as outras famílias.</p>
          ) : (
            <>
              {minhas.length > 0 && (
                <section aria-labelledby="t-minhas">
                  <h2 className="slab h3" id="t-minhas">Minhas crianças</h2>
                  <ul className="rows atalhos">
                    {minhas.map((c) => (
                      <li key={c.id}>
                        <Link href={rota.crianca(id, c.id)}>
                          <Avatar id={c.id} nome={c.nome} apelido={null} avatar={c.avatar} />
                          <span className="nm">{c.nome}</span>
                          <span className="v"><span className="sr-only">, </span>{formatarIdade(c.idadeValor, c.idadeUnidade)}</span>
                          <span className="seta" aria-hidden="true">›</span>
                        </Link>
                        {sorteado && (
                          <Link className="btn btn-gold btn-small" href={rota.quemACriancaTirou(id, c.id)}>Ver quem {c.nome} tirou</Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {outras.length > 0 && (
                <section aria-labelledby="t-todas">
                  <h2 className="slab h3" id="t-todas">{minhas.length ? 'As outras crianças' : 'Crianças do grupo'}</h2>
                  <ul className="rows lista-criancas">
                    {outras.map((c) => (
                      <li key={c.id}>
                        <Avatar id={c.id} nome={c.nome} apelido={null} avatar={c.avatar} />
                        <span className="crianca-quem">
                          <Link className="nome-perfil" href={rota.crianca(id, c.id)}><b>{c.nome}</b></Link>, {formatarIdade(c.idadeValor, c.idadeUnidade)}
                          <span className="sub" style={{ display: 'block' }}>Responsável: {nomes(c)}</span>
                        </span>
                        {souOrg && !encerrado && !sorteado && (
                          <BotaoDeIcone acao={tirarCrianca} campos={{ grupoId: id, criancaId: c.id }} rotulo={`Tirar ${c.nome}`} icone={<IconeLixeira />} perigo
                            confirmar={{ titulo: `Tirar ${c.nome} do Amigos Kids?`, botao: `Tirar ${c.nome}`, enviando: 'Tirando', texto: <p>Tirar {c.nome} do Amigos Kids apaga os dados da criança. Avise a família antes.</p> }} />
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
