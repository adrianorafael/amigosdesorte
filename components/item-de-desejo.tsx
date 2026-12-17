import { formatarReais } from '@/lib/servicos/datas';
import type { Desejo } from '@/lib/dados/membros';
import { IconeLinkExterno } from './icones';

/**
 * Um item da lista: título, a linha de detalhes e preço, e o link da loja. O link abre fora,
 * sem passar referência. `children` fica à direita (os botões de editar e excluir, na lista
 * da própria pessoa); sem eles, o item é só leitura.
 */
export function ItemDeDesejo({ d, children }: { d: Desejo; children?: React.ReactNode }) {
  const linha = [d.observacao, d.precoCentavos !== null ? formatarReais(d.precoCentavos) : null].filter(Boolean).join(' · ');
  return (
    <div className="ld-item">
      <div className="ld-texto">
        <b className="ld-titulo">{d.titulo}</b>
        {linha && <span className="ld-linha">{linha}</span>}
        {d.link && (
          <a className="link-loja ld-loja" href={d.link} target="_blank" rel="noopener noreferrer nofollow">
            <IconeLinkExterno />Ver na loja<span className="sr-only"> (abre em outra aba)</span>
          </a>
        )}
      </div>
      {children ? <div className="ld-acoes">{children}</div> : null}
    </div>
  );
}
