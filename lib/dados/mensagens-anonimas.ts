/**
 * Mensagens anônimas (RN-33 a RN-35). As rotas não levam id de conversa nem de
 * pessoa: tudo é resolvido pela sessão. A leitura devolve só texto, data e
 * `minha`. Nunca id, nome, apelido nem confirmação de leitura do outro lado.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';
import { cifrar, decifrar } from '@/lib/servicos/cifra';
import { criarAvisos } from '@/lib/dados/avisos';
import { agendarPushDeMensagem } from '@/lib/push';
import { escolhaDaPessoa } from '@/lib/dados/preferencias-avisos';
import { notificacaoDeMensagemAnonima } from '@/lib/textos-do-push';
import { quemEuTirei, quemMeTirou } from '@/lib/dados/segredo';
import { consumir, DIA } from '@/lib/limite';

export type Lado = 'para-quem-tirei' | 'de-quem-me-tirou';
export type MensagemVista = { id: number; texto: string; criadoEm: Date; minha: boolean };

type Conversa = { sorteioId: number; presenteadoId: string; meuSentido: 'de_quem_tirou' | 'de_quem_recebe' };

async function resolverConversa(grupoId: string, usuarioId: string, lado: Lado): Promise<Conversa | null> {
  if (lado === 'para-quem-tirei') {
    const par = await quemEuTirei(grupoId, usuarioId);
    return par ? { sorteioId: par.sorteioId, presenteadoId: par.presenteadoId, meuSentido: 'de_quem_tirou' } : null;
  }
  const t = await quemMeTirou(grupoId, usuarioId);
  return t ? { sorteioId: t.sorteioId, presenteadoId: usuarioId, meuSentido: 'de_quem_recebe' } : null;
}

function abrir(cifrado: string): string {
  try {
    return decifrar(cifrado, env.CHAVE_CIFRA_MENSAGENS);
  } catch {
    return '(mensagem ilegível)';
  }
}

/** Lê uma conversa. Null se a pessoa não está no sorteio ativo. */
export async function lerConversa(grupoId: string, usuarioId: string, lado: Lado): Promise<MensagemVista[] | null> {
  const c = await resolverConversa(grupoId, usuarioId, lado);
  if (!c) return null;
  const linhas = await sql<{ id: string; sentido: string; texto_cifrado: string; criado_em: Date }[]>`
    select id, sentido, texto_cifrado, criado_em from public.mensagens_anonimas
     where sorteio_id = ${c.sorteioId} and presenteado_id = ${c.presenteadoId}
     order by criado_em, id limit 500
  `;
  return linhas.map((l) => ({ id: Number(l.id), texto: abrir(l.texto_cifrado), criadoEm: l.criado_em, minha: l.sentido === c.meuSentido }));
}

export type DesfechoEnvio = 'ok' | 'sem_sorteio' | 'silenciada' | 'limite' | 'encerrado';

export async function enviarMensagem(grupoId: string, usuarioId: string, lado: Lado, texto: string): Promise<DesfechoEnvio> {
  const [g] = await sql<{ status: string; nome: string }[]>`select status, nome from public.grupos where id = ${grupoId}`;
  if (g?.status === 'encerrado') return 'encerrado';
  if (g?.status !== 'sorteado') return 'sem_sorteio';
  const c = await resolverConversa(grupoId, usuarioId, lado);
  if (!c) return 'sem_sorteio';

  // Destino do aviso: o outro lado da conversa.
  let destinoId: string;
  let silenciada = false;
  if (lado === 'para-quem-tirei') {
    destinoId = c.presenteadoId;
    const [a] = await sql<{ silenciada_em: Date | null }[]>`
      select silenciada_em from public.atribuicoes where sorteio_id = ${c.sorteioId} and quem_tira_id = ${usuarioId}
    `;
    silenciada = Boolean(a?.silenciada_em);
  } else {
    const t = await quemMeTirou(grupoId, usuarioId);
    if (!t) return 'sem_sorteio';
    destinoId = t.tiradorId;
  }
  if (silenciada) return 'silenciada';
  if (!(await consumir(`msg:${c.sorteioId}:${c.presenteadoId}:${c.meuSentido}`, 30, DIA))) return 'limite';

  const cifrado = cifrar(texto, env.CHAVE_CIFRA_MENSAGENS);
  const ladoDoDestino: Lado = lado === 'para-quem-tirei' ? 'de-quem-me-tirou' : 'para-quem-tirei';
  await sql.begin(async (tx) => {
    await tx`
      insert into public.mensagens_anonimas (grupo_id, sorteio_id, presenteado_id, sentido, texto_cifrado)
      values (${grupoId}, ${c.sorteioId}, ${c.presenteadoId}, ${c.meuSentido}, ${cifrado})
    `;
    const [pendente] = await tx`
      select 1 from public.notificacoes
       where usuario_id = ${destinoId} and grupo_id = ${grupoId} and tipo = 'mensagem_anonima'
         and lida_em is null and dados->>'lado' = ${ladoDoDestino}
    `;
    if (!pendente) {
      let apelido: string | null = null;
      if (lado === 'de-quem-me-tirou') {
        // Quem responde é a pessoa tirada; quem tira já sabe o nome dela.
        const [p] = await tx<{ apelido: string | null }[]>`select apelido from public.perfis where id = ${usuarioId}`;
        apelido = p?.apelido ?? null;
      }
      await criarAvisos(tx, [{ usuarioId: destinoId, grupoId, tipo: 'mensagem_anonima', dados: { grupo: g.nome, lado: ladoDoDestino, apelido } }]);
    }
  });
  // No navegador, a cada mensagem, sem nome de ninguém (lib/textos-do-push.ts).
  // Spec 0006, RN-262: "No navegador" desligado para mensagens, nada de notificação.
  if ((await escolhaDaPessoa(destinoId, 'mensagem_anonima')).no_navegador) agendarPushDeMensagem(destinoId, notificacaoDeMensagemAnonima({ grupoId, grupo: g.nome, lado: ladoDoDestino }));
  return 'ok';
}

