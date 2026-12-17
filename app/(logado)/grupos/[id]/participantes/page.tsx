import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaTurma } from '@/components/telas-do-grupo/turma';

export const metadata: Metadata = { title: 'Turma' };

export default async function Participantes({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaTurma visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
