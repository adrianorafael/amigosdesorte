import Link from '@/components/link';
import type { Grupo } from '@/lib/dados/grupos';
import { listarParticipantes, listarCasais, sorteioAtivo } from '@/lib/dados/membros';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { BotaoWhatsApp } from '@/components/botao-whatsapp';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { IconeCadeado, IconeLapis, IconeSino } from '@/components/icones';
import { IconeEnvelope, IconePessoas } from '@/components/icones-de-navegacao';
import { fazerSorteio, sortearDeNovo, desfazerSorteio } from '@/actions/sorteio';
import { encerrarGrupo, excluirGrupo } from '@/actions/membros';
import { mandarLembrete } from '@/actions/avisos';
import { ligarAmigosKids, desligarAmigosKids } from '@/actions/kids';
import { lerRodaKids } from '@/lib/acesso-kids';
import { listarCriancas } from '@/lib/dados/kids';
import { CaixaKidsJunto } from '@/components/caixa-kids-junto';
import { criancas, kidsJuntoDoSorteio } from '@/lib/servicos/kids';
import { formatarData, formatarReais, hojeEmSaoPaulo } from '@/lib/servicos/datas';
import { papelNoKidsDaVisao, type VisaoDoGrupo } from '@/lib/visao-do-grupo';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

const pessoas = (n: number) => (n === 1 ? '1 pessoa' : `${n} pessoas`);
const pares = (n: number) => (n === 1 ? '1 par' : `${n} pares`);

/**
 * Tudo o que só a organizadora faz. Nem aqui aparece quem tirou quem. Na leitura do
 * administrador (`visao.leitura`), os dados do grupo aparecem em linhas, e cada botão sai
 * desabilitado (components/somente-leitura.tsx).
 */
