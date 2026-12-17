/**
 * Sorteio das crianças no banco (spec 0002, RN-58, RN-59, RN-61 e RN-56), espelhando
 * `lib/dados/sorteio.ts`. Tudo em transação pela via 2, com a roda kids travada por
 * FOR UPDATE. Nenhum par sai daqui: nem no retorno, nem em log, nem em aviso ou auditoria.
 * Quem chama confere antes o acesso (`exigirOrganizadorKids`).
 */
import 'server-only';
import { randomInt } from 'node:crypto';
import type { Transacao } from '@/lib/db';
import { sql } from '@/lib/db';
import { sortear } from '@/lib/servicos/sorteio';
import { MINIMO_CRIANCAS, paresDeIrmaos, type ErroSorteioKids } from '@/lib/servicos/kids';
import { criarAvisos } from '@/lib/dados/avisos';
import type { StatusGrupo } from '@/lib/dados/grupos';

export type MotivoCancelamentoKids = 'refeito' | 'desfeito' | 'crianca_saiu' | 'conta_excluida';

export type SorteioKids = { numero: number; criadoEm: Date; irmaosPodemSeTirar: boolean };

/** O sorteio kids ativo do grupo (número, data e a cópia da chave), sem pares. */
export async function lerSorteioKidsAtivo(grupoId: string): Promise<SorteioKids | null> {
  const [s] = await sql<{ numero: number; criado_em: Date; irmaos_podem_se_tirar: boolean }[]>`
    select numero, criado_em, irmaos_podem_se_tirar from public.kids_sorteios
     where grupo_id = ${grupoId} and status = 'ativo'
  `;
  return s ? { numero: s.numero, criadoEm: s.criado_em, irmaosPodemSeTirar: s.irmaos_podem_se_tirar } : null;
}

/** Responsáveis aceitos do Amigos Kids do grupo, sem repetir. */
async function responsaveisDoGrupo(tx: Transacao, grupoId: string): Promise<string[]> {
  const l = await tx<{ usuario_id: string }[]>`
    select distinct usuario_id from public.kids_responsaveis where grupo_id = ${grupoId} and aceito_em is not null
  `;
  return l.map((r) => r.usuario_id);
}

/**
 * Cancela o sorteio kids ativo: apaga os pares, volta a roda para aberto. Com `avisar`,
 * todos os responsáveis aceitos (menos quem está em `semAviso`) recebem
 * `kids_sorteio_desfeito` com o número. Desfazer o das crianças não toca no dos adultos.
 *
 * @returns o número do sorteio cancelado, ou null se não havia.
 */
export async function cancelarSorteioKidsAtivo(
  tx: Transacao,
  grupoId: string,
  motivo: MotivoCancelamentoKids,
  avisar: boolean,
  semAviso: string[] = [],
): Promise<number | null> {
  const [s] = await tx<{ id: string; numero: number }[]>`
    update public.kids_sorteios set status = 'cancelado', cancelado_em = now(), motivo_cancelamento = ${motivo}
     where grupo_id = ${grupoId} and status = 'ativo' returning id, numero
  `;
  if (!s) return null;
  const [conversas] = await tx<{ t: string | null }[]>`select to_regclass('public.kids_mensagens')::text as t`;
  if (conversas?.t) await tx`delete from public.kids_mensagens where sorteio_id = ${s.id}`;
  await tx`delete from public.kids_atribuicoes where sorteio_id = ${s.id}`;
  await tx`update public.kids_rodas set status = 'aberto' where grupo_id = ${grupoId} and status = 'sorteado'`;
  if (avisar) {
    const [g] = await tx<{ nome: string }[]>`select nome from public.grupos where id = ${grupoId}`;
    const quem = (await responsaveisDoGrupo(tx, grupoId)).filter((u) => !semAviso.includes(u));
    await criarAvisos(tx, quem.map((u) => ({
      usuarioId: u,
      grupoId,
      tipo: 'kids_sorteio_desfeito' as const,
      dados: { grupo: g?.nome ?? '', numero: s.numero },
      chaveUnica: `kids-desfeito:${s.id}:${u}`,
    })));
  }
  return s.numero;
}

export type ResultadoSorteioKids = { ok: true; numero: number } | ({ ok: false } & ErroSorteioKids);

