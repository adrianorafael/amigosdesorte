import Link from '@/components/link';
import { listarAuditoriaAdmin } from '@/lib/dados/admin/painel';
import { rota } from '@/lib/rotas';

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

/** RF-214: só ações `admin.*`, 50 por página. O link para a ficha pede nova consulta auditada. */
export async function ListaDeAuditoria({ pagina }: { pagina: number }) {
  const { linhas, temMais } = await listarAuditoriaAdmin(pagina);
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Auditoria</h1>
        <p className="cap" style={{ marginTop: 8 }}>Ações da administração. As ações comuns do site não aparecem aqui.</p>
      </div>
      <div className="sheet">
        <div className="wrap">
          {linhas.length === 0 ? <p>Nenhuma ação registrada.</p> : (
            <ul className="rows">
              {linhas.map((l) => (
                <li key={l.id} style={{ display: 'block' }}>
                  <p><strong>{l.acao}</strong> · {l.apelido ?? 'conta apagada'} · {quando(l.criadoEm)}</p>
                  <p className="sub">
                    {l.alvoTipo === 'usuario' && l.alvo ? <Link className="link" href={rota.adminUsuario(l.alvo)}>Pessoa {l.alvo.slice(0, 8)}</Link>
                      : l.alvoTipo === 'atendimento' && l.alvo ? <Link className="link" href={rota.atendimento(Number(l.alvo))}>Atendimento nº {l.alvo}</Link>
                      : l.alvoTipo ? `${l.alvoTipo} ${l.alvo ?? ''}` : 'sem alvo'}
                    {l.motivo ? ` · ${l.motivo}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <nav aria-label="Páginas da auditoria" className="paginacao-admin">
            {pagina > 1
              ? <Link className="botao-icone" aria-label="Página anterior, mais recentes" title="Mais recentes" href={pagina === 2 ? rota.adminAuditoria() : rota.adminAuditoriaPagina(pagina - 1)}><span aria-hidden="true">‹</span></Link>
              : <span className="botao-icone" aria-hidden="true" data-desligado><span>‹</span></span>}
            <span className="cap">Página {pagina}</span>
            {temMais
              ? <Link className="botao-icone" aria-label="Próxima página, mais antigas" title="Mais antigas" href={rota.adminAuditoriaPagina(pagina + 1)}><span aria-hidden="true">›</span></Link>
              : <span className="botao-icone" aria-hidden="true" data-desligado><span>›</span></span>}
          </nav>
        </div>
      </div>
    </>
  );
}
