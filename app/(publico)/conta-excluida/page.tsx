import type { Metadata } from 'next';
import Link from '@/components/link';
import { rota } from '@/lib/rotas';
import { PRAZO_DO_BACKUP } from '@/lib/textos-legais';

export const metadata: Metadata = { title: 'Conta excluída', robots: { index: false } };

export default function ContaExcluida() {
  return (
    <div className="wrap miolo pilha" style={{ paddingBlock: 48 }}>
      <h1 className="slab h2">Sua conta foi excluída</h1>
      <p>Apagamos o seu cadastro e as suas participações. Cópias de segurança podem guardar esses dados por até {PRAZO_DO_BACKUP}.</p>
      <p>Se quiser voltar um dia, é só entrar de novo: uma conta nova começa do zero.</p>
      <Link className="btn btn-green" href={rota.inicio()}>Ir para o início</Link>
    </div>
  );
}
