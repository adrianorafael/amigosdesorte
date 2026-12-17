import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarParticipantes, listarMeusDesejos, sorteioAtivo, jaAbriuAPorta } from '@/lib/dados/membros';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { IconeMensagem, IconeSino } from '@/components/icones';
import { CapaPorta } from '@/components/porta';
import { BotaoWhatsApp } from '@/components/botao-whatsapp';
import { fazerSorteio } from '@/actions/sorteio';
import { mandarLembrete } from '@/actions/avisos';
import { ligarAmigosKids } from '@/actions/kids';
import { diasEntre, formatarData, formatarReais, hojeEmSaoPaulo, somarDias, textoDias } from '@/lib/servicos/datas';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';
import { lerRodaKids, papelNoKids } from '@/lib/acesso-kids';
import { kidsJuntoDoSorteio } from '@/lib/servicos/kids';
import { CaixaKidsJunto } from '@/components/caixa-kids-junto';
import { listarCriancas } from '@/lib/dados/kids';
import { CartaoKids } from '@/components/cartao-kids';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  await exigirMembro(id); // o nome só vai para o título de quem é do grupo
  const grupo = await lerGrupo(id);
  return { title: grupo?.nome ?? 'Grupo' };
}

const pessoas = (n: number) => (n === 1 ? '1 pessoa' : `${n} pessoas`);

/**
 * Início do grupo. O nome, a engrenagem e as abas vêm do layout do grupo. Aqui: a contagem e os
 * dados da troca, o cartão "Seu próximo passo" com uma única ação principal (para quem
 * organiza, o passo da organização vem antes: convidar, sortear, avisar ou copiar; o pessoal
 * vira linha clicável abaixo) e o resumo do grupo. Nada repete as abas.
 */
