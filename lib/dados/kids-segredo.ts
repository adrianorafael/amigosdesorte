/**
 * Leitura do par do sorteio das crianças (spec 0002, RN-63 e RF-088). Único lugar que
 * descobre quem uma criança tirou, sempre a partir da sessão e conferindo, na mesma
 * consulta, que a pessoa é responsável aceita pela criança. Nada daqui vai para log.
 * Espelha `lib/dados/segredo.ts`. Quem organiza e o administrador não têm caminho para cá.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { criarClienteServidor } from '@/lib/supabase/server';
import type { UnidadeIdade } from '@/lib/servicos/kids';

export type QuemACriancaTirou = {
  criancaId: string;
  nome: string;
  idadeValor: number;
  idadeUnidade: UnidadeIdade;
  avatar: string | null;
  /** Apelidos dos responsáveis aceitos da criança tirada (já vistos por todo o grupo). */
  responsaveis: string[];
  /** As duas crianças têm responsável aceito em comum (só com "Irmãos podem se tirar"). */
  mesmaCasa: boolean;
};

/**
 * Quem a criança tirou no sorteio kids ativo, e marca `revelado_em` na primeira vez. O par
 * é lido pela API (via 1): a RLS de `kids_atribuicoes` só mostra a linha aos responsáveis
 * de quem tira. Os dados da criança tirada vêm pela via 2, de novo filtrados pela
 * responsabilidade da sessão.
 *
 * @returns null sem sorteio, sem par ou se a pessoa não cuida da criança.
 */
export async function quemACriancaTirou(grupoId: string, criancaId: string, usuarioId: string): Promise<QuemACriancaTirou | null> {
  const supabase = await criarClienteServidor();
  const { data: par, error } = await supabase
    .from('kids_atribuicoes')
    .select('id, quem_recebe_id, revelado_em')
    .eq('grupo_id', grupoId)
    .eq('quem_tira_id', criancaId)
    .maybeSingle();
  if (error || !par) return null;
  const [l] = await sql<{
    id: string; nome: string; idade_valor: number; idade_unidade: UnidadeIdade; avatar: string | null;
    responsaveis: string[] | null; mesma_casa: boolean;
  }[]>`
    select c.id, c.nome, c.idade_valor, c.idade_unidade, c.avatar,
           (select array_agg(coalesce(p.apelido, 'Sem nome') order by r.aceito_em, r.usuario_id)
              from public.kids_responsaveis r join public.perfis p on p.id = r.usuario_id
             where r.crianca_id = c.id and r.aceito_em is not null) as responsaveis,
           exists (select 1 from public.kids_responsaveis x join public.kids_responsaveis y on y.usuario_id = x.usuario_id
                    where x.crianca_id = a.quem_tira_id and y.crianca_id = a.quem_recebe_id
                      and x.aceito_em is not null and y.aceito_em is not null) as mesma_casa
      from public.kids_atribuicoes a
      join public.kids_sorteios s on s.id = a.sorteio_id and s.status = 'ativo'
      join public.kids_criancas c on c.id = a.quem_recebe_id
     where a.id = ${par.id} and a.grupo_id = ${grupoId} and a.quem_tira_id = ${criancaId}
       and exists (select 1 from public.kids_responsaveis eu
                    where eu.crianca_id = a.quem_tira_id and eu.usuario_id = ${usuarioId} and eu.aceito_em is not null)
  `;
  if (!l) return null;
  if (!par.revelado_em) {
    await sql`update public.kids_atribuicoes set revelado_em = now() where id = ${par.id} and revelado_em is null`;
  }
  return {
    criancaId: l.id,
    nome: l.nome,
    idadeValor: l.idade_valor,
    idadeUnidade: l.idade_unidade,
    avatar: l.avatar,
    responsaveis: l.responsaveis ?? [],
    mesmaCasa: l.mesma_casa,
  };
}

/**
 * RN-70: para a exportação de dados, quem cada criança da pessoa tirou no sorteio kids
 * ativo (só o nome). Nunca quem tirou a criança.
 */
export async function quemAsMinhasCriancasTiraram(usuarioId: string): Promise<Map<string, string>> {
  const l = await sql<{ crianca_id: string; nome: string }[]>`
    select a.quem_tira_id as crianca_id, c.nome
      from public.kids_atribuicoes a
      join public.kids_sorteios s on s.id = a.sorteio_id and s.status = 'ativo'
      join public.kids_criancas c on c.id = a.quem_recebe_id
     where exists (select 1 from public.kids_responsaveis r
                    where r.crianca_id = a.quem_tira_id and r.usuario_id = ${usuarioId} and r.aceito_em is not null)
  `;
  return new Map(l.map((x) => [x.crianca_id, x.nome]));
}
