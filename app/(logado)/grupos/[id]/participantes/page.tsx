import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarParticipantes } from '@/lib/dados/membros';
import { listarBloqueados } from '@/lib/dados/membresia';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { removerParticipante, liberarParticipante, transferirOrganizacao } from '@/actions/membros';

export const metadata: Metadata = { title: 'Quem está no grupo' };

export default async function Participantes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const souOrg = membro.papel === 'organizador';
  const [pessoas, bloqueados] = await Promise.all([listarParticipantes(id), souOrg ? listarBloqueados(id) : Promise.resolve([])]);
  const podeRemover = souOrg && grupo.status !== 'encerrado';
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Quem está no grupo"
        quemVe={`${grupo.totalMembros} de ${grupo.limite} pessoas. Só quem entrou no grupo vê esta lista. Ninguém vê o e-mail de ninguém.`} />
      <div className="sheet">
        <div className="wrap miolo">
          {pessoas.length === 1 && <p>Só você por enquanto. Chame a turma.</p>}
          <div className="rows pp">
            {pessoas.map((p) => (
              <div key={p.usuarioId} style={{ flexWrap: 'wrap' }}>
                <span>
                  <span className="nm">{p.apelido}{p.usuarioId === sessao.usuarioId ? ' (você)' : ''}</span>
                  <span className="sub" style={{ display: 'block', color: 'var(--ink-2)' }}>
                    {p.nomeCompleto}{p.organizador ? ' · organiza' : ''}{!p.participa ? ' · só organiza, fora do sorteio' : ''}
                  </span>
                </span>
                {p.participa ? <span className={`v ${p.listaPronta ? 'ok' : 'no'}`}>{p.listaPronta ? 'lista pronta' : 'sem lista ainda'}</span> : null}
                {podeRemover && !p.organizador && (
                  <div style={{ width: '100%', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <BotaoDeAcao acao={removerParticipante} campos={{ grupoId: id, usuarioId: p.usuarioId }} rotulo={`Remover ${p.apelido}`} enviando="Removendo"
                      className="btn-link" confirmar={{
                        botao: `Remover ${p.apelido}`,
                        texto: grupo.status === 'sorteado'
                          ? <p>Remover {p.apelido} desfaz o sorteio. Você vai precisar sortear de novo, e todo mundo é avisado. A lista de desejos de {p.apelido} neste grupo é apagada.</p>
                          : <p>{p.apelido} sai do grupo e a lista de desejos neste grupo é apagada. A pessoa não volta pelo mesmo convite até você liberar. Se quiser, gere um código novo depois.</p>,
                      }} />
                    <BotaoDeAcao acao={transferirOrganizacao} campos={{ grupoId: id, usuarioId: p.usuarioId }} rotulo="Passar a organização" enviando="Passando"
                      className="btn-link" confirmar={{ botao: `Passar para ${p.apelido}`, className: 'btn btn-green', texto: <p>{p.apelido} passa a organizar o grupo e você vira participante. Só {p.apelido} poderá desfazer isso.</p> }} />
                  </div>
                )}
              </div>
            ))}
          </div>
          {souOrg && bloqueados.length > 0 && (
            <section style={{ marginTop: 34 }}>
              <h2 className="slab h3">Removidos</h2>
              <span className="hint">Estas pessoas não voltam pelo convite até você liberar.</span>
              <div className="rows">
                {bloqueados.map((b) => (
                  <div key={b.usuarioId}>
                    <span>{b.apelido}</span>
                    <BotaoDeAcao acao={liberarParticipante} campos={{ grupoId: id, usuarioId: b.usuarioId }} rotulo="Liberar" enviando="Liberando" className="btn-link" />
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
