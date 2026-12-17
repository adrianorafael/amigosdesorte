import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarParticipantes, listarMeusDesejos, sorteioAtivo, jaAbriuAPorta, contarRecadosNovos } from '@/lib/dados/membros';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { Lembrete } from '@/components/lembrete';
import { CapaPorta } from '@/components/porta';
import { BotaoWhatsApp } from '@/components/botao-whatsapp';
import { fazerSorteio } from '@/actions/sorteio';
import { sairDoGrupo } from '@/actions/membros';
import { mandarLembrete } from '@/actions/avisos';
import { diasEntre, formatarData, formatarReais, hojeEmSaoPaulo, somarDias, textoDias } from '@/lib/servicos/datas';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  await exigirMembro(id); // o nome só vai para o título de quem é do grupo
  const grupo = await lerGrupo(id);
  return { title: grupo?.nome ?? 'Grupo' };
}

const pessoas = (n: number) => (n === 1 ? '1 pessoa' : `${n} pessoas`);

/**
 * Página do grupo: o hero, um cartão "Seu próximo passo" com uma única ação principal
 * (conforme o estado do grupo e o papel) e a lista de atalhos "Neste grupo". O resto mora
 * nas subpáginas: lista de desejos, participantes, mural, chamar a turma e organização.
 */
