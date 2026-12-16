import type { Metadata } from 'next';
import { TelaMensagens } from '@/components/tela-mensagens';

export const metadata: Metadata = { title: 'Mensagens anônimas' };
export const dynamic = 'force-dynamic';

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  return <TelaMensagens grupoId={(await params).id} lado="de-quem-me-tirou" />;
}
