'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { sair } from '@/actions/conta';
import { rota } from '@/lib/rotas';
import { BotaoEnviar } from './botao-enviar';
import { IconeMenu, IconeSeta } from './icones';

/**
 * Menu da conta no cabeçalho. Base sem JS: <details>/<summary> abre e fecha antes da
 * hidratação. O JS só fecha o menu ao navegar, com Escape (devolvendo o foco), ao tocar
 * fora e ao escolher um item. Navegação por divulgação: links comuns, sem role="menu".
 */
export function MenuDaConta({ apelido, admin }: { apelido: string | null; admin: boolean }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const caminho = usePathname();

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

  function fechar() {
    if (ref.current) ref.current.open = false;
  }

  const atual = (alvo: string, prefixos: string[] = [alvo]) =>
    prefixos.some((p) => caminho === p || caminho.startsWith(p + '/'));
  const item = (href: string, texto: React.ReactNode, prefixos?: string[], classe = '') => {
    const on = atual(href, prefixos);
    return (
      <li className={classe}>
        <Link href={href} transitionTypes={['nav-fade']} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} onClick={fechar}>
          {texto}
        </Link>
      </li>
    );
  };

  return (
    <details className="menu-conta" ref={ref}>
      <summary>
        <span className="so-celular">
          <IconeMenu />
          Menu
        </span>
        <span className="so-desktop">
          <span className="apelido">{apelido ?? 'Conta'}</span>
          <IconeSeta className="seta" />
          <span className="sr-only">, menu da conta</span>
        </span>
      </summary>
      <div className="painel">
        {apelido && <p className="quem">Você entrou como <b>{apelido}</b></p>}
        <ul>
          {item(rota.grupos(), 'Meus grupos', [rota.grupos(), rota.criarGrupo()], 'so-celular')}
          {item(
            rota.minhaConta(),
            <span>
              Minha conta
              <small>Nome, apelido e seus dados</small>
            </span>,
          )}
          {item(rota.ajuda(), 'Ajuda', undefined, 'so-celular')}
          {admin && (
            <>
              <li role="separator" className="divisa" />
              <li className="grupo" aria-hidden="true">Administração</li>
              {item(rota.denuncias(), <span><span className="sr-only">Administração: </span>Denúncias</span>)}
            </>
          )}
          <li role="separator" className="divisa" />
          <li>
            <form action={sair}>
              <BotaoEnviar className="item-sair" enviando="Saindo">Sair da conta</BotaoEnviar>
            </form>
          </li>
        </ul>
      </div>
    </details>
  );
}
