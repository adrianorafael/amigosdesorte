'use client';
import { useState, useTransition } from 'react';
import Link from '@/components/link';
import { revelarQuemACriancaTirou, type RevelacaoKids } from '@/actions/kids';
import { Avatar } from '@/components/avatar';
import { ItemDeDesejo } from '@/components/item-de-desejo';
import { rota } from '@/lib/rotas';

/**
 * Quem a criança tirou (spec 0002, RF-090): chega fechado, o nome só vem do servidor no
 * toque, e fecha de novo. Mesmo desenho da revelação dos adultos, com movimento reduzido
 * respeitado pelo CSS. Sem artigo antes do nome da criança.
 */
export function RevelacaoKids({ grupoId, criancaId, nome, numero }: { grupoId: string; criancaId: string; nome: string; numero: number }) {
  const [aberta, setAberta] = useState<RevelacaoKids | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [abrindo, iniciar] = useTransition();
  function abrir() {
    setErro(null);
    iniciar(async () => {
      const r = await revelarQuemACriancaTirou(grupoId, criancaId);
      if ('erro' in r) setErro(r.erro);
      else setAberta(r.dados);
    });
  }
  return (
    <>
      <div>
        <div className={`opened ${aberta ? 'esta-aberta' : 'esta-fechada'}`}>
          <div className="inside" aria-live="polite">
            {aberta ? (
              <>
                <small>{nome} tirou</small>
                <div className="nm"><Link className="nome-perfil" href={rota.crianca(grupoId, aberta.criancaId)}>{aberta.nome}</Link></div>
                <p>{aberta.idade}</p>
              </>
            ) : (
              <p className="sr-only">Quem {nome} tirou ainda está escondido.</p>
            )}
          </div>
          <button type="button" className="leaf" onClick={aberta ? undefined : abrir} disabled={abrindo || Boolean(aberta)}
            aria-label={aberta ? `Quem ${nome} tirou, revelado` : `Ver quem ${nome} tirou`}>
            {numero}
          </button>
        </div>
        {!aberta && <p className="cap" style={{ marginTop: 12 }}>{abrindo ? 'Revelando' : `Toque para ver quem ${nome} tirou. Que tal abrir com a criança do lado?`}</p>}
        {erro && <p className="alerta" role="alert" style={{ marginTop: 12 }}>{erro}</p>}
      </div>
      <div>
        {aberta && (
          <div className="wl">
            <h2>{nome} tirou {aberta.nome}, {aberta.idade}</h2>
            <p className="revelacao-kids-quem">
              <Avatar id={aberta.criancaId} nome={aberta.nome} apelido={null} avatar={aberta.avatar} />
              <span>{aberta.responsaveis.length ? `Responsável: ${aberta.responsaveis.join(' e ')}` : 'Sem responsável'}</span>
            </p>
            {aberta.mesmaCasa && <p className="cap">{nome} e {aberta.nome} são da mesma casa. Conversem por perto.</p>}
            <h2>A lista de {aberta.nome}</h2>
            {aberta.desejos.length ? (
              <ul className="ld-lista">
                {aberta.desejos.map((d) => <li key={d.id}><ItemDeDesejo d={d} /></li>)}
              </ul>
            ) : (
              <p className="cap">{aberta.nome} ainda não tem lista de desejos. Vale perguntar aos responsáveis.</p>
            )}
          </div>
        )}
        <div className="remind">
          <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="10" width="14" height="9" rx="2" /><path d="M7 10V7a4 4 0 018 0v3" /></svg>
          <div className="remind-texto">Só os responsáveis por {nome} veem quem {nome} tirou. Nem quem organiza vê.</div>
        </div>
        <div className="foot">
          {aberta ? (
            <button type="button" className="btn btn-ghost" onClick={() => setAberta(null)}>Esconder de novo</button>
          ) : (
            <Link className="btn btn-ghost" href={rota.amigosKids(grupoId)}>Voltar para o Amigos Kids</Link>
          )}
        </div>
      </div>
    </>
  );
}
