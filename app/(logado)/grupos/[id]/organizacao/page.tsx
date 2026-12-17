import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirOrganizador, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaOrganizar } from '@/components/telas-do-grupo/organizar';

export const metadata: Metadata = { title: 'Organizar' };

/** Tudo o que só a organizadora faz. Nem aqui aparece quem tirou quem. */
export default async function Organizacao({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirOrganizador(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaOrganizar visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
