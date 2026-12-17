/** Leitura das denúncias para a administração. Nada de participante, par ou conversa (RF-070). */
import 'server-only';
import { sql } from '@/lib/db';

export type DenunciaAberta = {
  id: number;
  tipo: 'grupo' | 'mensagem_anonima' | 'recado' | 'comentario' | 'mensagem_privada';
  motivo: string;
  alvoTexto: string | null;
  criadoEm: Date;
  grupo: { nome: string; descricao: string; totalMembros: number; temFoto: boolean } | null;
};

/** Até 100 denúncias abertas, da mais antiga para a mais nova, só com dados públicos do grupo. */
export async function listarDenunciasAbertas(): Promise<DenunciaAberta[]> {
  const l = await sql<{
    id: string; tipo: DenunciaAberta['tipo']; motivo: string; alvo_texto: string | null; criado_em: Date;
    nome: string | null; descricao: string | null; total_membros: number | null; capa_caminho: string | null;
  }[]>`
    select d.id, d.tipo, d.motivo, d.alvo_texto, d.criado_em, g.nome, g.descricao, g.total_membros, g.capa_caminho
      from public.denuncias d left join public.grupos g on g.id = d.grupo_id
     where d.status = 'aberta' order by d.criado_em limit 100
  `;
  return l.map((x) => ({
    id: Number(x.id), tipo: x.tipo, motivo: x.motivo, alvoTexto: x.alvo_texto, criadoEm: x.criado_em,
    grupo: x.nome === null ? null : { nome: x.nome, descricao: x.descricao ?? '', totalMembros: x.total_membros ?? 0, temFoto: !!x.capa_caminho },
  }));
}

/** Caminho da capa do grupo denunciado, para o administrador conferir. */
export async function capaDaDenuncia(id: number): Promise<string | null> {
  const [x] = await sql<{ capa_caminho: string | null }[]>`
    select g.capa_caminho from public.denuncias d join public.grupos g on g.id = d.grupo_id where d.id = ${id}
  `;
  return x?.capa_caminho ?? null;
}
