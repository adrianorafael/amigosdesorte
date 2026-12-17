/**
 * Celular do Brasil (spec 0004, RN-227 a RN-231 e RN-237). Sem `server-only`: a máscara
 * também roda no navegador, enquanto a pessoa digita. O banco confere de novo no `check`
 * (`privado.ddd_valido`), então esta é a primeira camada, não a única.
 *
 * O número é guardado com 11 dígitos, DDD + 9 + 8 dígitos (`DD9XXXXXXXX`), sem o DDI:
 * o país é sempre o Brasil (decisão D1 da spec).
 */

/** Os 67 DDDs da Anatel (RN-228). Nenhum começa com 0. */
export const DDDS_VALIDOS: ReadonlySet<string> = new Set([
  '11', '12', '13', '14', '15', '16', '17', '18', '19',
  '21', '22', '24', '27', '28',
  '31', '32', '33', '34', '35', '37', '38',
  '41', '42', '43', '44', '45', '46', '47', '48', '49',
  '51', '53', '54', '55',
  '61', '62', '63', '64', '65', '66', '67', '68', '69',
  '71', '73', '74', '75', '77', '79',
  '81', '82', '83', '84', '85', '86', '87', '88', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99',
]);

/** Mensagens de RN-231, as mesmas na tela e no servidor. */
export const ERRO_CELULAR = {
  digitos: 'Digite o DDD e o número, com 11 dígitos.',
  ddd: 'Esse DDD não existe. Confira os dois primeiros números.',
  nono: 'Celular começa com 9 depois do DDD.',
} as const;

export function dddValido(ddd: string): boolean {
  return DDDS_VALIDOS.has(ddd);
}

/**
 * Tira tudo que não é dígito e um `55` (DDI) do começo, se sobrar com ele 13 dígitos.
 * Um `55` de DDD (Rio Grande do Sul) com 11 dígitos fica como está.
 */
export function normalizarCelular(bruto: string): string {
  const digitos = bruto.replace(/\D/g, '');
  return digitos.length === 13 && digitos.startsWith('55') ? digitos.slice(2) : digitos;
}

export type CelularValidado = { ok: true; numero: string } | { ok: false; erro: string };

/** RN-227 a RN-229, nessa ordem: quantidade de dígitos, DDD, nono dígito. */
export function validarCelular(bruto: string): CelularValidado {
  const numero = normalizarCelular(bruto);
  if (numero.length !== 11) return { ok: false, erro: ERRO_CELULAR.digitos };
  if (!dddValido(numero.slice(0, 2))) return { ok: false, erro: ERRO_CELULAR.ddd };
  if (numero[2] !== '9') return { ok: false, erro: ERRO_CELULAR.nono };
  return { ok: true, numero };
}

/** `DD9XXXXXXXX` para `(DD) 9XXXX-XXXX` (RN-230). Número fora do formato volta como veio. */
export function formatarCelular(numero: string): string {
  if (!/^\d{11}$/.test(numero)) return numero;
  return `(${numero.slice(0, 2)}) ${numero.slice(2, 7)}-${numero.slice(7)}`;
}

/**
 * Máscara enquanto a pessoa digita: `(00) 00000-0000`. Zeros no começo somem já ao digitar
 * (nenhum DDD começa com 0, RN-228) e o que passa de 11 dígitos é cortado. Um `+55` colado
 * na frente é tirado.
 */
