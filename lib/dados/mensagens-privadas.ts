/**
 * Mensagens privadas com nome entre pessoas do mesmo grupo (spec 0001, adendo 1, RN-41 a
 * RN-45). Quem escreve vem sempre da sessão; a outra pessoa é conferida aqui como membro do
 * mesmo grupo. Nada deste canal toca em sorteio ou atribuição (regra 2): a tabela não tem
 * coluna disso e nenhuma consulta daqui lê `atribuicoes`. Nunca registre o texto em log.
 *
 * Quem sai ou é removido do grupo some das conversas daquele grupo, para os dois lados: só
 * aparecem conversas em que os dois são membros, e só as mensagens trocadas depois que os
 * dois entraram pela última vez (spec 0001, RN-17a). Nada é apagado: quem é removido e volta
 * começa a conversa do zero, e o que foi dito antes fica guardado, sem aparecer.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';
import { cifrar, decifrar } from '@/lib/servicos/cifra';
import { criarAvisos } from '@/lib/dados/avisos';
import { agendarPushDeMensagem } from '@/lib/push';
import { escolhaDaPessoa } from '@/lib/dados/preferencias-avisos';
import { notificacaoDeMensagemPrivada } from '@/lib/textos-do-push';
import { consumir, HORA } from '@/lib/limite';
import { USUARIO_DESCONHECIDO } from '@/lib/texto-do-mural';

/** Mensagens com nome por hora por pessoa, somando todas as conversas (RN-45). */
export const LIMITE_POR_HORA = 30;

export type Contato = { usuarioId: string; apelido: string; nomeCompleto: string | null; avatar: string | null; novas: number };
export type MensagemPrivada = { id: number; texto: string; criadoEm: Date; minha: boolean };

function abrir(cifrado: string): string {
  try {
    return decifrar(cifrado, env.CHAVE_CIFRA_MENSAGENS);
  } catch {
    return '(mensagem ilegível)';
  }
}

/**
 * A outra pessoa da conversa, se ela é do mesmo grupo e não é quem está logado.
 *
 * @returns null em qualquer outro caso (a página responde 404).
 */
export async function outraPessoaDoGrupo(
  grupoId: string, usuarioId: string, outroId: string,
): Promise<{ usuarioId: string; apelido: string; nomeCompleto: string | null; avatar: string | null } | null> {
  if (outroId === usuarioId) return null;
  const [l] = await sql<{ usuario_id: string; apelido: string | null; nome_completo: string | null; avatar: string | null }[]>`
    select m.usuario_id, p.apelido, p.nome_completo, p.avatar
      from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId} and m.usuario_id = ${outroId}
       and exists (select 1 from public.membros eu where eu.grupo_id = ${grupoId} and eu.usuario_id = ${usuarioId})
  `;
  return l ? { usuarioId: l.usuario_id, apelido: l.apelido ?? 'Sem nome', nomeCompleto: l.nome_completo, avatar: l.avatar } : null;
}

/**
 * As outras pessoas do grupo, com o número de mensagens novas de cada uma. A ordem é a
 * mesma para todo mundo (apelido, depois a entrada no grupo), para não dar pista de nada.
 */
export async function listarContatos(grupoId: string, usuarioId: string): Promise<Contato[]> {
  const linhas = await sql<{ usuario_id: string; apelido: string | null; nome_completo: string | null; avatar: string | null; novas: number }[]>`
    select m.usuario_id, p.apelido, p.nome_completo, p.avatar,
           (select count(*)::int from public.mensagens_privadas x
             where x.grupo_id = m.grupo_id and x.remetente_id = m.usuario_id
               and x.destinatario_id = ${usuarioId} and x.lida_em is null
               and x.criado_em >= greatest(m.entrou_em, (select eu.entrou_em from public.membros eu
                                                          where eu.grupo_id = m.grupo_id and eu.usuario_id = ${usuarioId}))) as novas
      from public.membros m join public.perfis p on p.id = m.usuario_id
     where m.grupo_id = ${grupoId} and m.usuario_id <> ${usuarioId}
     order by lower(p.apelido), m.entrou_em, m.usuario_id
  `;
  return linhas.map((l) => ({ usuarioId: l.usuario_id, apelido: l.apelido ?? 'Sem nome', nomeCompleto: l.nome_completo, avatar: l.avatar, novas: l.novas }));
}

