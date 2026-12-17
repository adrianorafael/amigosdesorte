import type { Metadata } from 'next';
import { exigirAdmin } from '@/lib/acesso';
import { FilaDeAtendimentos } from './fila';

export const metadata: Metadata = { title: 'Atendimentos' };

export default async function Atendimentos() {
  await exigirAdmin();
  return <FilaDeAtendimentos tipo="todos" situacao="abertos" />;
}
