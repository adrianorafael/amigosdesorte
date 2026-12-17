import type { Metadata } from 'next';
import { exigirAdmin } from '@/lib/acesso';
import { ListaDeAuditoria } from './lista';

export const metadata: Metadata = { title: 'Auditoria' };

export default async function Auditoria() {
  await exigirAdmin();
  return <ListaDeAuditoria pagina={1} />;
}
