'use client';
/**
 * Lista de usuários da administração (spec 0003, seção 15). Filtro por estado e busca pela
 * própria pessoa (nome, apelido, e-mail ou celular), nunca por grupo. Anda de 30 em 30 pelo
 * cursor, por ação do servidor: a busca nunca entra na URL.
 */
import { useState, useTransition } from 'react';
import Link from '@/components/link';
import { carregarUsuarios } from '@/actions/admin-usuarios';
import type { CursorDaLista, PessoaDaLista } from '@/lib/dados/admin/usuarios';
import { ESTADOS_DA_CONTA, type EstadoDaConta } from '@/lib/servicos/estados-da-conta';
import { formatarCelular } from '@/lib/celular';
import { rota } from '@/lib/rotas';

function dia(d: Date | string) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date(d));
}

const PAPEL = { organizador: 'organiza', participante: 'participa' } as const;

export function ListaDeUsuarios({ inicial }: { inicial: { pessoas: PessoaDaLista[]; proximo: CursorDaLista | null } }) {
  const [pessoas, setPessoas] = useState(inicial.pessoas);
  const [proximo, setProximo] = useState(inicial.proximo);
  const [estado, setEstado] = useState<EstadoDaConta | ''>('');
  const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function buscar(cursor: CursorDaLista | null, filtro = { estado, busca }) {
    iniciar(async () => {
      const r = await carregarUsuarios({ estado: filtro.estado || null, busca: filtro.busca, cursor });
      if (!r.ok) { setErro(r.erro); return; }
      setErro(null);
      setPessoas((antes) => (cursor ? [...antes, ...r.dados.pessoas] : r.dados.pessoas));
      setProximo(r.dados.proximo);
    });
  }

  return (
    <>
      <form
        className="filtro-usuarios"
        role="search"
        aria-label="Buscar usuários"
        onSubmit={(e) => { e.preventDefault(); buscar(null); }}
      >
        <div className="field">
          <label className="label" htmlFor="busca-usuarios">Nome, apelido, e-mail ou celular</label>
          <input id="busca-usuarios" className="input" value={busca} maxLength={80} autoComplete="off"
            onChange={(e) => setBusca(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="estado-usuarios">Estado</label>
          <select id="estado-usuarios" className="input" value={estado}
            onChange={(e) => { const v = e.target.value as EstadoDaConta | ''; setEstado(v); buscar(null, { estado: v, busca }); }}>
            <option value="">Todos</option>
            {Object.entries(ESTADOS_DA_CONTA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <button className="btn btn-gold auto" disabled={pendente}>{pendente ? 'Buscando' : 'Buscar'}</button>
      </form>
      {erro && <p className="alerta" role="alert">{erro}</p>}
      <div aria-live="polite" aria-busy={pendente}>
        {pessoas.length === 0 ? <p>Ninguém encontrado.</p> : (
          <ul className="rows lista-usuarios">
            {pessoas.map((p) => (
              <li key={p.id}>
                <div>
                  <p>
                    <Link className="link" href={rota.adminUsuario(p.id)} prefetch={false}><strong>{p.apelido ?? 'Sem apelido'}</strong></Link>
                    {p.nomeCompleto ? ` · ${p.nomeCompleto}` : ''}
                    {' '}<span className={`selo-estado selo-${p.estado}`}>{ESTADOS_DA_CONTA[p.estado]}</span>
                    {p.dono ? <span className="selo-estado">Dono</span> : p.admin ? <span className="selo-estado">Equipe</span> : null}
                  </p>
                  <p className="sub">
                    {p.email ?? 'sem e-mail'}{p.celular ? ` · ${formatarCelular(p.celular)}` : ''}
                  </p>
                  <p className="sub">
                    Cadastro em {dia(p.criadoEm)} · último login {p.ultimoLogin ? dia(p.ultimoLogin) : 'nunca'}
                  </p>
                  <p className="sub">
                    {p.grupos.length === 0 ? 'Sem grupos' : p.grupos.map((g) => `${g.nome} (${PAPEL[g.papel]})`).join(' · ')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {proximo && (
        <p style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-outline auto" disabled={pendente} onClick={() => buscar(proximo)}>
            {pendente ? 'Carregando' : 'Carregar mais'}
          </button>
        </p>
      )}
    </>
  );
}
