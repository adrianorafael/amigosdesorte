import type { Metadata } from 'next';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaMural } from '@/components/telas-do-grupo/mural';

export const metadata: Metadata = { title: 'Mural' };

/** Ver como organizador: o Mural (spec 0003, seção 17). Só leitura do administrador. */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  return <TelaMural visao={visao} grupo={grupo} />;
}
