/**
 * Sorteio no banco (RN-28, RN-30, RN-31). Tudo em transação pela via 2, com o
 * grupo travado por FOR UPDATE. Nenhum par sai daqui: nem no retorno, nem em log.
 */
import 'server-only';
import { randomInt } from 'node:crypto';
import type { Transacao } from '@/lib/db';
import { sql } from '@/lib/db';
import { sortear, type ParDirigido } from '@/lib/servicos/sorteio';
import { criarAvisos } from '@/lib/dados/avisos';

export type MotivoCancelamento = 'refeito' | 'desfeito' | 'membro_removido' | 'conta_excluida';

/**
 * Cancela o sorteio ativo do grupo: apaga pares e conversas, reabre o grupo.
 * Com `avisar`, todos os membros recebem `sorteio_desfeito`.
 *
 * @returns o número do sorteio cancelado, ou null se não havia.
 */
export async function cancelarSorteioAtivo(tx: Transacao, grupoId: string, motivo: MotivoCancelamento, avisar: boolean): Promise<number | null> {
  const [s] = await tx<{ id: string; numero: number }[]>`
    update public.sorteios set status = 'cancelado', cancelado_em = now(), motivo_cancelamento = ${motivo}
     where grupo_id = ${grupoId} and status = 'ativo' returning id, numero
  `;
  if (!s) return null;
  await tx`delete from public.mensagens_anonimas where sorteio_id = ${s.id}`;
  await tx`delete from public.atribuicoes where sorteio_id = ${s.id}`;
  await tx`update public.grupos set status = 'aberto' where id = ${grupoId} and status = 'sorteado'`;
  if (avisar) {
    const [g] = await tx<{ nome: string }[]>`select nome from public.grupos where id = ${grupoId}`;
    const membros = await tx<{ usuario_id: string }[]>`select usuario_id from public.membros where grupo_id = ${grupoId}`;
    await criarAvisos(
      tx,
      membros.map((m) => ({
        usuarioId: m.usuario_id,
        grupoId,
        tipo: 'sorteio_desfeito' as const,
        dados: { grupo: g?.nome ?? '', numero: s.numero, motivo },
        chaveUnica: `desfeito:${s.id}:${m.usuario_id}`,
      })),
    );
  }
  return s.numero;
}

export type ResultadoDoSorteio =
  | { ok: true; numero: number; regraParAnteriorDescartada: boolean }
  | { ok: false; erro: 'estado' | 'poucos_participantes' | 'inviavel' }
  | { ok: false; erro: 'opcoes_insuficientes'; apelido: string };

/** Faz o sorteio (ou refaz, com `refazer`). Devolve só o número, nunca os pares. */
export async function executarSorteio(grupoId: string, usuarioId: string, refazer: boolean): Promise<ResultadoDoSorteio> {
  try {
    return await sql.begin(async (tx) => {
      const [g] = await tx<{ status: string; nome: string; evitar_par_anterior: boolean; grupo_origem_id: string | null }[]>`
        select status, nome, evitar_par_anterior, grupo_origem_id from public.grupos where id = ${grupoId} for update
      `;
      if (!g) return { ok: false, erro: 'estado' } as const;
      if (refazer ? g.status !== 'sorteado' : g.status !== 'aberto') return { ok: false, erro: 'estado' } as const;

      const participantes = await tx<{ id: string; apelido: string }[]>`
        select m.usuario_id as id, coalesce(p.apelido, 'Alguém') as apelido
          from public.membros m join public.perfis p on p.id = m.usuario_id
         where m.grupo_id = ${grupoId} and m.participa_sorteio
      `;
      const exclusoes = await tx<{ a: string; b: string }[]>`
        select usuario_a_id as a, usuario_b_id as b from public.exclusoes where grupo_id = ${grupoId}
      `;
      let anteriores: ParDirigido[] = [];
      if (g.evitar_par_anterior && g.grupo_origem_id) {
        anteriores = await tx<ParDirigido[]>`
          select a.quem_tira_id as "quemTira", a.quem_recebe_id as "quemRecebe"
            from public.atribuicoes a join public.sorteios s on s.id = a.sorteio_id
           where s.grupo_id = ${g.grupo_origem_id} and s.status = 'ativo'
        `;
      }

      const r = sortear({
        participantes: participantes.map((p) => ({ id: p.id, apelido: p.apelido })),
        exclusoes: exclusoes.map((e) => [e.a, e.b] as [string, string]),
        paresAnteriores: anteriores,
        aleatorio: (max) => randomInt(max),
      });
      if (!r.ok) {
        if (r.erro === 'opcoes_insuficientes') return { ok: false, erro: r.erro, apelido: r.apelido } as const;
        return { ok: false, erro: r.erro } as const;
      }

      if (refazer) await cancelarSorteioAtivo(tx, grupoId, 'refeito', false);
      const [ultimo] = await tx<{ n: number }[]>`select coalesce(max(numero), 0)::int as n from public.sorteios where grupo_id = ${grupoId}`;
      const numero = (ultimo?.n ?? 0) + 1;
      const [s] = await tx<{ id: string }[]>`
        insert into public.sorteios (grupo_id, numero, feito_por, regra_par_anterior_aplicada)
        values (${grupoId}, ${numero}, ${usuarioId}, ${r.regraParAnteriorAplicada}) returning id
      `;
      if (!s) throw new Error('sorteio_nao_gravado');
      const linhas = r.pares.map((p) => ({ sorteio_id: s.id, grupo_id: grupoId, quem_tira_id: p.quemTira, quem_recebe_id: p.quemRecebe }));
      await tx`insert into public.atribuicoes ${tx(linhas, 'sorteio_id', 'grupo_id', 'quem_tira_id', 'quem_recebe_id')}`;
      await tx`update public.grupos set status = 'sorteado' where id = ${grupoId}`;
      await criarAvisos(
        tx,
        participantes.map((p) => ({
          usuarioId: p.id,
          grupoId,
          tipo: numero === 1 ? ('sorteio_feito' as const) : ('sorteio_refeito' as const),
          dados: { grupo: g.nome, numero },
          chaveUnica: `sorteio:${s.id}:${p.id}`,
        })),
      );
      await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${refazer ? 'sorteio.refazer' : 'sorteio.fazer'}, ${grupoId})`;
      const regraPedida = g.evitar_par_anterior && anteriores.length > 0;
      return { ok: true, numero, regraParAnteriorDescartada: regraPedida && !r.regraParAnteriorAplicada } as const;
    });
  } catch (e) {
    // Sem os pares: só a mensagem do erro.
    console.error('[sorteio] falhou', e instanceof Error ? e.message : 'erro');
    throw new Error('Falha ao gravar o sorteio.');
  }
}

export async function desfazerSorteio(grupoId: string, usuarioId: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ status: string }[]>`select status from public.grupos where id = ${grupoId} for update`;
    if (g?.status !== 'sorteado') return false;
    await cancelarSorteioAtivo(tx, grupoId, 'desfeito', true);
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'sorteio.desfazer', ${grupoId})`;
    return true;
  });
}
