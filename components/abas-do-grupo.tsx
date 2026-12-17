'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { StatusGrupo } from '@/lib/dados/grupos';
import { rota } from '@/lib/rotas';
import { useRotaNaLeitura, useSomenteLeitura } from './somente-leitura';
import { IconeCadeadoPequeno, IconeCasa, IconeEngrenagem, IconeLista, IconeMural, IconePessoas, IconePresente } from './icones-de-navegacao';

/**
 * O que as abas sabem do grupo. Do sorteio, só o que é da própria pessoa (regra 2):
 * `portaFechada` diz se ela ainda não abriu a própria porta.
 */
export type DadosDasAbas = {
  grupoId: string;
  status: StatusGrupo;
  participo: boolean;
  recadosNovos: number;
  portaFechada: boolean;
};

type Aba = { href: string; rotulo: string; icone: React.ReactNode; extra?: React.ReactNode };

/** As cinco páginas com abas. As outras (organizar, editar, conversas...) são subpáginas com Voltar. */
export function paginasComAbas(id: string): string[] {
  return [rota.grupo(id), rota.listaDeDesejos(id), rota.quemTirei(id), rota.mural(id), rota.participantes(id)];
}

/**
 * Abas do grupo, em posição fixa: Início, Minha lista, Quem tirei, Mural e Turma. Minha lista e
 * Quem tirei só para quem participa do sorteio (as páginas dão 404 para os outros). No celular
 * (CSS, abaixo de 900px) é a barra presa no rodapé; no computador, abas sob o nome do grupo.
 * A ativa sai da rota (aria-current). O layout não renderiza de novo ao trocar de aba, então a
 * contagem do mural some quando a pessoa passa por ele (o servidor já marcou como visto).
 */
export function AbasDoGrupo({ grupoId, status, participo, recadosNovos, portaFechada }: DadosDasAbas) {
  const caminho = usePathname();
  const naLeitura = useRotaNaLeitura();
  const [viuOMural, setViuOMural] = useState(false);
  const noMural = caminho === naLeitura(rota.mural(grupoId));
  if (noMural && !viuOMural) setViuOMural(true);
  const recados = viuOMural || noMural ? 0 : recadosNovos;
  const trancada = status === 'aberto';

  const abas: Aba[] = [
    { href: rota.grupo(grupoId), rotulo: 'Início', icone: <IconeCasa /> },
    ...(participo
      ? [
          { href: rota.listaDeDesejos(grupoId), rotulo: 'Minha lista', icone: <IconeLista /> },
          {
            href: rota.quemTirei(grupoId),
            rotulo: 'Quem tirei',
            icone: <IconePresente />,
            extra: trancada ? (
              <span className="aba-cadeado"><IconeCadeadoPequeno /><span className="sr-only">, abre depois do sorteio</span></span>
            ) : portaFechada ? (
              <span className="aba-ponto"><span className="sr-only">, sorteio ainda não revelado</span></span>
            ) : null,
          },
        ]
      : []),
    {
      href: rota.mural(grupoId),
      rotulo: 'Mural',
      icone: <IconeMural />,
      extra: recados > 0 ? (
        <span className="aba-n"><span aria-hidden="true">{recados > 9 ? '9+' : recados}</span><span className="sr-only">, {recados === 1 ? '1 post novo' : `${recados} posts novos`}</span></span>
      ) : null,
    },
    { href: rota.participantes(grupoId), rotulo: 'Turma', icone: <IconePessoas /> },
  ];

  return (
    <nav className="abas-do-grupo" aria-label="Páginas do grupo">
      <ul>
        {abas.map((a) => {
          const on = caminho === naLeitura(a.href);
          return (
            <li key={a.href}>
              <Link href={a.href} transitionTypes={['nav-fade']} aria-current={on ? 'page' : undefined} className={on ? 'on' : undefined}>
                <span className="aba-icone">{a.icone}{a.extra}</span>
                <span className="aba-rotulo">{a.rotulo}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Cabeçalho das páginas com abas: o nome do grupo (h1 no Início; nas outras abas o h1 é o título
 * da página), a engrenagem de Organizar só para quem organiza, as ações do grupo (⋮) e as abas.
 * Nas subpáginas não aparece nada: elas têm o próprio topo com Voltar.
 */
export function CabecalhoDoGrupo({ nome, organizo, acoes, ...abas }: DadosDasAbas & { nome: string; organizo: boolean; acoes?: React.ReactNode }) {
  const caminho = usePathname();
  const leitura = useSomenteLeitura();
  const naLeitura = useRotaNaLeitura();
  const id = abas.grupoId;
  if (!paginasComAbas(id).map(naLeitura).includes(caminho)) return null;
  const inicio = caminho === naLeitura(rota.grupo(id));
  // Na leitura do administrador, o Voltar leva à ficha do grupo, não a Meus grupos.
  const voltar = leitura ? { href: rota.adminGrupo(id), rotulo: 'Ficha do grupo' } : { href: rota.grupos(), rotulo: 'Meus grupos' };
  return (
    <div className="grupo-topo wrap">
      <Link className="cap voltar grupo-voltar" transitionTypes={['nav-back']} href={voltar.href} aria-label={`Voltar para ${voltar.rotulo}`}>
        <span aria-hidden="true">‹</span>&nbsp;{voltar.rotulo}
      </Link>
      <div className="grupo-titulo">
        {inicio ? (
          <h1 className="slab grupo-nome">{nome}</h1>
        ) : (
          <p className="slab grupo-nome"><Link href={rota.grupo(id)} transitionTypes={['nav-fade']}>{nome}</Link></p>
        )}
        <div className="grupo-acoes">
          {organizo && (
            <Link className="botao-icone grupo-organizar" href={rota.organizacao(id)} transitionTypes={['nav-fade']} aria-label="Organizar o grupo" title="Organizar">
              <IconeEngrenagem />
            </Link>
          )}
          {acoes}
        </div>
      </div>
      <AbasDoGrupo {...abas} />
    </div>
  );
}
