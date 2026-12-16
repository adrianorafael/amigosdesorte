import Link from 'next/link';
import { rota } from '@/lib/rotas';
import { IconeSino } from './icones';

/** Cabeçalho do protótipo. Na área logada mostra Meus grupos, o sino e o apelido. */
export function Cabecalho({
  logado,
  ativo,
}: {
  logado?: { apelido: string; naoLidos: number } | null;
  ativo?: 'grupos' | 'ajuda' | 'como-funciona';
}) {
  return (
    <header className="wrap topbar">
      <Link className="logo" href={logado ? rota.grupos() : rota.inicio()}>
        Amigos de Sorte
      </Link>
      <nav className="right" aria-label="Principal">
        <span className="links">
          {logado ? (
            <Link className={ativo === 'grupos' ? 'on' : ''} href={rota.grupos()} aria-current={ativo === 'grupos' ? 'page' : undefined}>
              Meus grupos
            </Link>
          ) : (
            <Link className={ativo === 'como-funciona' ? 'on' : ''} href={rota.comoFunciona()}>
              Como funciona
            </Link>
          )}
          <Link className={ativo === 'ajuda' ? 'on' : ''} href={rota.ajuda()}>
            Ajuda
          </Link>
        </span>
        {logado ? (
          <>
            <Link className="sino" href={rota.avisos()} aria-label={logado.naoLidos ? `Avisos, ${logado.naoLidos} sem ler` : 'Avisos'}>
              <IconeSino />
              {logado.naoLidos > 0 && <span className="n" aria-hidden="true">{logado.naoLidos > 9 ? '9+' : logado.naoLidos}</span>}
            </Link>
            <Link href={rota.minhaConta()}>{logado.apelido}</Link>
          </>
        ) : (
          <Link href={rota.entrar()}>Entrar</Link>
        )}
      </nav>
    </header>
  );
}
