'use client';
import { useState, useTransition } from 'react';
import Link from '@/components/link';
import { carregarGrupos, type GrupoNaLista } from '@/actions/admin-grupos';
import { ESTADOS, SITUACOES, type FiltroDeGrupos } from '@/lib/servicos/admin-grupos';
import { rota } from '@/lib/rotas';

function dia(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date(iso));
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Selo do estado administrativo; nada quando o grupo está normal. */
export function SeloDaSituacao({ situacao }: { situacao: GrupoNaLista['situacao'] }) {
  if (situacao === 'normal') return null;
  return <span className="pilula alerta">{situacao === 'bloqueado' ? 'Bloqueado' : 'Suspenso'}</span>;
}

/**
 * Administração > Grupos (spec 0003, seção 16): a lista, sem busca por nome (regra 4). Os
 * filtros e o "Ver mais" pedem a página a uma ação do servidor, sem query string.
 */
export function ListaDeGrupos({ inicial, proximoInicial }: { inicial: GrupoNaLista[]; proximoInicial: string | null }) {
  const [filtro, setFiltro] = useState<FiltroDeGrupos>({ estado: 'todos', situacao: 'todas' });
  const [linhas, setLinhas] = useState(inicial);
  const [proximo, setProximo] = useState(proximoInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function buscar(novo: FiltroDeGrupos, cursor: string | null) {
    iniciar(async () => {
      const r = await carregarGrupos(novo, cursor);
      if (!r.ok) { setErro(r.erro); return; }
      setErro(null);
      setLinhas((atuais) => (cursor ? [...atuais, ...r.dados.linhas] : r.dados.linhas));
      setProximo(r.dados.proximo);
    });
  }

  function mudar(parte: Partial<FiltroDeGrupos>) {
    const novo = { ...filtro, ...parte };
    setFiltro(novo);
    buscar(novo, null);
  }

  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Grupos</h1>
        <p className="cap" style={{ marginTop: 8 }}>Os grupos do site, dos mais novos aos mais antigos. Não há busca por nome: filtre pelo estado.</p>
        <div className="filtros-admin" role="group" aria-label="Filtrar grupos">
          <ul aria-label="Estado do grupo">
            {(Object.keys(ESTADOS) as FiltroDeGrupos['estado'][]).map((e) => (
              <li key={e}>
                <button type="button" className={filtro.estado === e ? 'on' : undefined} aria-pressed={filtro.estado === e} onClick={() => mudar({ estado: e })}>{ESTADOS[e]}</button>
              </li>
            ))}
          </ul>
          <ul aria-label="Situação na administração">
            {(Object.keys(SITUACOES) as FiltroDeGrupos['situacao'][]).map((s) => (
              <li key={s}>
                <button type="button" className={filtro.situacao === s ? 'on' : undefined} aria-pressed={filtro.situacao === s} onClick={() => mudar({ situacao: s })}>
                  {s === 'todas' ? 'Todas as situações' : SITUACOES[s]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="sheet">
        <div className="wrap" aria-busy={pendente}>
          {erro && <p className="erro" role="alert">{erro}</p>}
          {linhas.length === 0 ? <p>{pendente ? 'Carregando.' : 'Nenhum grupo com esse filtro.'}</p> : (
            <ul className="rows lista-admin-grupos">
              {linhas.map((g) => (
                <li key={g.id} style={{ display: 'block' }}>
                  <p className="linha-do-grupo">
                    <Link className="link" href={rota.adminGrupo(g.id)}><strong>{g.nome}</strong></Link>
                    {' '}<span className="pilula">{ESTADOS[g.status]}</span>{' '}<SeloDaSituacao situacao={g.situacao} />
                  </p>
                  <p className="sub">
                    {g.organizadores.length === 0 ? 'Sem organizador' : g.organizadores.map((o, i) => (
                      <span key={o.id}>
                        {i === 0 ? 'Organiza: ' : ' · Amigos Kids: '}
                        <Link className="link" href={rota.adminUsuario(o.id)}>{o.apelido ?? o.nome ?? 'sem nome'}</Link>
                      </span>
                    ))}
                  </p>
                  <p className="sub">
                    {plural(g.pessoas, 'pessoa', 'pessoas')} · {g.kids ? plural(g.criancas, 'criança', 'crianças') : 'sem Amigos Kids'} · criado em {dia(g.criadoEm)}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {proximo && (
            <p style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-outline" onClick={() => buscar(filtro, proximo)} disabled={pendente}>
                {pendente ? 'Carregando' : 'Ver mais grupos'}
              </button>
            </p>
          )}
        </div>
      </div>
    </>
  );
}