/**
 * RN-58: faz o sorteio das crianças (ou refaz, com `refazer`). Só entram crianças com
 * responsável aceito. Exclusões: irmãos (com a chave desligada) e os pares marcados. A
 * invariante da RN-59 é conferida de novo antes de gravar, e o gatilho do banco recusa
 * de novo. Devolve só o número, nunca os pares.
 */
export async function executarSorteioKids(grupoId: string, usuarioId: string, refazer: boolean): Promise<ResultadoSorteioKids> {
  try {
    return await sql.begin(async (tx) => {
      const [roda] = await tx<{ status: 'aberto' | 'sorteado'; irmaos: boolean; grupo_status: StatusGrupo; nome: string }[]>`
        select k.status, k.irmaos_podem_se_tirar as irmaos, g.status as grupo_status, g.nome
          from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
         where k.grupo_id = ${grupoId} for update of k
      `;
      if (!roda || roda.grupo_status === 'encerrado') return { ok: false, erro: 'estado' } as const;
      if (refazer ? roda.status !== 'sorteado' : roda.status !== 'aberto') return { ok: false, erro: 'estado' } as const;

      const criancas = await tx<{ id: string; nome: string }[]>`
        select c.id, c.nome from public.kids_criancas c
         where c.grupo_id = ${grupoId}
           and exists (select 1 from public.kids_responsaveis r where r.crianca_id = c.id and r.aceito_em is not null)
         order by c.id
      `;
      if (criancas.length < MINIMO_CRIANCAS) return { ok: false, erro: 'poucas_criancas' } as const;
      const vinculos = await tx<{ criancaId: string; usuarioId: string }[]>`
        select crianca_id as "criancaId", usuario_id as "usuarioId" from public.kids_responsaveis
         where grupo_id = ${grupoId} and aceito_em is not null
      `;
      const irmaos = paresDeIrmaos(vinculos);
      const marcados = await tx<{ a: string; b: string }[]>`
        select crianca_a_id as a, crianca_b_id as b from public.kids_exclusoes where grupo_id = ${grupoId}
      `;
      const exclusoes: Array<[string, string]> = [
        ...(roda.irmaos ? [] : irmaos),
        ...marcados.map((m) => [m.a, m.b] as [string, string]),
      ];
      const r = sortear({
        participantes: criancas.map((c) => ({ id: c.id, apelido: c.nome })),
        exclusoes,
        aleatorio: (max) => randomInt(max),
      });
      if (!r.ok) {
        if (r.erro === 'opcoes_insuficientes') return { ok: false, erro: r.erro, nome: r.apelido } as const;
        if (r.erro === 'poucos_participantes') return { ok: false, erro: 'poucas_criancas' } as const;
        return { ok: false, erro: r.erro } as const;
      }
      // RN-59: a ação confere de novo antes de gravar; se falhar, nada é gravado.
      if (!roda.irmaos) {
        const proibidos = new Set(irmaos.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
        if (r.pares.some((p) => proibidos.has(`${p.quemTira}|${p.quemRecebe}`))) throw new Error('invariante_irmaos');
      }

      if (refazer) await cancelarSorteioKidsAtivo(tx, grupoId, 'refeito', false);
      const [ultimo] = await tx<{ n: number }[]>`select coalesce(max(numero), 0)::int as n from public.kids_sorteios where grupo_id = ${grupoId}`;
      const numero = (ultimo?.n ?? 0) + 1;
      const [s] = await tx<{ id: string }[]>`
        insert into public.kids_sorteios (grupo_id, numero, feito_por, irmaos_podem_se_tirar)
        values (${grupoId}, ${numero}, ${usuarioId}, ${roda.irmaos}) returning id
      `;
      if (!s) throw new Error('sorteio_nao_gravado');
      const linhas = r.pares.map((p) => ({ sorteio_id: s.id, grupo_id: grupoId, quem_tira_id: p.quemTira, quem_recebe_id: p.quemRecebe }));
      await tx`insert into public.kids_atribuicoes ${tx(linhas, 'sorteio_id', 'grupo_id', 'quem_tira_id', 'quem_recebe_id')}`;
      await tx`update public.kids_rodas set status = 'sorteado' where grupo_id = ${grupoId}`;
      const quem = await responsaveisDoGrupo(tx, grupoId);
      await criarAvisos(tx, quem.map((u) => ({
        usuarioId: u,
        grupoId,
        tipo: numero === 1 ? ('kids_sorteio_feito' as const) : ('kids_sorteio_refeito' as const),
        dados: { grupo: roda.nome, numero },
        chaveUnica: `kids-sorteio:${s.id}:${u}`,
      })));
      await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, ${refazer ? 'kids.sortear_de_novo' : 'kids.sortear'}, ${grupoId})`;
      return { ok: true, numero } as const;
    });
  } catch (e) {
    // Sem os pares: só a mensagem do erro.
    console.error('[kids-sorteio] falhou', e instanceof Error ? e.message : 'erro');
    throw new Error('Falha ao gravar o sorteio das crianças.');
  }
}

/** RN-61: desfaz o sorteio das crianças e avisa os responsáveis com o número. */
export async function desfazerSorteioKids(grupoId: string, usuarioId: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    const [roda] = await tx<{ status: string; grupo_status: StatusGrupo }[]>`
      select k.status, g.status as grupo_status from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
       where k.grupo_id = ${grupoId} for update of k
    `;
    if (roda?.status !== 'sorteado' || roda.grupo_status === 'encerrado') return false;
    await cancelarSorteioKidsAtivo(tx, grupoId, 'desfeito', true);
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'kids.desfazer', ${grupoId})`;
    return true;
  });
}

/**
 * Crianças de que a pessoa é a única responsável aceita no grupo: saem junto se ela sair
 * do grupo (RN-56). Só nome, para a confirmação de quem organiza.
 */
export async function criancasQueSaemComAPessoa(grupoId: string, usuarioId: string): Promise<string[]> {
  const l = await sql<{ nome: string }[]>`
    select c.nome from public.kids_responsaveis r join public.kids_criancas c on c.id = r.crianca_id
     where r.grupo_id = ${grupoId} and r.usuario_id = ${usuarioId} and r.aceito_em is not null
       and not exists (select 1 from public.kids_responsaveis o
                        where o.crianca_id = c.id and o.usuario_id <> ${usuarioId} and o.aceito_em is not null)
     order by lower(c.nome)
  `;
  return l.map((x) => x.nome);
}

/**
 * RN-56, dentro da transação de quem sai: se o sorteio das crianças está feito (grupo não
 * encerrado) e a pessoa é a única responsável por alguma criança, o sorteio é desfeito com
 * aviso aos outros responsáveis, antes de a saída apagar a criança. O gatilho do banco
 * faria o mesmo sem aviso; aqui o aviso sai junto.
 *
 * @returns true se o sorteio das crianças foi desfeito.
 */
export async function desfazerKidsSeACriancaSair(
  tx: Transacao,
  grupoId: string,
  usuarioId: string,
  motivo: 'crianca_saiu' | 'conta_excluida',
): Promise<boolean> {
  const [roda] = await tx<{ status: string; grupo_status: StatusGrupo }[]>`
    select k.status, g.status as grupo_status from public.kids_rodas k join public.grupos g on g.id = k.grupo_id
     where k.grupo_id = ${grupoId} for update of k
  `;
  if (roda?.status !== 'sorteado' || roda.grupo_status === 'encerrado') return false;
  const [unica] = await tx`
    select 1 from public.kids_responsaveis r
     where r.grupo_id = ${grupoId} and r.usuario_id = ${usuarioId} and r.aceito_em is not null
       and not exists (select 1 from public.kids_responsaveis o
                        where o.crianca_id = r.crianca_id and o.usuario_id <> ${usuarioId} and o.aceito_em is not null)
     limit 1
  `;
  if (!unica) return false;
  await cancelarSorteioKidsAtivo(tx, grupoId, motivo, true, [usuarioId]);
  return true;
}

/** Roda kids sorteada, grupo não encerrado e a pessoa é a única responsável por alguma criança. */
export async function saidaTravadaPeloKids(tx: Transacao, grupoId: string, usuarioId: string): Promise<boolean> {
  const [l] = await tx`
    select 1 from public.kids_rodas k
      join public.kids_responsaveis r on r.grupo_id = k.grupo_id
     where k.grupo_id = ${grupoId} and k.status = 'sorteado'
       and r.usuario_id = ${usuarioId} and r.aceito_em is not null
       and not exists (select 1 from public.kids_responsaveis o
                        where o.crianca_id = r.crianca_id and o.usuario_id <> ${usuarioId} and o.aceito_em is not null)
     limit 1
  `;
  return Boolean(l);
}
