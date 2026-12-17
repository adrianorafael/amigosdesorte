/** Leitura pública do convite: só os quatro dados públicos, mais o estado. */
import 'server-only';
import { sql } from '@/lib/db';
import type { Arte } from '@/components/porta';

export type GrupoPublico = {
  grupoId: string;
  nome: string;
  descricao: string;
  capaTipo: 'arte' | 'foto';
  capaArte: Arte;
  temFoto: boolean;
  totalMembros: number;
  limite: number;
  status: 'aberto' | 'sorteado' | 'encerrado';
  /** Spec 0004, RF-236: o convite oferece "Entrar com o celular". Não aparece na tela como dado. */
  entrarPeloCelular: boolean;
};

/** Busca pelo código ativo. Código revogado ou inexistente devolvem o mesmo null. */
export async function buscarGrupoPorCodigo(codigo: string): Promise<GrupoPublico | null> {
  const [g] = await sql<
    {
      id: string; nome: string; descricao: string; capa_tipo: 'arte' | 'foto'; capa_arte: Arte;
      capa_caminho: string | null; total_membros: number; limite: number; status: GrupoPublico['status'];
      entrar_pelo_celular: boolean;
    }[]
  >`
    select g.id, g.nome, g.descricao, g.capa_tipo, g.capa_arte, g.capa_caminho, g.total_membros, g.limite, g.status, g.entrar_pelo_celular
      from public.convites c join public.grupos g on g.id = c.grupo_id
     where c.codigo = ${codigo} and c.revogado_em is null
       -- Grupo bloqueado ou suspenso pela administração: o convite responde como inexistente.
       and g.bloqueado_em is null and g.suspenso_em is null
  `;
  if (!g) return null;
  return {
    grupoId: g.id,
    nome: g.nome,
    descricao: g.descricao,
    capaTipo: g.capa_tipo,
    capaArte: g.capa_arte,
    temFoto: g.capa_tipo === 'foto' && Boolean(g.capa_caminho),
    totalMembros: g.total_membros,
    limite: g.limite,
    status: g.status,
    entrarPeloCelular: g.entrar_pelo_celular,
  };
}

export async function caminhoDaCapaPorCodigo(codigo: string): Promise<string | null> {
  const [g] = await sql<{ capa_caminho: string | null }[]>`
    select g.capa_caminho from public.convites c join public.grupos g on g.id = c.grupo_id
     where c.codigo = ${codigo} and c.revogado_em is null and g.capa_tipo = 'foto'
       and g.bloqueado_em is null and g.suspenso_em is null
  `;
  return g?.capa_caminho ?? null;
}

export async function estaBloqueado(grupoId: string, usuarioId: string): Promise<boolean> {
  const [b] = await sql`select 1 from public.grupo_bloqueios where grupo_id = ${grupoId} and usuario_id = ${usuarioId}`;
  return Boolean(b);
}

export async function codigoAtivoDoGrupo(grupoId: string): Promise<string | null> {
  const [c] = await sql<{ codigo: string }[]>`
    select codigo from public.convites where grupo_id = ${grupoId} and revogado_em is null
  `;
  return c?.codigo ?? null;
}
