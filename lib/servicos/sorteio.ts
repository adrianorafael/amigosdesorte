/**
 * Sorteio do amigo secreto (spec 0001, RN-26 e RN-27). Função pura: não conhece
 * Next, Supabase nem banco. Recebe os participantes, os pares proibidos e a fonte
 * de aleatoriedade, e devolve os pares ou um erro tipado.
 *
 * Garantias:
 *   - ninguém tira a si mesmo nem alguém com quem tem exclusão;
 *   - cada pessoa tem pelo menos 2 opções, para a organizadora não conseguir forçar
 *     (e portanto descobrir) um par pelas regras;
 *   - todo resultado válido tem a mesma chance (rejeição sobre Fisher-Yates);
 *   - a regra "não repetir o par do ano anterior" só entra em grupo com pelo menos
 *     6 pessoas e quando, com ela, cada pessoa ainda tem pelo menos 3 opções. Fora
 *     disso ela é ignorada antes de tentar. O resultado não diz se ela valeu: em grupo
 *     pequeno, saber que ela caiu revelaria quem tirou quem no ano anterior.
 */

/** Uma pessoa do sorteio. `apelido` só entra na mensagem de erro. */
export type Participante = { id: string; apelido: string };

/** Par dirigido: `quemTira` não pode tirar `quemRecebe`. */
export type ParDirigido = { quemTira: string; quemRecebe: string };

/** Um par sorteado. */
export type ParSorteado = { quemTira: string; quemRecebe: string };

/** Fonte de aleatoriedade: inteiro uniforme em [0, max). Em produção, crypto.randomInt. */
export type Aleatorio = (max: number) => number;

export type EntradaSorteio = {
  participantes: Participante[];
  /** Exclusões rígidas (casais), já nos dois sentidos ou não: a função espelha. */
  exclusoes: Array<[string, string]>;
  /** Pares do ano anterior a evitar (dirigidos). Regra flexível e silenciosa. */
  paresAnteriores?: ParDirigido[];
  aleatorio: Aleatorio;
  /** Teto de tentativas da rejeição. Padrão 2.000 (RN-27). */
  tentativas?: number;
};

export type ResultadoSorteio =
  | { ok: true; pares: ParSorteado[] }
  | { ok: false; erro: 'poucos_participantes' }
  | { ok: false; erro: 'opcoes_insuficientes'; apelido: string }
  | { ok: false; erro: 'inviavel' };

/** Mínimo de participantes para sortear (RN-26). */
export const MINIMO_PARTICIPANTES = 3;
/** Mínimo de opções de cada pessoa (RN-27, passo 2). */
export const MINIMO_OPCOES = 2;
/** Mínimo de participantes para a regra do ano anterior entrar. */
export const MINIMO_PARTICIPANTES_PAR_ANTERIOR = 6;
/** Mínimo de opções de cada pessoa, com a regra do ano anterior, para ela entrar. */
export const MINIMO_OPCOES_PAR_ANTERIOR = 3;

const chave = (a: string, b: string) => `${a}\u0000${b}`;

/** Monta, para cada índice, o conjunto de índices que ele pode tirar. */
function montarOpcoes(ids: string[], proibidos: Set<string>): number[][] {
  return ids.map((quem, i) =>
    ids.flatMap((outro, j) => (i !== j && !proibidos.has(chave(quem, outro)) ? [j] : [])),
  );
}

/** Embaralha uma cópia (Fisher-Yates) com a fonte injetada. */
function embaralhar<T>(lista: T[], aleatorio: Aleatorio): T[] {
  const copia = lista.slice();
  for (let i = copia.length - 1; i > 0; i--) {
    const j = aleatorio(i + 1);
    const tmp = copia[i] as T;
    copia[i] = copia[j] as T;
    copia[j] = tmp;
  }
  return copia;
}

/**
 * Emparelhamento perfeito no grafo bipartido "quem tira → quem pode receber"
 * (algoritmo de Kuhn). A ordem de visita pode vir embaralhada para a reserva.
 *
 * @returns `destino[i]` = índice que i tira, ou null se não existe emparelhamento.
 */
function emparelhar(opcoes: number[][], aleatorio?: Aleatorio): number[] | null {
  const n = opcoes.length;
  const donoDoDestino: number[] = new Array(n).fill(-1);
  const ordem = aleatorio ? embaralhar([...Array(n).keys()], aleatorio) : [...Array(n).keys()];
  const listas = aleatorio ? opcoes.map((o) => embaralhar(o, aleatorio)) : opcoes;

  const tentar = (i: number, visto: boolean[]): boolean => {
    for (const j of listas[i] ?? []) {
      if (visto[j]) continue;
      visto[j] = true;
      const atual = donoDoDestino[j] ?? -1;
      if (atual === -1 || tentar(atual, visto)) {
        donoDoDestino[j] = i;
        return true;
      }
    }
    return false;
  };

  for (const i of ordem) {
    if (!tentar(i, new Array(n).fill(false))) return null;
  }
  const destino: number[] = new Array(n).fill(-1);
  donoDoDestino.forEach((i, j) => {
    destino[i] = j;
  });
  return destino;
}

