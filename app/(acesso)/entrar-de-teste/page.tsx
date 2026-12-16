import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormTeste } from '@/components/form-teste';
import { loginDeTesteLigado } from '@/lib/teste';

export const metadata: Metadata = { title: 'Entrar de teste' };
export const dynamic = 'force-dynamic';

export default function EntrarDeTeste() {
  if (!loginDeTesteLigado()) notFound();
  return (
    <main id="conteudo" className="wrap" style={{ paddingTop: 40 }}>
      <h1 className="slab h2">Entrar de teste</h1>
      <p className="lead" style={{ margin: '12px 0 24px' }}>Só para os usuários sintéticos do roteiro de testes. Esta página não existe em produção.</p>
      <section className="sheet" style={{ borderRadius: 24, maxWidth: 520 }}>
        <FormTeste />
      </section>
    </main>
  );
}
