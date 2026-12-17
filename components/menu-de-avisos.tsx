'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { abrirAvisosDoBalao, type AvisoDoBalao } from '@/actions/avisos';
import { rota } from '@/lib/rotas';
import { IconeSino } from './icones';

/**
 * Sino de avisos do cabeçalho: abre um balão, como o menu da conta, com os avisos mais
 * recentes e "Ver todos os avisos". Ao abrir, os avisos contam como vistos e o número some.
 * Base sem JS: <details>/<summary>, e o balão sempre traz o link para a página de avisos.
 */
export function MenuDeAvisos({ naoLidos }: { naoLidos: number }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const caminho = usePathname();
  const [avisos, setAvisos] = useState<AvisoDoBalao[] | null>(null);
  const [carregando, iniciar] = useTransition();
  // Ao abrir, o número some na hora; um número novo vindo do servidor volta a aparecer.
  const [vistoCom, setVistoCom] = useState<number | null>(null);
  const n = vistoCom === naoLidos ? 0 : naoLidos;

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [caminho]);

  useEffect(() => {
    function fora(e: PointerEvent) {
      const el = ref.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    function tecla(e: KeyboardEvent) {
      const el = ref.current;
      if (e.key === 'Escape' && el?.open) {
        el.open = false;
        el.querySelector('summary')?.focus();
      }
    }
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fora);
      document.removeEventListener('keydown', tecla);
    };
  }, []);

  function aoAlternar() {
    if (!ref.current?.open) return;
    setVistoCom(naoLidos);
    iniciar(async () => {
      const lista = await abrirAvisosDoBalao();
      setAvisos(lista);
    });
  }

  function fechar() {
    if (ref.current) ref.current.open = false;
  }

  return (
    <details className="menu-avisos" ref={ref} onToggle={aoAlternar}>
      <summary className="sino" aria-label={n > 0 ? `Avisos, ${n} sem ler` : 'Avisos'}>
        <IconeSino />
        {n > 0 && <span className="n" aria-hidden="true">{n > 9 ? '9+' : n}</span>}
      </summary>
      <div className="painel" role="region" aria-label="Avisos recentes">
        <div className="painel-topo">
          <span className="titulo">Avisos</span>
          <Link className="o-que-avisar" href={rota.avisosDaConta()} transitionTypes={['nav-fade']} onClick={fechar}>O que avisar</Link>
        </div>
        <div aria-live="polite" aria-busy={carregando}>
          {avisos === null ? (
            <p className="vazio">Carregando os avisos…</p>
          ) : avisos.length === 0 ? (
            <p className="vazio">Nenhum aviso por aqui.</p>
          ) : (
            <ul>
              {avisos.map((a) => {
                const corpo = (
                  <>
                    {a.novo && <span className="ponto" aria-hidden="true" />}
                    <span className="txt">
                      <span className={a.novo ? 'frase novo' : 'frase'}>
                        {a.novo && <span className="sr-only">Novo: </span>}
                        {a.texto}
                      </span>
                      <small>{a.quando}</small>
                    </span>
                  </>
                );
                return (
                  <li key={a.id}>
                    {a.link ? (
                      <Link href={a.link} transitionTypes={['nav-fade']} onClick={fechar}>{corpo}</Link>
                    ) : (
                      <div className="sem-link">{corpo}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Link className="ver-todos" href={rota.avisos()} transitionTypes={['nav-fade']} onClick={fechar}>
          Ver todos os avisos
        </Link>
      </div>
    </details>
  );
}
