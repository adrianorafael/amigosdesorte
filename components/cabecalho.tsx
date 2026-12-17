import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { IconeSino } from './icones';
import { LinkDoCabecalho } from './link-do-cabecalho';
import { MenuDaConta } from './menu-da-conta';

export type Logado = { apelido: string | null; naoLidos: number; admin: boolean };

/**
 * Cabeçalho. Logado: Meus grupos e Ajuda na barra (desktop), o sino de avisos e o menu da
 * conta, que no celular também leva a Meus grupos e Ajuda. Deslogado: Como funciona, Ajuda
 * e Entrar. O item atual sai da rota (aria-current), não de prop.
 */
export function Cabecalho({ logado }: { logado?: Logado | null }) {
  const n = logado?.naoLidos ?? 0;
  return (
    <header className="wrap topbar" style={{ viewTransitionName: 'site-header' }}>
      <Link className="logo" transitionTypes={['nav-fade']} href={logado ? rota.grupos() : rota.inicio()}>
        Amigos de Sorte
      </Link>
      <nav className="right" aria-label="Principal">
        <span className="links">
          {logado ? (
            <LinkDoCabecalho href={rota.grupos()} prefixos={[rota.grupos(), rota.criarGrupo()]}>
              Meus grupos
            </LinkDoCabecalho>
          ) : (
            <LinkDoCabecalho href={rota.comoFunciona()}>Como funciona</LinkDoCabecalho>
          )}
          <LinkDoCabecalho href={rota.ajuda()}>Ajuda</LinkDoCabecalho>
        </span>
        {logado ? (
          <>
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
          </>
        ) : (
          <Link href={rota.entrar()}>Entrar</Link>
        )}
      </nav>
    </header>
  );
}
