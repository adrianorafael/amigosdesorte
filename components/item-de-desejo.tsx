import { formatarReais } from '@/lib/servicos/datas';
import type { Desejo } from '@/lib/dados/membros';

/** Um item da lista, só leitura. O link abre fora, sem passar referência. */
export function ItemDeDesejo({ d }: { d: Desejo }) {
  return (
    <div>
      <span>
        <b style={{ color: 'inherit' }}>{d.titulo}</b>
        {d.observacao && <span className="sub" style={{ display: 'block' }}>{d.observacao}</span>}
        {d.link && (
          <a className="link" href={d.link} target="_blank" rel="noopener noreferrer nofollow" style={{ display: 'inline-block', marginTop: 4 }}>
            Ver na loja
          </a>
        )}
      </span>
      {d.precoCentavos !== null && <span className="v">{formatarReais(d.precoCentavos)}</span>}
    </div>
  );
}