/**
 * Lê a conversa com a outra pessoa e marca como lidas as mensagens recebidas e o aviso
 * delas. Confira antes, com `outraPessoaDoGrupo`, que a outra pessoa é do grupo.
 */
export async function lerConversaPrivada(grupoId: string, usuarioId: string, outroId: string): Promise<MensagemPrivada[]> {
  const linhas = await sql<{ id: string; remetente_id: string; texto_cifrado: string; criado_em: Date }[]>`
    select id, remetente_id, texto_cifrado, criado_em from public.mensagens_privadas
     where grupo_id = ${grupoId}
       and ((remetente_id = ${usuarioId} and destinatario_id = ${outroId})
         or (remetente_id = ${outroId} and destinatario_id = ${usuarioId}))
       and criado_em >= (select max(m.entrou_em) from public.membros m
                          where m.grupo_id = ${grupoId} and m.usuario_id in (${usuarioId}, ${outroId}))
     order by criado_em, id limit 500
  `;
  await sql`
    update public.mensagens_privadas set lida_em = now()
     where grupo_id = ${grupoId} and remetente_id = ${outroId} and destinatario_id = ${usuarioId} and lida_em is null
  `;
  await sql`
    update public.notificacoes set lida_em = now()
     where usuario_id = ${usuarioId} and grupo_id = ${grupoId} and tipo = 'mensagem_privada'
       and dados->>'de' = ${outroId} and lida_em is null
  `;
  return linhas.map((l) => ({ id: Number(l.id), texto: abrir(l.texto_cifrado), criadoEm: l.criado_em, minha: l.remetente_id === usuarioId }));
}

export type DesfechoPrivada = 'ok' | 'encerrado' | 'invalido' | 'eu_bloqueei' | 'recusada' | 'limite';

/**
 * Envia uma mensagem com nome. Bloqueio da outra pessoa devolve `recusada`, a mesma
 * resposta de qualquer recusa sem motivo a mostrar (RN-43): quem foi bloqueado não descobre.
 */
