import type { Metadata } from 'next';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { TelaTurma } from '@/components/telas-do-grupo/turma';

export const metadata: Metadata = { title: 'Turma' };

/** Ver como organizador: a Turma (spec 0003, seção 17). Só leitura do administrador. */
export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  return <TelaTurma visao={visao} grupo={grupo} />;
}
