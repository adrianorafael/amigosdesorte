'use client';
import Link from '@/components/link';

/** Erro inesperado: mensagem curta, tentar de novo e o código para o suporte. Nunca o detalhe técnico. */
export default function Erro({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="conteudo" className="wrap miolo pilha" style={{ paddingBlock: 48 }}>
      <h1 className="slab h2">Algo deu errado do nosso lado</h1>
      <p>Tente de novo daqui a pouco. Se continuar, mande para a gente o código abaixo.</p>
      {error.digest && <p className="cap">Código: {error.digest}</p>}
      <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-green" onClick={reset}>Tentar de novo</button>
        <Link className="btn btn-outline" href="/">Ir para o início</Link>
      </p>
    </main>
  );
}
