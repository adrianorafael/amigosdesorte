import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaMural } from '@/components/telas-do-grupo/mural';

export const metadata: Metadata = { title: 'Mural' };

/** Ver como organizador: os posts anteriores ao post da URL, 20 por vez (spec 0003, seção 17). */
export default async function Pagina({ params }: { params: Promise<{ id: string; post: string }> }) {
  const { id, post } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  const antesDe = /^[1-9]\d{0,17}$/.test(post) ? Number(post) : NaN;
  if (!Number.isSafeInteger(antesDe)) notFound();
  return <TelaMural visao={visao} grupo={grupo} antesDe={antesDe} />;
}
