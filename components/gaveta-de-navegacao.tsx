'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { StatusGrupo } from '@/lib/dados/grupos';
import { rota } from '@/lib/rotas';
import { IconeFechar, IconeMenu } from './icones';

/**
 * O que a gaveta sabe de cada grupo. Nada do sorteio (regra 2): `mensagensNovas` conta só
 * as mensagens com nome não lidas, que não têm relação com o sorteio.
 */
export type GrupoDoMenu = { id: string; nome: string; status: StatusGrupo; organizo: boolean; participo: boolean; mensagensNovas: number };

const MAX_OUTROS = 5;
const nada = () => () => {};

/** Grupo da rota atual, se for da pessoa; senão o único grupo não encerrado; senão nenhum. */
function grupoEmFoco(caminho: string, grupos: GrupoDoMenu[]): GrupoDoMenu | null {
  const id = caminho.match(/^\/grupos\/([0-9a-f-]{36})(\/|$)/)?.[1];
  const daRota = id ? grupos.find((g) => g.id === id) : undefined;
  if (daRota) return daRota;
  const ativos = grupos.filter((g) => g.status !== 'encerrado');
  return ativos.length === 1 ? (ativos[0] ?? null) : null;
}

/**
 * Menu de navegação, sempre à esquerda. O botão é um link para Meus grupos (funciona sem
 * JS); depois de hidratar, abre a gaveta, um <dialog> modal: Esc, toque no fundo, o botão
 * Fechar, escolher um item ou mudar de rota fecham. Navegação comum, sem role="menu".
 */
export function GavetaDeNavegacao({ grupos, naoLidos }: { grupos: GrupoDoMenu[]; naoLidos: number }) {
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

  const foco = grupoEmFoco(caminho, grupos);
  const outros = grupos.filter((g) => g.status !== 'encerrado' && g.id !== foco?.id);
  const sob = (p: string) => caminho === p || caminho.startsWith(p + '/');

  const item = (href: string, texto: React.ReactNode, on: boolean) => (
    <li>
      <Link href={href} transitionTypes={['nav-fade']} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined} onClick={fechar}>
        {texto}
      </Link>
    </li>
  );

  return (
    <>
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
        <nav aria-label="Principal">
          <ul>{item(rota.grupos(), 'Meus grupos', caminho === rota.grupos())}</ul>

          {foco && (
            <>
              <h2 className="gaveta-secao">{foco.nome}</h2>
              <ul>
                {item(
                  rota.grupo(foco.id),
                  'Página do grupo',
                  [rota.grupo(foco.id), rota.participantes(foco.id), rota.mural(foco.id)].includes(caminho),
                )}
                {foco.participo && item(rota.listaDeDesejos(foco.id), 'Minha lista de desejos', sob(rota.listaDeDesejos(foco.id)))}
                {foco.participo && foco.status !== 'aberto' && item(rota.minhaPorta(foco.id), 'Minha porta', sob(rota.minhaPorta(foco.id)))}
                {item(
                  rota.mensagens(foco.id),
                  <>
                    Mensagens
                    {foco.mensagensNovas > 0 && (
                      <>
                        <span className="n" aria-hidden="true">{foco.mensagensNovas > 9 ? '9+' : foco.mensagensNovas}</span>
                        <span className="sr-only">, {foco.mensagensNovas} sem ler</span>
                      </>
                    )}
                  </>,
                  sob(rota.mensagens(foco.id)),
                )}
                {foco.status === 'aberto' && item(rota.chamarATurma(foco.id), 'Chame a turma', sob(rota.chamarATurma(foco.id)))}
                {foco.organizo &&
                  item(
                    rota.organizacao(foco.id),
                    <>
                      Organizar o grupo <small>só você vê</small>
                    </>,
                    [rota.organizacao(foco.id), rota.editarGrupo(foco.id), rota.casais(foco.id), rota.copiarGrupo(foco.id)].some(sob),
                  )}
              </ul>
            </>
          )}

          {outros.length > 0 && (
            <>
              <h2 className="gaveta-secao">{foco ? 'Outros grupos' : 'Seus grupos'}</h2>
              <ul>
                {outros.slice(0, MAX_OUTROS).map((g) => (
                  <li key={g.id}>
                    <Link href={rota.grupo(g.id)} transitionTypes={['nav-fade']} onClick={fechar}>
                      <span className="nome">{g.nome}</span>
                    </Link>
                  </li>
                ))}
                {outros.length > MAX_OUTROS && item(rota.grupos(), 'Ver todos os grupos', false)}
              </ul>
            </>
          )}

          <ul className="gaveta-fim">
            {item(rota.criarGrupo(), 'Criar um grupo novo', sob(rota.criarGrupo()))}
          </ul>
          <hr className="gaveta-divisa" />
          <ul>
            {item(
              rota.avisos(),
              <>
                Avisos
                {naoLidos > 0 && (
                  <>
                    <span className="n" aria-hidden="true">{naoLidos > 9 ? '9+' : naoLidos}</span>
                    <span className="sr-only">, {naoLidos} sem ler</span>
                  </>
                )}
              </>,
              sob(rota.avisos()),
            )}
            {item(rota.ajuda(), 'Ajuda', sob(rota.ajuda()))}
          </ul>
        </nav>
      </dialog>
    </>
  );
}
