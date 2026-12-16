import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { codigoAtivoDoGrupo } from '@/lib/dados/convites';
import { listarParticipantes, listarMeusDesejos, listarRecados, listarCasais, sorteioAtivo, jaAbriuAPorta, marcarMuralVisto } from '@/lib/dados/membros';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { ChameATurma } from '@/components/chame-a-turma';
import { FormRecado } from '@/components/form-recado';
import { Lembrete } from '@/components/lembrete';
import { CapaPorta } from '@/components/porta';
import { BotaoWhatsApp } from '@/components/botao-whatsapp';
import { fazerSorteio, sortearDeNovo, desfazerSorteio } from '@/actions/sorteio';
import { gerarCodigoNovo } from '@/actions/grupo';
import { apagarRecado } from '@/actions/conteudo';
import { sairDoGrupo, encerrarGrupo, excluirGrupo } from '@/actions/membros';
import { mandarLembrete } from '@/actions/avisos';
import { diasEntre, formatarData, formatarReais, hojeEmSaoPaulo, somarDias, textoDias } from '@/lib/servicos/datas';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Grupo' };

function quando(data: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(data);
}

export default async function PaginaDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const souOrg = membro.papel === 'organizador';
  const [participantes, desejos, mural, casais, sorteio, codigo] = await Promise.all([
    listarParticipantes(id),
    listarMeusDesejos(id, sessao.usuarioId),
    listarRecados(id),
    listarCasais(id),
    sorteioAtivo(id),
    codigoAtivoDoGrupo(id),
  ]);
  const abri = sorteio ? await jaAbriuAPorta(sorteio.sorteioId, sessao.usuarioId) : null;
  await marcarMuralVisto(id, sessao.usuarioId);

  const hoje = hojeEmSaoPaulo();
  const dias = grupo.dataTroca ? diasEntre(hoje, grupo.dataTroca) : null;
  const semLista = participantes.filter((p) => p.participa && !p.listaPronta);
  const noSorteio = participantes.filter((p) => p.participa);
  const organizadora = participantes.find((p) => p.organizador);
  const encerrado = grupo.status === 'encerrado';
  const urlConvite = codigo ? `${env.NEXT_PUBLIC_SITE_URL}${rota.convite(codigo)}` : '';
  const linkSite = `${env.NEXT_PUBLIC_SITE_URL}${rota.grupo(id)}`;
  const pessoas = (n: number) => (n === 1 ? '1 pessoa' : `${n} pessoas`);

  const tira = grupo.dataTroca ? Number(grupo.dataTroca.slice(8, 10)) : null;
  const diaHoje = Number(hoje.slice(8, 10));

  return (
    <div className="tela-grupo">
      <section className="wrap hero">
        <div>
          {!encerrado && dias !== null && dias >= 0 && (
            <p className="count"><b>{dias === 0 ? 'Hoje' : textoDias(dias)}</b>{dias === 0 ? 'é o dia da troca' : `até a troca, ${formatarData(grupo.dataTroca!, 'dia-da-semana')}`}</p>
          )}
          {encerrado && <p className="count"><b>Encerrado</b>Este amigo secreto já aconteceu.</p>}
          <h1 className="slab h1">{grupo.nome}</h1>
          {grupo.descricao && <p className="lead">{grupo.descricao}</p>}
        </div>
        <div>
          {tira !== null && dias !== null && dias >= 0 && dias <= 30 ? (
            <div className="strip" aria-hidden="true">
              <div className="door today">{diaHoje}</div>
              {[1, 2].map((k) => (dias > k ? <div key={k} className="door">{Number((somarDias(hoje, k)).slice(8, 10))}</div> : null))}
              <div className="door big"><span>troca</span><b>{tira}</b></div>
            </div>
          ) : (
            <div className="strip" aria-hidden="true"><CapaPorta arte={grupo.capaArte} fotoUrl={grupo.capaTipo === 'foto' ? rota.capaDoGrupo(id) : null} /></div>
          )}
          <div className="rows meta">
            <div><span>Participantes</span><span className="v">{grupo.totalMembros} de {grupo.limite}</span></div>
            {grupo.valorCentavos !== null && <div><span>Valor</span><span className="v">até {formatarReais(grupo.valorCentavos)}</span></div>}
            {grupo.localTroca && <div><span>Local</span><span className="v">{grupo.localTroca}</span></div>}
            <div><span>Organização</span><span className="v">{souOrg ? 'você' : organizadora?.apelido}</span></div>
            <div><span>Sorteio</span><span className="v">{sorteio ? `feito em ${formatarData(hojeDe(sorteio.criadoEm))}` : 'ainda não feito'}</span></div>
          </div>
        </div>
      </section>

      <div className="sheet">
        <div className="wrap inner">
          <div className="col">
            {membro.participaSorteio && sorteio && (
              <section>
                <h2 className="slab h3">Sua porta</h2>
                <span className="hint">{abri ? 'Você já sabe quem tirou. Dá para abrir de novo quando quiser.' : 'O sorteio saiu. Abra a sua porta para descobrir quem você tirou.'}</span>
                <Link className="btn btn-red" href={rota.minhaPorta(id)}>{abri ? 'Ver quem eu tirei' : 'Abrir a minha porta'}</Link>
                <p style={{ marginTop: 12 }}><Link className="edit" href={rota.mensagens(id)}>Mensagens anônimas</Link></p>
              </section>
            )}

            {souOrg && !encerrado && (
              <section className="sortear">
                <h2 className="slab h3">Hora do sorteio</h2>
                <span className="hint">Só você, que organiza, vê esta parte. Nem você vê quem tirou quem.</span>
                <div className="rows">
                  <div><span>Pessoas no sorteio</span><span className="v">{noSorteio.length}</span></div>
                  <div><span>Casais que não se tiram</span><span className="v"><Link className="edit" href={rota.casais(id)}>{casais.length === 1 ? '1 par' : `${casais.length} pares`}, ver</Link></span></div>
                  <div><span>Sem lista de desejos</span><span className={`v ${semLista.length ? 'no' : ''}`}>{pessoas(semLista.length)}</span></div>
                </div>
                {grupo.status === 'aberto' ? (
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
                            {pessoas(noSorteio.length)} no sorteio, {casais.length === 1 ? '1 par' : `${casais.length} pares`} que não se tiram
                            {semLista.length ? ` e ${pessoas(semLista.length)} sem lista ainda` : ''}. Depois do sorteio, o convite fecha e ninguém mais entra.
                          </p>
                        ),
                      }}
                    />
                    <span className="hint after">Cada um recebe um aviso e abre a própria porta. Se precisar, dá pra desfazer e sortear de novo, e todo mundo fica sabendo.</span>
                  </>
                ) : (
                  <>
                    <p className="sucesso" style={{ marginTop: 16 }}>Sorteio número {sorteio?.numero} feito. Avise a turma para abrir a porta.</p>
                    <BotaoWhatsApp texto={`O sorteio do ${grupo.nome} saiu. Abra a sua porta: ${linkSite}`} rotulo="Avisar a turma no WhatsApp" />
                    <BotaoDeAcao
                      acao={sortearDeNovo}
                      campos={{ grupoId: id }}
                      rotulo="Sortear de novo"
                      enviando="Sorteando"
                      className="btn btn-outline"
                      confirmar={{ botao: 'Sortear de novo', texto: <p>O sorteio atual deixa de valer, as mensagens anônimas são apagadas e todo mundo é avisado de que o nome anterior não vale mais.</p> }}
                    />
                    <BotaoDeAcao
                      acao={desfazerSorteio}
                      campos={{ grupoId: id }}
                      rotulo="Desfazer o sorteio"
                      enviando="Desfazendo"
                      className="btn btn-outline"
                      confirmar={{ botao: 'Desfazer o sorteio', texto: <p>Os nomes sorteados e as mensagens anônimas são apagados, o convite reabre e todo mundo é avisado.</p> }}
                    />
                    <BotaoDeAcao
                      acao={encerrarGrupo}
                      campos={{ grupoId: id }}
                      rotulo="Encerrar o grupo"
                      enviando="Encerrando"
                      className="btn btn-outline"
                      confirmar={{ botao: 'Encerrar o grupo', texto: <p>A troca já aconteceu? O grupo fica só para leitura e não dá para reabrir. Ano que vem você copia o grupo.</p> }}
                    />
                  </>
                )}
              </section>
            )}

            {!encerrado && (
              <section>
                <h2 className="slab h3">Chame a turma</h2>
                {grupo.status === 'aberto' && codigo ? (
                  <>
                    <span className="hint">Quem abre o link e faz o cadastro já entra no grupo.</span>
                    <ChameATurma codigo={codigo} url={urlConvite} nomeDoGrupo={grupo.nome} />
                    {souOrg && (
                      <BotaoDeAcao
                        acao={gerarCodigoNovo}
                        campos={{ grupoId: id }}
                        rotulo="Gerar código novo"
                        enviando="Gerando"
                        className="btn-link renew"
                        confirmar={{ botao: 'Gerar código novo', className: 'btn btn-green', texto: <p>O link e o código antigos param de funcionar. Quem já entrou continua no grupo.</p> }}
                      />
                    )}
                  </>
                ) : (
                  <span className="hint">O sorteio já foi feito, então o convite está fechado.</span>
                )}
              </section>
            )}

            {membro.participaSorteio && (
              <section>
                <h2 className="slab h3">Minha lista de desejos</h2>
                <span className="hint">Quem te tirar vê esta lista. Você não sabe quem é.</span>
                {desejos.length ? (
                  <div className="rows wl">
                    {desejos.map((d) => (
                      <div key={d.id}><span>{d.titulo}</span>{d.precoCentavos !== null && <span className="v">{formatarReais(d.precoCentavos)}</span>}</div>
                    ))}
                  </div>
                ) : (
                  <p>Sua lista está vazia. Quem te tirar vai agradecer uma dica.</p>
                )}
                <Link className="more" href={rota.listaDeDesejos(id)}>{encerrado ? 'Ver a lista' : desejos.length ? 'Editar a lista' : 'Adicionar um desejo'}</Link>
              </section>
            )}
          </div>

          <section>
            <h2 className="slab h3">Quem está no grupo</h2>
            <span className="hint">Só quem entrou no grupo vê esta lista. Nem quem organiza vê quem tirou quem.</span>
            <div className="rows pp">
              {participantes.slice(0, 8).map((p) => (
                <div key={p.usuarioId}>
                  <span className="nm">{p.apelido}{p.usuarioId === sessao.usuarioId ? ' (você)' : ''}{p.organizador ? ', organiza' : ''}</span>
                  {p.participa ? <span className={`v ${p.listaPronta ? 'ok' : 'no'}`}>{p.listaPronta ? 'lista pronta' : 'sem lista ainda'}</span> : <span className="v">só organiza</span>}
                </div>
              ))}
            </div>
            <Link className="more" href={rota.participantes(id)}>
              {participantes.length === 1 ? 'Ver a lista completa' : souOrg ? `Ver as ${participantes.length} pessoas e remover alguém` : `Ver as ${participantes.length} pessoas`}
            </Link>
            {souOrg && !encerrado && semLista.length > 0 && (
              <Lembrete>
                {semLista.length === 1 ? 'Uma pessoa ainda não escreveu a lista.' : `${semLista.length} pessoas ainda não escreveram a lista.`}{' '}
                <span style={{ display: 'inline-block' }}>
                  <BotaoDeAcao acao={mandarLembrete} campos={{ grupoId: id }} rotulo="Mandar um lembrete" enviando="Mandando" className="btn-link edit"
                    sucesso="Lembrete enviado para quem está sem lista." />
                </span>
              </Lembrete>
            )}

            <div className="mural">
              <h2 className="slab h3">Mural do grupo</h2>
              <span className="hint">Recado para todo mundo, com nome. Para falar sem se identificar, use as mensagens anônimas depois do sorteio.</span>
              {!encerrado && <FormRecado grupoId={id} />}
              {mural.recados.length ? (
                <div className="rows">
                  {mural.recados.map((r) => (
                    <div key={r.id}>
                      <p><b>{r.apelido}</b>{r.texto} <small>{quando(r.criadoEm)}</small></p>
                      {(souOrg || r.autorId === sessao.usuarioId) && !encerrado && (
                        <BotaoDeAcao acao={apagarRecado} campos={{ grupoId: id, id: String(r.id) }} rotulo="Apagar" enviando="Apagando" className="btn-link"
                          confirmar={{ botao: 'Apagar recado', texto: <p>O recado some para todo mundo.</p> }} />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ marginTop: 12 }}>Ninguém escreveu ainda. Combine o lugar e a hora por aqui.</p>
              )}
            </div>

            <div className="pilha" style={{ marginTop: 40 }}>
              {souOrg && !encerrado && <Link className="btn btn-outline" href={rota.editarGrupo(id)}>Editar o grupo</Link>}
              {souOrg && encerrado && <Link className="btn btn-gold" href={rota.copiarGrupo(id)}>Copiar o grupo para o ano que vem</Link>}
              {!souOrg && grupo.status !== 'sorteado' && (
                <BotaoDeAcao acao={sairDoGrupo} campos={{ grupoId: id }} rotulo="Sair do grupo" enviando="Saindo" className="btn btn-outline"
                  confirmar={{ botao: 'Sair do grupo', texto: <p>Sua lista de desejos neste grupo é apagada. Seus recados ficam no mural.</p> }} />
              )}
              {souOrg && (
                <BotaoDeAcao acao={excluirGrupo} campos={{ grupoId: id }} rotulo="Excluir o grupo" enviando="Excluindo" className="btn btn-outline"
                  digitarParaConfirmar={{ rotulo: `Digite ${grupo.nome} para confirmar`, esperado: grupo.nome }}
                  confirmar={{ botao: 'Excluir para sempre', texto: <p>O grupo some para todo mundo, com sorteio, listas, mural e mensagens. Os membros recebem um aviso. Não dá para desfazer.</p> }} />
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function hojeDe(d: Date): string {
  return hojeEmSaoPaulo(d);
}
