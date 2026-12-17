/**
 * Guarda das páginas de "Ver como organizador" (spec 0003, seção 17). Sem o papel confirmado,
 * 404 (exigirAdmin). Nada vem de formulário: o grupo é o da URL, e quem vê é a sessão.
 */
import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { lerGrupo, type Grupo } from '@/lib/dados/grupos';
import { organizadorDoGrupo } from '@/lib/dados/admin/ver-como-organizador';
import { visaoDaLeitura, type VisaoDoGrupo } from '@/lib/visao-do-grupo';

export const exigirLeituraDoGrupo = cache(async (grupoId: string): Promise<{ visao: VisaoDoGrupo; grupo: Grupo }> => {
  const { sessao } = await exigirAdmin();
  if (!ehUuid(grupoId)) notFound();
  const grupo = await lerGrupo(grupoId);
  if (!grupo) notFound();
  return { visao: visaoDaLeitura(grupoId, sessao.usuarioId, await organizadorDoGrupo(grupoId)), grupo };
});
