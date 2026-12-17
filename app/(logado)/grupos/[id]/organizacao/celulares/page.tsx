import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirOrganizador, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaCelulares } from '@/components/telas-do-grupo/celulares';

export const metadata: Metadata = { title: 'Entrar pelo celular' };

/** Spec 0004, RF-232 a RF-235 (a tela fica em components/telas-do-grupo/celulares.tsx). */
export default async function CelularesDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirOrganizador(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaCelulares visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
