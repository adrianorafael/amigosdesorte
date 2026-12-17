'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { sair } from '@/actions/conta';
import { rota } from '@/lib/rotas';
import { BotaoEnviar } from './botao-enviar';
import { IconeSair, IconeSeta } from './icones';
import { Avatar, type PessoaDoAvatar } from './avatar';

/**
 * Menu da conta, sempre à direita, com o avatar e o apelido à vista em todas as larguras: Minha conta,
 * Painel e Atendimentos (admin) e Sair. A navegação do site fica na gaveta (GavetaDeNavegacao).
 * Base sem JS: <details>/<summary> abre e fecha antes da hidratação. O JS só fecha o menu ao navegar, com Escape (devolvendo o foco), ao tocar
 * fora e ao escolher um item. Navegação por divulgação: links comuns, sem role="menu".
 */
export function MenuDaConta({ apelido, admin, eu }: { apelido: string | null; admin: boolean; eu: PessoaDoAvatar }) {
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

  const item = (href: string, texto: React.ReactNode) => {
    const on = caminho === href || caminho.startsWith(href + '/');
    return (
      <li>
        <Link href={href} transitionTypes={['nav-fade']} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} onClick={fechar}>
          {texto}
        </Link>
      </li>
    );
  };

  return (
    <details className="menu-conta" ref={ref}>
      <summary>
        <Avatar {...eu} tamanho="p" />
        <span className="apelido">{apelido ?? 'Conta'}</span>
        <IconeSeta className="seta" />
        <span className="sr-only">, sua conta e seu perfil</span>
      </summary>
      <div className="painel">
        <ul>
          {item(
            rota.minhaConta(),
            <span>
              Minha conta
              <small>Nome, apelido e seus dados</small>
            </span>,
          )}
          {admin && (
            <>
              <li role="separator" className="divisa" />
              <li className="grupo" aria-hidden="true">Administração</li>
              {item(rota.painelAdmin(), <span><span className="sr-only">Administração: </span>Painel</span>)}
              {item(rota.atendimentos(), <span><span className="sr-only">Administração: </span>Atendimentos</span>)}
            </>
          )}
          <li role="separator" className="divisa" />
          <li>
            <form action={sair}>
              <BotaoEnviar className="item-sair" enviando="Saindo"><IconeSair />Sair da conta</BotaoEnviar>
            </form>
          </li>
        </ul>
      </div>
    </details>
  );
}
