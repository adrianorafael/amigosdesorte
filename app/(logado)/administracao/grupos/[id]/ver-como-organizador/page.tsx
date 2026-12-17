import type { Metadata } from 'next';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaInicioDoGrupo } from '@/components/telas-do-grupo/inicio';

export const metadata: Metadata = { title: 'Ver como organizador' };

/** Ver como organizador: o Início do grupo (spec 0003, seção 17). Só leitura do administrador. */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  return <TelaInicioDoGrupo visao={visao} grupo={grupo} />;
}
