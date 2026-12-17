/**
 * Avatar padrão (spec 0005, RN-249 e RN-250). Funções puras, sem banco: servem ao servidor e
 * ao navegador.
 */

/**
 * O que o avatar precisa saber de uma pessoa (ou de uma criança do Amigos Kids). `avatar` é a
 * chave do desenho escolhido (`lib/avatares.ts`); sem ela, ou com uma chave que o site não
 * conhece, aparecem as iniciais.
 */
export type PessoaDoAvatar = { id: string; nome: string | null; apelido: string | null; avatar?: string | null };

/** Palavras que não contam como nome ("Maria da Silva" vira "MS"). */
const LIGACOES = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);

/** Quantas cores de fundo as iniciais têm (classes `av-cor-0` a `av-cor-5` em globals.css). */
export const CORES_DO_AVATAR = 6;

/**
 * Iniciais de uma pessoa (RN-249): a primeira letra do primeiro e do segundo nome, ou só a
 * do primeiro quando há um nome só. Saem do nome completo e, sem ele, do apelido. "da", "de",
 * "do", "das", "dos" e "e" não contam; acento fica como está; sem letra nenhuma, "?".
 *
 * @example iniciais('Adriano Rafael', null) // 'AR'
 * @example iniciais('Maria da Silva', null) // 'MS'
 * @example iniciais(null, 'Ícaro') // 'Í'
 */
export function iniciais(nomeCompleto: string | null | undefined, apelido?: string | null): string {
  const fonte = nomeCompleto?.trim() ? nomeCompleto : (apelido ?? '');
  const letras: string[] = [];
  for (const palavra of fonte.normalize('NFC').split(/\s+/)) {
    if (!palavra || LIGACOES.has(palavra.toLocaleLowerCase('pt-BR'))) continue;
    const letra = palavra.match(/\p{L}/u)?.[0];
    if (!letra) continue;
    letras.push(letra.toLocaleUpperCase('pt-BR'));
    if (letras.length === 2) break;
  }
  return letras.length ? letras.join('') : '?';
}

/**
 * Cor de fundo das iniciais (RN-250): uma de 6, sempre a mesma para o mesmo id. Não diz nada
 * sobre a pessoa; só espalha as cores pela turma.
 */
export function corDoAvatar(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % CORES_DO_AVATAR;
}
