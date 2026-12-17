/**
 * Quem vê uma tela do grupo e como. A mesma tela serve ao membro (com a sessão dele) e ao
 * administrador em "Ver como organizador" (spec 0003, seção 17), que vê como quem organiza,
 * só para leitura, sem nada pessoal de ninguém: nem lista, nem porta, nem par, nem chat.
 */
import type { Membro, Sessao } from '@/lib/acesso';
import type { RodaKids } from '@/lib/acesso-kids';

export type VisaoDoGrupo = {
  grupoId: string;
  /** Quem está na sessão. Na leitura, o próprio administrador (que não é do grupo). */
  eu: string;
  /** De quem é o papel que a tela mostra: a própria pessoa ou, na leitura, quem organiza (null se ninguém). */
  papelDe: string | null;
  organizo: boolean;
  /** Entra no sorteio. Na leitura é sempre falso: nada pessoal aparece. */
  participo: boolean;
  /** Administrador vendo como o organizador vê: nada se grava. */
  leitura: boolean;
};

/** A visão de quem é membro do grupo. */
export function visaoDoMembro(grupoId: string, sessao: Sessao, membro: Membro): VisaoDoGrupo {
  return {
    grupoId, eu: sessao.usuarioId, papelDe: sessao.usuarioId,
    organizo: membro.papel === 'organizador', participo: membro.participaSorteio, leitura: false,
  };
}

/** A visão do administrador: como quem organiza, sem participar, só para leitura. */
export function visaoDaLeitura(grupoId: string, adminId: string, organizadorId: string | null): VisaoDoGrupo {
  return { grupoId, eu: adminId, papelDe: organizadorId, organizo: true, participo: false, leitura: true };
}

/** RN-48: quem organiza o Amigos Kids, do ponto de vista da visão (igual a `papelNoKids`). */
export function papelNoKidsDaVisao(visao: VisaoDoGrupo, roda: RodaKids): { organizoOKids: boolean; organizoOGrupo: boolean } {
  const organizoOGrupo = visao.organizo;
  const organizoOKids = roda.organizadorId ? roda.organizadorId === visao.papelDe : organizoOGrupo;
  return { organizoOKids, organizoOGrupo };
}
