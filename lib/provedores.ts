/**
 * Provedores de login social ligados no Supabase de produção. Os botões de
 * `components/botoes-de-login.tsx` e a ação `entrarCom` leem só esta lista.
 *
 * Facebook e Microsoft estão ocultos por ora: quando forem ligados no painel do Supabase
 * (Authentication, Providers), basta acrescentar 'facebook' e 'azure' aqui.
 */
export const PROVEDORES_ATIVOS = ['google'] as const;

export type ProvedorAtivo = (typeof PROVEDORES_ATIVOS)[number];

/** Nome de cada provedor como aparece na tela. */
export const NOME_DO_PROVEDOR: Record<'google' | 'facebook' | 'azure', string> = {
  google: 'Google',
  facebook: 'Facebook',
  azure: 'Microsoft',
};

/** Confere se o valor que veio do formulário é um provedor ligado. */
export function ehProvedorAtivo(valor: unknown): valor is ProvedorAtivo {
  return typeof valor === 'string' && (PROVEDORES_ATIVOS as readonly string[]).includes(valor);
}

/** "Google", "Google ou Facebook", "Google, Facebook ou Microsoft". */
export function nomesDosProvedoresAtivos(): string {
  const nomes = PROVEDORES_ATIVOS.map((p) => NOME_DO_PROVEDOR[p]);
  return nomes.length <= 1 ? (nomes[0] ?? '') : `${nomes.slice(0, -1).join(', ')} ou ${nomes.at(-1)}`;
}
