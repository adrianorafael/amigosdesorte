import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { GavetaDeNavegacao, type GrupoDoMenu } from './gaveta-de-navegacao';
import { IconeSino } from './icones';
import { LinkDoCabecalho } from './link-do-cabecalho';
import { MenuDaConta } from './menu-da-conta';
import { BotaoDoChat } from './chat/botao-do-chat';

/** `conversasNovas`: conversas (com nome e anônimas) com mensagem nova, para o balão do chat. */
export type Logado = { apelido: string | null; naoLidos: number; admin: boolean; grupos: GrupoDoMenu[]; conversasNovas: number };

/**
 * Cabeçalho. Logado: à esquerda o botão Menu (gaveta com Meus grupos e os grupos, Criar grupo,
 * Entrar com código, Ajuda e Fale conosco) e o logo; à direita conversas, avisos (só ícones) e
 * o apelido, que abre a conta. A partir de 1100px o menu vira barra lateral de altura total com
 * o logo, e este cabeçalho fica só sobre a área de conteúdo, sem o botão e sem o logo.
 * Deslogado: Como funciona, Ajuda e Entrar. O item atual sai da rota (aria-current).
 */
export function Cabecalho({ logado }: { logado?: Logado | null }) {
  const n = logado?.naoLidos ?? 0;
  return (
    <header className={`wrap topbar${logado ? ' logada' : ''}`} style={{ viewTransitionName: 'site-header' }}>
      <div className="left">
        {logado && <GavetaDeNavegacao grupos={logado.grupos} />}
        <Link className="logo" transitionTypes={['nav-fade']} href={logado ? rota.grupos() : rota.inicio()}>
          Amigos de Sorte
        </Link>
      </div>
      {logado ? (
        <div className="right">
          <BotaoDoChat novas={logado.conversasNovas} />
          <LinkDoCabecalho className="sino" href={rota.avisos()}>
            <IconeSino />
            <span className="rotulo">Avisos</span>
            {n > 0 && (
              <>
                <span className="n" aria-hidden="true">{n > 9 ? '9+' : n}</span>
                <span className="sr-only">, {n} sem ler</span>
              </>
            )}
          </LinkDoCabecalho>
          <MenuDaConta apelido={logado.apelido} admin={logado.admin} />
        </div>
      ) : (
        <nav className="right" aria-label="Principal">
          <span className="links">
            <LinkDoCabecalho href={rota.comoFunciona()}>Como funciona</LinkDoCabecalho>
            <LinkDoCabecalho href={rota.ajuda()}>Ajuda</LinkDoCabecalho>
          </span>
          <Link href={rota.entrar()}>Entrar</Link>
        </nav>
      )}
    </header>
  );
}
