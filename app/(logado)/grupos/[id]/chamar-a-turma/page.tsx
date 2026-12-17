import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaConvite } from '@/components/telas-do-grupo/convite';

export const metadata: Metadata = { title: 'Convidar' };

/** Convidar (a tela fica em components/telas-do-grupo/convite.tsx). */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaConvite visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
