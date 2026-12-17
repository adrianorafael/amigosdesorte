/**
 * Avisos no navegador (Web Push): envio. Sem as chaves VAPID no ambiente, tudo aqui vira
 * nada, sem erro, e a interface não oferece o recurso.
 *
 * O envio sai depois da resposta (`after` de next/server): a ação de quem escreveu não
 * espera o serviço de push. É de melhor esforço: o aviso dentro do site continua sendo o
 * registro que vale. O texto vem de lib/textos-do-push.ts, que nunca põe nome de par,
 * autor de mensagem anônima nem texto de mensagem.
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { after } from 'next/server';
import { cookies } from 'next/headers';
import { sendNotification, WebPushError, type VapidDetails } from 'web-push';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';
import { consumir, DIA, HORA } from '@/lib/limite';
import type { TipoAviso } from '@/lib/dados/avisos';
import { apagarInscricaoVencida, inscricoesParaEnvio, marcarUso, removerInscricaoPorId } from '@/lib/dados/inscricoes-push';
import { COOKIE_MOMENTO_DO_CONVITE, enderecoDePushAceito, notificacaoDoAviso, type NotificacaoPush } from '@/lib/textos-do-push';

/** Notificações por pessoa por hora, somando todos os aparelhos dela. */
const LIMITE_POR_HORA = 30;
/** Quanto tempo o serviço de push guarda a notificação de um aparelho desligado. */
const VALIDADE_SEGUNDOS = 24 * HORA;

/** Cookie (só do servidor) com o id da inscrição deste aparelho, para apagar na saída. */
const COOKIE_INSCRICAO = 'inscricao_push';

function vapid(): VapidDetails | null {
  const publica = env.VAPID_PUBLIC_KEY ?? env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!publica || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return null;
  return { subject: env.VAPID_SUBJECT, publicKey: publica, privateKey: env.VAPID_PRIVATE_KEY };
}

/** A chave pública para o navegador se inscrever, ou null com o recurso desligado. */
export function chavePublicaDoPush(): string | null {
  return vapid()?.publicKey ?? null;
}

/** Agenda para depois da resposta. Fora de uma requisição (script, teste), não envia. */
function depoisDaResposta(tarefa: () => Promise<void>): void {
  try {
    after(async () => {
      try {
        await tarefa();
      } catch (e) {
        console.warn('[push] envio falhou:', e instanceof Error ? e.message : 'erro desconhecido');
      }
    });
  } catch {
    // after() só existe dentro de uma requisição.
  }
}

/** Etiqueta curta para o cabeçalho Topic: o serviço de push troca a pendente pela nova. */
function topico(tag: string): string {
  return createHash('sha256').update(tag).digest('base64url').slice(0, 32);
}

/** Envia para todos os aparelhos da pessoa, dentro do limite por hora. */
async function enviarParaPessoa(usuarioId: string, n: NotificacaoPush, detalhes: VapidDetails): Promise<void> {
  const inscricoes = await inscricoesParaEnvio(usuarioId);
  if (!inscricoes.length) return;
  if (!(await consumir(`push:${usuarioId}`, LIMITE_POR_HORA, HORA))) return;
  const conteudo = JSON.stringify(n);
  await Promise.all(inscricoes.map(async (i) => {
    if (!enderecoDePushAceito(i.endpoint)) {
      await apagarInscricaoVencida(i.id);
      return;
    }
    try {
      await sendNotification({ endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } }, conteudo, {
        vapidDetails: detalhes,
        TTL: VALIDADE_SEGUNDOS,
        urgency: 'normal',
        topic: topico(n.tag),
        timeout: 10_000,
      });
      await marcarUso(i.id);
    } catch (e) {
      if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) {
        await apagarInscricaoVencida(i.id);
        return;
      }
      // Sem endereço no log: ele identifica o aparelho.
      console.warn('[push] o serviço de push recusou:', e instanceof WebPushError ? e.statusCode : 'sem resposta');
    }
  }));
}

