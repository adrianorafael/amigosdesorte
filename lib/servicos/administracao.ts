/**
 * Regras puras da administração (spec 0003). Sem banco e sem `server-only`, para o teste
 * unitário. Quem grava e lê fica em lib/admin/ e lib/dados/admin/.
 */
import { createHmac } from 'node:crypto';
import { ESTADOS_DA_CONTA, type EstadoDaConta } from '@/lib/servicos/estados-da-conta';

export { ESTADOS_DA_CONTA, type EstadoDaConta };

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

/**
 * Prazos aceitos, em dias; nulo é sem prazo, o padrão (seção 15). Suspensão e bloqueio se
 * desfazem pela ficha a qualquer momento.
 */
export const PRAZOS: Record<TipoDeMedida, readonly (number | null)[]> = {
  restricao: [null, 7, 30],
  suspensao: [null, 7, 30],
  banimento: [null],
};

/** Tipo da medida no banco para cada estado. */
export const TIPO_DO_ESTADO: Record<Exclude<EstadoDaConta, 'ativa'>, TipoDeMedida> = {
  suspensa: 'restricao',
  bloqueada: 'suspensao',
  banida: 'banimento',
};

/** Estado da conta a partir da medida mais grave que vale agora. */
export function estadoDaMedida(tipo: TipoDeMedida | null): EstadoDaConta {
  if (tipo === 'banimento') return 'banida';
  if (tipo === 'suspensao') return 'bloqueada';
  if (tipo === 'restricao') return 'suspensa';
  return 'ativa';
}

/** Nome de cada medida na interface da administração. */
export const NOME_DA_MEDIDA = {
  restricao: 'Suspensão',
  suspensao: 'Bloqueio',
  banimento: 'Banimento',
  saida_forcada: 'Sessões encerradas',
} as const;

/** Motivo é opcional na interface; sem ele, a medida grava esta frase (o banco pede 10 a 500). */
export const MOTIVO_PADRAO = 'Sem motivo informado pela administração.';

/** Motivo vazio vira o padrão; preenchido, precisa ter de 10 a 500 caracteres. */
export function motivoOuPadrao(motivo: string): string | null {
  const m = motivo.trim();
  if (!m) return MOTIVO_PADRAO;
  return motivoValido(m) ? m : null;
}

/** Banir pede que se digite esta palavra (seção 15). */
export const PALAVRA_PARA_BANIR = 'BANIR';

/** @returns true se o texto digitado, sem espaços nas pontas, é exatamente BANIR. */
export function confirmouBanimento(digitado: string): boolean {
  return digitado.trim() === PALAVRA_PARA_BANIR;
}

/**
 * Trecho da busca da lista de usuários, para `ilike`: sem os curingas do usuário
 * (% e _ viram texto) e com 2 a 80 caracteres. Null quando não há busca.
 */
export function padraoDeBusca(busca: string): string | null {
  const b = busca.trim().slice(0, 80);
  if (b.length < 2) return null;
  return '%' + b.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
}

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

/** Identidade de um celular (só dígitos, DDD mais número), no formato que vai para o HMAC. */
export function identidadeDoCelular(numero: string): string {
  return `celular:${numero.replace(/\D/g, '')}`;
}

/** Identidades de uma conta, no formato que vai para o HMAC: e-mail, provedores e celular. */
export function identidadesDaConta(
  email: string | null,
  provedores: { provedor: string; idNoProvedor: string }[],
  celular: string | null = null,
): string[] {
  const l = provedores.map((p) => `provedor:${p.provedor}:${p.idNoProvedor}`);
  if (email) l.unshift(`email:${normalizarEmail(email)}`);
  if (celular) l.push(identidadeDoCelular(celular));
  return [...new Set(l)];
}

/**
 * Seção 15 da spec 0003 (decisão do dono): o HMAC da identidade de quem foi banido vale 24
 * meses a partir do banimento. Depois disso não bloqueia mais e a tarefa diária apaga.
 */
export const MESES_DA_IDENTIDADE_BANIDA = 24;

/** Até quando vale a identidade banida em `banidaEm`. */
export function fimDaIdentidadeBanida(banidaEm: Date): Date {
  const d = new Date(banidaEm);
  d.setUTCMonth(d.getUTCMonth() + MESES_DA_IDENTIDADE_BANIDA);
  return d;
}

/**
 * A identidade banida ainda bloqueia? Vale o que vencer antes: `expira_em` ou 24 meses depois
 * de `criado_em` (as linhas gravadas sem prazo também vencem). Mesma regra do SQL das
 * checagens e da limpeza.
 */
export function identidadeBanidaVale(b: { criadoEm: Date; expiraEm: Date }, agora = new Date()): boolean {
  const fim = Math.min(b.expiraEm.getTime(), fimDaIdentidadeBanida(b.criadoEm).getTime());
  return fim > agora.getTime();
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
