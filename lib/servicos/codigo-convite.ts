/**
 * Código do convite (spec 0001, RN-21 e RN-22).
 *
 * 8 caracteres do alfabeto de 32 símbolos sem 0, O, 1 e I. Cada byte aleatório
 * usa `& 31` como índice: com 32 símbolos não há viés. Entropia: 32^8 = 2^40,
 * cerca de 1,1 trilhão de códigos. Nunca derivado de id, data, contador ou nome.
 */

export const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TAMANHO_CODIGO = 8;
const FORMATO = /^[A-HJ-NP-Z2-9]{8}$/;

/** Trechos que não podem aparecer num código (lista curta, sem acento). */
const PROIBIDOS = ['CU', 'PAU', 'PUTA', 'VTNC', 'FDP', 'BUCETA', 'MERDA', 'KCT', 'PQP', 'VIAD', 'XANA', 'SEX', 'FUCK', 'NAZI'];

/** Fonte de bytes aleatórios: em produção, crypto.randomBytes. */
export type FonteDeBytes = (quantidade: number) => Uint8Array;

/**
 * Gera um código novo, recusando os que contêm termo ofensivo.
 *
 * @param bytes - Fonte criptográfica de bytes.
 * @returns Código de 8 caracteres, sem hífen.
 */
export function gerarCodigo(bytes: FonteDeBytes): string {
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    const b = bytes(TAMANHO_CODIGO);
    let codigo = '';
    for (let i = 0; i < TAMANHO_CODIGO; i++) codigo += ALFABETO[(b[i] ?? 0) & 31];
    if (!PROIBIDOS.some((p) => codigo.includes(p))) return codigo;
  }
  throw new Error('Não foi possível gerar um código.');
}

/**
 * Normaliza o que a pessoa digitou: maiúsculas, sem hífen, sem espaço.
 *
 * @returns O código no formato canônico, ou null se não tem o formato.
 */
export function normalizarCodigo(entrada: string): string | null {
  const limpo = entrada.toUpperCase().replace(/[\s-]/g, '');
  return FORMATO.test(limpo) ? limpo : null;
}

/** Mostra o código como XXXX-XXXX. */
export function formatarCodigo(codigo: string): string {
  return `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}
