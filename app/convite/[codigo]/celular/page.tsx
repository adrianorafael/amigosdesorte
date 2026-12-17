import type { Metadata } from 'next';
import { prepararTelaDoCelular } from '@/lib/fluxo-celular';
import { lerCelularPendente } from '@/lib/sessao-pelo-celular';
import { TelaDoCelular } from '@/components/celulares/tela-do-celular';
import { FormNumero } from '@/components/celulares/form-numero';
import { MuitasTentativas } from '@/components/celulares/muitas-tentativas';

export const metadata: Metadata = { title: 'Entrar com o celular', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Spec 0004, passo 1: o número. Só existe no convite de um grupo com a opção ligada. */
export default async function EntrarPeloCelular({ params }: { params: Promise<{ codigo: string }> }) {
  const r = await prepararTelaDoCelular((await params).codigo);
  if (r === 'limite') return <MuitasTentativas />;
  const numero = (await lerCelularPendente(r.codigo)) ?? '';
  return (
    <TelaDoCelular codigo={r.codigo} grupo={r.grupo.nome} titulo="Entrar com o celular"
      lead="Digite o número que você passou para quem organiza o grupo. Só entra quem está na lista.">
      <FormNumero codigo={r.codigo} numero={numero} />
    </TelaDoCelular>
  );
}
