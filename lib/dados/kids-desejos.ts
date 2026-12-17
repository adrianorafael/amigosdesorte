/**
 * Amigos Kids, fatia 4 (spec 0002, RF-091, RN-64): a lista de desejos da criança.
 *
 * Quem vê: só os responsáveis aceitos da criança e, depois do sorteio das crianças, os
 * responsáveis aceitos da criança que a tirou. Nunca o grupo todo, nem quem organiza, nem
 * convite pendente.
 *
 * - A lista da própria criança (editar) é lida e gravada pela via 2, sempre com a
 *   responsabilidade conferida na mesma consulta; quem chama passa antes por
 *   `exigirResponsavel`.
 * - A lista da criança sorteada, para quem a tirou, é lida pela via 1
 *   (`listaDaCriancaSorteada`): a política `kids_desejos_select` decide com
 *   `privado.kids_tirei_no_grupo`, sem este arquivo ler par nenhum. É o que a página
 *   "Quem tirou" da criança (fatia 3) usa.
 */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { criarClienteServidor } from '@/lib/supabase/server';
import type { StatusGrupo } from '@/lib/dados/grupos';
import type { Desejo } from '@/lib/dados/membros';
import type { DadosDesejo } from '@/lib/esquemas/desejo';

export const MAX_DESEJOS_KIDS = 20;

type LinhaDesejo = { id: string | number; titulo: string; observacao: string | null; preco_centavos: number | null; link: string | null; ordem: number };

function paraDesejo(l: LinhaDesejo): Desejo {
  return { id: Number(l.id), titulo: l.titulo, observacao: l.observacao, precoCentavos: l.preco_centavos, link: l.link, ordem: l.ordem };
}

/**
 * A lista da criança, para quem cuida dela. Vazia se a pessoa não é responsável aceita.
 * Só chame depois de `exigirResponsavel`.
 */
export async function listarDesejosDaCrianca(grupoId: string, criancaId: string, usuarioId: string): Promise<Desejo[]> {
  const linhas = await sql<LinhaDesejo[]>`
    select d.id, d.titulo, d.observacao, d.preco_centavos, d.link, d.ordem
      from public.kids_desejos d
     where d.grupo_id = ${grupoId} and d.crianca_id = ${criancaId}
       and exists (select 1 from public.kids_responsaveis r
                    where r.crianca_id = d.crianca_id and r.usuario_id = ${usuarioId} and r.aceito_em is not null)
     order by d.ordem, d.id
  `;
  return linhas.map(paraDesejo);
}

/**
 * A lista da criança sorteada, para os responsáveis de quem a tirou (RN-63, fatia 3). Pela
 * via 1: a RLS devolve a lista só se alguma criança de que a pessoa cuida tirou esta no
 * sorteio kids ativo (ou se a pessoa cuida dela). Para qualquer outra pessoa, vazia.
 * Não confere par nenhum aqui e não diz por que veio vazia.
 */
export async function listaDaCriancaSorteada(criancaId: string): Promise<Desejo[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from('kids_desejos')
    .select('id, titulo, observacao, preco_centavos, link, ordem')
    .eq('crianca_id', criancaId)
    .order('ordem')
    .order('id');
  if (error || !data) return [];
  return (data as LinhaDesejo[]).map(paraDesejo);
}

export type ResultadoDesejoKids = 'ok' | 'encerrado' | 'limite' | 'nao_encontrada';

/** Trava a criança da pessoa (responsável aceito) e devolve o estado do grupo; null se não cuida dela. */
async function travarCrianca(tx: Transacao, grupoId: string, criancaId: string, usuarioId: string) {
  const [c] = await tx<{ grupo_status: StatusGrupo }[]>`
    select g.status as grupo_status
      from public.kids_criancas c join public.grupos g on g.id = c.grupo_id
     where c.id = ${criancaId} and c.grupo_id = ${grupoId}
       and exists (select 1 from public.kids_responsaveis r
                    where r.crianca_id = c.id and r.usuario_id = ${usuarioId} and r.aceito_em is not null)
       for update of c
  `;
  return c ?? null;
}

/**
 * RN-64: inclui (sem `id`) ou altera um item da lista da criança. A criança é travada para
 * que dois responsáveis ao mesmo tempo não passem de 20 itens; o gatilho também recusa.
 */
