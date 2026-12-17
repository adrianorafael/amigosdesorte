import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarParticipantes } from '@/lib/dados/membros';
import { listarBloqueados } from '@/lib/dados/membresia';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { OpcoesDoParticipante } from '@/components/opcoes-do-participante';
import { IconeMensagem } from '@/components/icones';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { liberarParticipante } from '@/actions/membros';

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
  // Mesmas condições da conversa com nome (outraPessoaDoGrupo): outra pessoa, do mesmo grupo, com o grupo ainda aberto.
  const mensagensValem = grupo.status !== 'encerrado';
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Quem está no grupo"
        quemVe={`${grupo.totalMembros} de ${grupo.limite} pessoas. Só quem entrou no grupo vê esta lista. Ninguém vê o e-mail de ninguém.`} />
      <div className="sheet">
        <div className="wrap miolo">
          {pessoas.length === 1 && <p>Só você por enquanto. Chame a turma.</p>}
          <ul className="rows pp lista-pessoas">
            {pessoas.map((p) => {
              const eu = p.usuarioId === sessao.usuarioId;
              // O selo aparece à direita em telas largas e embaixo do nome em telas estreitas (só um fica visível).
              const estado = p.participa
                ? <span className={`pilula ${p.listaPronta ? 'ok' : 'no'}`}>{p.listaPronta ? 'lista pronta' : 'sem lista ainda'}</span>
                : <span className="pilula fora">fora do sorteio</span>;
              return (
                <li key={p.usuarioId}>
                  <span className="avatar" aria-hidden="true">{p.apelido.trim().charAt(0).toLocaleUpperCase('pt-BR')}</span>
                  <span className="quem">
                    <span className="nm">
                      {p.apelido}
                      {eu ? <span className="voce"> (você)</span> : null}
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
                      ? <OpcoesDoParticipante grupoId={id} usuarioId={p.usuarioId} apelido={p.apelido} sorteado={grupo.status === 'sorteado'} />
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
