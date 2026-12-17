import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { GavetaDeNavegacao, type GrupoDoMenu } from './gaveta-de-navegacao';
import { LinkDoCabecalho } from './link-do-cabecalho';
import { MenuDaConta } from './menu-da-conta';
import { MenuDeAvisos } from './menu-de-avisos';
import { BotaoDoChat } from './chat/botao-do-chat';
import { ForaDaLeitura } from './somente-leitura';
import type { PessoaDoAvatar } from './avatar';

/** `conversasNovas`: conversas (com nome e anônimas) com mensagem nova, para o balão do chat. */
export type Logado = {
  apelido: string | null; naoLidos: number; admin: boolean; grupos: GrupoDoMenu[]; conversasNovas: number;
  /** Conta de convidado (spec 0004): o menu não oferece Criar grupo. */
  convidado?: boolean;
  /** O avatar de quem está logado, ao lado do apelido (spec 0005, RF-256). */
  eu: PessoaDoAvatar;
};

/**
 * Cabeçalho. Logado: à esquerda o botão Menu (gaveta com Meus grupos e os grupos, Criar grupo,
 * Entrar com código, Ajuda e Fale conosco) e o logo; à direita conversas, avisos (só ícones) e
 * o apelido, que abre a conta. O menu é a mesma gaveta retrátil no celular e no computador.
 * Deslogado: Como funciona, Ajuda e Entrar. O item atual sai da rota (aria-current).
 * `semEntrar`: a página já oferece as entradas no corpo (o convite), e o topo não repete.
 */
export function Cabecalho({ logado, semEntrar = false }: { logado?: Logado | null; semEntrar?: boolean }) {
  const n = logado?.naoLidos ?? 0;
  return (
    <header className={`wrap topbar${logado ? ' logada' : ''}`} style={{ viewTransitionName: 'site-header' }}>
      <div className="left">
        {logado && <GavetaDeNavegacao grupos={logado.grupos} podeCriar={!logado.convidado} />}
        <Link className="logo" transitionTypes={['nav-fade']} href={logado ? rota.grupos() : rota.inicio()}>
          Amigos de Sorte
        </Link>
      </div>
      {logado ? (
        <div className="right">
          <ForaDaLeitura><BotaoDoChat novas={logado.conversasNovas} /></ForaDaLeitura>
          <MenuDeAvisos naoLidos={n} />
          <MenuDaConta apelido={logado.apelido} admin={logado.admin} eu={logado.eu} />
        </div>
      ) : (
        <nav className="right" aria-label="Principal">
          <span className="links">
            <LinkDoCabecalho href={rota.comoFunciona()}>Como funciona</LinkDoCabecalho>
            <LinkDoCabecalho href={rota.ajuda()}>Ajuda</LinkDoCabecalho>
          </span>
          {!semEntrar && <Link href={rota.entrar()}>Entrar</Link>}
        </nav>
      )}
    </header>
  );
}
