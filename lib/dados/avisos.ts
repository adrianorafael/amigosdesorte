/** Avisos dentro do site (spec 2.8). Gravados na mesma transação do evento. */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { agendarPushDosAvisos } from '@/lib/push';
import { TIPOS_DE_AVISO } from '@/lib/textos-do-push';

export type TipoAviso =
  | 'membro_entrou' | 'grupo_cheio' | 'sorteio_feito' | 'sorteio_refeito' | 'sorteio_desfeito'
  | 'mensagem_anonima' | 'removido' | 'organizacao_transferida' | 'grupo_excluido'
  | 'grupo_reaberto' | 'lembrete_lista' | 'lembrete_sortear' | 'lembrete_porta' | 'lembrete_troca'
  | 'mensagem_privada'
  | 'conta_restrita' | 'alerta_administracao' | 'atendimento_respondido'
  | 'kids_ligado' | 'kids_desligado'
  | 'todos_entraram';

export type Aviso = {
  usuarioId: string;
  grupoId: string | null;
  tipo: TipoAviso;
  dados?: Record<string, string | number | null>;
  chaveUnica?: string | null;
};

/**
 * Grava os avisos na transação do evento e agenda a notificação no navegador para depois
 * da resposta (lib/push.ts). Os avisos de mensagem ficam de fora: a notificação da
 * mensagem sai a cada mensagem, pelo envio dela.
 */
export async function criarAvisos(tx: Transacao, avisos: Aviso[]): Promise<void> {
  const novos: number[] = [];
  for (const a of avisos) {
    const [linha] = await tx<{ id: string }[]>`
      insert into public.notificacoes (usuario_id, grupo_id, tipo, dados, chave_unica)
      values (${a.usuarioId}, ${a.grupoId}, ${a.tipo}, ${tx.json(a.dados ?? {})}, ${a.chaveUnica ?? null})
      on conflict (chave_unica) do nothing
      returning id
    `;
    if (linha && a.tipo !== 'mensagem_anonima' && a.tipo !== 'mensagem_privada') novos.push(Number(linha.id));
  }
  agendarPushDosAvisos(novos);
}

export type AvisoLido = {
  id: number;
  grupoId: string | null;
  tipo: TipoAviso;
  dados: Record<string, string | number | null>;
  lido: boolean;
  criadoEm: Date;
};

/**
 * Só os tipos que esta versão sabe escrever: depois de um rollback, um aviso de tipo mais
 * novo fica guardado e volta a aparecer quando o código que o conhece voltar.
 */
export async function listarAvisos(usuarioId: string): Promise<AvisoLido[]> {
  const linhas = await sql<{ id: number; grupo_id: string | null; tipo: TipoAviso; dados: Record<string, string | number | null>; lida_em: Date | null; criado_em: Date }[]>`
    select id, grupo_id, tipo, dados, lida_em, criado_em from public.notificacoes
     where usuario_id = ${usuarioId} and tipo in ${sql(TIPOS_DE_AVISO)}
     order by criado_em desc limit 100
  `;
  return linhas.map((l) => ({ id: Number(l.id), grupoId: l.grupo_id, tipo: l.tipo, dados: l.dados, lido: Boolean(l.lida_em), criadoEm: l.criado_em }));
}

export async function contarNaoLidos(usuarioId: string): Promise<number> {
  const [l] = await sql<{ n: number }[]>`
    select count(*)::int as n from public.notificacoes
     where usuario_id = ${usuarioId} and lida_em is null and tipo in ${sql(TIPOS_DE_AVISO)}
  `;
  return l?.n ?? 0;
}

export async function marcarTodosComoLidos(usuarioId: string): Promise<void> {
  await sql`update public.notificacoes set lida_em = now() where usuario_id = ${usuarioId} and lida_em is null`;
}