export async function salvarDesejoDaCrianca(
  grupoId: string, criancaId: string, usuarioId: string, d: DadosDesejo, id: number | null,
): Promise<ResultadoDesejoKids> {
  return sql.begin(async (tx) => {
    const c = await travarCrianca(tx, grupoId, criancaId, usuarioId);
    if (!c) return 'nao_encontrada' as const;
    if (c.grupo_status === 'encerrado') return 'encerrado' as const;
    if (id) {
      const r = await tx`
        update public.kids_desejos
           set titulo = ${d.titulo}, observacao = ${d.observacao}, preco_centavos = ${d.preco}, link = ${d.link}
         where id = ${id} and crianca_id = ${criancaId} and grupo_id = ${grupoId}
        returning id
      `;
      return r.length ? ('ok' as const) : ('nao_encontrada' as const);
    }
    const [n] = await tx<{ n: number; ordem: number }[]>`
      select count(*)::int as n, coalesce(max(ordem), -1)::int + 1 as ordem from public.kids_desejos where crianca_id = ${criancaId}
    `;
    if ((n?.n ?? 0) >= MAX_DESEJOS_KIDS) return 'limite' as const;
    await tx`
      insert into public.kids_desejos (grupo_id, crianca_id, titulo, observacao, preco_centavos, link, ordem)
      values (${grupoId}, ${criancaId}, ${d.titulo}, ${d.observacao}, ${d.preco}, ${d.link}, ${n?.ordem ?? 0})
    `;
    return 'ok' as const;
  });
}

/** Apaga um item da lista da criança. Com o grupo encerrado, a lista fica só para leitura. */
export async function apagarDesejoDaCrianca(grupoId: string, criancaId: string, usuarioId: string, id: number): Promise<ResultadoDesejoKids> {
  return sql.begin(async (tx) => {
    const c = await travarCrianca(tx, grupoId, criancaId, usuarioId);
    if (!c) return 'nao_encontrada' as const;
    if (c.grupo_status === 'encerrado') return 'encerrado' as const;
    const r = await tx`delete from public.kids_desejos where id = ${id} and crianca_id = ${criancaId} and grupo_id = ${grupoId} returning id`;
    return r.length ? ('ok' as const) : ('nao_encontrada' as const);
  });
}

/** Sobe ou desce um item na lista da criança. */
export async function reordenarDesejosDaCrianca(
  grupoId: string, criancaId: string, usuarioId: string, id: number, direcao: -1 | 1,
): Promise<ResultadoDesejoKids> {
  return sql.begin(async (tx) => {
    const c = await travarCrianca(tx, grupoId, criancaId, usuarioId);
    if (!c) return 'nao_encontrada' as const;
    if (c.grupo_status === 'encerrado') return 'encerrado' as const;
    const itens = await tx<{ id: string }[]>`
      select id from public.kids_desejos where crianca_id = ${criancaId} order by ordem, id for update
    `;
    const ids = itens.map((i) => Number(i.id));
    const pos = ids.indexOf(id);
    const alvo = pos + direcao;
    if (pos < 0 || alvo < 0 || alvo >= ids.length) return 'ok' as const;
    [ids[pos], ids[alvo]] = [ids[alvo] as number, ids[pos] as number];
    for (let i = 0; i < ids.length; i++) {
      await tx`update public.kids_desejos set ordem = ${i} where id = ${ids[i] as number} and crianca_id = ${criancaId}`;
    }
    return 'ok' as const;
  });
}

/** RN-70: a lista das crianças de que a pessoa é responsável aceita, para a exportação de dados. */
export async function desejosDasCriancasParaExportar(usuarioId: string) {
  const linhas = await sql<{ grupo: string; crianca: string; titulo: string; observacao: string | null; preco_centavos: number | null; link: string | null; criado_em: Date }[]>`
    select g.nome as grupo, c.nome as crianca,
           d.titulo, d.observacao, d.preco_centavos, d.link, d.criado_em
      from public.kids_responsaveis r
      join public.kids_criancas c on c.id = r.crianca_id
      join public.grupos g on g.id = c.grupo_id
      join public.kids_desejos d on d.crianca_id = c.id
     where r.usuario_id = ${usuarioId} and r.aceito_em is not null
     order by g.nome, lower(c.nome), d.ordem, d.id
  `;
  return linhas.map((l) => ({
    grupo: l.grupo, crianca: l.crianca, titulo: l.titulo, observacao: l.observacao,
    precoCentavos: l.preco_centavos, link: l.link, criadoEm: l.criado_em,
  }));
}
