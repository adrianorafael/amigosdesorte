import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { visaoDoMembro } from '@/lib/visao-do-grupo';
import { TelaInicioDoGrupo } from '@/components/telas-do-grupo/inicio';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  await exigirMembro(id); // o nome só vai para o título de quem é do grupo
  const grupo = await lerGrupo(id);
  return { title: grupo?.nome ?? 'Grupo' };
}

/** Início do grupo (a tela fica em components/telas-do-grupo/inicio.tsx, que a leitura do administrador também usa). */
export default async function PaginaDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  return <TelaInicioDoGrupo visao={visaoDoMembro(id, sessao, membro)} grupo={grupo} />;
}
