import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaCelulares } from '@/components/telas-do-grupo/celulares';

export const metadata: Metadata = { title: 'Entrar pelo celular' };

/** Ver como organizador: a lista de celulares, só com "Entrar pelo celular" ligado (spec 0003, seção 17). */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  if (!grupo.entrarPeloCelular) notFound();
  return <TelaCelulares visao={visao} grupo={grupo} />;
}