export default async function PaginaDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const souOrg = membro.papel === 'organizador';
  const participa = membro.participaSorteio;
  const [participantes, desejos, sorteio, recadosNovos] = await Promise.all([
    listarParticipantes(id),
    listarMeusDesejos(id, sessao.usuarioId),
    sorteioAtivo(id),
    contarRecadosNovos(id, sessao.usuarioId),
  ]);
  const abri = sorteio ? await jaAbriuAPorta(sorteio.sorteioId, sessao.usuarioId) : null;

  const hoje = hojeEmSaoPaulo();
  const dias = grupo.dataTroca ? diasEntre(hoje, grupo.dataTroca) : null;
  const semLista = participantes.filter((p) => p.participa && !p.listaPronta);
  const noSorteio = participantes.filter((p) => p.participa);
  const organizadora = participantes.find((p) => p.organizador);
  const aberto = grupo.status === 'aberto';
  const sorteado = grupo.status === 'sorteado';
  const encerrado = grupo.status === 'encerrado';
  const linkSite = `${env.NEXT_PUBLIC_SITE_URL}${rota.grupo(id)}`;
  const tira = grupo.dataTroca ? Number(grupo.dataTroca.slice(8, 10)) : null;
  const diaHoje = Number(hoje.slice(8, 10));

  return (
    <div className="tela-grupo">
      <section className="wrap hero">
        <div>
          <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupos()}>Voltar para Meus grupos</Link>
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
            {grupo.valorCentavos !== null && <div><span>Valor</span><span className="v">até {formatarReais(grupo.valorCentavos)}</span></div>}
            {grupo.localTroca && <div><span>Local</span><span className="v">{grupo.localTroca}</span></div>}
            <div><span>Organização</span><span className="v">{souOrg ? 'você' : organizadora?.apelido}</span></div>
          </div>
        </div>
      </section>

      <div className="sheet">
        <div className="wrap inner">
          <div className="col">
            <section aria-labelledby="t-passo" className="passo">
              <h2 className="slab h3" id="t-passo">Seu próximo passo</h2>
              {proximoPasso()}
            </section>
            {sorteado && participa && desejos.length === 0 && (
              <Lembrete>
                Sua lista está vazia. Quem tirou você está sem dica.{' '}
                <Link className="edit" href={rota.listaDeDesejos(id)}>Criar minha lista de desejos</Link>
              </Lembrete>
            )}
          </div>

          <nav aria-labelledby="t-atalhos">
            <h2 className="slab h3" id="t-atalhos">Neste grupo</h2>
            <ul className="rows atalhos">
              {participa && (
                <Atalho href={rota.listaDeDesejos(id)} nome="Minha lista de desejos"
                  estado={desejos.length === 0 ? 'vazia' : desejos.length === 1 ? '1 desejo' : `${desejos.length} desejos`} alerta={desejos.length === 0} />
              )}
              <Atalho href={rota.participantes(id)} nome="Quem está no grupo" estado={`${grupo.totalMembros} de ${grupo.limite}`} />
              <Atalho href={rota.mural(id)} nome="Mural do grupo"
                estado={recadosNovos === 0 ? 'sem novidade' : recadosNovos === 1 ? '1 recado novo' : `${recadosNovos} recados novos`} alerta={recadosNovos > 0} />
              {sorteado && participa && <Atalho href={rota.mensagens(id)} nome="Mensagens anônimas" />}
              {aberto && <Atalho href={rota.chamarATurma(id)} nome="Chame a turma" estado="convite aberto" />}
              {souOrg && <Atalho href={rota.organizacao(id)} nome="Organizar o grupo" estado="só você vê" />}
            </ul>
            {!souOrg && !sorteado && (
              <div style={{ marginTop: 28 }}>
                <BotaoDeAcao acao={sairDoGrupo} campos={{ grupoId: id }} rotulo="Sair do grupo" enviando="Saindo" className="btn-link"
                  confirmar={{ botao: 'Sair do grupo', texto: <p>Sua lista de desejos neste grupo é apagada. Seus recados ficam no mural.</p> }} />
              </div>
            )}
          </nav>
        </div>
      </div>
    </div>
  );

  function proximoPasso() {
    if (encerrado) {
      return souOrg ? (
        <Passo titulo="Este amigo secreto já aconteceu" frase="Ano que vem é só copiar.">
          <Link className="btn btn-gold" href={rota.copiarGrupo(id)}>Copiar o grupo para o ano que vem</Link>
        </Passo>
      ) : (
        <Passo titulo="Este amigo secreto já aconteceu" frase="O grupo fica só para leitura.">
          {participa && sorteio ? <Link className="btn btn-outline" href={rota.minhaPorta(id)}>Ver quem eu tirei</Link> : null}
        </Passo>
      );
    }
    if (sorteado) {
      if (participa && !abri) {
        return (
          <Passo titulo="Sua porta abriu" frase="O sorteio saiu. Descubra quem você tirou.">
            <Link className="btn btn-red" href={rota.minhaPorta(id)}>Abrir a minha porta</Link>
          </Passo>
        );
      }
      if (participa) {
        return (
          <Passo titulo="Você já sabe quem tirou" frase="Dá para abrir de novo quando quiser.">
            <Link className="btn btn-outline" href={rota.minhaPorta(id)}>Ver quem eu tirei</Link>
            <Link className="edit" href={rota.mensagens(id)}>Mandar mensagem anônima</Link>
          </Passo>
        );
      }
      return (
        <Passo titulo="Sorteio feito" frase="Avise a turma para abrir a porta.">
          <BotaoWhatsApp texto={`O sorteio do ${grupo!.nome} saiu. Abra a sua porta: ${linkSite}`} rotulo="Avisar a turma no WhatsApp" />
        </Passo>
      );
    }
    // Aberto.
    if (participa && desejos.length === 0) {
      return (
        <Passo titulo="Escreva a sua lista de desejos" frase="Quem tirar você vai ver a lista. Leva um minuto.">
          <Link className="btn btn-red" href={rota.listaDeDesejos(id)}>Criar minha lista de desejos</Link>
        </Passo>
      );
    }
    if (souOrg && participantes.length === 1) {
      return (
        <Passo titulo="Chame a turma" frase="O grupo ainda só tem você.">
          <Link className="btn btn-gold" href={rota.chamarATurma(id)}>Convidar pelo WhatsApp ou código</Link>
        </Passo>
      );
    }
    if (souOrg) {
      return (
        <Passo titulo="Hora do sorteio" frase={`${pessoas(noSorteio.length)} no sorteio.${semLista.length ? ` ${pessoas(semLista.length)} ainda sem lista.` : ''}`}>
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
                  {pessoas(noSorteio.length)} no sorteio{semLista.length ? ` e ${pessoas(semLista.length)} sem lista ainda` : ''}. Depois do sorteio, o convite fecha e ninguém mais entra.
                </p>
              ),
            }}
          />
          {semLista.length > 0 && (
            <BotaoDeAcao acao={mandarLembrete} campos={{ grupoId: id }} rotulo="Mandar um lembrete para quem está sem lista" enviando="Mandando" className="btn-link edit"
              sucesso="Lembrete enviado para quem está sem lista." />
          )}
        </Passo>
      );
    }
    return (
      <Passo titulo="Tudo certo por enquanto" frase="Sua lista está pronta. Agora é esperar o sorteio.">
        <Link className="btn btn-outline" href={rota.listaDeDesejos(id)}>Ver ou mudar a minha lista</Link>
      </Passo>
    );
  }
}

function Passo({ titulo, frase, children }: { titulo: string; frase: string; children?: React.ReactNode }) {
  return (
    <div className="cartao-passo">
      <p className="nm">{titulo}</p>
      <span className="hint">{frase}</span>
      <div className="pilha">{children}</div>
    </div>
  );
}

function Atalho({ href, nome, estado, alerta }: { href: string; nome: string; estado?: string; alerta?: boolean }) {
  return (
    <li>
      <Link href={href}>
        <span className="nm">{nome}</span>
        {estado && <span className={`v${alerta ? ' no' : ''}`}><span className="sr-only">, </span>{estado}</span>}
        <span className="seta" aria-hidden="true">›</span>
      </Link>
    </li>
  );
}