export async function TelaOrganizar({ visao, grupo }: { visao: VisaoDoGrupo; grupo: Grupo }) {
  const id = visao.grupoId;
  const leitura = visao.leitura;
  const [participantes, casais, sorteio, kids] = await Promise.all([listarParticipantes(id), listarCasais(id), sorteioAtivo(id), lerRodaKids(id)]);
  const noSorteio = participantes.filter((p) => p.participa);
  const semLista = noSorteio.filter((p) => !p.listaPronta);
  const aberto = grupo.status === 'aberto';
  const encerrado = grupo.soLeitura;
  const linkSite = `${env.NEXT_PUBLIC_SITE_URL}${rota.grupo(id)}`;
  // A caixa "Sortear as crianças do Amigos Kids junto" e o lembrete depois do sorteio (RN-48).
  const organizoOKids = kids ? papelNoKidsDaVisao(visao, kids).organizoOKids : false;
  const prontas = kids && organizoOKids && kids.status === 'aberto' && aberto
    ? (await listarCriancas(id, visao.eu)).filter((c) => c.responsaveis.length > 0).length : 0;
  const kidsJunto = kidsJuntoDoSorteio({ ativo: !!kids, organizoOKids, sorteado: kids?.status === 'sorteado', criancasProntas: prontas });
  const criancasPorSortear = !!kids && organizoOKids && kids.status === 'aberto';

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Organizar"
        quemVe={leitura ? 'Só quem organiza vê esta página. Nem quem organiza vê quem tirou quem.' : 'Só você, que organiza, vê esta página. Nem você vê quem tirou quem.'} />
      <div className="sheet">
        <div className="wrap miolo secoes">
          {grupo.situacao === 'suspenso' ? (
            <section aria-labelledby="t-suspenso">
              <h2 className="slab h3" id="t-suspenso">Grupo suspenso</h2>
              <p>A administração suspendeu este grupo. Enquanto durar, nada da organização muda: nem sorteio, nem convite, nem a turma.</p>
              <Link className="btn btn-gold" href={rota.faleConosco()}>Fale conosco</Link>
            </section>
          ) : encerrado ? (
            <section aria-labelledby="t-copiar">
              <h2 className="slab h3" id="t-copiar">Ano que vem</h2>
              <p>O grupo encerrado fica só para leitura. Copie para começar o próximo com a mesma turma.</p>
              <Link className="btn btn-gold" href={rota.copiarGrupo(id)}>Copiar o grupo para o ano que vem</Link>
            </section>
          ) : (
            <>
              <section aria-labelledby="t-sorteio" className="sortear">
                <h2 className="slab h3" id="t-sorteio">Sorteio</h2>
                <div className="rows">
                  <div><span>Pessoas no sorteio</span><span className="v">{noSorteio.length}</span></div>
                  <div><span>Casais que não se tiram</span><span className="v">{pares(casais.length)}</span></div>
                  <div><span>Sem lista de desejos</span><span className={`v ${semLista.length ? 'no' : ''}`}>{pessoas(semLista.length)}</span></div>
                  <div><span>Sorteio</span><span className="v">{sorteio ? `feito em ${formatarData(hojeEmSaoPaulo(sorteio.criadoEm))}` : 'ainda não feito'}</span></div>
                </div>
                <div className="pilha" style={{ marginTop: 16 }}>
                  {aberto ? (
                    <>
                      <BotaoDeAcao
                        acao={fazerSorteio}
                        campos={{ grupoId: id }}
                        rotulo="Fazer o sorteio agora"
                        enviando="Sorteando"
                        confirmar={{
                          botao: `Sortear agora para ${pessoas(noSorteio.length)}`,
                          className: 'btn btn-green',
                          texto: (
                            <p>
                              {pessoas(noSorteio.length)} no sorteio, {pares(casais.length)} que não se tiram
                              {semLista.length ? ` e ${pessoas(semLista.length)} sem lista ainda` : ''}. Depois do sorteio, o convite fecha e ninguém mais entra.
                            </p>
                          ),
                        }}
                        extra={kidsJunto ? <CaixaKidsJunto kids={kidsJunto} /> : undefined}
                      />
                      <span className="hint">Cada um recebe um aviso e vê quem tirou. Se precisar, dá pra desfazer e sortear de novo, e todo mundo fica sabendo.</span>
                      {grupo.evitarParAnterior && grupo.grupoOrigemId ? <span className="hint">Quando dá, o sorteio evita repetir os pares do ano passado.</span> : null}
                    </>
                  ) : (
                    <>
                      <p className="sucesso">Sorteio número {sorteio?.numero} feito. Avise a turma para ver quem tirou.</p>
                      {criancasPorSortear && (
                        <p className="hint">As crianças do Amigos Kids ainda não foram sorteadas. <Link href={rota.amigosKids(id)}>Sortear as crianças no Amigos Kids</Link>.</p>
                      )}
                      <BotaoWhatsApp texto={`O sorteio do ${grupo.nome} saiu. Veja quem você tirou: ${linkSite}`} rotulo="Avisar a turma no WhatsApp" />
                      <BotaoDeAcao acao={sortearDeNovo} campos={{ grupoId: id }} rotulo="Sortear de novo" enviando="Sorteando" className="btn btn-outline"
                        confirmar={{ botao: 'Sortear de novo', texto: <p>O sorteio atual deixa de valer, as mensagens anônimas são apagadas e todo mundo é avisado de que o nome anterior não vale mais.</p> }} />
                      <BotaoDeAcao acao={desfazerSorteio} campos={{ grupoId: id }} rotulo="Desfazer o sorteio" enviando="Desfazendo" className="btn btn-outline"
                        confirmar={{ botao: 'Desfazer o sorteio', texto: <p>Os nomes sorteados e as mensagens anônimas são apagados, o convite reabre e todo mundo é avisado.</p> }} />
                    </>
                  )}
                  {semLista.length > 0 && (
                    <BotaoDeAcao acao={mandarLembrete} campos={{ grupoId: id }} rotulo="Mandar um lembrete para quem está sem lista" enviando="Mandando" className="btn btn-outline btn-com-icone" icone={<IconeSino />}
                      sucesso="Lembrete enviado para quem está sem lista." />
                  )}
                </div>
              </section>

              <section aria-labelledby="t-dados">
                <h2 className="slab h3" id="t-dados">Dados do grupo</h2>
                {leitura && (
                  <div className="rows" style={{ marginBottom: 12 }}>
                    <div><span>Nome</span><span className="v">{grupo.nome}</span></div>
                    <div><span>Dia da troca</span><span className="v">{grupo.dataTroca ? formatarData(grupo.dataTroca) : 'sem data'}</span></div>
                    <div><span>Valor</span><span className="v">{grupo.valorCentavos !== null ? `até ${formatarReais(grupo.valorCentavos)}` : 'sem valor'}</span></div>
                    <div><span>Local</span><span className="v">{grupo.localTroca ?? 'sem local'}</span></div>
                    <div><span>Limite de pessoas</span><span className="v">{grupo.limite}</span></div>
                    <div><span>Quem organiza participa</span><span className="v">{grupo.organizadorParticipa ? 'sim' : 'não'}</span></div>
                  </div>
                )}
                <ul className="rows atalhos com-icones">
                  {aberto && <li><Link href={rota.chamarATurma(id)}><span className="ico" aria-hidden="true"><IconeEnvelope /></span><span className="nm">Convite</span><span className="v"><span className="sr-only">, </span>link e código</span><span className="seta" aria-hidden="true">›</span></Link></li>}
                  {!leitura && <li><Link href={rota.editarGrupo(id)}><span className="ico" aria-hidden="true"><IconeLapis /></span><span className="nm">Editar nome, data, valor e regras</span><span className="seta" aria-hidden="true">›</span></Link></li>}
                  <li><Link href={rota.casais(id)}><span className="ico" aria-hidden="true"><IconePessoas /></span><span className="nm">Casais que não se tiram</span><span className="v"><span className="sr-only">, </span>{pares(casais.length)}</span><span className="seta" aria-hidden="true">›</span></Link></li>
                  {(!leitura || grupo.entrarPeloCelular) && <li><Link href={rota.celularesDoGrupo(id)}><span className="ico" aria-hidden="true"><IconeCadeado /></span><span className="nm">Entrar pelo celular</span><span className="v"><span className="sr-only">, </span>{grupo.entrarPeloCelular ? 'ligado' : 'desligado'}</span><span className="seta" aria-hidden="true">›</span></Link></li>}
                </ul>
              </section>

              <section aria-labelledby="t-kids">
                <h2 className="slab h3" id="t-kids">Amigos Kids</h2>
                {kids ? (
                  <>
                    <div className="rows">
                      <div><span>Crianças cadastradas</span><span className="v">{criancas(kids.totalCriancas)}</span></div>
                      <div><span>Sorteio das crianças</span><span className="v">{kids.status === 'sorteado' ? 'feito' : 'ainda não feito'}</span></div>
                    </div>
                    <ul className="rows atalhos" style={{ marginTop: 12 }}>
                      <li><Link href={rota.organizacaoKids(id)}><span className="nm">Organizar o Amigos Kids</span><span className="seta" aria-hidden="true">›</span></Link></li>
                      {!leitura && <li><Link href={rota.amigosKids(id)}><span className="nm">Ver as crianças do Amigos Kids</span><span className="seta" aria-hidden="true">›</span></Link></li>}
                    </ul>
                    <div className="pilha" style={{ marginTop: 16 }}>
                      {kids.status === 'sorteado' ? (
                        <p className="hint">O sorteio das crianças já foi feito. Desfaça o sorteio antes de desligar.</p>
                      ) : (
                      <BotaoDeAcao acao={desligarAmigosKids} campos={{ grupoId: id }} rotulo="Desligar o Amigos Kids" enviando="Desligando" className="btn btn-outline"
                        digitarParaConfirmar={{ rotulo: 'Digite desligar para confirmar', esperado: 'desligar' }}
                        confirmar={{ botao: 'Desligar o Amigos Kids', texto: <p>{kids.totalCriancas === 0 ? 'Ainda não há criança cadastrada. O Amigos Kids some para o grupo.' : `Desligar o Amigos Kids apaga ${kids.totalCriancas === 1 ? 'a criança cadastrada' : `as ${criancas(kids.totalCriancas)} cadastradas`} e tudo o que é delas neste grupo. Não dá para desfazer.`}</p> }} />
                      )}
                    </div>
                  </>
                ) : (
                  <div className="pilha">
                    <p>Um amigo secreto só das crianças, dentro deste grupo. Os responsáveis cadastram as crianças e veem por elas quem elas tiraram.</p>
                    <BotaoDeAcao acao={ligarAmigosKids} campos={{ grupoId: id }} rotulo="Ligar o Amigos Kids" enviando="Ligando" className="btn btn-gold"
                      sucesso="Amigos Kids ligado. A turma já foi avisada." />
                    <span className="hint">Ligado, todo o grupo vê o primeiro nome e a idade das crianças cadastradas. Ninguém de fora vê, nem na página do convite.</span>
                  </div>
                )}
              </section>

            </>
          )}

          <section aria-labelledby="t-fim" className="zona-perigo">
            <h2 className="slab h3" id="t-fim">{grupo.status === 'sorteado' ? 'Encerrar ou excluir' : 'Excluir o grupo'}</h2>
            <div className="pilha">
              {grupo.status === 'sorteado' && (
                <>
                  <p>A troca já aconteceu? Encerrado, o grupo fica só para leitura e, ano que vem, você copia.</p>
                  <BotaoDeAcao acao={encerrarGrupo} campos={{ grupoId: id }} rotulo="Encerrar o grupo" enviando="Encerrando" className="btn btn-outline"
                    confirmar={{ botao: 'Encerrar o grupo', texto: <p>A troca já aconteceu? O grupo fica só para leitura e não dá para reabrir. Ano que vem você copia o grupo.</p> }} />
                </>
              )}
              <p>{grupo.status === 'sorteado' ? 'Excluir não dá para desfazer.' : 'Não dá para desfazer.'}</p>
              <BotaoDeAcao acao={excluirGrupo} campos={{ grupoId: id }} rotulo="Excluir o grupo" enviando="Excluindo" className="btn btn-outline btn-perigo"
                digitarParaConfirmar={{ rotulo: `Digite ${grupo.nome} para confirmar`, esperado: grupo.nome }}
                confirmar={{ botao: 'Excluir para sempre', texto: <p>O grupo some para todo mundo, com sorteio, listas, mural e mensagens. Os membros recebem um aviso. Não dá para desfazer.</p> }} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
