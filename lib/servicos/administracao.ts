/**
 * Regras puras da administração (spec 0003). Sem banco e sem `server-only`, para o teste
 * unitário. Quem grava e lê fica em lib/admin/ e lib/dados/admin/.
 */
import { createHmac } from 'node:crypto';

/** Motivos de consulta a dado pessoal (RN-201). */
export const MOTIVOS_DE_CONSULTA = {
  denuncia: 'Denúncia',
  pedido_do_titular: 'Pedido do titular',
  suporte: 'Suporte',
  seguranca: 'Segurança',
} as const;
export type MotivoDeConsulta = keyof typeof MOTIVOS_DE_CONSULTA;

/** Categorias de medida (seção 6.1). */
export const CATEGORIAS = {
  assedio: 'Assédio',
  conteudo_improprio: 'Conteúdo impróprio',
  spam: 'Spam',
  fraude: 'Fraude ou golpe',
  protecao_de_crianca: 'Proteção de criança',
  seguranca_da_conta: 'Segurança da conta',
  outro: 'Outro',
} as const;
export type Categoria = keyof typeof CATEGORIAS;

export type TipoDeMedida = 'restricao' | 'suspensao' | 'banimento';

/** Prazos aceitos, em dias; nulo é sem prazo (tabela da seção 5.2). */
export const PRAZOS: Record<TipoDeMedida, readonly (number | null)[]> = {
  restricao: [7, 30],
  suspensao: [7, 30, null],
  banimento: [null],
};

export function prazoValido(tipo: TipoDeMedida, dias: number | null): boolean {
  return PRAZOS[tipo].includes(dias);
}

/** Motivo de medida, de exclusão ou de mudança na equipe: 10 a 500 caracteres. */
export function motivoValido(motivo: unknown): motivo is string {
  return typeof motivo === 'string' && motivo.trim().length >= 10 && motivo.trim().length <= 500;
}

/** Chaves que `auditoria.detalhes` aceita. Nunca e-mail, código, texto de mensagem ou par. */
export const CHAVES_DE_DETALHES = ['via', 'tipo', 'dias', 'categoria', 'assunto', 'status', 'resultado', 'total'] as const;

export function detalhesValidos(d: Record<string, unknown> | undefined): boolean {
  if (!d) return true;
  return Object.entries(d).every(
    ([k, v]) =>
      (CHAVES_DE_DETALHES as readonly string[]).includes(k) &&
      (v === null || typeof v === 'number' || (typeof v === 'string' && v.length <= 40 && !v.includes('@'))),
  );
}

/** O que cada medida ativa recusa (CT-203). */
export function efeitosDaMedida(tipo: TipoDeMedida | null): { entra: boolean; le: boolean; escreve: boolean } {
  if (tipo === 'banimento' || tipo === 'suspensao') return { entra: tipo === 'suspensao', le: false, escreve: false };
  if (tipo === 'restricao') return { entra: true, le: true, escreve: false };
  return { entra: true, le: true, escreve: true };
}

/** Medida vale agora? Desfeita ou vencida não vale. */
export function medidaVale(m: { inicio: Date; ate: Date | null; desfeitaEm: Date | null }, agora = new Date()): boolean {
  return !m.desfeitaEm && m.inicio <= agora && (m.ate === null || m.ate > agora);
}

/** E-mail normalizado para consulta e para o HMAC: sem espaços, em minúsculas. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** `ana.prado@example.com` vira `a***@example.com`. */
export function mascararEmail(email: string | null): string {
  if (!email) return 'sem e-mail';
  const [local, dominio] = email.split('@');
  if (!local || !dominio) return '***';
  return `${local[0]}***@${dominio}`;
}

/**
 * RN-210: HMAC-SHA-256 de uma identidade (e-mail normalizado ou provedor mais id do
 * provedor). Estável para o mesmo segredo e sem volta sem ele.
 */
export function hmacDaIdentidade(segredo: Buffer | string, identidade: string): string {
  return createHmac('sha256', segredo).update(identidade).digest('base64url');
}

/** Identidades de uma conta, no formato que vai para o HMAC. */
export function identidadesDaConta(email: string | null, provedores: { provedor: string; idNoProvedor: string }[]): string[] {
  const l = provedores.map((p) => `provedor:${p.provedor}:${p.idNoProvedor}`);
  if (email) l.unshift(`email:${normalizarEmail(email)}`);
  return [...new Set(l)];
}

/** Quantos administradores além do dono a equipe aceita (RN-224, decisão do dono). */
export const TETO_DA_EQUIPE = 3;

/** Prazo da LGPD (art. 19, II) para responder ao titular: 15 dias. */
export const PRAZO_LGPD_DIAS = 15;

/** Atendimento LGPD perto do prazo: faltam 3 dias ou menos, ou já passou. */
export function prazoApertado(prazo: Date | null, agora = new Date()): boolean {
  if (!prazo) return false;
  return prazo.getTime() - agora.getTime() <= 3 * 86400_000;
}
