import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaMural } from '@/components/telas-do-grupo/mural';

export const metadata: Metadata = { title: 'Mural' };

/** O mural como feed (spec 0006): posts, fixado no topo, 20 por vez. */
export default async function Mural({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaMural visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