/**
 * Notificação dos avisos recém-gravados. Relê os avisos pelo id depois da resposta: se a
 * transação que os gravou foi desfeita, eles não existem e nada sai.
 */
export function agendarPushDosAvisos(ids: number[]): void {
  const detalhes = vapid();
  if (!detalhes || !ids.length) return;
  depoisDaResposta(async () => {
    const avisos = await sql<{ usuario_id: string; grupo_id: string | null; tipo: TipoAviso; dados: Record<string, string | number | null> }[]>`
      select usuario_id, grupo_id, tipo, dados from public.notificacoes where id in ${sql(ids)}
    `;
    // Um envio por pessoa e etiqueta: avisos do mesmo grupo não empilham.
    const porPessoa = new Map<string, NotificacaoPush>();
    for (const a of avisos) {
      const n = notificacaoDoAviso({ tipo: a.tipo, grupoId: a.grupo_id, dados: a.dados ?? {} });
      if (n) porPessoa.set(`${a.usuario_id}|${n.tag}`, n);
    }
    for (const [chave, n] of porPessoa) {
      await enviarParaPessoa(chave.slice(0, chave.indexOf('|')), n, detalhes);
    }
  });
}

/**
 * Notificação de um aviso que não foi gravado porque a pessoa desligou "No site" e deixou
 * "No navegador" (spec 0006, RN-262). Sem o registro, a chave única do aviso vira um limite
 * de um envio por 30 dias, para curtir, descurtir e curtir de novo não avisar duas vezes.
 */
export function agendarPushSemAviso(avisos: { usuarioId: string; tipo: TipoAviso; grupoId: string | null; dados: Record<string, string | number | null>; chaveUnica?: string | null }[]): void {
  const detalhes = vapid();
  if (!detalhes || !avisos.length) return;
  depoisDaResposta(async () => {
    const porPessoa = new Map<string, NotificacaoPush>();
    for (const a of avisos) {
      if (a.chaveUnica && !(await consumir(`push-aviso:${a.chaveUnica}`, 1, 30 * DIA))) continue;
      const n = notificacaoDoAviso({ tipo: a.tipo, grupoId: a.grupoId, dados: a.dados });
      if (n) porPessoa.set(`${a.usuarioId}|${n.tag}`, n);
    }
    for (const [chave, n] of porPessoa) {
      await enviarParaPessoa(chave.slice(0, chave.indexOf('|')), n, detalhes);
    }
  });
}

/** Notificação de mensagem nova (anônima ou com nome) para quem recebe. */
export function agendarPushDeMensagem(usuarioId: string, n: NotificacaoPush): void {
  const detalhes = vapid();
  if (!detalhes) return;
  depoisDaResposta(() => enviarParaPessoa(usuarioId, n, detalhes));
}

/** Guarda, num cookie só do servidor, qual inscrição é deste aparelho. */
export async function lembrarInscricaoDesteAparelho(id: number): Promise<void> {
  (await cookies()).set(COOKIE_INSCRICAO, String(id), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 400 * 24 * HORA,
  });
}

/** Na saída da conta: o aparelho para de receber os avisos desta pessoa. */
export async function esquecerInscricaoDesteAparelho(usuarioId: string): Promise<void> {
  const jar = await cookies();
  const id = Number(jar.get(COOKIE_INSCRICAO)?.value);
  if (Number.isSafeInteger(id) && id > 0) await removerInscricaoPorId(usuarioId, id);
  jar.delete(COOKIE_INSCRICAO);
}

/** Marca o momento do convite (a pessoa acabou de entrar num grupo). Dura 10 minutos. */
export async function marcarMomentoDoConvite(): Promise<void> {
  if (!vapid()) return;
  (await cookies()).set(COOKIE_MOMENTO_DO_CONVITE, '1', { httpOnly: false, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 600 });
}
