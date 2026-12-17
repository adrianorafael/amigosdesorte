/** Avisos dentro do site (spec 2.8). Gravados na mesma transação do evento. */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { agendarPushDosAvisos, agendarPushSemAviso } from '@/lib/push';
import { lerEscolhasDe } from '@/lib/dados/preferencias-avisos';
import { escolhaDoTipo } from '@/lib/preferencias-de-avisos';
import { TIPOS_DE_AVISO } from '@/lib/textos-do-push';
import { semAutor } from '@/lib/textos-dos-avisos';

export type TipoAviso =
  | 'membro_entrou' | 'grupo_cheio' | 'sorteio_feito' | 'sorteio_refeito' | 'sorteio_desfeito'
  | 'mensagem_anonima' | 'removido' | 'organizacao_transferida' | 'grupo_excluido'
  | 'grupo_reaberto' | 'lembrete_lista' | 'lembrete_sortear' | 'lembrete_porta' | 'lembrete_troca'
  | 'mensagem_privada'
  | 'conta_restrita' | 'conta_bloqueada' | 'conta_desbloqueada' | 'conta_reativada'
  | 'alerta_administracao' | 'atendimento_respondido'
  | 'kids_ligado' | 'kids_desligado'
  | 'kids_sorteio_feito' | 'kids_sorteio_refeito' | 'kids_sorteio_desfeito' | 'kids_crianca_removida'
  | 'todos_entraram'
  | 'mural_post' | 'mural_mencao' | 'mural_comentario' | 'mural_curtida' | 'mural_fixado'
  | 'kids_convite_responsavel' | 'kids_convite_aceito' | 'kids_convite_recusado'
  | 'grupo_bloqueado' | 'grupo_desbloqueado' | 'grupo_suspenso' | 'grupo_reativado';

export type Aviso = {
  usuarioId: string;
  grupoId: string | null;
  tipo: TipoAviso;
  dados?: Record<string, string | number | null>;
  chaveUnica?: string | null;
};

/**
 * Grava os avisos na transação do evento, numa inserção só, e agenda a notificação no
 * navegador para depois da resposta (lib/push.ts).
 *
 * Respeita a escolha de cada pessoa (spec 0006, RN-262): "No site" desligado não grava o
 * aviso; "No navegador" desligado grava, mas não manda notificação. Sem escolha gravada,
 * vale o padrão de lib/preferencias-de-avisos.ts. Os avisos sempre ligados ignoram a escolha.
 * Os avisos de mensagem ficam fora do push daqui: a notificação da mensagem sai a cada
 * mensagem, pelo envio dela, que confere a mesma escolha (`escolhaDaPessoa`).
 */
export async function criarAvisos(tx: Transacao, avisos: Aviso[]): Promise<void> {
  if (!avisos.length) return;
  const escolhas = await lerEscolhasDe(tx, avisos.map((a) => a.usuarioId));
  const gravar: Aviso[] = [];
  const pushSemAviso: Aviso[] = [];
  const querPush = new Set<string>();
  for (const a of avisos) {
    const e = escolhaDoTipo(a.tipo, escolhas.get(a.usuarioId) ?? {});
    const deMensagem = a.tipo === 'mensagem_anonima' || a.tipo === 'mensagem_privada';
    if (e.no_site) gravar.push(a);
    else if (e.no_navegador && !deMensagem) pushSemAviso.push(a);
    if (e.no_site && e.no_navegador && !deMensagem) querPush.add(`${a.usuarioId}|${a.tipo}`);
  }
  if (gravar.length) {
    const linhas = gravar.map((a) => ({
      usuario_id: a.usuarioId,
      grupo_id: a.grupoId,
      tipo: a.tipo,
      // Objeto: o driver manda como json, e a coluna guarda um objeto (não um texto).
      dados: a.dados ?? {},
      chave_unica: a.chaveUnica ?? null,
    }));
    const novos = await tx<{ id: string; usuario_id: string; tipo: TipoAviso }[]>`
      insert into public.notificacoes ${tx(linhas)}
      on conflict (chave_unica) do nothing
      returning id, usuario_id, tipo
    `;
    agendarPushDosAvisos(novos.filter((n) => querPush.has(`${n.usuario_id}|${n.tipo}`)).map((n) => Number(n.id)));
  }
  // "No site" desligado e "No navegador" ligado: sem aviso no sino, só a notificação.
  if (pushSemAviso.length) {
    agendarPushSemAviso(pushSemAviso.map((a) => ({ usuarioId: a.usuarioId, tipo: a.tipo, grupoId: a.grupoId, dados: a.dados ?? {}, chaveUnica: a.chaveUnica ?? null })));
  }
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

const UUID = '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';

/** Avisos com o apelido de quem fez a ação no grupo. */
const TIPOS_COM_AUTOR = [
  'membro_entrou', 'mensagem_privada', 'mural_post', 'mural_mencao', 'mural_comentario', 'mural_curtida',
  'kids_convite_responsavel', 'kids_convite_aceito', 'kids_convite_recusado',
] as const satisfies readonly TipoAviso[];

/**
 * Só os tipos que esta versão sabe escrever: depois de um rollback, um aviso de tipo mais
 * novo fica guardado e volta a aparecer quando o código que o conhece voltar.
 */
export async function listarAvisos(usuarioId: string): Promise<AvisoLido[]> {
  const linhas = await sql<{
    id: number; grupo_id: string | null; tipo: TipoAviso; dados: Record<string, string | number | null>;
    lida_em: Date | null; criado_em: Date; crianca: string | null; convite_pendente: boolean | null; autor_desconhecido: boolean | null;
  }[]>`
    select n.id, n.grupo_id, n.tipo, n.dados, n.lida_em, n.criado_em, k.nome as crianca, k.pendente as convite_pendente,
           (q.autor is not null and not exists (
              select 1 from public.membros qm
               where qm.grupo_id = n.grupo_id and qm.usuario_id = q.autor and qm.entrou_em <= n.criado_em)) as autor_desconhecido
      from public.notificacoes n
      -- Quem fez a ação do aviso: o campo "de" dos dados; nos avisos do mural gravados antes dele,
      -- sai da chave única (curtida) ou do post e do comentário que a chave aponta.
      left join lateral (
        select coalesce(
          case when n.dados->>'de' ~ ${UUID} then (n.dados->>'de')::uuid end,
          case when n.tipo = 'mural_curtida' and split_part(n.chave_unica, ':', 3) ~ ${UUID}
               then split_part(n.chave_unica, ':', 3)::uuid end,
          (select c.autor_id from public.mural_comentarios c
            where c.id = case when n.chave_unica ~ '^mural-(comentario|mencao-comentario):[0-9]{1,18}(:|$)'
                              then split_part(n.chave_unica, ':', 2)::bigint end),
          (select r.autor_id from public.mural_recados r
            where r.id = case when n.chave_unica ~ '^mural:[0-9]{1,18}:'
                              then split_part(n.chave_unica, ':', 2)::bigint end)
        ) as autor
         where n.grupo_id is not null and n.tipo in ${sql(TIPOS_COM_AUTOR)}
      ) q on true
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
     where n.usuario_id = ${usuarioId} and n.tipo in ${sql(TIPOS_DE_AVISO)}
     order by n.criado_em desc limit 100
  `;
  return linhas.map((l) => ({
    id: Number(l.id), grupoId: l.grupo_id, tipo: l.tipo, dados: l.autor_desconhecido ? semAutor(l.dados) : l.dados,
    lido: Boolean(l.lida_em), criadoEm: l.criado_em, crianca: l.crianca, convitePendente: Boolean(l.convite_pendente),
  }));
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
