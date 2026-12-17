import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirResponsavel } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { FormCrianca } from '@/components/form-crianca';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { DividirCuidado } from '@/components/dividir-cuidado';
import { tirarCrianca } from '@/actions/kids';
import { cancelarConviteKids, deixarDeCuidar } from '@/actions/kids-cuidado';
import { lerCuidado } from '@/lib/dados/kids-cuidado';
import { MAX_RESPONSAVEIS_POR_CRIANCA } from '@/lib/servicos/kids';

export const metadata: Metadata = { title: 'Editar a criança' };

/**
 * RF-083, RN-53: o responsável edita nome e idade e tira a criança do Amigos Kids. Com o
 * grupo encerrado, a edição fecha e sobra "Apagar os dados", que vale a qualquer momento.
 * RF-084, RN-54 (fatia 2): dividir o cuidado com outra pessoa do grupo e deixar de cuidar,
 * só com o Amigos Kids aberto.
 */
export default async function EditarCrianca({ params }: { params: Promise<{ id: string; criancaId: string }> }) {
  const { id, criancaId } = await params;
  if (!ehUuid(id) || !ehUuid(criancaId)) notFound();
  const { sessao, roda, crianca } = await exigirResponsavel(id, criancaId, { escrita: true });
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const encerrado = grupo.status === 'encerrado';
  const n = crianca.nome;
  const cuidado = await lerCuidado(id, criancaId);
  const aberto = !encerrado && roda.status === 'aberto';
  const outros = cuidado.responsaveis.filter((r) => r.usuarioId !== sessao.usuarioId);
  const souUnico = outros.length === 0;
  const cabeMais = cuidado.responsaveis.length + (cuidado.pendente ? 1 : 0) < MAX_RESPONSAVEIS_POR_CRIANCA;

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo={`Dados de ${n}`}
        quemVe="Só as pessoas deste grupo veem o nome e a idade. Fora do grupo, ninguém." />
      <div className="sheet">
        <div className="wrap miolo secoes estreito">
          {encerrado ? (
            <p>Este grupo já foi encerrado. Os dados de {n} ficam só para leitura, e você pode apagar tudo quando quiser.</p>
          ) : (
            <section aria-labelledby="t-dados-crianca">
              <h2 className="sr-only" id="t-dados-crianca">Nome e idade</h2>
              <FormCrianca modo="editar" grupoId={id} criancaId={criancaId}
                valores={{ nome: n, idadeValor: String(crianca.idadeValor), idadeUnidade: crianca.idadeUnidade }} />
            </section>
          )}

          <section aria-labelledby="t-cuidado">
            <h2 className="slab h3" id="t-cuidado">Quem cuida de {n}</h2>
            <div className="rows">
              {cuidado.responsaveis.map((r) => (
                <div key={r.usuarioId}><span>{r.usuarioId === sessao.usuarioId ? 'Você' : r.apelido}</span><span className="v">Responsável</span></div>
              ))}
              {cuidado.pendente && (
                <div><span>{cuidado.pendente.apelido}</span><span className="v">Convite enviado</span></div>
              )}
            </div>
            {cuidado.pendente && aberto && (
              <div style={{ marginTop: 14 }}>
                <p className="sucesso" role="status">Convite enviado para {cuidado.pendente.apelido}. Até a resposta, o convite aparece nos avisos dessa pessoa.</p>
                <BotaoDeAcao acao={cancelarConviteKids} campos={{ grupoId: id, criancaId }} className="btn btn-outline btn-small"
                  rotulo="Cancelar o convite" enviando="Cancelando" />
              </div>
            )}
            {aberto && cabeMais && (
              <div style={{ marginTop: 14 }}>
                <p className="hint">Convide a mãe, o pai, a avó ou quem mais cuida de {n} neste grupo. Os dois veem e fazem as mesmas coisas por {n}. No máximo 2 responsáveis.</p>
                {cuidado.candidatos.length ? (
                  <DividirCuidado grupoId={id} criancaId={criancaId} nome={n} candidatos={cuidado.candidatos} />
                ) : (
                  <p>Ainda não há outra pessoa no grupo para dividir o cuidado.</p>
                )}
              </div>
            )}
            {!encerrado && roda.status === 'sorteado' && (
              <p className="hint" style={{ marginTop: 14 }}>O sorteio das crianças já foi feito. Dividir o cuidado e deixar de cuidar ficam fechados até quem organiza desfazer o sorteio.</p>
            )}
          </section>

          {aberto && (
            <section aria-labelledby="t-deixar">
              <h2 className="slab h3" id="t-deixar">Deixar de cuidar de {n}</h2>
              <p className="hint">{souUnico
                ? `Só você cuida de ${n}. Se deixar de cuidar, ${n} sai do Amigos Kids.`
                : `${outros.map((o) => o.apelido).join(' e ')} continua cuidando de ${n}.`}</p>
              <BotaoDeAcao acao={deixarDeCuidar} campos={{ grupoId: id, criancaId }} className="btn btn-outline" enviando="Saindo"
                rotulo={`Deixar de cuidar de ${n}`}
                confirmar={{
                  botao: `Deixar de cuidar de ${n}`,
                  texto: <p>{souUnico
                    ? `Só você cuida de ${n}. Deixar de cuidar tira ${n} do Amigos Kids e apaga os dados e a lista de desejos de ${n}. Não dá para desfazer.`
                    : `Você deixa de ver a ficha e a lista de ${n}. ${outros.map((o) => o.apelido).join(' e ')} continua cuidando.`}</p>,
                }} />
            </section>
          )}

          <section aria-labelledby="t-tirar" className="zona-perigo">
            <h2 className="slab h3" id="t-tirar">{encerrado ? `Apagar os dados de ${n}` : `Tirar ${n} do Amigos Kids`}</h2>
            {!encerrado && roda.status === 'sorteado' ? (
              <p>O sorteio das crianças já foi feito. Fale com quem organiza o Amigos Kids para tirar {n}.</p>
            ) : (
              <BotaoDeAcao acao={tirarCrianca} campos={{ grupoId: id, criancaId }} className="btn btn-outline" enviando="Apagando"
                rotulo={encerrado ? `Apagar os dados de ${n}` : `Tirar ${n} do Amigos Kids`}
                confirmar={{
                  botao: encerrado ? `Apagar os dados de ${n}` : `Tirar ${n} do Amigos Kids`,
                  texto: <p>{encerrado ? `Apagar os dados de ${n} tira o nome, a idade e tudo o que é de ${n} neste grupo. Não dá para desfazer.` : `Tirar ${n} do Amigos Kids apaga os dados de ${n} neste grupo. Não dá para desfazer.`}</p>,
                }} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
