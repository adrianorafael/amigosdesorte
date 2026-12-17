import type { Metadata } from 'next';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaOrganizar } from '@/components/telas-do-grupo/organizar';

export const metadata: Metadata = { title: 'Organizar' };

/** Ver como organizador: Organizar (spec 0003, seção 17). Só leitura do administrador. */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  return <TelaOrganizar visao={visao} grupo={grupo} />;
}
