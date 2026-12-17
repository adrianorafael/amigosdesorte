import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirOrganizacaoKids } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaOrganizacaoKids } from '@/components/telas-do-grupo/organizacao-kids';

export const metadata: Metadata = { title: 'Organizar o Amigos Kids' };

/** Organização do Amigos Kids (spec 0002, RF-086 a RF-089). Sem o papel, 404. */
export default async function OrganizacaoKids({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro, roda } = await exigirOrganizacaoKids(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaOrganizacaoKids visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} roda={roda} />;
}
