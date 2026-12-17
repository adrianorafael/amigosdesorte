'use client';
import { useState, useTransition } from 'react';
import Link from '@/components/link';
import { carregarEventosDoGrupo, type EventoNaLista } from '@/actions/admin-grupos';
import { descreverEvento, partesDaAcao, TIPOS_DE_EVENTO, type FiltroDeEventos, type TipoDeEvento } from '@/lib/servicos/admin-grupos';
import { rota } from '@/lib/rotas';

type Pessoa = { id: string; apelido: string | null; nome: string | null };

function quando(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso));
}

/** Nome de quem fez ou sofreu, com link para a ficha. Conta apagada vira "Usuário desconhecido". */
function NomeDaPessoa({ p }: { p: EventoNaLista['ator'] }) {
  if (!p) return null;
  if (!p.existe) return <span>Usuário desconhecido</span>;
  return <Link className="link" href={rota.adminUsuario(p.id)}>{p.apelido ?? p.nome ?? 'Sem apelido'}</Link>;
}

const VAZIO: FiltroDeEventos = { tipo: 'todos', pessoa: null, de: null, ate: null };

/** Filtros e lista da auditoria do grupo (spec 0003, seção 16). */
export function AuditoriaDoGrupo({ grupoId, pessoas, inicial, proximoInicial }: {
  grupoId: string; pessoas: Pessoa[]; inicial: EventoNaLista[]; proximoInicial: number | null;
}) {
  const [filtro, setFiltro] = useState<FiltroDeEventos>(VAZIO);
  const [eventos, setEventos] = useState(inicial);
  const [proximo, setProximo] = useState(proximoInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function buscar(f: FiltroDeEventos, antesDe: number | null) {
    iniciar(async () => {
      const r = await carregarEventosDoGrupo(grupoId, f, antesDe);
      if (!r.ok) { setErro(r.erro); return; }
      setErro(null);
      setEventos((atuais) => (antesDe ? [...atuais, ...r.dados.eventos] : r.dados.eventos));
      setProximo(r.dados.proximo);
    });
  }

  function filtrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const f: FiltroDeEventos = {
      tipo: String(d.get('tipo') ?? 'todos') as TipoDeEvento,
      pessoa: String(d.get('pessoa') ?? '') || null,
      de: String(d.get('de') ?? '') || null,
      ate: String(d.get('ate') ?? '') || null,
    };
    setFiltro(f);
    buscar(f, null);
  }

  return (
    <>
      <form className="filtros-auditoria" onSubmit={filtrar} aria-label="Filtrar a auditoria do grupo">
        <div className="field">
          <label className="label" htmlFor="filtro-tipo">Tipo de ação</label>
          <select id="filtro-tipo" name="tipo" className="input" defaultValue="todos">
            {(Object.keys(TIPOS_DE_EVENTO) as TipoDeEvento[]).map((t) => <option key={t} value={t}>{TIPOS_DE_EVENTO[t].rotulo}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="filtro-pessoa">Pessoa</label>
          <select id="filtro-pessoa" name="pessoa" className="input" defaultValue="">
            <option value="">Todas as pessoas</option>
            {pessoas.map((p) => <option key={p.id} value={p.id}>{p.apelido ?? p.nome ?? p.id.slice(0, 8)}</option>)}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="filtro-de">De</label>
          <input id="filtro-de" name="de" type="date" className="input" />
        </div>
        <div className="field">
          <label className="label" htmlFor="filtro-ate">Até</label>
          <input id="filtro-ate" name="ate" type="date" className="input" />
        </div>
        <button type="submit" className="btn btn-green" disabled={pendente}>{pendente ? 'Filtrando' : 'Filtrar'}</button>
      </form>
      <div aria-live="polite" aria-busy={pendente}>
        {erro && <p className="erro" role="alert">{erro}</p>}
        {eventos.length === 0 ? <p>{pendente ? 'Carregando.' : 'Nenhuma ação com esse filtro.'}</p> : (
          <ul className="rows lista-auditoria-do-grupo">
            {eventos.map((e) => {
              const d = descreverEvento(e.tipo, e.detalhes);
              const outro = e.alvo && e.alvo.id !== e.ator?.id ? e.alvo : null;
              const partes = partesDaAcao(d.acao, Boolean(outro));
              const inicio = e.ator ? partes[0] : partes[0].charAt(0).toUpperCase() + partes[0].slice(1);
              const ninguem = e.tipo === 'denuncia.recebida' || e.tipo.endsWith('_cancelado') || e.tipo.endsWith('.cancelado');
              return (
                <li key={e.id} style={{ display: 'block' }}>
                  <p>
                    {e.ator ? <><strong><NomeDaPessoa p={e.ator} /></strong>{' '}</> : null}
                    {inicio}
                    {partes.length === 2 ? <><NomeDaPessoa p={outro} />{partes[1]}</> : null}
                    {!e.ator && !ninguem ? <span className="sub"> (sem registro de quem fez)</span> : null}
                  </p>
                  <p className="sub">{quando(e.criadoEm)}{d.extra ? ` · ${d.extra}` : ''}</p>
                </li>
              );
            })}
          </ul>
        )}
        {proximo && (
          <p style={{ marginTop: 16 }}>
            <button type="button" className="btn btn-outline" onClick={() => buscar(filtro, proximo)} disabled={pendente}>
              {pendente ? 'Carregando' : 'Ver ações mais antigas'}
            </button>
          </p>
        )}
      </div>
    </>
  );
}
