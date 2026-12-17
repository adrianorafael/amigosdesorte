import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { consultaRecente, fichaDaPessoa, type Medida } from '@/lib/dados/admin/usuarios';
import { FormAdmin } from '@/components/admin/form-admin';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { CampoMotivo, CamposDaConsulta, CamposDaMedida } from '@/components/admin/campos';
import { aplicarMedidaNaPessoa, consultarPessoa, desfazerMedidaDaPessoa } from '@/actions/admin-usuarios';
import { CATEGORIAS, mascararEmail } from '@/lib/servicos/administracao';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Ficha da pessoa' };

const NOME_DA_MEDIDA: Record<Medida['tipo'], string> = {
  restricao: 'Restrição',
  suspensao: 'Suspensão',
  banimento: 'Banimento',
  saida_forcada: 'Sessões encerradas',
};
const ESTADO_DO_GRUPO: Record<string, string> = { aberto: 'aberto', sorteado: 'sorteado', encerrado: 'encerrado' };

function dia(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(d);
}

/**
 * RF-202. Só abre depois de uma consulta auditada deste administrador nos últimos 30
 * minutos; sem ela, pede o motivo. Nunca mostra pares, portas, listas, conversas, nem
 * grupos de que a pessoa só participa (só o número).
 */
export default async function FichaDaPessoa({ params }: { params: Promise<{ id: string }> }) {
  const { sessao } = await exigirAdmin();
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const consulta = await consultaRecente(sessao.usuarioId, id);
  if (!consulta) {
    return (
      <>
        <div className="wrap" style={{ paddingBottom: 26 }}>
          <h1 className="slab h2">Ficha da pessoa</h1>
          <p className="cap" style={{ marginTop: 8 }}>Para abrir a ficha, diga o motivo da consulta. Ela fica registrada.</p>
        </div>
        <div className="sheet">
          <div className="wrap miolo">
            <FormAdmin acao={consultarPessoa} botao="Abrir a ficha" enviando="Consultando">
              <CamposDaConsulta consulta={id} />
            </FormAdmin>
          </div>
        </div>
      </>
    );
  }
  const f = await fichaDaPessoa(id);
  if (!f) notFound();
  const ativas = f.medidas.filter((m) => m.ativa && m.tipo !== 'saida_forcada');
  const podeReceberMedida = !f.admin && !f.dono && f.id !== sessao.usuarioId;
  const nome = f.apelido ?? 'esta pessoa';
  const medida = (tipo: 'restricao' | 'suspensao' | 'saida_forcada' | 'banimento', explicacao: string, extra?: React.ReactNode) => (
    <>
      <p>{explicacao}</p>
      <CamposDaMedida usuarioId={f.id} tipo={tipo} prefixo={`medida-${tipo}`} />
      {extra}
    </>
  );
  // Ordem do menu: da mais leve à mais grave; banir por último, em vermelho (RN do dono).
  const medidas: ItemDoMenu[] = [
    { rotulo: 'Restringir', confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Restringir ${nome}?`, botao: 'Restringir', enviando: 'Aplicando', classeBotao: 'btn btn-green',
      texto: medida('restricao', 'A pessoa continua vendo os grupos e quem tirou, mas não escreve no mural nem manda mensagem, não cria nem entra em grupo e não sorteia. Ela recebe um aviso.') } },
    { rotulo: 'Suspender', confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Suspender ${nome}?`, botao: 'Suspender', enviando: 'Aplicando', classeBotao: 'btn btn-green',
      texto: medida('suspensao', 'A pessoa só vê a página de conta suspensa, de onde baixa os dados ou exclui a conta. O sorteio dos grupos continua valendo e ninguém do grupo é avisado.') } },
    { rotulo: 'Encerrar as sessões', confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Encerrar as sessões de ${nome}?`, botao: 'Encerrar as sessões', enviando: 'Encerrando', classeBotao: 'btn btn-green',
      texto: medida('saida_forcada', 'A pessoa sai de todos os aparelhos e precisa entrar de novo.') } },
    { rotulo: 'Banir', perigo: true, confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Banir ${nome}?`, botao: 'Banir', enviando: 'Banindo',
      texto: medida('banimento', 'A pessoa sai de todos os grupos. Nos grupos sorteados em que ela estava, o sorteio é desfeito e a turma recebe o aviso de sempre, sem o motivo. Os grupos que ela organiza passam para o membro mais antigo, ou são excluídos se ela estiver sozinha. Ela não entra mais nem cria conta nova com o mesmo e-mail ou a mesma conta social. Desfazer em até 30 dias devolve o acesso, mas não os grupos.', (
        <div className="field">
          <label className="label" htmlFor="banir-confirmacao">Para confirmar, digite o apelido: {f.apelido}</label>
          <input id="banir-confirmacao" name="confirmacao" className="input" autoComplete="off" required />
        </div>
      )) } },
  ];
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" href={rota.adminUsuarios()}><span aria-hidden="true">‹</span>&nbsp;Usuários</Link>
        <div className="titulo-com-opcoes">
          <h1 className="slab h2">{f.apelido ?? 'Sem apelido'}</h1>
          {podeReceberMedida && <MenuDeOpcoes rotulo={`Medidas para ${nome}`} itens={medidas} />}
        </div>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem participantes, pares do sorteio nem conversas.</p>
        {podeReceberMedida && ativas.length > 0 && <p className="alerta" style={{ marginTop: 8 }}>Já existe medida valendo. Uma medida nova do mesmo tipo substitui a anterior.</p>}
      </div>
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section aria-labelledby="t-cadastro">
            <h2 className="slab h3" id="t-cadastro">Cadastro</h2>
            <ul className="rows">
              <li><span>Nome completo</span><span className="v">{f.nomeCompleto ?? 'não informado'}</span></li>
              <li><span>E-mail</span><span className="v">{consulta.via === 'email' ? f.email : mascararEmail(f.email)}</span></li>
              <li><span>Entra com</span><span className="v">{f.provedores.join(', ') || 'não informado'}</span></li>
              <li><span>Cadastro em</span><span className="v">{dia(f.criadoEm)}</span></li>
              <li><span>Último login</span><span className="v">{f.ultimoLogin ? dia(f.ultimoLogin) : 'nunca'}</span></li>
              <li><span>Participa de</span><span className="v">{f.participaDe === 1 ? '1 grupo' : `${f.participaDe} grupos`}</span></li>
              {f.admin && <li><span>Papel</span><span className="v">{f.dono ? 'Dono' : 'Equipe da administração'}</span></li>}
              <li><span>Id</span><span className="v" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{f.id}</span></li>
            </ul>
          </section>

          <section aria-labelledby="t-organiza">
            <h2 className="slab h3" id="t-organiza">Grupos que organiza</h2>
            {f.organiza.length === 0 ? <p>Nenhum.</p> : (
              <ul className="rows">
                {f.organiza.map((g) => <li key={g.id}><span>{g.nome}</span><span className="v">{ESTADO_DO_GRUPO[g.status] ?? g.status}</span></li>)}
              </ul>
            )}
          </section>

          <section aria-labelledby="t-medidas">
            <h2 className="slab h3" id="t-medidas">Medidas</h2>
            {f.medidas.length === 0 ? <p>Nenhuma medida.</p> : (
              <ul className="rows">
                {f.medidas.map((m) => (
                  <li key={m.id} className="linha-com-opcoes">
                    <div>
                    <p><strong>{NOME_DA_MEDIDA[m.tipo]}</strong> · {CATEGORIAS[m.categoria as keyof typeof CATEGORIAS] ?? m.categoria} · desde {dia(m.inicio)}
                      {m.ate ? ` até ${dia(m.ate)}` : m.tipo === 'saida_forcada' ? '' : ' sem prazo'}
                      {m.desfeitaEm ? ` · desfeita em ${dia(m.desfeitaEm)}` : m.ativa ? ' · valendo' : ' · vencida'}</p>
                    <p className="sub">{m.motivo}</p>
                    </div>
                    {m.ativa && m.tipo !== 'saida_forcada' && (
                      <MenuDeOpcoes rotulo={`Opções da ${NOME_DA_MEDIDA[m.tipo].toLowerCase()} de ${dia(m.inicio)}`} itens={[
                        { rotulo: 'Desfazer a medida', confirmar: {
                          acao: desfazerMedidaDaPessoa, campos: { usuarioId: f.id, sancaoId: String(m.id) },
                          titulo: `Desfazer a ${NOME_DA_MEDIDA[m.tipo].toLowerCase()}?`, botao: 'Desfazer', enviando: 'Desfazendo', classeBotao: 'btn btn-green',
                          texto: (<><p>Vale na hora. A pessoa volta a usar o que a medida pausava.</p><CampoMotivo id={`desfazer-${m.id}`} rotulo="Motivo para desfazer" /></>),
                        } },
                      ]} />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!podeReceberMedida && (
            <p className="cap">{f.id === sessao.usuarioId ? 'Esta é a sua conta: você não aplica medida nela.' : 'Conta da equipe: medida só depois de o dono tirar o papel.'}</p>
          )}
        </div>
      </div>
    </>
  );
}
