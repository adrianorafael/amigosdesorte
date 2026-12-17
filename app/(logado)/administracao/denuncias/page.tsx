import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import type { Metadata } from 'next';
import { exigirPapel } from '@/lib/acesso';
import { listarDenunciasAbertas } from '@/lib/dados/denuncias';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { resolverDenuncia } from '@/actions/denuncias';

export const metadata: Metadata = { title: 'Denúncias' };

const TIPO = { grupo: 'Grupo', mensagem_anonima: 'Mensagem anônima', recado: 'Recado do mural', mensagem_privada: 'Mensagem com nome' } as const;

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

export default async function Denuncias() {
  await exigirPapel('admin');
  const lista = await listarDenunciasAbertas();
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupos()} aria-label="Voltar para Meus grupos"><span aria-hidden="true">‹</span>&nbsp;Meus grupos</Link>
        <h1 className="slab h2">Denúncias</h1>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem participantes, pares do sorteio nem conversas.</p>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          {lista.length === 0 ? <p>Nenhuma denúncia aberta.</p> : (
            <ul className="rows">
              {lista.map((d) => (
                <li key={d.id} style={{ display: 'block' }}>
                  <p className="sub">{TIPO[d.tipo]} · {quando(d.criadoEm)} · número {d.id}</p>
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
        </div>
      </div>
    </>
  );
}