export async function enviarMensagemPrivada(grupoId: string, usuarioId: string, outroId: string, texto: string): Promise<DesfechoPrivada> {
  const [g] = await sql<{ status: string; nome: string }[]>`select status, nome from public.grupos where id = ${grupoId}`;
  if (!g) return 'invalido';
  if (g.status === 'encerrado') return 'encerrado';
  if (!(await outraPessoaDoGrupo(grupoId, usuarioId, outroId))) return 'invalido';
  const bloqueios = await sql<{ quem_bloqueou: string }[]>`
    select quem_bloqueou from public.bloqueios_mensagens
     where grupo_id = ${grupoId}
       and ((quem_bloqueou = ${usuarioId} and bloqueado = ${outroId}) or (quem_bloqueou = ${outroId} and bloqueado = ${usuarioId}))
  `;
  if (bloqueios.some((b) => b.quem_bloqueou === usuarioId)) return 'eu_bloqueei';
  if (bloqueios.length > 0) return 'recusada';
  if (!(await consumir(`msg-privada:${usuarioId}`, LIMITE_POR_HORA, HORA))) return 'limite';

  const cifrado = cifrar(texto, env.CHAVE_CIFRA_MENSAGENS);
  let apelido: string | null = null;
  try {
    await sql.begin(async (tx) => {
      await tx`
        insert into public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, texto_cifrado)
        values (${grupoId}, ${usuarioId}, ${outroId}, ${cifrado})
      `;
      // Um aviso não lido por remetente e grupo: as próximas mensagens não empilham avisos.
      const [pendente] = await tx`
        select 1 from public.notificacoes
         where usuario_id = ${outroId} and grupo_id = ${grupoId} and tipo = 'mensagem_privada'
           and lida_em is null and dados->>'de' = ${usuarioId}
      `;
      const [p] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${usuarioId}`;
      apelido = p?.apelido ?? null;
      if (!pendente) {
        await criarAvisos(tx, [{ usuarioId: outroId, grupoId, tipo: 'mensagem_privada', dados: { grupo: g.nome, apelido, de: usuarioId } }]);
      }
    });
  } catch (e) {
    // O gatilho do banco recusou (bloqueio ou alguém saiu do grupo no meio do caminho).
    if (e instanceof Error && /mensagem_privada_(bloqueada|fora_do_grupo)/.test(e.message)) return 'recusada';
    throw e;
  }
  // No navegador, a cada mensagem: o apelido de quem escreveu e o grupo, nunca o texto.
  // Spec 0006, RN-262: "No navegador" desligado para mensagens, nada de notificação.
  if ((await escolhaDaPessoa(outroId, 'mensagem_privada')).no_navegador) agendarPushDeMensagem(outroId, notificacaoDeMensagemPrivada({ grupoId, grupo: g.nome, apelido }));
  return 'ok';
}

/** Quem está logado bloqueou a outra pessoa neste grupo? */
export async function euBloqueei(grupoId: string, usuarioId: string, outroId: string): Promise<boolean> {
  const [b] = await sql`
    select 1 from public.bloqueios_mensagens where grupo_id = ${grupoId} and quem_bloqueou = ${usuarioId} and bloqueado = ${outroId}
  `;
  return Boolean(b);
}

/** Bloqueia a outra pessoa nas mensagens com nome deste grupo (RN-43). Idempotente. */
export async function bloquear(grupoId: string, usuarioId: string, outroId: string): Promise<boolean> {
  if (!(await outraPessoaDoGrupo(grupoId, usuarioId, outroId))) return false;
  await sql`
    insert into public.bloqueios_mensagens (grupo_id, quem_bloqueou, bloqueado)
    values (${grupoId}, ${usuarioId}, ${outroId}) on conflict do nothing
  `;
  return true;
}

/** Desfaz o bloqueio que a própria pessoa fez. */
export async function desbloquear(grupoId: string, usuarioId: string, outroId: string): Promise<void> {
  await sql`delete from public.bloqueios_mensagens where grupo_id = ${grupoId} and quem_bloqueou = ${usuarioId} and bloqueado = ${outroId}`;
}

/** Texto de uma mensagem com nome que a pessoa RECEBEU no grupo, para a denúncia (RN-44). */
export async function textoDaMensagemPrivadaParaDenuncia(grupoId: string, mensagemId: number, usuarioId: string): Promise<string | null> {
  const [m] = await sql<{ texto_cifrado: string }[]>`
    select x.texto_cifrado from public.mensagens_privadas x
     where x.id = ${mensagemId} and x.grupo_id = ${grupoId} and x.destinatario_id = ${usuarioId}
       and exists (select 1 from public.membros m where m.grupo_id = x.grupo_id and m.usuario_id = ${usuarioId})
  `;
  return m ? abrir(m.texto_cifrado) : null;
}

/** Mensagens com nome não lidas da pessoa, por grupo em que ela ainda está. */
export async function contarPrivadasNaoLidasPorGrupo(usuarioId: string): Promise<Map<string, number>> {
  const linhas = await sql<{ grupo_id: string; n: number }[]>`
    select x.grupo_id, count(*)::int as n from public.mensagens_privadas x
     where x.destinatario_id = ${usuarioId} and x.lida_em is null
       and exists (select 1 from public.membros m
                    join public.membros o on o.grupo_id = m.grupo_id and o.usuario_id = x.remetente_id
                   where m.grupo_id = x.grupo_id and m.usuario_id = ${usuarioId}
                     and x.criado_em >= greatest(m.entrou_em, o.entrou_em))
     group by x.grupo_id
  `;
  return new Map(linhas.map((l) => [l.grupo_id, l.n]));
}

/**
 * Para a exportação (RN-39): as mensagens com nome que a pessoa escreveu, decifradas. Quem
 * recebeu e não é mais do grupo (ou voltou depois da mensagem) sai como "Usuário desconhecido".
 */
export async function mensagensPrivadasQueEscrevi(usuarioId: string): Promise<{ grupo: string; para: string | null; texto: string; criadoEm: Date }[]> {
  const linhas = await sql<{ nome: string; apelido: string | null; texto_cifrado: string; criado_em: Date }[]>`
    select g.nome,
           case when exists (select 1 from public.membros m
                              where m.grupo_id = x.grupo_id and m.usuario_id = x.destinatario_id and m.entrou_em <= x.criado_em)
                then p.apelido else ${USUARIO_DESCONHECIDO}::text end as apelido,
           x.texto_cifrado, x.criado_em
      from public.mensagens_privadas x
      join public.grupos g on g.id = x.grupo_id
      join public.perfis p on p.id = x.destinatario_id
     where x.remetente_id = ${usuarioId}
     order by x.criado_em
  `;
  return linhas.map((l) => ({ grupo: l.nome, para: l.apelido, texto: abrir(l.texto_cifrado), criadoEm: l.criado_em }));
}

export type UltimaPrivada = {
  grupoId: string;
  grupoNome: string;
  outroId: string;
  apelido: string;
  nomeCompleto: string | null;
  avatar: string | null;
  texto: string;
  criadoEm: Date;
  minha: boolean;
  novas: number;
};

/**
 * Para a caixa de mensagens: a última mensagem com nome de cada conversa da pessoa, em todos
 * os grupos, com as novas que ela recebeu. Só conversas em que os dois ainda são do grupo,
 * como a página da conversa (que daria 404 nas outras).
 */
export async function ultimasConversasPrivadas(usuarioId: string): Promise<UltimaPrivada[]> {
  const linhas = await sql<{
    grupo_id: string; grupo_nome: string; outro: string; apelido: string | null; nome_completo: string | null; avatar: string | null;
    texto_cifrado: string; criado_em: Date; minha: boolean; novas: number;
  }[]>`
    with todas as (
      select x.id, x.grupo_id, x.texto_cifrado, x.criado_em, x.destinatario_id, x.lida_em, (x.remetente_id = ${usuarioId}) as minha,
             case when x.remetente_id = ${usuarioId} then x.destinatario_id else x.remetente_id end as outro
        from public.mensagens_privadas x
       where x.remetente_id = ${usuarioId} or x.destinatario_id = ${usuarioId}
    ), minhas as (
      -- Os dois no grupo, e só o que foi trocado depois que os dois entraram pela última vez.
      select t.* from todas t
        join public.membros eu on eu.grupo_id = t.grupo_id and eu.usuario_id = ${usuarioId}
        join public.membros o on o.grupo_id = t.grupo_id and o.usuario_id = t.outro
       where t.criado_em >= greatest(eu.entrou_em, o.entrou_em)
    ), ultimas as (
      select distinct on (grupo_id, outro) grupo_id, outro, texto_cifrado, criado_em, minha
        from minhas
       order by grupo_id, outro, criado_em desc, id desc
    )
    select u.grupo_id, g.nome as grupo_nome, u.outro, p.apelido, p.nome_completo, p.avatar, u.texto_cifrado, u.criado_em, u.minha,
           (select count(*)::int from minhas n
             where n.grupo_id = u.grupo_id and n.outro = u.outro and not n.minha and n.lida_em is null) as novas
      from ultimas u
      join public.grupos g on g.id = u.grupo_id and g.bloqueado_em is null
      join public.perfis p on p.id = u.outro
  `;
  return linhas.map((l) => ({
    grupoId: l.grupo_id,
    grupoNome: l.grupo_nome,
    outroId: l.outro,
    apelido: l.apelido ?? 'Sem nome',
    nomeCompleto: l.nome_completo,
    avatar: l.avatar,
    texto: abrir(l.texto_cifrado),
    criadoEm: l.criado_em,
    minha: l.minha,
    novas: l.novas,
  }));
}

/** Quantas conversas com nome têm mensagem nova para a pessoa (a bolinha do chat). */
export async function contarConversasPrivadasComNovas(usuarioId: string): Promise<number> {
  const [l] = await sql<{ n: number }[]>`
    select count(*)::int as n from (
      select distinct x.grupo_id, x.remetente_id from public.mensagens_privadas x
        join public.membros eu on eu.grupo_id = x.grupo_id and eu.usuario_id = ${usuarioId}
        join public.membros o on o.grupo_id = x.grupo_id and o.usuario_id = x.remetente_id
       where x.destinatario_id = ${usuarioId} and x.lida_em is null
         and x.criado_em >= greatest(eu.entrou_em, o.entrou_em)
    ) t
  `;
  return l?.n ?? 0;
}
