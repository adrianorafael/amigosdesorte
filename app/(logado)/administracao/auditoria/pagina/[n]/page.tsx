import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirAdmin } from '@/lib/acesso';
import { ListaDeAuditoria } from '../../lista';

export const metadata: Metadata = { title: 'Auditoria' };

export default async function AuditoriaPagina({ params }: { params: Promise<{ n: string }> }) {
  await exigirAdmin();
  const n = Number((await params).n);
  if (!Number.isInteger(n) || n < 2 || n > 1000) notFound();
  return <ListaDeAuditoria pagina={n} />;
}
