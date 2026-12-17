import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaCasais } from '@/components/telas-do-grupo/casais';

export const metadata: Metadata = { title: 'Casais que não se tiram' };

/** Casais que não se tiram (a tela fica em components/telas-do-grupo/casais.tsx). */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaCasais visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
