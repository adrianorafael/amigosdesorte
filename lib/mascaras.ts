/**
 * Máscaras de entrada (plano de usabilidade, regra 8 dos formulários). Funções puras, usadas
 * no navegador enquanto a pessoa digita ou ao sair do campo; o servidor continua validando.
 */

/**
 * Código do convite enquanto a pessoa digita: caixa alta, sem espaço, e o hífen entra sozinho
 * depois do 4º caractere. Aceita colar com ou sem hífen. Não passa de 8 caracteres úteis.
 */
export function mascararCodigo(digitado: string): string {
  const limpo = digitado.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return limpo.length > 4 ? `${limpo.slice(0, 4)}-${limpo.slice(4)}` : limpo;
}

/**
 * Valor em reais ao sair do campo: "100" vira "100,00" e "59,9" vira "59,90". O que não
 * parece valor fica como está, para o servidor apontar o erro no campo.
 */
export function formatarReaisDigitados(digitado: string): string {
  const limpo = digitado.replace(/r\$|\s/gi, '');
  if (!limpo) return '';
  const semMilhar = limpo.replace(/\.(?=\d{3}(\D|$))/g, '');
  const m = /^(\d{1,5})(?:[.,](\d{1,2}))?$/.exec(semMilhar);
  if (!m) return digitado.trim();
  return `${Number(m[1])},${(m[2] ?? '').padEnd(2, '0')}`;
}

/**
 * Link de loja: aceita sem "https://" e completa sozinho. Endereço com outro esquema fica
 * como está (o servidor recusa o que não for https).
 */
export function completarLink(digitado: string): string {
  const t = digitado.trim();
  if (!t) return '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^:/]+:\d/.test(t)) return t;
  if (t.startsWith('//')) return `https:${t}`;
  return `https://${t}`;
}
