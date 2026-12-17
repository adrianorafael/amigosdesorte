import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { consultaRecente, fichaDaPessoa, type Medida } from '@/lib/dados/admin/usuarios';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { dentroDoLimiteAdmin, ERRO_LIMITE_ADMIN } from '@/lib/admin/limites';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { CampoMotivo, CamposDaMedida } from '@/components/admin/campos';
import { aplicarMedidaNaPessoa, desfazerMedidaDaPessoa } from '@/actions/admin-usuarios';
import { CATEGORIAS, ESTADOS_DA_CONTA, NOME_DA_MEDIDA, PALAVRA_PARA_BANIR, estadoDaMedida } from '@/lib/servicos/administracao';
import { formatarCelular } from '@/lib/celular';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Ficha da pessoa' };

const ESTADO_DO_GRUPO: Record<string, string> = { aberto: 'aberto', sorteado: 'sorteado', encerrado: 'encerrado' };
const PAPEL: Record<string, string> = { organizador: 'Organiza', participante: 'Participa' };

function dia(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(d);
}
function diaEHora(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

/**
 * Spec 0003, RF-202 e seção 15. Abrir a ficha grava uma consulta na auditoria (uma a cada
 * 30 minutos por pessoa). Mostra contato, último login, estado e os grupos com o papel.
 * Nunca mostra pares, portas, listas de desejos nem conversas.
 */
export default async function FichaDaPessoa({ params }: { params: Promise<{ id: string }> }) {
  const { sessao } = await exigirAdmin();
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const f = await fichaDaPessoa(id);
  if (!f) notFound();
  if (!(await consultaRecente(sessao.usuarioId, id))) {
    if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'consulta'))) {
      return <div className="wrap miolo"><p className="alerta" role="alert">{ERRO_LIMITE_ADMIN}</p></div>;
    }
    await auditarAdmin(null, {
      adminId: sessao.usuarioId, acao: 'admin.usuario.consultar', alvoTipo: 'usuario', alvoId: id,
      motivo: 'Ficha aberta pela lista de usuários', detalhes: { via: 'lista' },
    });
  }

  const ativas = f.medidas.filter((m) => m.ativa && m.tipo !== 'saida_forcada');
  const ativa = (tipo: Medida['tipo']) => ativas.find((m) => m.tipo === tipo) ?? null;
  const banida = ativa('banimento');
  const suspensa = ativa('restricao');
  const bloqueada = ativa('suspensao');
  const estado = estadoDaMedida(banida ? 'banimento' : bloqueada ? 'suspensao' : suspensa ? 'restricao' : null);
  const podeReceberMedida = !f.admin && !f.dono && f.id !== sessao.usuarioId && !banida;
  const nome = f.apelido ?? 'esta pessoa';

  const medida = (tipo: 'restricao' | 'suspensao' | 'saida_forcada' | 'banimento', explicacao: string, extra?: React.ReactNode) => (
    <>
      <p>{explicacao}</p>
      <CamposDaMedida usuarioId={f.id} tipo={tipo} prefixo={`medida-${tipo}`} />
      {extra}
    </>
  );
  const desfazer = (m: Medida, rotulo: string, explicacao: string): ItemDoMenu => ({
    rotulo,
    confirmar: {
      acao: desfazerMedidaDaPessoa, campos: { usuarioId: f.id, sancaoId: String(m.id) },
      titulo: `${rotulo} ${nome}?`, botao: rotulo, enviando: 'Aplicando', classeBotao: 'btn btn-green',
      texto: (<><p>{explicacao}</p><CampoMotivo id={`desfazer-${m.id}`} rotulo="Motivo" opcional dica="Se escrever, de 10 a 500 caracteres. Fica na auditoria." /></>),
    },
  });

  // Da mais leve à mais grave; banir por último, em vermelho.
  const itens: ItemDoMenu[] = [
    suspensa
      ? desfazer(suspensa, 'Reativar', 'Vale na hora. A pessoa volta a mudar e escrever no site.')
      : { rotulo: 'Suspender', confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Suspender ${nome}?`, botao: 'Suspender', enviando: 'Aplicando', classeBotao: 'btn btn-green',
          texto: medida('restricao', 'A pessoa entra e vê os grupos, os avisos e quem tirou, mas não muda nem escreve nada: só usa o Fale conosco e marca os avisos como lidos. O sorteio continua valendo e ninguém do grupo é avisado.') } },
    bloqueada
      ? desfazer(bloqueada, 'Desbloquear', 'Vale na hora. A pessoa volta a entrar no site.')
      : { rotulo: 'Bloquear', confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Bloquear ${nome}?`, botao: 'Bloquear', enviando: 'Aplicando', classeBotao: 'btn btn-green',
          texto: medida('suspensao', 'A pessoa não acessa nada: ao entrar, vê só a explicação de que a conta está bloqueada e o caminho do Fale conosco. O sorteio continua valendo e ninguém do grupo é avisado.') } },
    { rotulo: 'Encerrar as sessões', confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Encerrar as sessões de ${nome}?`, botao: 'Encerrar as sessões', enviando: 'Encerrando', classeBotao: 'btn btn-green',
      texto: medida('saida_forcada', 'A pessoa sai de todos os aparelhos e precisa entrar de novo.') } },
    { rotulo: 'Banir', perigo: true, confirmar: { acao: aplicarMedidaNaPessoa, campos: {}, titulo: `Banir ${nome}?`, botao: 'Banir', enviando: 'Banindo',
      texto: medida('banimento', 'Não tem volta pela administração. A pessoa sai de todos os grupos e some das listas, como se a conta não existisse. Nos grupos sorteados em que ela estava, o sorteio é desfeito e a turma recebe o aviso de sempre, sem o motivo. Os grupos que ela organiza passam para o membro mais antigo, ou são excluídos se ela estiver sozinha. Ela não entra mais e não cria conta nova com o mesmo e-mail, a mesma conta social ou o mesmo celular.', (
        <div className="field">
          <label className="label" htmlFor="banir-confirmacao">Para confirmar, digite {PALAVRA_PARA_BANIR}</label>
          <input id="banir-confirmacao" name="confirmacao" className="input" autoComplete="off" required pattern={PALAVRA_PARA_BANIR} />
        </div>
      )) } },
  ];

  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" href={rota.adminUsuarios()}><span aria-hidden="true">‹</span>&nbsp;Usuários</Link>
        <div className="titulo-com-opcoes">
          <h1 className="slab h2">{f.apelido ?? 'Sem apelido'} <span className={`selo-estado selo-${estado}`}>{ESTADOS_DA_CONTA[estado]}</span></h1>
          {podeReceberMedida && <MenuDeOpcoes rotulo={`Ações para ${nome}`} itens={itens} />}
        </div>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem pares do sorteio nem conversas.</p>
        {banida && <p className="alerta" style={{ marginTop: 8 }}>Conta banida em {dia(banida.inicio)}. O banimento não se desfaz pela administração.</p>}
      </div>
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section aria-labelledby="t-cadastro">
            <h2 className="slab h3" id="t-cadastro">Cadastro e contato</h2>
            <ul className="rows">
              <li><span>Nome completo</span><span className="v">{f.nomeCompleto ?? 'não informado'}</span></li>
              <li><span>E-mail</span><span className="v">{f.email ?? 'sem e-mail'}</span></li>
              <li><span>Celular</span><span className="v">{f.celular ? formatarCelular(f.celular) : 'não informado'}</span></li>
              <li><span>Entra com</span><span className="v">{f.provedores.join(', ') || 'não informado'}</span></li>
              <li><span>Cadastro em</span><span className="v">{dia(f.criadoEm)}</span></li>
              <li><span>Último login</span><span className="v">{f.ultimoLogin ? diaEHora(f.ultimoLogin) : 'nunca'}</span></li>
              {f.admin && <li><span>Papel</span><span className="v">{f.dono ? 'Dono' : 'Equipe da administração'}</span></li>}
              <li><span>Id</span><span className="v" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{f.id}</span></li>
            </ul>
          </section>

          <section aria-labelledby="t-grupos">
            <h2 className="slab h3" id="t-grupos">Grupos</h2>
            {f.grupos.length === 0 ? <p>Nenhum.</p> : (
              <ul className="rows">
                {f.grupos.map((g) => <li key={g.id}><span>{g.nome}</span><span className="v">{PAPEL[g.papel] ?? g.papel} · {ESTADO_DO_GRUPO[g.status] ?? g.status}</span></li>)}
              </ul>
            )}
          </section>

          <section aria-labelledby="t-medidas">
            <h2 className="slab h3" id="t-medidas">Histórico de medidas</h2>
            {f.medidas.length === 0 ? <p>Nenhuma medida.</p> : (
              <ul className="rows">
                {f.medidas.map((m) => (
                  <li key={m.id} style={{ display: 'block' }}>
                    <p><strong>{NOME_DA_MEDIDA[m.tipo]}</strong> · {CATEGORIAS[m.categoria as keyof typeof CATEGORIAS] ?? m.categoria} · desde {dia(m.inicio)}
                      {m.ate ? ` até ${dia(m.ate)}` : m.tipo === 'saida_forcada' ? '' : ' sem prazo'}
                      {m.desfeitaEm ? ` · desfeita em ${dia(m.desfeitaEm)}` : m.ativa ? ' · valendo' : ' · vencida'}</p>
                    <p className="sub">{m.motivo}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(f.admin || f.dono || f.id === sessao.usuarioId) && (
            <p className="cap">{f.id === sessao.usuarioId ? 'Esta é a sua conta: você não aplica medida nela.' : 'Conta da equipe: medida só depois de o dono tirar o papel.'}</p>
          )}
        </div>
      </div>
    </>
  );
}