export default async function PaginaDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const souOrg = membro.papel === 'organizador';
  const participa = membro.participaSorteio;
  const [participantes, desejos, sorteio] = await Promise.all([
    listarParticipantes(id),
    listarMeusDesejos(id, sessao.usuarioId),
    sorteioAtivo(id),
  ]);
  const abri = sorteio ? await jaAbriuAPorta(sorteio.sorteioId, sessao.usuarioId) : null;
  // Amigos Kids (spec 0002): o atalho só existe com ele ligado.
  const kids = await lerRodaKids(id);
  const todasAsCriancas = kids ? await listarCriancas(id, sessao.usuarioId) : [];
  // A caixa "Sortear as crianças do Amigos Kids junto" e o lembrete depois do sorteio, só para
  // quem organiza o Amigos Kids (RN-48).
  const organizoOKids = kids ? papelNoKids(sessao, membro, kids).organizoOKids : false;
  const kidsJunto = kidsJuntoDoSorteio({
    ativo: !!kids, organizoOKids, sorteado: kids?.status === 'sorteado',
    criancasProntas: todasAsCriancas.filter((c) => c.responsaveis.length > 0).length,
  });
  const criancasPorSortear = !!kids && organizoOKids && kids.status === 'aberto' && !grupo.soLeitura;

  const hoje = hojeEmSaoPaulo();
  const dias = grupo.dataTroca ? diasEntre(hoje, grupo.dataTroca) : null;
  const semLista = participantes.filter((p) => p.participa && !p.listaPronta);
  const noSorteio = participantes.filter((p) => p.participa);
  const organizadora = participantes.find((p) => p.organizador);
  const sorteado = grupo.status === 'sorteado';
  const encerrado = grupo.status === 'encerrado';
  const suspenso = grupo.situacao === 'suspenso';
  const linkSite = `${env.NEXT_PUBLIC_SITE_URL}${rota.grupo(id)}`;
  const tira = grupo.dataTroca ? Number(grupo.dataTroca.slice(8, 10)) : null;
  const diaHoje = Number(hoje.slice(8, 10));
  // Pendências pessoais que ficam abaixo do cartão: a da organizadora, quando o cartão é o
  // passo da organização, e a lista vazia depois do sorteio (quem tirou a pessoa está sem dica).
  const extras: { href: string; nome: string; estado?: string; alerta?: boolean }[] = [];
  if (participa && !encerrado) {
    if (souOrg && sorteado && !abri) extras.push({ href: rota.quemTirei(id), nome: 'O sorteio saiu: veja quem você tirou' });
    if (souOrg && !sorteado && !suspenso && desejos.length === 0) extras.push({ href: rota.listaDeDesejos(id), nome: 'Escreva a sua lista de desejos' });
    if (sorteado && !suspenso && desejos.length === 0) extras.push({ href: rota.listaDeDesejos(id), nome: 'Sua lista está vazia: quem tirou você está sem dica' });
  }

  return (
    <div className="tela-grupo">
      <section className="wrap hero hero-compacto">
        <div>
          {!encerrado && dias !== null && dias >= 0 && (
            <p className="count contagem">
              <b>{dias === 0 ? 'Hoje' : textoDias(dias)}</b> {dias === 0 ? 'é o dia da troca' : `até a troca · ${formatarData(grupo.dataTroca!, 'dia-da-semana')}`}
            </p>
          )}
          {encerrado && <p className="count"><span className="selo-encerrado">Encerrado</span>Este amigo secreto já aconteceu.</p>}
          {grupo.descricao && <p className="lead">{grupo.descricao}</p>}
          <p className="meta-linha">
            {[grupo.valorCentavos !== null ? `até ${formatarReais(grupo.valorCentavos)}` : null, grupo.localTroca].filter(Boolean).join(' · ')}
            {souOrg
              ? <span className="selo-org">você organiza</span>
              : organizadora ? <span className="quem-organiza">organiza: {organizadora.apelido}</span> : null}
          </p>
        </div>
        {tira !== null && dias !== null && dias >= 0 && dias <= 30 ? (
          <div className="strip" aria-hidden="true">
            <div className="door today">{diaHoje}</div>
            {[1, 2].map((k) => (dias > k ? <div key={k} className="door">{Number((somarDias(hoje, k)).slice(8, 10))}</div> : null))}
            <div className="door big"><span>troca</span><b>{tira}</b></div>
          </div>
        ) : (
          <div className="strip strip-capa" aria-hidden="true"><CapaPorta arte={grupo.capaArte} fotoUrl={grupo.capaTipo === 'foto' ? rota.capaDoGrupo(id) : null} /></div>
        )}
      </section>

      <div className="sheet">
        <div className="wrap inner">
          <div className="col">
            <section aria-labelledby="t-passo" className="passo">
              <h2 className="slab h3" id="t-passo">Seu próximo passo</h2>
              {proximoPasso()}
            </section>
            {extras.length > 0 && (
              <ul className="rows atalhos passo-extra" aria-label="Também para você">
                {extras.map((e) => <Atalho key={e.href + e.nome} {...e} />)}
              </ul>
            )}
          </div>

          <section aria-labelledby="t-resumo" className="resumo">
            <h2 className="slab h3" id="t-resumo">Resumo</h2>
            <ul className="rows atalhos">
              <Atalho href={rota.participantes(id)} nome="Turma" estado={`${grupo.totalMembros} de ${grupo.limite} pessoas`} />
              {noSorteio.length > 0 && (
                <li className="dado"><span className="nm">Listas prontas</span><span className="v">{noSorteio.length - semLista.length} de {noSorteio.length}</span></li>
              )}
              <li className="dado"><span className="nm">Sorteio</span><span className="v">{sorteio ? 'feito' : encerrado ? 'não houve' : 'ainda não'}</span></li>
            </ul>
            {kids ? (
              <CartaoKids nomes={todasAsCriancas.map((c) => c.nome)} hrefVer={rota.amigosKids(id)}
                hrefCadastrar={grupo.soLeitura ? null : rota.cadastrarCrianca(id)} />
            ) : souOrg && !grupo.soLeitura ? (
              <CartaoKids nomes={[]} hrefVer={rota.amigosKids(id)} hrefCadastrar={null}
                ativar={<BotaoDeAcao acao={ligarAmigosKids} campos={{ grupoId: id }} rotulo="Ativar Amigos Kids" enviando="Ativando"
                  className="btn cartao-kids-botao" sucesso="Amigos Kids ativado. A turma já foi avisada." />} />
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );

  /** O passo de quem organiza: convidar, sortear, avisar ou copiar. Vem antes do pessoal. */
  function passoDaOrganizacao() {
    if (!souOrg) return null;
    if (suspenso) {
      return (
        <Passo titulo="Grupo suspenso pela administração" frase="Enquanto durar, ninguém sorteia, convida ou organiza. Dá para ver tudo.">
          <Link className="btn btn-outline" href={rota.faleConosco()}>Fale conosco</Link>
        </Passo>
      );
    }
    if (encerrado) {
      return (
        <Passo titulo="Este amigo secreto já aconteceu" frase="Ano que vem é só copiar.">
          <Link className="btn btn-gold" href={rota.copiarGrupo(id)}>Copiar o grupo para o ano que vem</Link>
        </Passo>
      );
    }
    if (sorteado) {
      return (
        <Passo titulo="Sorteio feito" frase="Avise a turma para ver quem tirou.">
          <BotaoWhatsApp texto={`O sorteio do ${grupo!.nome} saiu. Veja quem você tirou: ${linkSite}`} rotulo="Avisar a turma no WhatsApp" />
          {criancasPorSortear && (
            <>
              <p className="hint">As crianças do Amigos Kids ainda não foram sorteadas.</p>
              <Link className="btn btn-outline" href={rota.amigosKids(id)}>Sortear as crianças no Amigos Kids</Link>
            </>
          )}
        </Passo>
      );
    }
    if (participantes.length === 1) {
      return (
        <Passo titulo="Convide a turma" frase="O grupo ainda só tem você.">
          <Link className="btn btn-gold" href={rota.chamarATurma(id)}>Convidar</Link>
        </Passo>
      );
    }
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
          extra={kidsJunto ? <CaixaKidsJunto kids={kidsJunto} /> : undefined}
        />
        {semLista.length > 0 && (
          <BotaoDeAcao acao={mandarLembrete} campos={{ grupoId: id }} rotulo="Mandar um lembrete para quem está sem lista" enviando="Mandando" className="btn btn-outline btn-com-icone" icone={<IconeSino />}
            sucesso="Lembrete enviado para quem está sem lista." />
        )}
        <Link className="btn btn-outline" href={rota.chamarATurma(id)}>Convidar mais gente</Link>
      </Passo>
    );
  }

  /** O passo de quem participa do sorteio, conforme o momento do grupo. */
  function passoPessoal() {
    if (encerrado) {
      return (
        <Passo titulo="Este amigo secreto já aconteceu" frase="O grupo fica só para leitura.">
          {participa && sorteio ? <Link className="btn btn-outline" href={rota.quemTirei(id)}>Ver quem eu tirei</Link> : null}
        </Passo>
      );
    }
    if (!participa) {
      return <Passo titulo="Tudo certo por enquanto" frase="Você não entra no sorteio deste grupo." />;
    }
    if (sorteado && !abri) {
      return (
        <Passo titulo="O sorteio saiu" frase="Descubra quem você tirou.">
          <Link className="btn btn-gold" href={rota.quemTirei(id)}>Ver quem eu tirei</Link>
        </Passo>
      );
    }
    if (sorteado) {
      return (
        <Passo titulo="Você já sabe quem tirou" frase="Dá para abrir de novo quando quiser.">
          <Link className="btn btn-outline" href={rota.quemTirei(id)}>Ver quem eu tirei</Link>
          {suspenso ? null : <Link className="btn btn-outline btn-com-icone" href={rota.paraQuemTirei(id)}><IconeMensagem />Mandar mensagem anônima</Link>}
        </Passo>
      );
    }
    if (suspenso) {
      return (
        <Passo titulo="Grupo suspenso pela administração" frase="Por enquanto o grupo fica só para leitura. Sua lista e o sorteio continuam guardados.">
          <Link className="btn btn-outline" href={rota.faleConosco()}>Fale conosco</Link>
        </Passo>
      );
    }
    if (desejos.length === 0) {
      return (
        <Passo titulo="Escreva a sua lista de desejos" frase="Quem tirar você vai ver a lista. Leva um minuto.">
          <Link className="btn btn-gold" href={rota.listaDeDesejos(id)}>Criar minha lista de desejos</Link>
        </Passo>
      );
    }
    return (
      <Passo titulo="Tudo certo por enquanto" frase="Sua lista está pronta. Agora é esperar o sorteio.">
        <Link className="btn btn-outline" href={rota.listaDeDesejos(id)}>Ver ou mudar a minha lista</Link>
      </Passo>
    );
  }

  function proximoPasso() {
    return passoDaOrganizacao() ?? passoPessoal();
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
