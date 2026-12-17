/**
 * Medidas da administração vistas pelo resto do site (spec 0003, RN-207 a RN-211): a
 * recusa de escrita da restrição e a identidade banida no login. Tudo filtra pelo id da
 * sessão.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { env } from '@/lib/env';
import { lerPerfil, lerSessao } from '@/lib/acesso';
import { derivar } from '@/lib/servicos/segredos';
import {
  hmacDaIdentidade, identidadeDoCelular, identidadesDaConta, MESES_DA_IDENTIDADE_BANIDA,
} from '@/lib/servicos/administracao';
import { formatarData, hojeEmSaoPaulo } from '@/lib/servicos/datas';

/** "24 de dezembro", no fuso de São Paulo. */
export function diaPorExtenso(d: Date): string {
  return formatarData(hojeEmSaoPaulo(d));
}

/**
 * Frase da conta suspensa (`sancoes.tipo = 'restricao'`, seção 15 da spec 0003), usada na
 * faixa fixa e na recusa de toda ação de escrita.
 */
export function fraseDaRestricao(ate: Date | null): string {
  return ate
    ? `Sua conta está suspensa até ${diaPorExtenso(ate)}. Você vê seus grupos e seus avisos, mas não muda nada. Se acha que foi engano, fale com a gente pelo Fale conosco.`
    : 'Sua conta está suspensa. Você vê seus grupos e seus avisos, mas não muda nada. Se acha que foi engano, fale com a gente pelo Fale conosco.';
}

/**
 * Guarda de escrita: toda ação que grava, menos o Fale conosco, os avisos, sair e excluir a
 * própria conta, chama esta função antes de qualquer efeito.
 *
 * @returns a frase de recusa, ou null se a pessoa pode escrever.
 */
export async function recusaDeEscrita(usuarioId: string): Promise<string | null> {
  const perfil = await lerPerfil(usuarioId);
  if (!perfil.medida) return null;
  if (perfil.medida.tipo === 'restricao') return fraseDaRestricao(perfil.medida.ate);
  return 'Sua conta está bloqueada.';
}

/**
 * A identidade banida ainda vale: nem `expira_em` passou nem os 24 meses desde `criado_em`
 * (as linhas gravadas sem prazo também vencem). Não depende só da limpeza diária.
 */
const valendo = () => sql`least(expira_em, criado_em + make_interval(months => ${MESES_DA_IDENTIDADE_BANIDA}::int)) > now()`;

/** Segredo do HMAC da identidade banida, derivado do SAL_DO_IP (ADR 0005). */
function segredoDaIdentidade(): Buffer {
  return derivar(env.SAL_DO_IP, 'identidade-banida/v1');
}

/** E-mail, provedores e celular da conta, só para montar os HMAC. */
export async function hmacsDaConta(usuarioId: string): Promise<string[]> {
  const [u] = await sql<{ email: string | null; celular: string | null }[]>`
    select u.email, (select c.numero from public.celulares c where c.usuario_id = u.id) as celular
      from auth.users u where u.id = ${usuarioId}
  `;
  const provedores = await sql<{ provider: string; provider_id: string }[]>`
    select provider, provider_id from auth.identities where user_id = ${usuarioId}
  `;
  const segredo = segredoDaIdentidade();
  return identidadesDaConta(
    u?.email ?? null,
    provedores.map((p) => ({ provedor: p.provider, idNoProvedor: p.provider_id })),
    u?.celular ?? null,
  ).map((i) => hmacDaIdentidade(segredo, i));
}

/**
 * Seção 15: o número de quem foi banido, nos 24 meses, não abre conta nova nem entra numa conta que já
 * existe. Usado na entrada pelo celular e no cadastro do celular da conta.
 */
export async function celularBanido(numero: string): Promise<boolean> {
  const h = hmacDaIdentidade(segredoDaIdentidade(), identidadeDoCelular(numero));
  const [x] = await sql<{ banido: boolean }[]>`
    select exists (select 1 from public.identidades_banidas where identificador_hmac = ${h} and ${valendo()}) as banido
  `;
  return Boolean(x?.banido);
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
                    where identificador_hmac in ${sql(hmacs)} and ${valendo()}) as banida,
           exists (select 1 from public.sancoes where usuario_id = ${usuarioId} and tipo = 'banimento' and desfeita_em is null) as propria
  `;
  return Boolean(x?.banida && !x.propria);
}

/**
 * A mesma guarda, pela sessão desta requisição (spec 0003, seção 15). Para as ações que
 * conferem a sessão por `exigirMembro`, `exigirOrganizador` e afins.
 */
export async function recusaDeEscritaDaSessao(): Promise<string | null> {
  const sessao = await lerSessao();
  return sessao ? recusaDeEscrita(sessao.usuarioId) : null;
}
