/**
 * Texto do mural (spec 0006, RN-255 e RN-256): o post e o comentário são guardados como a
 * pessoa escreveu, com `**negrito**`, `_itálico_` e a marcação `@[id]`. Este analisador
 * conhece só essas três marcas e a quebra de linha; todo o resto é texto puro. A tela monta
 * elementos React a partir da árvore (components/texto-do-mural.tsx), nunca HTML.
 *
 * Módulo puro: usado pelo servidor, pelo navegador e pelos testes (CT-INT-020).
 */

export type NoDoTexto =
  | { tipo: 'texto'; valor: string }
  | { tipo: 'negrito'; filhos: NoDoTexto[] }
  | { tipo: 'italico'; filhos: NoDoTexto[] }
  | { tipo: 'quebra' }
  | { tipo: 'mencao'; id: string };

/**
 * Como aparece quem não é mais do grupo: autor de post e comentário, quem curtiu, o @ no
 * texto e os avisos do que essa pessoa fez no grupo (spec 0001, RN-17a).
 */
export const USUARIO_DESCONHECIDO = 'Usuário desconhecido';

/** Tamanho máximo do que a pessoa vê no campo (RF-258 e RF-263). */
export const MAXIMO_DO_POST = 1000;
export const MAXIMO_DO_COMENTARIO = 500;
/** Marcações por post ou comentário (RN-256). */
export const MAXIMO_DE_MARCACOES = 10;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const MENCAO_AQUI = new RegExp(`@\\[(${UUID})\\]`, 'y');
const MENCOES = new RegExp(`@\\[(${UUID})\\]`, 'g');

type Marca = 'negrito' | 'italico';

function ehLetraOuNumero(c: string | undefined): boolean {
  return c !== undefined && /[\p{L}\p{N}]/u.test(c);
}

function ehEspaco(c: string | undefined): boolean {
  return c === undefined || /\s/u.test(c);
}

/**
 * Onde fecha a marca aberta em `inicio`. O trecho não pode ser vazio nem começar ou terminar
 * com espaço; o `_` de fechamento não pode estar colado numa letra (como em nome_do_arquivo).
 */
function fechamento(linha: string, inicio: number, marca: '**' | '_'): number {
  if (ehEspaco(linha[inicio])) return -1;
  let de = inicio + 1;
  while (de <= linha.length) {
    const fim = linha.indexOf(marca, de);
    if (fim < 0) return -1;
    const antes = linha[fim - 1];
    const depois = linha[fim + marca.length];
    const ok = !ehEspaco(antes) && (marca === '**' ? depois !== '*' : !ehLetraOuNumero(depois));
    if (ok) return fim;
    de = fim + 1;
  }
  return -1;
}

function analisarLinha(linha: string, abertas: ReadonlySet<Marca>): NoDoTexto[] {
  const nos: NoDoTexto[] = [];
  let texto = '';
  const soltarTexto = () => {
    if (texto) nos.push({ tipo: 'texto', valor: texto });
    texto = '';
  };
  let i = 0;
  while (i < linha.length) {
    if (linha.startsWith('**', i) && !abertas.has('negrito')) {
      const fim = fechamento(linha, i + 2, '**');
      if (fim > -1) {
        soltarTexto();
        nos.push({ tipo: 'negrito', filhos: analisarLinha(linha.slice(i + 2, fim), new Set([...abertas, 'negrito'])) });
        i = fim + 2;
        continue;
      }
      // Sem par: as duas marcas ficam como texto.
      texto += '**';
      i += 2;
      continue;
    }
    if (linha[i] === '_' && !abertas.has('italico') && !ehLetraOuNumero(linha[i - 1])) {
      const fim = fechamento(linha, i + 1, '_');
      if (fim > -1) {
        soltarTexto();
        nos.push({ tipo: 'italico', filhos: analisarLinha(linha.slice(i + 1, fim), new Set([...abertas, 'italico'])) });
        i = fim + 1;
        continue;
      }
    }
    if (linha[i] === '@') {
      MENCAO_AQUI.lastIndex = i;
      const m = MENCAO_AQUI.exec(linha);
      if (m) {
        soltarTexto();
        nos.push({ tipo: 'mencao', id: m[1]! });
        i += m[0].length;
        continue;
      }
    }
    texto += linha[i];
    i += 1;
  }
  soltarTexto();
  return nos;
}

/**
 * Transforma o texto guardado numa árvore de nós. As marcas não atravessam a quebra de
 * linha; marca sem par fica como texto; negrito dentro de itálico e o contrário valem.
 */