/** Silencia a conversa "de quem me tirou" (RN-35). */
export async function silenciar(grupoId: string, usuarioId: string): Promise<boolean> {
  const r = await sql`
    update public.atribuicoes a set silenciada_em = coalesce(a.silenciada_em, now())
      from public.sorteios s
     where s.id = a.sorteio_id and s.status = 'ativo' and a.grupo_id = ${grupoId} and a.quem_recebe_id = ${usuarioId}
     returning a.id
  `;
  return r.length > 0;
}

export async function conversaSilenciada(grupoId: string, usuarioId: string): Promise<boolean> {
  const t = await quemMeTirou(grupoId, usuarioId);
  return Boolean(t?.silenciada);
}

/** Texto de uma mensagem que a pessoa RECEBEU, para a denúncia. */
export async function textoDaMensagemParaDenuncia(grupoId: string, mensagemId: number, usuarioId: string): Promise<string | null> {
  const [m] = await sql<{ texto_cifrado: string }[]>`
    select texto_cifrado from public.mensagens_anonimas
     where id = ${mensagemId} and grupo_id = ${grupoId} and presenteado_id = ${usuarioId} and sentido = 'de_quem_tirou'
  `;
  return m ? abrir(m.texto_cifrado) : null;
}

/** Para a exportação: só as mensagens que a pessoa escreveu, decifradas. */
export async function mensagensQueEscrevi(usuarioId: string): Promise<{ grupo: string; texto: string; criadoEm: Date }[]> {
  const linhas = await sql<{ nome: string; texto_cifrado: string; criado_em: Date }[]>`
    select g.nome, m.texto_cifrado, m.criado_em
      from public.mensagens_anonimas m
      join public.grupos g on g.id = m.grupo_id
     where (m.presenteado_id = ${usuarioId} and m.sentido = 'de_quem_recebe')
        or (m.sentido = 'de_quem_tirou' and exists (
              select 1 from public.atribuicoes a where a.sorteio_id = m.sorteio_id
                 and a.quem_recebe_id = m.presenteado_id and a.quem_tira_id = ${usuarioId}))
     order by m.criado_em
  `;
  return linhas.map((l) => ({ grupo: l.nome, texto: abrir(l.texto_cifrado), criadoEm: l.criado_em }));
}

/**
 * Para a caixa de mensagens: a última mensagem da conversa (texto, data e `minha`, nunca
 * autor) e quantas a pessoa recebeu sem ler. Null se ela não está no sorteio ativo.
 */
export async function resumoDaConversa(
  grupoId: string,
  usuarioId: string,
  lado: Lado,
): Promise<{ ultima: { texto: string; criadoEm: Date; minha: boolean } | null; novas: number } | null> {
  const c = await resolverConversa(grupoId, usuarioId, lado);
  if (!c) return null;
  const [[u], [n]] = await Promise.all([
    sql<{ sentido: string; texto_cifrado: string; criado_em: Date }[]>`
      select sentido, texto_cifrado, criado_em from public.mensagens_anonimas
       where sorteio_id = ${c.sorteioId} and presenteado_id = ${c.presenteadoId}
       order by criado_em desc, id desc limit 1
    `,
    sql<{ n: number }[]>`
      select count(*)::int as n from public.mensagens_anonimas
       where sorteio_id = ${c.sorteioId} and presenteado_id = ${c.presenteadoId}
         and sentido <> ${c.meuSentido} and lida_em is null
    `,
  ]);
  return {
    ultima: u ? { texto: abrir(u.texto_cifrado), criadoEm: u.criado_em, minha: u.sentido === c.meuSentido } : null,
    novas: n?.n ?? 0,
  };
}

/**
 * Marca como lidas as mensagens que a pessoa recebeu na conversa, e o aviso delas. A data
 * de leitura fica no servidor, só para a contagem de novas: o outro lado nunca a vê (sem
 * confirmação de leitura, e `lida_em` está fora do grant da API).
 */
export async function marcarConversaComoLida(grupoId: string, usuarioId: string, lado: Lado): Promise<void> {
  const c = await resolverConversa(grupoId, usuarioId, lado);
  if (!c) return;
  await sql`
    update public.mensagens_anonimas set lida_em = now()
     where sorteio_id = ${c.sorteioId} and presenteado_id = ${c.presenteadoId}
       and sentido <> ${c.meuSentido} and lida_em is null
  `;
  await sql`
    update public.notificacoes set lida_em = now()
     where usuario_id = ${usuarioId} and grupo_id = ${grupoId} and tipo = 'mensagem_anonima'
       and dados->>'lado' = ${lado} and lida_em is null
  `;
}

/** Quantas conversas anônimas da pessoa têm mensagem nova, nos grupos dados. */
export async function contarAnonimasComNovas(usuarioId: string, grupoIds: string[]): Promise<number> {
  const lados: Lado[] = ['para-quem-tirei', 'de-quem-me-tirou'];
  const contas = await Promise.all(
    grupoIds.flatMap((g) =>
      lados.map(async (lado) => {
        const c = await resolverConversa(g, usuarioId, lado);
        if (!c) return 0;
        const [n] = await sql`
          select 1 from public.mensagens_anonimas
           where sorteio_id = ${c.sorteioId} and presenteado_id = ${c.presenteadoId}
             and sentido <> ${c.meuSentido} and lida_em is null
           limit 1
        `;
        return n ? 1 : 0;
      }),
    ),
  );
  return contas.reduce<number>((a, b) => a + b, 0);
}
