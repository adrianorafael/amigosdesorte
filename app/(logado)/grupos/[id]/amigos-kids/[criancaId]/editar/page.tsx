import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirResponsavel } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { FormCrianca } from '@/components/form-crianca';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { tirarCrianca } from '@/actions/kids';

export const metadata: Metadata = { title: 'Editar a criança' };

/**
 * RF-083, RN-53: o responsável edita nome e idade e tira a criança do Amigos Kids. Com o
 * grupo encerrado, a edição fecha e sobra "Apagar os dados", que vale a qualquer momento.
 */
export default async function EditarCrianca({ params }: { params: Promise<{ id: string; criancaId: string }> }) {
  const { id, criancaId } = await params;
  if (!ehUuid(id) || !ehUuid(criancaId)) notFound();
  const { roda, crianca } = await exigirResponsavel(id, criancaId);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const encerrado = grupo.status === 'encerrado';
  const n = crianca.nome;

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
