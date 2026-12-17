/** Avisos dentro do site (spec 2.8). Gravados na mesma transação do evento. */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';

export type TipoAviso =
  | 'membro_entrou' | 'grupo_cheio' | 'sorteio_feito' | 'sorteio_refeito' | 'sorteio_desfeito'
  | 'mensagem_anonima' | 'removido' | 'organizacao_transferida' | 'grupo_excluido'
  | 'grupo_reaberto' | 'lembrete_lista' | 'lembrete_sortear' | 'lembrete_porta' | 'lembrete_troca'
  | 'mensagem_privada'
  | 'conta_restrita' | 'alerta_administracao' | 'atendimento_respondido'
  | 'kids_ligado' | 'kids_desligado';

export type Aviso = {
  usuarioId: string;
  grupoId: string | null;
  tipo: TipoAviso;
  dados?: Record<string, string | number | null>;
  chaveUnica?: string | null;
};

export async function criarAvisos(tx: Transacao, avisos: Aviso[]): Promise<void> {
  for (const a of avisos) {
    await tx`
      insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
      values (${a.usuarioId}, ${a.grupoId}, ${a.tipo}, ${tx.json(a.dados ?? {})}, ${a.chaveUnica ?? null})
      on conflict (chave_unica) do nothing
    `;
  }
}

export type AvisoLido = {
  id: number;
  grupoId: string | null;
  tipo: TipoAviso;
  dados: Record<string, string | number | null>;
  lido: boolean;
  criadoEm: Date;
};

export async function listarAvisos(usuarioId: string): Promise<AvisoLido[]> {
  const linhas = await sql<{ id: number; grupo_id: string | null; tipo: TipoAviso; dados: Record<string, string | number | null>; lida_em: Date | null; criado_em: Date }[]>`
    select id, grupo_id, tipo, dados, lida_em, criado_em from public.notificacoes
     where usuario_id = ${usuarioId} order by criado_em desc limit 100
  `;
  return linhas.map((l) => ({ id: Number(l.id), grupoId: l.grupo_id, tipo: l.tipo, dados: l.dados, lido: Boolean(l.lida_em), criadoEm: l.criado_em }));
}

export async function contarNaoLidos(usuarioId: string): Promise<number> {
  const [l] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.notificacoes where usuario_id = ${usuarioId} and lida_em is null
  `;
  return l?.n ?? 0;
}

export async function marcarTodosComoLidos(usuarioId: string): Promise<void> {
  await sql`update public.notificacoes set lida_em = now() where usuario_id = ${usuarioId} and lida_em is null`;
}
