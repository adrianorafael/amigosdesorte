import Link from '@/components/link';
import { listarFila, type FiltroSituacao, type FiltroTipo } from '@/lib/dados/atendimentos';
import { listarDenunciasAbertas } from '@/lib/dados/denuncias';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { resolverDenuncia } from '@/actions/denuncias';
import { ASSUNTOS, PEDIDOS_LGPD, type Assunto, type PedidoLgpd } from '@/lib/servicos/atendimentos';
import { prazoApertado } from '@/lib/servicos/administracao';
import { rota } from '@/lib/rotas';

const TIPOS: [FiltroTipo, string][] = [['todos', 'Todos'], ['denuncias', 'Denúncias'], ['conta', 'Conta'], ['lgpd', 'LGPD'], ['outros', 'Outros']];
const TIPO_DA_DENUNCIA: Record<string, string> = {
  grupo: 'Grupo', capa: 'Capa do grupo', mensagem_anonima: 'Mensagem anônima', recado: 'Post do mural', comentario: 'Comentário do mural',
  mensagem_privada: 'Mensagem com nome', apelido: 'Apelido', desejo: 'Desejo da lista',
};

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

/** A fila de Atendimentos: pedidos do Fale conosco e denúncias juntos (spec 0003, fatia 1b). */
export async function FilaDeAtendimentos({ tipo, situacao }: { tipo: FiltroTipo; situacao: FiltroSituacao }) {
  const abertos = situacao === 'abertos';
  const [itens, denuncias] = await Promise.all([
    listarFila(tipo, situacao),
    abertos && (tipo === 'todos' || tipo === 'denuncias') ? listarDenunciasAbertas() : Promise.resolve([]),
  ]);
  const atendimentos = itens.filter((i) => i.origem === 'atendimento' || !abertos);
  const agora = new Date();
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Atendimentos</h1>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem participantes, pares do sorteio nem conversas. Quem denunciou nunca aparece.</p>
        <nav aria-label="Filtrar atendimentos" className="filtros-admin">
          <ul>
            {TIPOS.map(([t, nome]) => (
              <li key={t}><Link href={rota.atendimentosFiltro(t, situacao)} className={t === tipo ? 'on' : undefined} aria-current={t === tipo ? 'page' : undefined}>{nome}</Link></li>
            ))}
          </ul>
          <ul>
            {(['abertos', 'tratados'] as const).map((s) => (
              <li key={s}><Link href={rota.atendimentosFiltro(tipo, s)} className={s === situacao ? 'on' : undefined} aria-current={s === situacao ? 'page' : undefined}>{s === 'abertos' ? 'Abertos' : 'Tratados'}</Link></li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          {atendimentos.length === 0 && denuncias.length === 0 && <p>{abertos ? 'Nada aberto por aqui.' : 'Nada tratado nos últimos 12 meses.'}</p>}
          {denuncias.length > 0 && (
            <ul className="rows">
              {denuncias.map((d) => (
                <li key={`d${d.id}`} style={{ display: 'block' }}>
                  <p className="sub">Denúncia · {TIPO_DA_DENUNCIA[d.tipo] ?? d.tipo} · {quando(d.criadoEm)} · número {d.id}</p>
                  {d.grupo ? (
                    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginTop: 8 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {d.grupo.temFoto && <img src={`/administracao/denuncias/${d.id}/capa`} alt={`Capa de ${d.grupo.nome}`} width={96} height={96} style={{ borderRadius: 8, objectFit: 'cover' }} />}
                      <div>
                        <p style={{ fontWeight: 700, color: 'var(--ink)' }}>{d.grupo.nome}</p>
                        {d.grupo.descricao && <p>{d.grupo.descricao}</p>}
                        <p className="sub">{d.grupo.totalMembros === 1 ? '1 pessoa' : `${d.grupo.totalMembros} pessoas`}</p>
                      </div>
                    </div>
                  ) : <p>O grupo já não existe.</p>}
                  {d.alvoTexto && <blockquote className="cartao" style={{ marginTop: 8 }}>{d.alvoTexto}</blockquote>}
                  <p style={{ marginTop: 8 }}><strong>Motivo:</strong> {d.motivo || 'não informado'}</p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                    <BotaoDeAcao acao={resolverDenuncia} campos={{ id: String(d.id), acao: 'arquivar' }} rotulo="Arquivar" enviando="Arquivando" className="btn btn-outline btn-small" />
                    {d.grupo?.temFoto && (
                      <BotaoDeAcao acao={resolverDenuncia} campos={{ id: String(d.id), acao: 'remover_capa' }} rotulo="Remover capa" enviando="Removendo" className="btn btn-outline btn-small"
                        confirmar={{ botao: 'Remover capa', texto: <p>O grupo volta para a arte padrão. A foto é apagada.</p> }} />
                    )}
                    {d.grupo && (
                      <BotaoDeAcao acao={resolverDenuncia} campos={{ id: String(d.id), acao: 'excluir_grupo' }} rotulo="Excluir o grupo" enviando="Excluindo" className="btn btn-red btn-small"
                        confirmar={{ botao: 'Excluir para sempre', texto: <p>O grupo some para todo mundo, com sorteio, listas e mural. Os membros recebem um aviso.</p> }} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          {atendimentos.length > 0 && (
            <ul className="rows" style={{ marginTop: denuncias.length ? 24 : 0 }}>
              {atendimentos.map((a) => {
                const apertado = a.origem === 'atendimento' && a.status === 'aberto' && prazoApertado(a.prazoEm, agora);
                const titulo = a.origem === 'denuncia'
                  ? `Denúncia · ${TIPO_DA_DENUNCIA[a.assunto.replace('denuncia_', '')] ?? 'outro'} · número ${a.id}`
                  : `Atendimento nº ${a.id} · ${ASSUNTOS[a.assunto as Assunto] ?? a.assunto}${a.pedidoLgpd ? ` · ${PEDIDOS_LGPD[a.pedidoLgpd as PedidoLgpd]}` : ''}`;
                return (
                  <li key={`${a.origem}${a.id}`} style={{ display: 'block' }} className={apertado ? 'prazo-apertado' : undefined}>
                    <p className="sub">{titulo} · {quando(a.criadoEm)}{a.semLogin ? ' · sem login' : ''}{a.grupoNome ? ` · ${a.grupoNome}` : ''}</p>
                    {a.prazoEm && a.status === 'aberto' && <p className={apertado ? 'alerta' : 'sub'}>Prazo da LGPD: {quando(a.prazoEm)}</p>}
                    {a.texto && <p style={{ marginTop: 6 }}>{a.texto.length > 240 ? `${a.texto.slice(0, 240)}…` : a.texto}</p>}
                    {a.origem === 'atendimento' && <p style={{ marginTop: 6 }}><Link className="link" href={rota.atendimento(a.id)}>{abertos ? 'Abrir e responder' : 'Ver'}</Link></p>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