export function mascararCelular(texto: string): string {
  const comDdi = texto.trim().startsWith('+55');
  let d = texto.replace(/\D/g, '');
  if (comDdi) d = d.slice(2);
  else if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  d = d.replace(/^0+/, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/**
 * Vários números colados de uma vez (RF-233): separa por quebra de linha, vírgula ou
 * ponto e vírgula e valida cada um. Repetidos na mesma colagem contam uma vez.
 */
export function separarCelulares(texto: string): { validos: string[]; invalidos: { texto: string; erro: string }[] } {
  const validos: string[] = [];
  const invalidos: { texto: string; erro: string }[] = [];
  for (const parte of texto.split(/[\n,;]+/)) {
    const t = parte.trim();
    if (!t) continue;
    const v = validarCelular(t);
    if (v.ok) {
      if (!validos.includes(v.numero)) validos.push(v.numero);
    } else invalidos.push({ texto: t, erro: v.erro });
  }
  return { validos, invalidos };
}

/** Arquivo de telefones: até 64 KB e 200 números, o tamanho máximo de um grupo. */
export const LIMITE_DO_ARQUIVO = { bytes: 64 * 1024, numeros: 200 } as const;

export type LinhaDoArquivo = { texto: string; numero: string | null; erro?: string };

/**
 * Lê o texto de um arquivo de telefones. Só valem dígitos, espaços, vírgula, ponto e vírgula,
 * quebra de linha e `+ ( ) -`; qualquer outro caractere recusa o arquivo inteiro, com a linha
 * onde ele está. Cada número é separado por vírgula, ponto e vírgula ou quebra de linha e fica
 * só com os dígitos: 11 dígitos são do Brasil; 13 começando com 55 perdem o 55. O resto volta
 * com o motivo, para a pessoa corrigir na tela. Repetidos contam uma vez.
 */
export function lerArquivoDeCelulares(texto: string): { ok: true; linhas: LinhaDoArquivo[] } | { ok: false; erro: string } {
  const linhasDoArquivo = texto.split(/\r\n|\r|\n/);
  const ruim = linhasDoArquivo.findIndex((l) => /[^0-9\s,;+()\-]/.test(l));
  if (ruim >= 0) {
    return { ok: false, erro: `O arquivo só pode ter números, espaços, vírgula, ponto e vírgula e os sinais + ( ) -. Confira a linha ${ruim + 1}.` };
  }
  const linhas: LinhaDoArquivo[] = [];
  const vistos = new Set<string>();
  for (const parte of texto.split(/[\r\n,;]+/)) {
    const t = parte.trim();
    if (!t) continue;
    const digitos = t.replace(/\D/g, '');
    if (!digitos) continue;
    const chave = digitos.length === 13 && digitos.startsWith('55') ? digitos.slice(2) : digitos;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    if (chave.length !== 11) {
      linhas.push({ texto: t, numero: null, erro: 'Use 11 dígitos (DDD e número) ou 13 começando com 55.' });
      continue;
    }
    const v = validarCelular(chave);
    linhas.push(v.ok ? { texto: t, numero: v.numero } : { texto: t, numero: null, erro: v.erro });
  }
  if (!linhas.length) return { ok: false, erro: 'Não achamos nenhum telefone no arquivo.' };
  if (linhas.length > LIMITE_DO_ARQUIVO.numeros) {
    return { ok: false, erro: `O arquivo tem ${linhas.length} números. Mande até ${LIMITE_DO_ARQUIVO.numeros} de cada vez.` };
  }
  return { ok: true, linhas };
}

/** Mensagens do PIN (RN-237). */
export const ERRO_PIN = {
  formato: 'O PIN tem 6 números.',
  fraco: 'Esse PIN é fácil de adivinhar. Evite números repetidos, sequências e o final do seu celular.',
  diferente: 'Os dois PINs não são iguais.',
} as const;

/** RN-237: 6 dígitos; recusa todos iguais, sequência crescente ou decrescente e o final do celular. */
export function validarPin(pin: string, numero: string): { ok: true } | { ok: false; erro: string } {
  if (!/^\d{6}$/.test(pin)) return { ok: false, erro: ERRO_PIN.formato };
  if (/^(\d)\1{5}$/.test(pin)) return { ok: false, erro: ERRO_PIN.fraco };
  const passos = Array.from({ length: 5 }, (_, i) => Number(pin[i + 1]) - Number(pin[i]));
  if (passos.every((p) => p === 1) || passos.every((p) => p === -1)) return { ok: false, erro: ERRO_PIN.fraco };
  if (numero.length >= 6 && pin === numero.slice(-6)) return { ok: false, erro: ERRO_PIN.fraco };
  return { ok: true };
}
