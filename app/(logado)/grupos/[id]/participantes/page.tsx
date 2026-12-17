import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarParticipantes } from '@/lib/dados/membros';
import { listarBloqueados } from '@/lib/dados/membresia';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { MenuDeOpcoes } from '@/components/menu-de-opcoes';
import { IconeMensagem } from '@/components/icones';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { liberarParticipante, removerParticipante, transferirOrganizacao } from '@/actions/membros';
import { BotaoDenunciar } from '@/components/botao-denunciar';
import { Avatar } from '@/components/avatar';
import { lerRodaKids } from '@/lib/acesso-kids';
import { criancasQueSaemComAPessoa } from '@/lib/dados/kids-sorteio';

const juntarNomes = (n: string[]) => (n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`);

export const metadata: Metadata = { title: 'Turma' };

export default async function Participantes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const souOrg = membro.papel === 'organizador';
  const [pessoas, bloqueados] = await Promise.all([listarParticipantes(id), souOrg ? listarBloqueados(id) : Promise.resolve([])]);
  const podeRemover = souOrg && grupo.status !== 'encerrado';
  // RN-56: com o sorteio das crianças feito, a confirmação diz quais crianças saem junto.
  const kids = podeRemover ? await lerRodaKids(id) : null;
  const criancasQueSaem = new Map<string, string[]>();
  if (kids?.status === 'sorteado') {
    for (const p of pessoas) criancasQueSaem.set(p.usuarioId, await criancasQueSaemComAPessoa(id, p.usuarioId));
  }
  // Mesmas condições da conversa com nome (outraPessoaDoGrupo): outra pessoa, do mesmo grupo, com o grupo ainda aberto.
  const mensagensValem = grupo.status !== 'encerrado';
  return (
    <div className="tela-grupo">
      <TopoDoGrupo naAba grupoId={id} nome={grupo.nome} titulo="Turma"
        quemVe={`${grupo.totalMembros} de ${grupo.limite} pessoas. Só quem entrou no grupo vê esta lista. Ninguém vê o e-mail de ninguém.`} />
      <div className="sheet">
        <div className="wrap miolo">
          {souOrg && grupo.status === 'aberto' && (
            <div className="turma-convidar">
              <p>{pessoas.length === 1 ? 'Só você por enquanto.' : 'Falta alguém?'} Mande o link ou o código do grupo.</p>
              <Link className="btn btn-gold btn-small" href={rota.chamarATurma(id)}>Convidar</Link>
            </div>
          )}
          {!souOrg && pessoas.length === 1 && <p>Só você por enquanto.</p>}
          <ul className="rows pp lista-pessoas">
            {pessoas.map((p) => {
              const eu = p.usuarioId === sessao.usuarioId;
              // O selo aparece à direita em telas largas e embaixo do nome em telas estreitas (só um fica visível).
              const estado = p.participa
                ? <span className={`pilula ${p.listaPronta ? 'ok' : 'no'}`}>{p.listaPronta ? 'lista pronta' : 'sem lista ainda'}</span>
                : <span className="pilula fora">fora do sorteio</span>;
              return (
                <li key={p.usuarioId}>
                  <Avatar id={p.usuarioId} nome={p.nomeCompleto} apelido={p.apelido} avatar={p.avatar} />
                  <span className="quem">
                    <span className="nm">
                      <Link className="nome-perfil" href={rota.perfilNoGrupo(id, p.usuarioId)}>{p.apelido}</Link>
                      {eu ? <span className="voce"> (você)</span> : null}
                      {!eu && <BotaoDenunciar tipo="apelido" oQue={`o apelido ${p.apelido}`} campos={{ grupoId: id, id: p.usuarioId }} />}
                      {p.organizador ? <span className="pilula organiza">organiza</span> : null}
                    </span>
                    <span className="sub">{p.nomeCompleto}</span>
                    <span className="estado-estreito">{estado}</span>
                  </span>
                  <span className="estado-largo">{estado}</span>
                  {mensagensValem && (
                    !eu
                      ? (
                        <Link className="opcoes-botao mensagem" href={rota.conversaPrivada(id, p.usuarioId)} aria-label={`Mandar mensagem para ${p.apelido}`}>
                          <IconeMensagem />
                        </Link>
                      )
                      : <span className="mensagem-vaga" aria-hidden="true" />
                  )}
                  {podeRemover && (
                    !p.organizador
                      ? (
                        <MenuDeOpcoes rotulo={`Opções para ${p.apelido}`} itens={[
                          // A conta de convidado não recebe a organização (spec 0004, RF-239).
                          ...(p.convidado ? [] : [{
                            rotulo: 'Passar a organização',
                            confirmar: {
                              acao: transferirOrganizacao, campos: { grupoId: id, usuarioId: p.usuarioId },
                              titulo: `Passar a organização para ${p.apelido}?`, botao: 'Passar a organização', enviando: 'Passando', classeBotao: 'btn btn-green',
                              texto: <p>{p.apelido} passa a organizar o grupo e você vira participante. Só {p.apelido} poderá desfazer isso.</p>,
                            },
                          }]),
                          {
                            rotulo: 'Remover do grupo', perigo: true,
                            confirmar: {
                              acao: removerParticipante, campos: { grupoId: id, usuarioId: p.usuarioId },
                              titulo: `Remover ${p.apelido} do grupo?`, botao: 'Remover', enviando: 'Removendo',
                              texto: <>
                                {grupo.status === 'sorteado'
                                  ? <p>Isso desfaz o sorteio. Você vai precisar sortear de novo, e todo mundo é avisado. A lista de desejos de {p.apelido} neste grupo é apagada.</p>
                                  : <p>{p.apelido} sai do grupo e a lista de desejos neste grupo é apagada. A pessoa não volta pelo mesmo convite até você liberar. Se quiser, gere um código novo depois.</p>}
                                {(criancasQueSaem.get(p.usuarioId)?.length ?? 0) > 0 && (
                                  <p>Isso também tira {juntarNomes(criancasQueSaem.get(p.usuarioId)!)} do Amigos Kids e desfaz o sorteio das crianças.</p>
                                )}
                              </>,
                            },
                          },
                        ]} />
                      )
                      : <span className="opcoes-vaga" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ul>
          {souOrg && bloqueados.length > 0 && (
            <section style={{ marginTop: 34 }}>
              <h2 className="slab h3">Removidos</h2>
              <span className="hint">Estas pessoas não voltam pelo convite até você liberar.</span>
              <div className="rows">
                {bloqueados.map((b) => (
                  <div key={b.usuarioId}>
                    <span>{b.apelido}</span>
                    <BotaoDeAcao acao={liberarParticipante} campos={{ grupoId: id, usuarioId: b.usuarioId }} rotulo="Liberar" enviando="Liberando" className="btn btn-outline btn-small" />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
