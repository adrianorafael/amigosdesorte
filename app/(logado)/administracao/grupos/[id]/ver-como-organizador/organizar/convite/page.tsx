import type { Metadata } from 'next';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaConvite } from '@/components/telas-do-grupo/convite';

export const metadata: Metadata = { title: 'Convidar' };

/** Ver como organizador: o convite, com o código e o link escondidos (spec 0003, seção 17). Só leitura do administrador. */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  return <TelaConvite visao={visao} grupo={grupo} />;
}
