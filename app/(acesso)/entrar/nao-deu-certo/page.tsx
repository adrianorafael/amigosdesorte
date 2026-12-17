import type { Metadata } from 'next';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Não deu certo entrar' };

export default function EntradaFalhou() {
  return (
    <main id="conteudo" className="wrap" style={{ paddingTop: 60, paddingBottom: 60 }}>
      <h1 className="slab h2">Não conseguimos concluir a entrada</h1>
      <p className="lead" style={{ margin: '14px 0 24px' }}>
        O login foi cancelado ou demorou demais. Tente de novo ou use outra conta.
      </p>
      <Link className="btn btn-gold auto" href={rota.entrar()}>Tentar entrar de novo</Link>
    </main>
  );
}
