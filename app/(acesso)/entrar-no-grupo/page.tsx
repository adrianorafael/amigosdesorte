import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { exigirSessao } from '@/lib/acesso';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { buscarGrupoPorCodigo } from '@/lib/dados/convites';
import { EntradaAutomatica } from '@/components/entrada-automatica';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Entrando no grupo' };

export default async function EntrarNoGrupo() {
  await exigirSessao();
  const codigo = await lerCodigoPendente();
  if (!codigo) redirect(rota.grupos());
  const grupo = await buscarGrupoPorCodigo(codigo);
  return (
    <main id="conteudo" className="wrap" style={{ paddingTop: 60, maxWidth: 560 }}>
      <h1 className="slab h2">{grupo ? `Entrando em ${grupo.nome}` : 'Entrando no grupo'}</h1>
      <section className="sheet" style={{ borderRadius: 24, marginTop: 24 }}>
        <EntradaAutomatica />
      </section>
    </main>
  );
}
