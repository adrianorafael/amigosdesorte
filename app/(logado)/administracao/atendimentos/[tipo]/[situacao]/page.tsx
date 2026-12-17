import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirAdmin } from '@/lib/acesso';
import type { FiltroSituacao, FiltroTipo } from '@/lib/dados/atendimentos';
import { FilaDeAtendimentos } from '../../fila';

export const metadata: Metadata = { title: 'Atendimentos' };

const TIPOS: FiltroTipo[] = ['todos', 'denuncias', 'conta', 'lgpd', 'outros'];
const SITUACOES: FiltroSituacao[] = ['abertos', 'tratados'];

export default async function AtendimentosFiltrados({ params }: { params: Promise<{ tipo: string; situacao: string }> }) {
  await exigirAdmin();
  const { tipo, situacao } = await params;
  if (!TIPOS.includes(tipo as FiltroTipo) || !SITUACOES.includes(situacao as FiltroSituacao)) notFound();
  return <FilaDeAtendimentos tipo={tipo as FiltroTipo} situacao={situacao as FiltroSituacao} />;
}