/** Confere o resultado: permutação, sem ponto fixo, sem par proibido. */
function conferir(destino: number[], opcoes: number[][]): boolean {
  const n = destino.length;
  const usados = new Set<number>();
  for (let i = 0; i < n; i++) {
    const j = destino[i];
    if (j === undefined || j < 0 || j >= n || j === i || usados.has(j)) return false;
    if (!(opcoes[i] ?? []).includes(j)) return false;
    usados.add(j);
  }
  return usados.size === n;
}

type Tentativa =
  | { ok: true; destino: number[] }
  | { ok: false; erro: 'opcoes_insuficientes'; indice: number }
  | { ok: false; erro: 'inviavel' };

function tentarComRegras(
  ids: string[],
  proibidos: Set<string>,
  aleatorio: Aleatorio,
  tentativas: number,
): Tentativa {
  const opcoes = montarOpcoes(ids, proibidos);
  const pobre = opcoes.findIndex((o) => o.length < MINIMO_OPCOES);
  if (pobre !== -1) return { ok: false, erro: 'opcoes_insuficientes', indice: pobre };
  if (!emparelhar(opcoes)) return { ok: false, erro: 'inviavel' };

  // Rejeição: cada permutação válida tem a mesma chance.
  const indices = [...Array(ids.length).keys()];
  for (let t = 0; t < tentativas; t++) {
    const destino = embaralhar(indices, aleatorio);
    if (conferir(destino, opcoes)) return { ok: true, destino };
  }
  // Reserva: emparelhamento com ordens de visita embaralhadas.
  const reserva = emparelhar(opcoes, aleatorio);
  if (reserva && conferir(reserva, opcoes)) return { ok: true, destino: reserva };
  return { ok: false, erro: 'inviavel' };
}

/**
 * Faz o sorteio.
 *
 * @param entrada - Participantes, exclusões, pares do ano anterior e a fonte de
 *   aleatoriedade.
 * @returns Os pares, ou o erro tipado. Nunca lança por regra de negócio.
 * @throws Error só se a conferência final falhar, o que indicaria defeito aqui.
 */
export function sortear(entrada: EntradaSorteio): ResultadoSorteio {
  const { participantes, exclusoes, aleatorio } = entrada;
  const tentativas = entrada.tentativas ?? 2000;
  if (participantes.length < MINIMO_PARTICIPANTES) return { ok: false, erro: 'poucos_participantes' };

  const ids = participantes.map((p) => p.id);
  const presentes = new Set(ids);
  const rigidos = new Set<string>();
  for (const [a, b] of exclusoes) {
    if (!presentes.has(a) || !presentes.has(b)) continue;
    rigidos.add(chave(a, b));
    rigidos.add(chave(b, a));
  }
  const comAnterior = new Set(rigidos);
  for (const p of entrada.paresAnteriores ?? []) {
    if (presentes.has(p.quemTira) && presentes.has(p.quemRecebe)) comAnterior.add(chave(p.quemTira, p.quemRecebe));
  }

  // A regra do ano anterior só entra com folga, decidida antes de sortear. Se mesmo
  // assim ela fechar o sorteio, ele sai sem ela, sem sinal para quem chama.
  const usarAnterior =
    comAnterior.size > rigidos.size &&
    ids.length >= MINIMO_PARTICIPANTES_PAR_ANTERIOR &&
    montarOpcoes(ids, comAnterior).every((o) => o.length >= MINIMO_OPCOES_PAR_ANTERIOR);
  let resultado = tentarComRegras(ids, usarAnterior ? comAnterior : rigidos, aleatorio, tentativas);
  let aplicada = usarAnterior;
  if (!resultado.ok && usarAnterior) {
    resultado = tentarComRegras(ids, rigidos, aleatorio, tentativas);
    aplicada = false;
  }

  // Daqui para baixo, todo erro vem das regras rígidas: o ano anterior não muda a resposta.
  if (!resultado.ok) {
    if (resultado.erro === 'opcoes_insuficientes') {
      return { ok: false, erro: 'opcoes_insuficientes', apelido: participantes[resultado.indice]?.apelido ?? '' };
    }
    return { ok: false, erro: 'inviavel' };
  }

  const destino = resultado.destino;
  const opcoesFinais = montarOpcoes(ids, aplicada ? comAnterior : rigidos);
  if (!conferir(destino, opcoesFinais)) throw new Error('Sorteio inconsistente.');
  const pares = destino.map((j, i) => ({ quemTira: ids[i] as string, quemRecebe: ids[j] as string }));
  return { ok: true, pares };
}
