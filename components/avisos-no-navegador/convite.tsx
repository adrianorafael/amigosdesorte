'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from '@/components/link';
import { IconeSino } from '@/components/icones';
import { rota } from '@/lib/rotas';
import { COOKIE_MOMENTO_DO_CONVITE } from '@/lib/textos-do-push';
import { conviteDispensado, dispensarConvite, EVENTO_MOMENTO_DO_CONVITE, lerEstado, ligar } from './aparelho';

/** Telas que a pessoa abriu para ver novidade: avisos e mensagens (não as conversas). */
const MOMENTO = /^\/(avisos|mensagens|grupos\/[^/]+\/mensagens)$/;

type Fase = 'convite' | 'iphone' | 'ligando' | 'ligado' | 'bloqueado' | 'erro';

function consumirCookieDoMomento(): boolean {
  const tem = document.cookie.split('; ').some((c) => c === `${COOKIE_MOMENTO_DO_CONVITE}=1`);
  if (tem) document.cookie = `${COOKIE_MOMENTO_DO_CONVITE}=; Max-Age=0; Path=/; SameSite=Lax`;
  return tem;
}

/**
 * Convite discreto para ligar os avisos no navegador. Nunca aparece ao carregar o site:
 * só depois de uma ação com sentido (abrir os avisos ou as mensagens, abrir o painel de
 * mensagens, entrar num grupo). A permissão do navegador só é pedida no clique em
 * "Ligar avisos no navegador". "Agora não" fica lembrado neste aparelho; dá para ligar
 * depois em Minha conta.
 */
export function ConviteAvisosNoNavegador({ chave }: { chave: string | null }) {
  const caminho = usePathname();
  const [fase, setFase] = useState<Fase | null>(null);
  const entrouNumGrupo = useRef(false);

  const avaliar = useCallback(async () => {
    if (!chave || conviteDispensado()) return;
    const estado = await lerEstado();
    if (estado === 'desligado') setFase((f) => f ?? 'convite');
    else if (estado === 'instalar-no-iphone') setFase((f) => f ?? 'iphone');
  }, [chave]);

  useEffect(() => {
    if (!chave) return;
    // O cookie vale uma vez; a marca fica guardada até o convite ser avaliado.
    if (consumirCookieDoMomento()) entrouNumGrupo.current = true;
    if (!entrouNumGrupo.current && !MOMENTO.test(caminho)) return;
    // Um instante depois da tela nova, para não disputar a atenção com ela.
    const espera = window.setTimeout(() => {
      entrouNumGrupo.current = false;
      void avaliar();
    }, 600);
    return () => window.clearTimeout(espera);
  }, [caminho, chave, avaliar]);

  useEffect(() => {
    function pedido() {
      void avaliar();
    }
    window.addEventListener(EVENTO_MOMENTO_DO_CONVITE, pedido);
    return () => window.removeEventListener(EVENTO_MOMENTO_DO_CONVITE, pedido);
  }, [avaliar]);

  if (!chave || !fase) return null;

  function agoraNao() {
    dispensarConvite();
    setFase(null);
  }

  async function ligarAgora() {
    if (!chave) return;
    setFase('ligando');
    const r = await ligar(chave);
    dispensarConvite();
    if (r === 'cancelado') setFase(null);
    else setFase(r === 'ligado' ? 'ligado' : r);
  }

  const fechar = <button type="button" className="btn btn-outline btn-small" onClick={() => setFase(null)}>Fechar</button>;

  return (
    <section className="convite-avisos" aria-labelledby="convite-avisos-titulo" data-fase={fase}>
      <span className="convite-avisos-icone"><IconeSino /></span>
      <div className="convite-avisos-texto" aria-live="polite">
        <h2 className="convite-avisos-titulo" id="convite-avisos-titulo">
          {fase === 'ligado' ? 'Avisos ligados' : 'Avisos no navegador'}
        </h2>
        {(fase === 'convite' || fase === 'ligando') && (
          <>
            <p>Quer saber na hora quando chegar mensagem ou novidade nos seus grupos? O aviso mostra só o nome do grupo, nunca o texto nem quem você tirou.</p>
            <div className="convite-avisos-acoes">
              <button type="button" className="btn btn-green btn-small" onClick={ligarAgora} disabled={fase === 'ligando'}>
                {fase === 'ligando' ? 'Ligando' : 'Ligar avisos no navegador'}
              </button>
              <button type="button" className="btn btn-outline btn-small" onClick={agoraNao} disabled={fase === 'ligando'}>Agora não</button>
            </div>
          </>
        )}
        {fase === 'iphone' && (
          <>
            <p>No iPhone, os avisos chegam com o Amigos de Sorte na tela de início. Toque em Compartilhar, depois em Adicionar à Tela de Início, abra o site por lá e ligue os avisos em Minha conta.</p>
            <div className="convite-avisos-acoes">
              <button type="button" className="btn btn-outline btn-small" onClick={agoraNao}>Entendi</button>
            </div>
          </>
        )}
        {fase === 'ligado' && (
          <>
            <p>Pronto. Os avisos chegam neste aparelho. Para desligar, use <Link className="link" href={rota.minhaConta()}>Minha conta</Link>.</p>
            <div className="convite-avisos-acoes">{fechar}</div>
          </>
        )}
        {fase === 'bloqueado' && (
          <>
            <p>O navegador está bloqueando os avisos deste site. Para liberar, toque no cadeado ao lado do endereço, procure Notificações e escolha Permitir.</p>
            <div className="convite-avisos-acoes">{fechar}</div>
          </>
        )}
        {fase === 'erro' && (
          <>
            <p>Não deu para ligar os avisos agora. Tente de novo em <Link className="link" href={rota.minhaConta()}>Minha conta</Link>.</p>
            <div className="convite-avisos-acoes">{fechar}</div>
          </>
        )}
      </div>
    </section>
  );
}
