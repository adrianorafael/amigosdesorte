'use client';
import { useState, useTransition } from 'react';
import Link from '@/components/link';
import { abrirPorta, type Revelacao } from '@/actions/porta';
import { formatarReais } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';
import { BotaoDenunciar } from './botao-denunciar';
import { IconeLinkExterno } from './icones';

/** A porta: chega fechada, abre no toque e fecha de novo (RN-32). */
export function PortaDaRevelacao({ grupoId, numero, mensagensNovas, topo }: { grupoId: string; numero: number; mensagensNovas: number; topo?: React.ReactNode }) {
  const [aberta, setAberta] = useState<Revelacao | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [abrindo, iniciar] = useTransition();
  function abrir() {
    setErro(null);
    iniciar(async () => {
      const r = await abrirPorta(grupoId);
      if ('erro' in r) setErro(r.erro);
      else setAberta(r.dados);
    });
  }
  return (
    <>
      <div>
        {topo}
        <div className={`opened ${aberta ? 'esta-aberta' : 'esta-fechada'}`}>
          <div className="inside" aria-live="polite">
            {aberta ? (
              <>
                <small>Atrás da porta {numero} você tirou</small>
                <div className="nm"><Link className="nome-perfil" href={rota.perfilNoGrupo(grupoId, aberta.pessoaId)}>{aberta.apelido}</Link></div>
                <p>{aberta.nomeCompleto}</p>
              </>
            ) : (
              <p className="sr-only">A porta está fechada.</p>
            )}
          </div>
          <button type="button" className="leaf" onClick={aberta ? undefined : abrir} disabled={abrindo || Boolean(aberta)}
            aria-label={aberta ? `Porta ${numero}, aberta` : `Abrir a porta ${numero} e descobrir quem você tirou`}>
            {numero}
          </button>
        </div>
        {!aberta && <p className="cap" style={{ marginTop: 12 }}>{abrindo ? 'Abrindo a porta' : 'Toque na porta para descobrir quem você tirou.'}</p>}
        {erro && <p className="alerta" role="alert" style={{ marginTop: 12 }}>{erro}</p>}
      </div>
      <div>
        {aberta && (
          <div className="wl">
            <h2>A lista de {aberta.apelido}</h2>
            {aberta.desejos.length ? (
              <div className="rows">
                {aberta.desejos.map((d) => (
                  <div key={d.id}>
                    <span>
                      {d.titulo}
                      {d.observacao && <span className="sub">{d.observacao}</span>}
                      {d.link && <a className="link-loja" href={d.link} target="_blank" rel="noopener noreferrer nofollow"><IconeLinkExterno />Ver na loja<span className="sr-only"> (abre em outra aba)</span></a>}
                      <BotaoDenunciar tipo="desejo" oQue="este desejo" campos={{ grupoId, id: String(d.id) }} />
                    </span>
                    {d.precoCentavos !== null && <span className="v">{formatarReais(d.precoCentavos)}</span>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="cap">{aberta.apelido} ainda não escreveu a lista. Pergunte por mensagem anônima.</p>
            )}
          </div>
        )}
        <div className="remind">
          <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="10" width="14" height="9" rx="2" /><path d="M7 10V7a4 4 0 018 0v3" /></svg>
          <div className="remind-texto">
            Só você sabe disso. Nem quem organiza vê quem tirou quem.
            {mensagensNovas > 0 && <> E quem te tirou já te mandou <b>{mensagensNovas === 1 ? '1 mensagem anônima' : `${mensagensNovas} mensagens anônimas`}</b>.</>}
          </div>
        </div>
        <div className="foot">
          {aberta && <Link className="btn btn-gold" href={rota.paraQuemTirei(grupoId)}>Perguntar algo para {aberta.apelido}, sem se entregar</Link>}
          {aberta ? (
            <button type="button" className="btn btn-ghost" onClick={() => setAberta(null)}>Fechar a porta</button>
          ) : (
            <Link className="btn btn-ghost" href={rota.grupo(grupoId)}>Voltar para o grupo</Link>
          )}
        </div>
      </div>
    </>
  );
}
