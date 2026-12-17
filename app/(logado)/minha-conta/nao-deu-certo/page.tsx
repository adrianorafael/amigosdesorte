import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirSessao } from '@/lib/acesso';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Não deu para completar a conta' };

/** Spec 0004, RF-241: o Google não ligou. A conta de convidado continua como estava. */
export default async function CompletarContaFalhou() {
  await exigirSessao();
  return (
    <div className="wrap" style={{ paddingTop: 40, paddingBottom: 60 }}>
      <h1 className="slab h2">Não deu para completar a conta</h1>
      <p className="lead" style={{ margin: '14px 0 24px' }}>
        A ligação com o Google foi cancelada, demorou demais ou esse Google já é de outra conta do Amigos de Sorte. A sua conta continua como estava, com o mesmo celular e PIN. Tente de novo ou use outro Google.
      </p>
      <Link className="btn btn-gold auto" href={rota.minhaConta()}>Voltar para Minha conta</Link>
    </div>
  );
}
