/**
 * Regras puras do Amigos Kids (spec 0002): idade, limites e o texto do aceite do
 * responsável. Sem dependência: também roda no navegador.
 */
export type UnidadeIdade = 'meses' | 'anos';

/** Versão do texto do aceite (RN-52). Mudou o texto, muda a versão. */
export const VERSAO_ACEITE_KIDS = 'kids-2026-12';

/** Texto do aceite do responsável (seção 6). Rascunho, pendente de revisão jurídica. */
export const TEXTO_ACEITE_KIDS =
  'Sou mãe, pai ou responsável legal por esta criança e autorizo o uso do nome e da idade dela neste grupo, só para o amigo secreto. Sei que as pessoas deste grupo veem esses dados, e que posso apagar tudo quando quiser.';

/** Limites da seção 3. */
export const MAX_CRIANCAS_POR_RESPONSAVEL = 6;
export const MAX_CRIANCAS_POR_GRUPO = 100;
export const MAX_RESPONSAVEIS_POR_CRIANCA = 2;
export const IDADE_MAXIMA_ANOS = 12;
export const MESES_MAXIMO = 23;

/** "menos de 1 mês", "1 mês", "8 meses", "1 ano", "5 anos" (RN-51). */
export function formatarIdade(valor: number, unidade: UnidadeIdade): string {
  if (unidade === 'meses') {
    if (valor <= 0) return 'menos de 1 mês';
    return valor === 1 ? '1 mês' : `${valor} meses`;
  }
  return valor === 1 ? '1 ano' : `${valor} anos`;
}

/** "1 criança", "6 crianças". */
export const criancas = (n: number) => (n === 1 ? '1 criança' : `${n} crianças`);

/**
 * "Filho(a) de Ana", "Filho(a) de Ana e Bruno", "Filho(a) de Ana, Bruno e Carla" (spec 0005,
 * RF-252), com os apelidos dos responsáveis aceitos. Sem responsável, null: a linha some.
 */
export function filhoDe(apelidos: string[]): string | null {
  const nomes = apelidos.map((a) => a.trim()).filter(Boolean);
  if (!nomes.length) return null;
  const juntos = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
  return `Filho(a) de ${juntos}`;
}
