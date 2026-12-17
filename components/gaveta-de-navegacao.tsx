'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { StatusGrupo } from '@/lib/dados/grupos';
import { rota } from '@/lib/rotas';
import { IconeFechar, IconeMenu } from './icones';
import { IconeAjuda, IconeCodigo, IconeCriar, IconeEnvelope, IconeGrupos } from './icones-de-navegacao';

/**
 * O que o menu sabe de cada grupo: só id, nome e status, para trocar de grupo. Nada do
 * sorteio (regra 2). O que é de cada grupo mora nas abas do grupo (AbasDoGrupo).
 */
export type GrupoDoMenu = { id: string; nome: string; status: StatusGrupo };

const MAX_GRUPOS = 6;
const nada = () => () => {};

/**
 * Menu de navegação, só com o que troca de contexto: Meus grupos e a lista dos grupos (o atual
 * em negrito), Criar grupo, Entrar com código, Ajuda e Fale conosco. As páginas do grupo ficam
 * nas abas do grupo; avisos, no sino; conversas, no balão; Minha conta e Administração, no
 * menu da conta. Em tela larga (CSS, a partir de 1100px) fica aberto como barra lateral de
 * altura total, com o logo no topo, e o botão some. Em tela menor, o botão é um link para Meus
 * grupos (funciona sem JS); depois de hidratar, abre a gaveta, um <dialog> modal: Esc, toque
 * no fundo, o botão Fechar, escolher um item ou mudar de rota fecham. Sem role="menu".
 */
export function GavetaDeNavegacao({ grupos }: { grupos: GrupoDoMenu[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const caminho = usePathname();
  const [aberta, setAberta] = useState(false);
  const hidratado = useSyncExternalStore(nada, () => true, () => false);

  useEffect(() => {
    if (ref.current?.open) ref.current.close();
  }, [caminho]);

  function abrir() {
    const el = ref.current;
    if (!el || el.open) return;
    el.showModal();
    setAberta(true);
  }
  function fechar() {
    ref.current?.close();
  }
  function fecharSeFundo(e: React.MouseEvent<HTMLDialogElement>) {
    const el = ref.current;
    if (!el || e.target !== el) return;
    const r = el.getBoundingClientRect();
    const dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!dentro) el.close();
  }

  const idAtual = caminho.match(/^\/grupos\/([0-9a-f-]{36})(\/|$)/)?.[1];
  // Os grupos não encerrados, e o atual mesmo se encerrado.
  const lista = grupos.filter((g) => g.status !== 'encerrado' || g.id === idAtual);
  const sob = (p: string) => caminho === p || caminho.startsWith(p + '/');

  const item = (href: string, icone: React.ReactNode, texto: React.ReactNode, on: boolean) => (
    <li>
      <Link href={href} transitionTypes={['nav-fade']} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} onClick={fechar}>
        {icone}
        <span className="texto">{texto}</span>
      </Link>
    </li>
  );

  const navegacao = (
    <nav aria-label="Principal">
      <ul>{item(rota.grupos(), <IconeGrupos />, 'Meus grupos', caminho === rota.grupos())}</ul>
      {lista.length > 0 && (
        <ul className="gaveta-grupos" aria-label="Seus grupos">
          {lista.slice(0, MAX_GRUPOS).map((g) => {
            const atual = g.id === idAtual;
            return (
              <li key={g.id}>
                <Link href={rota.grupo(g.id)} transitionTypes={['nav-fade']} onClick={fechar}
                  className={atual ? 'on' : undefined}
                  aria-current={caminho === rota.grupo(g.id) ? 'page' : atual ? 'true' : undefined}>
                  <span className="nome">{g.nome}</span>
                </Link>
              </li>
            );
          })}
          {lista.length > MAX_GRUPOS && (
            <li><Link href={rota.grupos()} transitionTypes={['nav-fade']} onClick={fechar}><span className="nome">Ver todos</span></Link></li>
          )}
        </ul>
      )}
      <ul className="gaveta-fim">
        {item(rota.criarGrupo(), <IconeCriar />, 'Criar grupo', sob(rota.criarGrupo()))}
        {item(rota.entrarComCodigo(), <IconeCodigo />, 'Entrar com código', false)}
      </ul>
      <hr className="gaveta-divisa" />
      <ul>
        {item(rota.ajuda(), <IconeAjuda />, 'Ajuda', sob(rota.ajuda()))}
        {item(rota.faleConosco(), <IconeEnvelope />, 'Fale conosco', sob(rota.faleConosco()))}
      </ul>
    </nav>
  );

  return (
    <>
      <aside className="barra-lateral" aria-label="Menu de navegação">
        <Link className="logo barra-logo" transitionTypes={['nav-fade']} href={rota.grupos()}>Amigos de Sorte</Link>
        {navegacao}
      </aside>
      <Link
        href={rota.grupos()}
        className="botao-menu"
        role={hidratado ? 'button' : undefined}
        aria-haspopup={hidratado ? 'dialog' : undefined}
        aria-expanded={hidratado ? aberta : undefined}
        aria-controls={hidratado ? 'gaveta' : undefined}
        onClick={(e) => {
          e.preventDefault();
          abrir();
        }}
        onKeyDown={(e) => {
          if (e.key === ' ') {
            e.preventDefault();
            abrir();
          }
        }}
      >
        <IconeMenu />
        <span className="rotulo">Menu</span>
      </Link>
      <dialog id="gaveta" className="gaveta" ref={ref} aria-label="Menu de navegação" onClose={() => setAberta(false)} onClick={fecharSeFundo}>
        <div className="gaveta-topo">
          <span className="logo" aria-hidden="true">Amigos de Sorte</span>
          <button type="button" className="gaveta-fechar" onClick={fechar}>
            <IconeFechar />
            <span className="sr-only">Fechar menu</span>
          </button>
        </div>
        {navegacao}
      </dialog>
    </>
  );
}
