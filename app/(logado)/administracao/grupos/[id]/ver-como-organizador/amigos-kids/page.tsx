import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { lerRodaKids } from '@/lib/acesso-kids';
import { TelaOrganizacaoKids } from '@/components/telas-do-grupo/organizacao-kids';

export const metadata: Metadata = { title: 'Organizar o Amigos Kids' };

/** Ver como organizador: a organização do Amigos Kids, só com ele ligado (spec 0003, seção 17). */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  const roda = await lerRodaKids(id);
  if (!roda) notFound();
  return <TelaOrganizacaoKids visao={visao} grupo={grupo} roda={roda} />;
}
