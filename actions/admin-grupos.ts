'use server';
/**
 * Administração > Grupos (spec 0003, seção 16). Cada ação: exigirAdmin(), entrada
 * conferida, limite e efeito com auditoria. A lista e a auditoria do grupo andam por cursor
 * pedido a estas ações, sem query string. Nenhuma recebe nome de grupo (regra 4).
 */
import { revalidatePath } from 'next/cache';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { ErroDeNegocio } from '@/lib/db';
import { texto, uuidDe } from '@/lib/form';
import { consumir, HORA } from '@/lib/limite';
import { rota } from '@/lib/rotas';
import { dentroDoLimiteAdmin, ERRO_LIMITE_ADMIN } from '@/lib/admin/limites';
import { aplicarMedidaNoGrupo, listarEventosDoGrupo, listarGrupos, type EventoDoGrupo, type LinhaDeGrupo } from '@/lib/dados/admin/grupos';
import {
  lerFiltroDeEventos, lerFiltroDeGrupos, MEDIDAS_DE_GRUPO, motivoOpcional, type MedidaDeGrupo,
} from '@/lib/servicos/admin-grupos';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

/** A linha da lista como vai para o navegador (data em texto). */
export type GrupoNaLista = Omit<LinhaDeGrupo, 'criadoEm'> & { criadoEm: string };
/** O evento como vai para o navegador. */
export type EventoNaLista = Omit<EventoDoGrupo, 'criadoEm'> & { criadoEm: string };

/** A próxima página da lista de grupos, com o filtro escolhido. */
export async function carregarGrupos(
  filtroBruto: { estado?: unknown; situacao?: unknown },
  cursor: string | null,
): Promise<Resultado<{ linhas: GrupoNaLista[]; proximo: string | null }>> {
  const { sessao } = await exigirAdmin();
  if (!(await consumir(`admin-grupos:${sessao.usuarioId}`, 600, HORA))) return { erro: ERRO_LIMITE };
  const filtro = lerFiltroDeGrupos(filtroBruto?.estado, filtroBruto?.situacao);
  const r = await listarGrupos(filtro, typeof cursor === 'string' ? cursor : null);
  return { ok: true, dados: { linhas: r.linhas.map((l) => ({ ...l, criadoEm: l.criadoEm.toISOString() })), proximo: r.proximo } };
}

/** A próxima página da auditoria de um grupo, com os filtros. */
export async function carregarEventosDoGrupo(
  grupoId: string,
  filtroBruto: { tipo?: unknown; pessoa?: unknown; de?: unknown; ate?: unknown },
  antesDe: number | null,
): Promise<Resultado<{ eventos: EventoNaLista[]; proximo: number | null }>> {
  const { sessao } = await exigirAdmin();
  if (!ehUuid(grupoId)) return { erro: ERRO_INESPERADO };
  if (antesDe !== null && (!Number.isSafeInteger(antesDe) || antesDe < 1)) return { erro: ERRO_INESPERADO };
  if (!(await consumir(`admin-grupos:${sessao.usuarioId}`, 600, HORA))) return { erro: ERRO_LIMITE };
  const r = await listarEventosDoGrupo(grupoId, lerFiltroDeEventos(filtroBruto ?? {}), antesDe);
  return { ok: true, dados: { eventos: r.eventos.map((e) => ({ ...e, criadoEm: e.criadoEm.toISOString() })), proximo: r.proximo } };
}

const MOTIVO_LONGO = 'O motivo tem até 500 caracteres.';

/** Bloquear, desbloquear, suspender ou reativar o grupo, com motivo opcional. */
export async function mudarSituacaoDoGrupo(_: Resultado | null, dados: FormData): Promise<Resultado> {
  const { sessao } = await exigirAdmin();
  const grupoId = uuidDe(dados, 'grupoId');
  const medida = texto(dados, 'medida') as MedidaDeGrupo;
  const motivo = motivoOpcional(texto(dados, 'motivo'));
  if (!grupoId || !MEDIDAS_DE_GRUPO.includes(medida)) return { erro: ERRO_INESPERADO };
  if (motivo === false) return { erro: MOTIVO_LONGO, campos: { motivo: MOTIVO_LONGO } };
  if (!(await dentroDoLimiteAdmin(sessao.usuarioId, 'medida'))) return { erro: ERRO_LIMITE_ADMIN };
  try {
    await aplicarMedidaNoGrupo(sessao.usuarioId, grupoId, medida, motivo);
  } catch (e) {
    if (e instanceof ErroDeNegocio) return { erro: e.message };
    console.error('[admin] medida no grupo falhou', e instanceof Error ? e.message : e);
    return { erro: ERRO_INESPERADO };
  }
  revalidatePath(rota.adminGrupo(grupoId));
  revalidatePath(rota.adminGrupos());
  return { ok: true };
}
