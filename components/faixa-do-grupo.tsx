import Link from '@/components/link';
import { rota } from '@/lib/rotas';

/**
 * Spec 0003, seção 16: a faixa fixa no topo de todas as telas de um grupo suspenso pela
 * administração. O motivo nunca aparece aqui; fica só na auditoria.
 */
export function FaixaDoGrupoSuspenso() {
  return (
    <div className="faixa-restricao faixa-grupo-suspenso" role="status">
      <p>
        Este grupo está suspenso pela administração e fica só para leitura por enquanto. Quem você tirou continua guardado.{' '}
        <Link className="link" href={rota.faleConosco()}>Fale conosco</Link>
      </p>
    </div>
  );
}
