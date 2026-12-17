import type { Metadata } from 'next';
import Link from '@/components/link';
import { prepararTelaDoCelular, exigirCelularPendente } from '@/lib/fluxo-celular';
import { formatarCelular } from '@/lib/celular';
import { TelaDoCelular } from '@/components/celulares/tela-do-celular';
import { FormPin } from '@/components/celulares/form-pin';
import { MuitasTentativas } from '@/components/celulares/muitas-tentativas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Digite o seu PIN', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Spec 0004, RF-238: o PIN de quem já entrou antes. */
export default async function PinDoCelular({ params }: { params: Promise<{ codigo: string }> }) {
  const r = await prepararTelaDoCelular((await params).codigo);
  if (r === 'limite') return <MuitasTentativas />;
  const numero = await exigirCelularPendente(r.codigo);
  return (
    <TelaDoCelular codigo={r.codigo} grupo={r.grupo.nome} titulo="Que bom te ver de novo"
      lead="Digite o PIN de 6 números que você criou no primeiro acesso.">
      <p className="numero-escolhido">Celular <b>{formatarCelular(numero)}</b><Link className="link" href={rota.entrarPeloCelular(r.codigo)}>Trocar</Link></p>
      <FormPin codigo={r.codigo} />
    </TelaDoCelular>
  );
}
