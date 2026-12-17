import type { Metadata } from 'next';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { exigirSessao } from '@/lib/acesso';
import { listarAvisos } from '@/lib/dados/avisos';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { marcarAvisosComoLidos } from '@/actions/avisos';
import { ConviteParaCuidar } from '@/components/convite-para-cuidar';

export const metadata: Metadata = { title: 'Avisos' };

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(d);
}

export default async function Avisos() {
  const sessao = await exigirSessao();
  const avisos = await listarAvisos(sessao.usuarioId);
  const naoLidos = avisos.filter((a) => !a.lido).length;
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupos()} aria-label="Voltar para Meus grupos"><span aria-hidden="true">‹</span>&nbsp;Meus grupos</Link>
        <h1 className="slab h2">Avisos</h1>
        <p className="cap" style={{ marginTop: 8 }}>{naoLidos ? (naoLidos === 1 ? '1 aviso novo.' : `${naoLidos} avisos novos.`) : 'Tudo lido.'} Os avisos somem depois de 90 dias.</p>
        <p className="cap" style={{ marginTop: 4 }}><Link className="link" href={rota.avisosDaConta()}>Escolher o que avisar</Link></p>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          {avisos.length === 0 ? <p>Nenhum aviso por aqui.</p> : (
            <>
              {naoLidos > 0 && <BotaoDeAcao acao={marcarAvisosComoLidos} campos={{}} rotulo="Marcar todos como lidos" enviando="Marcando" className="btn btn-outline btn-small" />}
              <ul className="rows" style={{ marginTop: 16 }}>
                {avisos.map((a) => {
                  const t = textoDoAviso(a);
                  const conteudo = (
                    <span className="aviso-texto">
                      <span className={a.lido ? 'aviso-frase' : 'aviso-frase novo'}>
                        {!a.lido && <span className="sr-only">Novo: </span>}
                        {t.texto}
                      </span>
                      <span className="sub">{quando(a.criadoEm)}</span>
                    </span>
                  );
                  // RN-54: o convite para dividir o cuidado se responde no próprio aviso.
                  const convite = a.tipo === 'kids_convite_responsavel' && a.convitePendente && a.crianca && a.grupoId
                    && typeof a.dados.crianca_id === 'string'
                    ? { grupoId: a.grupoId, criancaId: a.dados.crianca_id, nome: a.crianca } : null;
                  if (convite) {
                    return (
                      <li key={a.id} className="aviso aviso-convite">
                        {conteudo}
                        <ConviteParaCuidar {...convite} />
                      </li>
                    );
                  }
                  return (
                    <li key={a.id} className="aviso">
                      {t.link ? (
                        <Link className="aviso-link" href={t.link}>
                          {conteudo}
                          <span className="seta" aria-hidden="true">›</span>
                        </Link>
                      ) : conteudo}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </>
  );
}
