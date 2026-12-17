import type { Grupo } from '@/lib/dados/grupos';
import type { VisaoDoGrupo } from '@/lib/visao-do-grupo';
import { listarParticipantes } from '@/lib/dados/membros';
import { listarBloqueados } from '@/lib/dados/membresia';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { IconeMensagem } from '@/components/icones';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { liberarParticipante, removerParticipante, transferirOrganizacao } from '@/actions/membros';
import { USUARIO_DESCONHECIDO } from '@/lib/texto-do-mural';
import { itemDeDenuncia } from '@/components/denuncia-no-menu';
import { IconeCadeado } from '@/components/icones';
import { Avatar } from '@/components/avatar';
import { lerRodaKids } from '@/lib/acesso-kids';
import { criancasQueSaemComAPessoa } from '@/lib/dados/kids-sorteio';

import { SecaoListaDeNumeros } from '@/components/celulares/secao-lista';

const juntarNomes = (n: string[]) => (n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`);

/**
 * Turma do grupo. Na leitura do administrador (`visao.leitura`): sem ⋮ de remover, passar a
 * organização ou denunciar, sem o ícone de mensagem e sem "(você)"; Liberar sai desabilitado.
 */
export async function TelaTurma({ visao, grupo }: { visao: VisaoDoGrupo; grupo: Grupo }) {
  const id = visao.grupoId;
  const souOrg = visao.organizo;
  const leitura = visao.leitura;
  const [pessoas, bloqueados] = await Promise.all([listarParticipantes(id), souOrg ? listarBloqueados(id) : Promise.resolve([])]);
  const podeRemover = souOrg && !grupo.soLeitura && !leitura;
  // RN-56: com o sorteio das crianças feito, a confirmação diz quais crianças saem junto.
  const kids = podeRemover ? await lerRodaKids(id) : null;
  const criancasQueSaem = new Map<string, string[]>();
  if (kids?.status === 'sorteado') {
    for (const p of pessoas) criancasQueSaem.set(p.usuarioId, await criancasQueSaemComAPessoa(id, p.usuarioId));
  }
  // Mesmas condições da conversa com nome (outraPessoaDoGrupo): outra pessoa, do mesmo grupo, com o grupo ainda aberto.
  const mensagensValem = grupo.status !== 'encerrado' && !leitura;
  return (
    <div className="tela-grupo">
      <TopoDoGrupo naAba grupoId={id} nome={grupo.nome} titulo="Turma"
        quemVe={`${grupo.totalMembros} de ${grupo.limite} pessoas`} />
      <div className="sheet">
        <div className="wrap miolo">
          {souOrg && grupo.status === 'aberto' && (
            <div className="turma-convidar">
              <p>{pessoas.length === 1 ? (leitura ? 'Só quem organiza por enquanto.' : 'Só você por enquanto.') : 'Falta alguém?'} Mande o link ou o código do grupo.</p>
              <Link className="btn btn-gold btn-small" href={rota.chamarATurma(id)}>Convidar</Link>
            </div>
          )}
          {!souOrg && pessoas.length === 1 && <p>Só você por enquanto.</p>}
          <ul className="rows pp lista-pessoas">
            {pessoas.map((p) => {
              const eu = p.usuarioId === visao.eu;
              // O selo aparece à direita em telas largas e embaixo do nome em telas estreitas (só um fica visível).
              // "sem lista" só para quem organiza (é quem cobra); para os outros, nenhum selo de lista.
              const estado = !p.participa
                ? <span className="pilula fora">fora do sorteio</span>
                : souOrg && !p.listaPronta && grupo.status !== 'encerrado' ? <span className="pilula alerta">sem lista</span> : null;
              const itens: ItemDoMenu[] = [];
              if (!eu && podeRemover && !p.organizador) {
                // A conta de convidado não recebe a organização (spec 0004, RF-239).
                if (!p.convidado) {
                  itens.push({
                    rotulo: 'Passar a organização',
                    confirmar: {
                      acao: transferirOrganizacao, campos: { grupoId: id, usuarioId: p.usuarioId },
                      titulo: `Passar a organização para ${p.apelido}?`, botao: 'Passar a organização', enviando: 'Passando', classeBotao: 'btn btn-green',
                      texto: <p>{p.apelido} passa a organizar o grupo e você vira participante. Só {p.apelido} poderá desfazer isso.</p>,
                    },
                  });
                }
                itens.push({
                  rotulo: 'Remover do grupo', perigo: true,
                  confirmar: {
                    acao: removerParticipante, campos: { grupoId: id, usuarioId: p.usuarioId },
                    titulo: `Remover ${p.apelido} do grupo?`, botao: 'Remover', enviando: 'Removendo',
                    texto: <>
                      {grupo.status === 'sorteado'
                        ? <p>Isso desfaz o sorteio. Você vai precisar sortear de novo, e todo mundo é avisado. A lista de desejos de {p.apelido} neste grupo é apagada.</p>
                        : <p>{p.apelido} sai do grupo e a lista de desejos neste grupo é apagada. A pessoa não volta pelo mesmo convite até você liberar. Se quiser, gere um código novo depois.</p>}
                      <p>A conta de {p.apelido} no site continua; neste grupo, a pessoa some do chat, e o que ela postou, comentou e curtiu no mural fica como {USUARIO_DESCONHECIDO}.</p>
                      {(criancasQueSaem.get(p.usuarioId)?.length ?? 0) > 0 && (
                        <p>Isso também tira {juntarNomes(criancasQueSaem.get(p.usuarioId)!)} do Amigos Kids e desfaz o sorteio das crianças.</p>
                      )}
                    </>,
                  },
                });
              }
              if (!eu && !leitura) itens.push(itemDeDenuncia({ tipo: 'apelido', oQue: `o apelido ${p.apelido}`, campos: { grupoId: id, id: p.usuarioId }, separar: true }));
              return (
                <li key={p.usuarioId}>
                  <Avatar id={p.usuarioId} nome={p.nomeCompleto} apelido={p.apelido} avatar={p.avatar} />
                  <span className="quem">
                    <span className="nm">
                      <Link className="nome-perfil" href={rota.perfilNoGrupo(id, p.usuarioId)}>{p.apelido}</Link>
                      {eu ? <span className="voce"> (você)</span> : null}
                      {p.organizador ? <span className="pilula organiza">organiza</span> : null}
                    </span>
                    <span className="sub">{p.nomeCompleto}</span>
                    {estado && <span className="estado-estreito">{estado}</span>}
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
                  {itens.length
                    ? <MenuDeOpcoes rotulo={`Opções para ${p.apelido}`} itens={itens} />
                    : <span className="opcoes-vaga" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>
          {souOrg && bloqueados.length > 0 && (
            <details className="fora-do-grupo">
              <summary>Fora do grupo ({bloqueados.length})</summary>
              <span className="hint">{leitura ? 'Estas pessoas não voltam pelo convite até quem organiza liberar.' : 'Estas pessoas não voltam pelo convite até você liberar.'}</span>
              <div className="rows">
                {bloqueados.map((b) => (
                  <div key={b.usuarioId}>
                    <span>{b.apelido}</span>
                    <BotaoDeAcao acao={liberarParticipante} campos={{ grupoId: id, usuarioId: b.usuarioId }} rotulo="Liberar" enviando="Liberando" className="btn btn-outline btn-small" />
                  </div>
                ))}
              </div>
            </details>
          )}
          {souOrg && grupo.entrarPeloCelular && (
            // Spec 0004, RN-233 e CT-SEC-209: os números só aparecem para quem organiza.
            <SecaoListaDeNumeros grupoId={id} status={grupo.status} titulo="Lista de celulares"
              aviso={<p className="hint">{leitura ? 'Só quem organiza vê estes números.' : 'Só você, que organiza, vê estes números.'}</p>} />
          )}
          <p className="linha-privada"><IconeCadeado />Só quem entrou no grupo vê esta lista. Ninguém vê o e-mail de ninguém.</p>
        </div>
      </div>
    </div>
  );
}
