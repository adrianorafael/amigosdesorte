import type { Metadata } from 'next';
import Link from '@/components/link';
import { prepararTelaDoCelular, exigirCelularPendente } from '@/lib/fluxo-celular';
import { contaDeConvidadoDoNumero } from '@/lib/dados/entrada-pelo-celular';
import { formatarCelular } from '@/lib/celular';
import { TelaDoCelular } from '@/components/celulares/tela-do-celular';
import { FormPrimeiroAcesso } from '@/components/celulares/form-primeiro-acesso';
import { MuitasTentativas } from '@/components/celulares/muitas-tentativas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Primeiro acesso', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** Spec 0004, RF-237: nome e PIN. Com o PIN zerado (RF-235), só o PIN novo. */
export default async function PrimeiroAcesso({ params }: { params: Promise<{ codigo: string }> }) {
  const r = await prepararTelaDoCelular((await params).codigo);
  if (r === 'limite') return <MuitasTentativas />;
  const numero = await exigirCelularPendente(r.codigo);
  const conta = await contaDeConvidadoDoNumero(numero);
  const soPin = Boolean(conta && !conta.temPin);
  return (
    <TelaDoCelular codigo={r.codigo} grupo={r.grupo.nome} titulo={soPin ? 'Crie um PIN novo' : 'Falta pouco'}
      lead={soPin ? 'Quem organiza zerou o seu PIN. Crie outro para entrar. A sua conta continua a mesma.' : 'Diga como a turma vai te chamar e crie um PIN para entrar de novo depois.'}>
      <p className="numero-escolhido">Celular <b>{formatarCelular(numero)}</b><Link className="link" href={rota.entrarPeloCelular(r.codigo)}>Trocar</Link></p>
      <FormPrimeiroAcesso codigo={r.codigo} soPin={soPin} />
    </TelaDoCelular>
  );
}
