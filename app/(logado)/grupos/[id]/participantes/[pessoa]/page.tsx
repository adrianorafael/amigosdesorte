import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { lerParticipante, listarMeusDesejos, type Desejo } from '@/lib/dados/membros';
import { listaDeQuemEuTirei } from '@/lib/dados/segredo';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { Avatar } from '@/components/avatar';
import { ItemDeDesejo } from '@/components/item-de-desejo';
import { BotaoDenunciar } from '@/components/botao-denunciar';
import { IconeMensagem } from '@/components/icones';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Perfil' };

const desejos = (n: number) => (n === 1 ? '1 desejo' : `${n} desejos`);

/**
 * Perfil de uma pessoa na turma (spec 0005, RF-247 a RF-250). Junta o que o grupo já vê dela:
 * avatar, apelido, nome completo, "organiza" e a situação da lista. A lista em si só aparece
 * para a própria pessoa e para quem a tirou, depois de abrir a porta (RF-031 e RF-047). Para
 * todos os outros, a página tem a mesma forma com ou sem sorteio (RN-253). Quem não é do
 * grupo, ou pede alguém que não é, recebe 404 (RN-254).
 */
export default async function PerfilNaTurma({ params }: { params: Promise<{ id: string; pessoa: string }> }) {
  const { id, pessoa: pessoaId } = await params;
  if (!ehUuid(id) || !ehUuid(pessoaId)) notFound();
  const { sessao } = await exigirMembro(id);
  const [grupo, pessoa] = await Promise.all([lerGrupo(id), lerParticipante(id, pessoaId)]);
  if (!grupo || !pessoa) notFound();
  const eu = pessoa.usuarioId === sessao.usuarioId;
  const lista: Desejo[] | null = eu
    ? (pessoa.participa ? await listarMeusDesejos(id, sessao.usuarioId) : null)
    : await listaDeQuemEuTirei(id, sessao.usuarioId, pessoa.usuarioId);
  const aberto = grupo.status !== 'encerrado';

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo={pessoa.apelido} voltar={{ href: rota.participantes(id), rotulo: 'Turma' }}
        quemVe="Só quem está no grupo vê este perfil. Ninguém vê o e-mail nem o celular de ninguém." />
      <div className="sheet">
        <div className="wrap miolo secoes perfil">
          <section aria-labelledby="t-quem" className="perfil-cabeca">
            <h2 className="sr-only" id="t-quem">Quem é</h2>
            <Avatar id={pessoa.usuarioId} nome={pessoa.nomeCompleto} apelido={pessoa.apelido} avatar={pessoa.avatar} tamanho="g" />
            <div className="perfil-dados">
              <p className="perfil-nome">
                {pessoa.apelido}
                {eu && <span className="voce"> (você)</span>}
              </p>
              {pessoa.nomeCompleto && <p className="perfil-sub">{pessoa.nomeCompleto}</p>}
              <p className="perfil-selos">
                {pessoa.organizador && <span className="pilula organiza">organiza</span>}
                {pessoa.participa
                  ? <span className={`pilula ${pessoa.listaPronta ? 'ok' : 'no'}`}>{pessoa.listaPronta ? `Lista pronta, com ${desejos(pessoa.totalDesejos)}` : 'Ainda sem lista'}</span>
                  : <span className="pilula fora">Fora do sorteio</span>}
              </p>
            </div>
          </section>

          {eu && (
            <div className="perfil-acoes">
              <Link className="btn btn-outline btn-small" href={rota.avatarDaConta()}>Trocar o avatar</Link>
            </div>
          )}
          {!eu && (
            <div className="perfil-acoes">
              {aberto && (
                <Link className="btn btn-outline btn-small" href={rota.conversaPrivada(id, pessoa.usuarioId)}>
                  <IconeMensagem />Mandar mensagem
                </Link>
              )}
              <BotaoDenunciar tipo="apelido" oQue={`o apelido ${pessoa.apelido}`} campos={{ grupoId: id, id: pessoa.usuarioId }} comTexto />
            </div>
          )}

          {lista && (
            <section aria-labelledby="t-lista-perfil">
              <h2 className="slab h3" id="t-lista-perfil">{eu ? 'A sua lista' : `A lista de ${pessoa.apelido}`}</h2>
              {eu
                ? <p className="hint">Só você vê a lista aqui e, depois do sorteio, quem tirar você.</p>
                : <p className="hint">Só você vê esta lista aqui, porque tirou {pessoa.apelido}. Ninguém mais sabe disso.</p>}
              {lista.length ? (
                <ul className="ld-lista">
                  {lista.map((d) => (
                    <li key={d.id}>
                      <ItemDeDesejo d={d}>
                        {!eu && <BotaoDenunciar tipo="desejo" oQue="este desejo" campos={{ grupoId: id, id: String(d.id) }} />}
                      </ItemDeDesejo>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{eu ? 'Sua lista está vazia. Quem tirar você vai usar ela como dica.' : `${pessoa.apelido} ainda não escreveu a lista. Pergunte por mensagem anônima.`}</p>
              )}
              {eu && aberto && <Link className="btn btn-green" href={rota.listaDeDesejos(id)}>Editar a minha lista</Link>}
              {!eu && aberto && <Link className="btn btn-outline" href={rota.paraQuemTirei(id)}>Perguntar algo, sem se entregar</Link>}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
