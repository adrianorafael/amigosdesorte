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

/** Vínculo aceito entre uma criança e um adulto responsável. */
export type VinculoAceito = { criancaId: string; usuarioId: string };

/**
 * RN-55: pares de irmãos, isto é, crianças com pelo menos um responsável aceito em comum.
 * Recebe só os vínculos aceitos (convite pendente não conta). Cada par sai uma vez, com o
 * menor id primeiro, em ordem estável.
 */
export function paresDeIrmaos(vinculos: VinculoAceito[]): Array<[string, string]> {
  const porAdulto = new Map<string, Set<string>>();
  for (const v of vinculos) {
    const s = porAdulto.get(v.usuarioId) ?? new Set<string>();
    s.add(v.criancaId);
    porAdulto.set(v.usuarioId, s);
  }
  const pares = new Map<string, [string, string]>();
  for (const filhos of porAdulto.values()) {
    const ids = [...filhos].sort();
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i]!;
        const b = ids[j]!;
        pares.set(`${a}\u0000${b}`, [a, b]);
      }
    }
  }
  return [...pares.values()].sort((x, y) => (x[0] === y[0] ? x[1].localeCompare(y[1]) : x[0].localeCompare(y[0])));
}

/** Mínimo de crianças para o sorteio das crianças (RN-60). */
export const MINIMO_CRIANCAS = 3;
/** Sorteios kids por grupo a cada 24 horas, contados à parte do sorteio dos adultos (RN-61). */
export const SORTEIOS_KIDS_POR_DIA = 5;
/** Pares que não se tiram marcados por quem organiza o Amigos Kids (RN-57). */
export const MAX_PARES_KIDS = 50;

export type ErroSorteioKids =
  | { erro: 'poucas_criancas' }
  | { erro: 'opcoes_insuficientes'; nome: string }
  | { erro: 'inviavel' }
  | { erro: 'estado' };

/** Frases da RN-60, sem artigo antes do nome da criança. */
export function textoDoErroKids(e: ErroSorteioKids): string {
  switch (e.erro) {
    case 'poucas_criancas':
      return 'Precisa de pelo menos 3 crianças para sortear. Chame mais uma família e tente de novo.';
    case 'opcoes_insuficientes':
      return `Com irmãos e pares que não se tiram, ${e.nome} só teria uma criança para tirar. Chame mais uma família ou tire um par da lista.`;
    case 'inviavel':
      return 'Com essas regras não dá para fechar o sorteio das crianças. Chame mais uma família ou tire um par da lista.';
    case 'estado':
      return 'O Amigos Kids mudou enquanto você olhava. Atualize a página e tente de novo.';
  }
}

/** A caixa "Sortear as crianças do Amigos Kids junto" no sorteio dos adultos. */
export type KidsJunto = { pronto: true } | { pronto: false; motivo: string };

/**
 * Se o sorteio dos adultos mostra a caixa de sortear as crianças junto, e marcada ou não.
 * Null esconde a caixa: Amigos Kids desligado, ou quem sorteia não organiza o Amigos Kids
 * (a mesma regra do sorteio das crianças, RN-48). Sem crianças prontas ou com o sorteio
 * das crianças já feito, a caixa aparece desmarcada e travada, com o motivo.
 */
export function kidsJuntoDoSorteio(kids: {
  ativo: boolean;
  organizoOKids: boolean;
  sorteado: boolean;
  criancasProntas: number;
}): KidsJunto | null {
  if (!kids.ativo || !kids.organizoOKids) return null;
  if (kids.sorteado) return { pronto: false, motivo: 'O sorteio das crianças já foi feito.' };
  if (kids.criancasProntas < MINIMO_CRIANCAS) {
    return { pronto: false, motivo: `${criancas(kids.criancasProntas)} até agora. Precisa de pelo menos 3 crianças para sortear.` };
  }
  return { pronto: true };
}
