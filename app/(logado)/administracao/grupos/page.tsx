import type { Metadata } from 'next';
import { exigirAdmin } from '@/lib/acesso';
import { listarGrupos } from '@/lib/dados/admin/grupos';
import { ListaDeGrupos } from '@/components/admin/lista-de-grupos';

export const metadata: Metadata = { title: 'Grupos' };

/** Spec 0003, seção 16: a lista de grupos. A primeira página vem do servidor. */
export default async function Grupos() {
  await exigirAdmin();
  const r = await listarGrupos({ estado: 'todos', situacao: 'todas' }, null);
  return <ListaDeGrupos inicial={r.linhas.map((l) => ({ ...l, criadoEm: l.criadoEm.toISOString() }))} proximoInicial={r.proximo} />;
}
