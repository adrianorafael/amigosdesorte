/** Avisos dentro do site (spec 2.8). Gravados na mesma transação do evento. */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { agendarPushDosAvisos } from '@/lib/push';

export type TipoAviso =
  | 'membro_entrou' | 'grupo_cheio' | 'sorteio_feito' | 'sorteio_refeito' | 'sorteio_desfeito'
  | 'mensagem_anonima' | 'removido' | 'organizacao_transferida' | 'grupo_excluido'
  | 'grupo_reaberto' | 'lembrete_lista' | 'lembrete_sortear' | 'lembrete_porta' | 'lembrete_troca'
  | 'mensagem_privada'
  | 'conta_restrita' | 'alerta_administracao' | 'atendimento_respondido'
  | 'kids_ligado' | 'kids_desligado'
  | 'kids_convite_responsavel' | 'kids_convite_aceito' | 'kids_convite_recusado'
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
  /**
   * Amigos Kids (RN-69): o aviso guarda só o `crianca_id`; o nome é lido na hora de mostrar,
   * se a criança ainda existe e a pessoa ainda é do grupo dela. Senão, null.
   */
  crianca?: string | null;
  /** Convite para dividir o cuidado ainda sem resposta (RN-54): o aviso mostra Aceitar e Recusar. */
  convitePendente?: boolean;
};

export async function listarAvisos(usuarioId: string): Promise<AvisoLido[]> {
  const linhas = await sql<{
    id: number; grupo_id: string | null; tipo: TipoAviso; dados: Record<string, string | number | null>;
    lida_em: Date | null; criado_em: Date; crianca: string | null; convite_pendente: boolean | null;
  }[]>`
    select n.id, n.grupo_id, n.tipo, n.dados, n.lida_em, n.criado_em, k.nome as crianca, k.pendente as convite_pendente
      from public.notificacoes n
      left join lateral (
        select c.nome,
               exists (select 1 from public.kids_responsaveis r
                        where r.crianca_id = c.id and r.usuario_id = n.usuario_id and r.aceito_em is null) as pendente
          from public.kids_criancas c
          join public.membros m on m.grupo_id = c.grupo_id and m.usuario_id = n.usuario_id
         where n.tipo like 'kids\\_%'
           and c.id = case when n.dados->>'crianca_id' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                           then (n.dados->>'crianca_id')::uuid end
      ) k on true
     where n.usuario_id = ${usuarioId} order by n.criado_em desc limit 100
  `;
  return linhas.map((l) => ({
    id: Number(l.id), grupoId: l.grupo_id, tipo: l.tipo, dados: l.dados, lido: Boolean(l.lida_em), criadoEm: l.criado_em,
    crianca: l.crianca, convitePendente: Boolean(l.convite_pendente),
  }));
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
