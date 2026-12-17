import type { Metadata } from 'next';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaCasais } from '@/components/telas-do-grupo/casais';

export const metadata: Metadata = { title: 'Casais que não se tiram' };

/** Ver como organizador: os casais que não se tiram (spec 0003, seção 17). Só leitura do administrador. */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  return <TelaCasais visao={visao} grupo={grupo} />;
}
