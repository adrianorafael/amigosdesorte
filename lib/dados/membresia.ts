/** Sair, remover, liberar, transferir, encerrar e excluir grupo (RN-17, RN-18, RN-20). */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { criarAvisos } from '@/lib/dados/avisos';
import { cancelarSorteioAtivo } from '@/lib/dados/sorteio';
import { desfazerKidsSeACriancaSair, saidaTravadaPeloKids } from '@/lib/dados/kids-sorteio';
import { marcarQuemFaz } from '@/lib/auditoria-do-grupo';

/** Apaga a participação, os desejos e as exclusões da pessoa no grupo; desconta do total. */
async function tirarDoGrupo(tx: Transacao, grupoId: string, usuarioId: string): Promise<void> {
  const apagados = await tx`delete from public.membros where grupo_id = ${grupoId} and usuario_id = ${usuarioId} returning id`;
  if (!apagados.length) return;
  await tx`delete from public.desejos where grupo_id = ${grupoId} and usuario_id = ${usuarioId}`;
  await tx`delete from public.exclusoes where grupo_id = ${grupoId} and (usuario_a_id = ${usuarioId} or usuario_b_id = ${usuarioId})`;
  await tx`update public.grupos set total_membros = greatest(total_membros - 1, 0) where id = ${grupoId}`;
}

export async function sairDoGrupo(grupoId: string, usuarioId: string): Promise<'ok' | 'sorteado' | 'kids_sorteado' | 'organizador'> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ status: string }[]>`select status from public.grupos where id = ${grupoId} for update`;
    const [m] = await tx<{ papel: string }[]>`select papel from public.membros where grupo_id = ${grupoId} and usuario_id = ${usuarioId}`;
    if (!g || !m) return 'ok' as const;
    if (m.papel === 'organizador') return 'organizador' as const;
    if (g.status === 'sorteado') return 'sorteado' as const;
    // RN-56: única responsável por uma criança do sorteio das crianças já feito não sai sozinha.
    if (g.status === 'aberto' && (await saidaTravadaPeloKids(tx, grupoId, usuarioId))) return 'kids_sorteado' as const;
    await tirarDoGrupo(tx, grupoId, usuarioId);
    return 'ok' as const;
  });
}

export async function removerParticipante(grupoId: string, organizadoraId: string, alvoId: string): Promise<'ok' | 'encerrado' | 'invalido'> {
  return sql.begin((tx) => removerNaTransacao(tx, grupoId, organizadoraId, alvoId));
}

/**
 * RN-17, dentro de uma transação já aberta: trava o grupo, desfaz o sorteio se houver,
 * tira a pessoa, bloqueia o retorno pelo convite, avisa e audita. Também usado por
 * "Liberar o número de novo" (spec 0004, RF-234).
 */
export async function removerNaTransacao(tx: Transacao, grupoId: string, organizadoraId: string, alvoId: string): Promise<'ok' | 'encerrado' | 'invalido'> {
  await marcarQuemFaz(tx, organizadoraId);
  const [g] = await tx<{ status: string; nome: string }[]>`select status, nome from public.grupos where id = ${grupoId} for update`;
  if (!g) return 'invalido';
  if (g.status === 'encerrado') return 'encerrado';
  const [m] = await tx<{ papel: string }[]>`select papel from public.membros where grupo_id = ${grupoId} and usuario_id = ${alvoId}`;
  if (!m || m.papel === 'organizador' || alvoId === organizadoraId) return 'invalido';
  if (g.status === 'sorteado') await cancelarSorteioAtivo(tx, grupoId, 'membro_removido', true);
  // RN-56: se a pessoa era a única responsável por uma criança do sorteio das crianças, ele é desfeito.
  await desfazerKidsSeACriancaSair(tx, grupoId, alvoId, 'crianca_saiu');
  await tirarDoGrupo(tx, grupoId, alvoId);
  await tx`insert into public.grupo_bloqueios (grupo_id, usuario_id) values (${grupoId}, ${alvoId}) on conflict do nothing`;
  await criarAvisos(tx, [{ usuarioId: alvoId, grupoId: null, tipo: 'removido', dados: { grupo: g.nome } }]);
  await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${organizadoraId}, 'membro.remover', ${grupoId})`;
  return 'ok';
}

export async function liberarParticipante(grupoId: string, alvoId: string): Promise<void> {
  await sql`delete from public.grupo_bloqueios where grupo_id = ${grupoId} and usuario_id = ${alvoId}`;
}

export type Bloqueado = { usuarioId: string; apelido: string };

export async function listarBloqueados(grupoId: string): Promise<Bloqueado[]> {
  const l = await sql<{ usuario_id: string; apelido: string | null }[]>`
    select b.usuario_id, p.apelido from public.grupo_bloqueios b join public.perfis p on p.id = b.usuario_id
     where b.grupo_id = ${grupoId} order by b.criado_em desc
  `;
  return l.map((x) => ({ usuarioId: x.usuario_id, apelido: x.apelido ?? 'Sem nome' }));
}

/** RN-18. Com o grupo aberto, quem deixa de organizar passa a participar do sorteio. */
export async function transferirOrganizacao(tx: Transacao, grupoId: string, deId: string, paraId: string): Promise<boolean> {
  const [g] = await tx<{ status: string; nome: string }[]>`select status, nome from public.grupos where id = ${grupoId} for update`;
  if (!g || deId === paraId) return false;
  // A conta de convidado não recebe a organização (spec 0004, RF-239).
  const [alvo] = await tx`
    select 1 from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId} and m.usuario_id = ${paraId} and m.papel = 'participante' and not p.conta_de_convidado
  `;
  if (!alvo) return false;
  await marcarQuemFaz(tx, deId);
  await tx`update public.membros set papel = 'participante' where grupo_id = ${grupoId} and usuario_id = ${deId}`;
  await tx`update public.membros set papel = 'organizador' where grupo_id = ${grupoId} and usuario_id = ${paraId}`;
  if (g.status === 'aberto') {
    await tx`update public.membros set participa_sorteio = true where grupo_id = ${grupoId} and usuario_id = ${deId}`;
  }
  await criarAvisos(tx, [{ usuarioId: paraId, grupoId, tipo: 'organizacao_transferida', dados: { grupo: g.nome } }]);
  await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${deId}, 'grupo.transferir', ${grupoId})`;
  return true;
}

/** RN-20: avisa os membros e apaga o grupo (o resto sai em cascata). Devolve o caminho da capa para apagar. */
export async function excluirGrupo(tx: Transacao, grupoId: string, usuarioId: string): Promise<string | null> {
  const [g] = await tx<{ nome: string; capa_caminho: string | null }[]>`select nome, capa_caminho from public.grupos where id = ${grupoId} for update`;
  if (!g) return null;
  const membros = await tx<{ usuario_id: string }[]>`select usuario_id from public.membros where grupo_id = ${grupoId} and usuario_id <> ${usuarioId}`;
  await criarAvisos(tx, membros.map((m) => ({ usuarioId: m.usuario_id, grupoId: null, tipo: 'grupo_excluido' as const, dados: { grupo: g.nome } })));
  await tx`delete from public.grupos where id = ${grupoId}`;
  await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'grupo.excluir', ${grupoId})`;
  return g.capa_caminho;
}

export async function encerrarGrupo(grupoId: string, usuarioId: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    await marcarQuemFaz(tx, usuarioId);
    const r = await tx`
      update public.grupos set status = 'encerrado', encerrado_em = now()
       where id = ${grupoId} and status = 'sorteado' returning id
    `;
    if (r.length) await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'grupo.encerrar', ${grupoId})`;
    return r.length > 0;
  });
}
