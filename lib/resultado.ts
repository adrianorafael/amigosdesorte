/** Formato de retorno de toda Server Action. */
export type Resultado<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { dados?: undefined } : { dados: T }))
  | { ok?: false; erro: string; campos?: Record<string, string> };

export const ERRO_INESPERADO = 'Algo deu errado do nosso lado. Tente de novo em instantes.';
export const ERRO_LIMITE = 'Muitas tentativas. Espere alguns minutos e tente de novo.';

/** Junta os erros do Zod por campo, só a primeira mensagem de cada um. */
export function errosPorCampo(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const campos: Record<string, string> = {};
  for (const i of issues) {
    const chave = String(i.path[0] ?? '_');
    if (!(chave in campos)) campos[chave] = i.message;
  }
  return campos;
}