export function analisarTexto(texto: string): NoDoTexto[] {
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n');
  const nos: NoDoTexto[] = [];
  linhas.forEach((linha, n) => {
    if (n > 0) nos.push({ tipo: 'quebra' });
    nos.push(...analisarLinha(linha, new Set()));
  });
  return nos;
}

/** Os ids marcados com `@[id]`, na ordem e sem repetir. */
export function idsMarcados(texto: string): string[] {
  return [...new Set([...texto.matchAll(MENCOES)].map((m) => m[1]!))];
}

/** Quantas marcações `@[id]` o texto tem, contando as repetidas. */
export function totalDeMarcacoes(texto: string): number {
  return [...texto.matchAll(MENCOES)].length;
}

/**
 * Limpa o texto antes de gravar: quebras de linha no formato do sistema, sem espaço sobrando
 * nas pontas e no máximo uma linha em branco seguida.
 */
export function normalizarTexto(texto: string): string {
  return texto.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Uma marcação escolhida na lista do @: quem e como o nome apareceu no campo. */
export type Marcacao = { id: string; apelido: string };

/**
 * Do campo para o que se grava (RN-256): cada "@Apelido" escolhido na lista vira `@[id]`, se
 * o id é de alguém do grupo; um `@[id]` de quem não é do grupo vira texto comum, sem marcar
 * ninguém. Os apelidos mais compridos trocam primeiro, para "@Ana Paula" não virar "@Ana".
 *
 * @param membros os ids de quem está no grupo agora
 */
export function marcarNoTexto(texto: string, marcacoes: readonly Marcacao[], membros: ReadonlySet<string>): string {
  let saida = texto.replace(MENCOES, (inteira, id: string) => (membros.has(id) ? inteira : `@${id}`));
  const validas = marcacoes
    .filter((m) => membros.has(m.id) && m.apelido.trim().length > 0)
    .sort((a, b) => b.apelido.length - a.apelido.length);
  for (const m of validas) {
    const alvo = `@${m.apelido}`;
    let de = 0;
    for (;;) {
      const i = saida.indexOf(alvo, de);
      if (i < 0) break;
      // Só o nome inteiro: "@Ana" não marca dentro de "@Anabela".
      if (ehLetraOuNumero(saida[i + alvo.length])) {
        de = i + alvo.length;
        continue;
      }
      const troca = `@[${m.id}]`;
      saida = saida.slice(0, i) + troca + saida.slice(i + alvo.length);
      de = i + troca.length;
    }
  }
  return saida;
}

/** Envolve o trecho selecionado com a marca (os botões B e I do editor, RF-259). */
export function envolverSelecao(texto: string, inicio: number, fim: number, marca: '**' | '_'): { texto: string; inicio: number; fim: number } {
  const trecho = texto.slice(inicio, fim);
  // Espaço nas pontas da seleção fica de fora da marca, senão ela não vale.
  const antes = trecho.length - trecho.trimStart().length;
  const depois = trecho.length - trecho.trimEnd().length;
  const a = inicio + antes;
  const b = Math.max(a, fim - depois);
  const novo = texto.slice(0, a) + marca + texto.slice(a, b) + marca + texto.slice(b);
  return { texto: novo, inicio: a + marca.length, fim: b + marca.length };
}

/**
 * O @ que a pessoa está digitando (RF-261): o `@` no começo do texto ou depois de espaço, com
 * até 30 caracteres depois dele, sem quebra de linha, até o cursor.
 *
 * @returns onde o `@` está e o que vem depois dele, ou null se o cursor não está num @
 */
export function arrobaNoCursor(texto: string, cursor: number): { inicio: number; busca: string } | null {
  const antes = texto.slice(0, cursor);
  const m = /(^|\s)@([^\n@[\]]{0,30})$/u.exec(antes);
  if (!m) return null;
  return { inicio: m.index + m[1]!.length, busca: m[2]! };
}

function semAcento(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
}

/**
 * Quem aparece na lista do @: apelido que começa com a busca primeiro, depois os que têm a
 * busca no meio, sem diferença de acento e maiúscula. No máximo 8.
 */
export function filtrarPorApelido<T extends { apelido: string }>(pessoas: readonly T[], busca: string): T[] {
  const b = semAcento(busca.trim());
  if (!b) return pessoas.slice(0, 8);
  const comeca: T[] = [];
  const contem: T[] = [];
  for (const p of pessoas) {
    const a = semAcento(p.apelido);
    if (a.startsWith(b)) comeca.push(p);
    else if (a.includes(b)) contem.push(p);
  }
  return [...comeca, ...contem].slice(0, 8);
}
