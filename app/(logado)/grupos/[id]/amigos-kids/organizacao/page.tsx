import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirOrganizacaoKids } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { contarQuemNaoSeTira, listarCriancas } from '@/lib/dados/kids';
import { lerSorteioKidsAtivo } from '@/lib/dados/kids-sorteio';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { SorteioKids } from '@/components/sorteio-kids';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeLixeira } from '@/components/icones';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { mudarIrmaosKids, tirarCrianca } from '@/actions/kids';
import { formatarIdade } from '@/lib/servicos/kids';
import { formatarData, hojeEmSaoPaulo } from '@/lib/servicos/datas';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Organizar o Amigos Kids' };

const pares = (n: number) => (n === 1 ? '1 par' : `${n} pares`);

/**
 * Organização do Amigos Kids (spec 0002, RF-086 a RF-089): sortear, desfazer, sortear de
 * novo, a chave "Irmãos podem se tirar" (só quem organiza o grupo) e tirar criança. Nem aqui
 * aparece quem tirou quem. Quem não organiza o Amigos Kids nem o grupo recebe 404.
 */
export default async function OrganizacaoKids({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, roda, organizoOKids, organizoOGrupo } = await exigirOrganizacaoKids(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const irmaosLigados = roda.irmaosPodemSeTirar;
  const [lista, sorteio, naoSeTiram] = await Promise.all([
    listarCriancas(id, sessao.usuarioId),
    lerSorteioKidsAtivo(id),
    contarQuemNaoSeTira(id, irmaosLigados),
  ]);
  const comResponsavel = lista.filter((c) => c.responsaveis.length > 0);
  const encerrado = grupo.soLeitura;
  const aberto = !encerrado && roda.status === 'aberto';
  const link = `${env.NEXT_PUBLIC_SITE_URL}${rota.amigosKids(id)}`;

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Organizar o Amigos Kids" voltar={{ href: rota.amigosKids(id), rotulo: 'Amigos Kids' }}
        quemVe="Só quem organiza vê esta página. Nem quem organiza vê quem tirou quem." />
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section aria-labelledby="t-sorteio-kids" className="sortear">
            <h2 className="slab h3" id="t-sorteio-kids">Sorteio das crianças</h2>
            <div className="rows">
              <div><span>Crianças no sorteio</span><span className="v">{comResponsavel.length}</span></div>
              <div><span>Pares que não se tiram</span><span className="v">{pares(naoSeTiram)}</span></div>
              <div><span>Irmãos podem se tirar</span><span className="v">{irmaosLigados ? 'sim' : 'não'}</span></div>
              <div><span>Sorteio</span><span className="v">{sorteio ? `número ${sorteio.numero}, feito em ${formatarData(hojeEmSaoPaulo(sorteio.criadoEm))}` : 'ainda não feito'}</span></div>
            </div>
            {encerrado ? (
              <p style={{ marginTop: 16 }}>{grupo.situacao === 'suspenso' ? 'Este grupo está suspenso. O Amigos Kids fica só para leitura.' : 'Este grupo já foi encerrado. O Amigos Kids fica só para leitura.'}</p>
            ) : !organizoOKids ? (
              <p className="hint" style={{ marginTop: 16 }}>Quem sorteia as crianças agora é outra pessoa. Você continua vendo a lista e pode tirar uma criança.</p>
            ) : (
              <div className="pilha" style={{ marginTop: 16 }}>
                <SorteioKids grupoId={id} nomeDoGrupo={grupo.nome} link={link} aberto={aberto} prontas={comResponsavel.length}
                  naoSeTiram={naoSeTiram} rotulo="Sortear as crianças agora" />
              </div>
            )}
          </section>

          {organizoOGrupo && !encerrado && (
            <section aria-labelledby="t-irmaos">
              <h2 className="slab h3" id="t-irmaos">Irmãos podem se tirar</h2>
              <p className="hint">Ligado, o adulto que cuida de dois irmãos vê o que cada um tirou e fica sabendo quem tirou cada um. A conversa sem nome entre irmãos fica fechada, porque o mesmo adulto estaria dos dois lados.</p>
              {aberto ? (
                <div className="pilha" style={{ marginTop: 12 }}>
                  <p>{irmaosLigados ? 'Ligado: irmãos podem se tirar.' : 'Desligado: irmãos não se tiram.'}</p>
                  <BotaoDeAcao acao={mudarIrmaosKids} campos={{ grupoId: id, ligar: irmaosLigados ? 'nao' : 'sim' }}
                    rotulo={irmaosLigados ? 'Não deixar irmãos se tirarem' : 'Deixar irmãos se tirarem'} enviando="Salvando" className="btn btn-outline" />
                </div>
              ) : (
                <p style={{ marginTop: 12 }}>{irmaosLigados ? 'Ligado' : 'Desligado'}. Depois do sorteio das crianças, esta regra fica travada. Desfaça o sorteio para mudar.</p>
              )}
            </section>
          )}

          <section aria-labelledby="t-atalhos-kids">
            <h2 className="slab h3" id="t-atalhos-kids">Regras</h2>
            <ul className="rows atalhos">
              <li><Link href={rota.kidsQuemNaoSeTira(id)}><span className="nm">Quem não se tira</span><span className="v"><span className="sr-only">, </span>{pares(naoSeTiram)}</span><span className="seta" aria-hidden="true">›</span></Link></li>
            </ul>
          </section>

          {!encerrado && lista.length > 0 && (
            <section aria-labelledby="t-tirar-kids">
              <h2 className="slab h3" id="t-tirar-kids">Tirar uma criança</h2>
              {roda.status === 'sorteado' && <p className="hint">Tirar uma criança agora desfaz o sorteio das crianças.</p>}
              <ul className="rows lista-criancas">
                {lista.map((c) => (
                  <li key={c.id}>
                    <span className="crianca-quem"><b>{c.nome}</b>, {formatarIdade(c.idadeValor, c.idadeUnidade)}</span>
                    <BotaoDeIcone acao={tirarCrianca} campos={{ grupoId: id, criancaId: c.id, voltar: 'organizacao' }} rotulo={`Tirar ${c.nome}`} icone={<IconeLixeira />} perigo
                      confirmar={{
                        titulo: `Tirar ${c.nome} do Amigos Kids?`, botao: `Tirar ${c.nome}`, enviando: 'Tirando',
                        texto: <p>{roda.status === 'sorteado'
                          ? `Tirar ${c.nome} desfaz o sorteio das crianças. Você vai precisar sortear de novo.`
                          : `Tirar ${c.nome} do Amigos Kids apaga os dados da criança. Avise a família antes.`}</p>,
                      }} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
