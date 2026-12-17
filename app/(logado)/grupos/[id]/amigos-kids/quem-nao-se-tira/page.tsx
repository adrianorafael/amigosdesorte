import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirKidsAtivo, papelNoKids } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarCriancas, listarQuemNaoSeTira } from '@/lib/dados/kids';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeLixeira } from '@/components/icones';
import { FormParKids } from '@/components/form-par-kids';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { apagarParKids } from '@/actions/kids';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Quem não se tira' };

/**
 * Quem não se tira no Amigos Kids (spec 0002, RF-086, RN-55 e RN-57): todo o grupo vê os
 * irmãos ("da mesma casa", com a chave desligada), os pares marcados e o estado da chave.
 * Só quem organiza o Amigos Kids marca e tira pares, e só antes do sorteio das crianças.
 */
export default async function QuemNaoSeTira({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro, roda } = await exigirKidsAtivo(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const { organizoOKids } = papelNoKids(sessao, membro, roda);
  const edita = organizoOKids && grupo.status !== 'encerrado' && roda.status === 'aberto';
  const [pares, lista] = await Promise.all([listarQuemNaoSeTira(id, roda.irmaosPodemSeTirar), listarCriancas(id, sessao.usuarioId)]);
  const marcados = pares.filter((p) => !p.mesmaCasa);

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Quem não se tira" voltar={{ href: rota.amigosKids(id), rotulo: 'Amigos Kids' }}
        quemVe="Todo o grupo vê esta lista, para ninguém usar a regra escondido. No sorteio, as duas crianças de cada par não se tiram." />
      <div className="sheet">
        <div className="wrap miolo">
          <p className="hint" style={{ marginBottom: 14 }}>
            {roda.irmaosPodemSeTirar
              ? 'Irmãos podem se tirar. Os responsáveis vão saber quem tirou cada irmão.'
              : 'Irmãos não se tiram: crianças com um responsável em comum ficam de fora uma da outra.'}
          </p>
          {pares.length === 0 ? (
            <p>{roda.irmaosPodemSeTirar ? 'Nenhum par marcado. Todas as crianças podem tirar umas às outras.' : 'Só os irmãos não se tiram. Todas as outras crianças podem tirar umas às outras.'}</p>
          ) : (
            <ul className="rows">
              {pares.map((p) => (
                <li key={p.id ?? `${p.a.id}-${p.b.id}`}>
                  <span>
                    <b>{p.a.nome}</b> e <b>{p.b.nome}</b>
                    {p.mesmaCasa && <span className="sub" style={{ display: 'block' }}>da mesma casa</span>}
                  </span>
                  {edita && p.id !== null && (
                    <BotaoDeIcone acao={apagarParKids} campos={{ grupoId: id, id: String(p.id) }} rotulo={`Tirar ${p.a.nome} e ${p.b.nome} da lista`} icone={<IconeLixeira />} perigo />
                  )}
                </li>
              ))}
            </ul>
          )}
          {edita && lista.length >= 2 && (
            <section style={{ marginTop: 34 }}>
              <h2 className="slab h3" style={{ marginBottom: 12 }}>Marcar um par</h2>
              <FormParKids grupoId={id} criancas={lista.map((c) => ({ id: c.id, nome: c.nome }))} />
              {marcados.length > 0 && <p className="hint" style={{ marginTop: 12 }}>{marcados.length === 1 ? '1 par marcado' : `${marcados.length} pares marcados`}, de no máximo 50.</p>}
            </section>
          )}
          {organizoOKids && roda.status === 'sorteado' && <p className="hint" style={{ marginTop: 20 }}>Depois do sorteio das crianças, esta lista fica travada. Desfaça o sorteio para mudar.</p>}
        </div>
      </div>
    </div>
  );
}
