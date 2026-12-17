/**
 * Medidas da administração vistas pelo resto do site (spec 0003, RN-207 a RN-211): a
 * recusa de escrita da restrição e a identidade banida no login. Tudo filtra pelo id da
 * sessão.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';
import { lerPerfil } from '@/lib/acesso';
import { derivar } from '@/lib/servicos/segredos';
import { hmacDaIdentidade, identidadesDaConta } from '@/lib/servicos/administracao';
import { formatarData, hojeEmSaoPaulo } from '@/lib/servicos/datas';

/** "24 de dezembro", no fuso de São Paulo. */
export function diaPorExtenso(d: Date): string {
  return formatarData(hojeEmSaoPaulo(d));
}

/** Frase da restrição (RN-207), usada na faixa e na recusa. */
export function fraseDaRestricao(ate: Date | null): string {
  return ate
    ? `Sua conta está com o envio pausado até ${diaPorExtenso(ate)}. Você continua vendo seus grupos e a sua porta.`
    : 'Sua conta está com o envio pausado. Você continua vendo seus grupos e a sua porta.';
}

/**
 * Guarda de escrita social (recado, mensagens, criar, entrar, editar, capa, sortear).
 *
 * @returns a frase de recusa, ou null se a pessoa pode escrever.
 */
export async function recusaDeEscrita(usuarioId: string): Promise<string | null> {
  const perfil = await lerPerfil(usuarioId);
  if (!perfil.medida) return null;
  if (perfil.medida.tipo === 'restricao') return fraseDaRestricao(perfil.medida.ate);
  return 'Sua conta está suspensa.';
}

/** Segredo do HMAC da identidade banida, derivado do SAL_DO_IP (ADR 0005). */
function segredoDaIdentidade(): Buffer {
  return derivar(env.SAL_DO_IP, 'identidade-banida/v1');
}

/** E-mail e provedores da conta no Supabase Auth, só para montar os HMAC. */
export async function hmacsDaConta(usuarioId: string): Promise<string[]> {
  const [u] = await sql<{ email: string | null }[]>`select email from auth.users where id = ${usuarioId}`;
  const provedores = await sql<{ provider: string; provider_id: string }[]>`
    select provider, provider_id from auth.identities where user_id = ${usuarioId}
  `;
  const segredo = segredoDaIdentidade();
  return identidadesDaConta(u?.email ?? null, provedores.map((p) => ({ provedor: p.provider, idNoProvedor: p.provider_id })))
    .map((i) => hmacDaIdentidade(segredo, i));
}

/**
 * RN-210. A conta que acabou de entrar bate com uma identidade banida? A própria conta
 * banida (ainda guardada nos 30 dias do pedido de revisão) não conta: o Supabase Auth já
 * recusa o login dela.
 */
export async function contaNovaDeIdentidadeBanida(usuarioId: string): Promise<boolean> {
  const hmacs = await hmacsDaConta(usuarioId);
  if (!hmacs.length) return false;
  const [x] = await sql<{ banida: boolean; propria: boolean }[]>`
    select exists (select 1 from public.identidades_banidas
                    where identificador_hmac in ${sql(hmacs)} and expira_em > now()) as banida,
           exists (select 1 from public.sancoes where usuario_id = ${usuarioId} and tipo = 'banimento' and desfeita_em is null) as propria
  `;
  return Boolean(x?.banida && !x.propria);
}
