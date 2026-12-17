/**
 * Escolha dos avisos (spec 0006, RF-272 e seção 3): as linhas de "O que avisar", os tipos de
 * cada uma e o padrão de quem nunca mexeu. Sem linha em `preferencias_avisos`, vale o padrão
 * daqui. A lista de categorias é a mesma do `check` do banco (migração
 * 20261218000060_preferencias_avisos); `tests/unit/preferencias-de-avisos.test.ts` confere
 * que todo tipo de aviso está numa linha ou entre os sempre ligados.
 *
 * Módulo puro: usado pelo servidor, pela tela e pelos testes.
 */
import type { TipoAviso } from '@/lib/dados/avisos';

export type Canal = 'no_site' | 'no_navegador';

export type CategoriaDeAviso =
  | 'mural_post' | 'mural_mencao' | 'mural_comentario' | 'mural_curtida' | 'mural_fixado'
  | 'mensagem_privada' | 'mensagem_anonima' | 'sorteio' | 'lembretes' | 'quem_entrou' | 'amigos_kids';

export type LinhaDeAviso = {
  chave: CategoriaDeAviso;
  rotulo: string;
  tipos: readonly TipoAviso[];
  padrao: { no_site: boolean; no_navegador: boolean };
};

const LIGADO = { no_site: true, no_navegador: true } as const;

/** As linhas de "O que avisar", na ordem da tela. */
export const LINHAS_DE_AVISO: readonly LinhaDeAviso[] = [
  { chave: 'mural_post', rotulo: 'Posts novos no mural', tipos: ['mural_post'], padrao: LIGADO },
  { chave: 'mural_mencao', rotulo: 'Quando me marcam', tipos: ['mural_mencao'], padrao: LIGADO },
  { chave: 'mural_comentario', rotulo: 'Comentários nos meus posts', tipos: ['mural_comentario'], padrao: LIGADO },
  { chave: 'mural_curtida', rotulo: 'Curtidas nos meus posts', tipos: ['mural_curtida'], padrao: { no_site: true, no_navegador: false } },
  { chave: 'mural_fixado', rotulo: 'Post fixado', tipos: ['mural_fixado'], padrao: LIGADO },
  { chave: 'mensagem_privada', rotulo: 'Mensagens privadas', tipos: ['mensagem_privada'], padrao: LIGADO },
  { chave: 'mensagem_anonima', rotulo: 'Mensagens anônimas', tipos: ['mensagem_anonima'], padrao: LIGADO },
  { chave: 'sorteio', rotulo: 'Sorteio', tipos: ['sorteio_feito', 'sorteio_refeito', 'sorteio_desfeito'], padrao: LIGADO },
  { chave: 'lembretes', rotulo: 'Lembretes', tipos: ['lembrete_lista', 'lembrete_porta', 'lembrete_troca', 'lembrete_sortear'], padrao: LIGADO },
  { chave: 'quem_entrou', rotulo: 'Quem entrou no meu grupo (quem organiza)', tipos: ['membro_entrou', 'grupo_cheio', 'todos_entraram'], padrao: LIGADO },
  { chave: 'amigos_kids', rotulo: 'Amigos Kids', tipos: ['kids_ligado', 'kids_desligado', 'kids_convite_aceito', 'kids_convite_recusado', 'kids_sorteio_feito', 'kids_sorteio_refeito', 'kids_sorteio_desfeito', 'kids_crianca_removida'], padrao: LIGADO },
];

/** Avisos que mudam o que a pessoa pode fazer: sempre saem, sem caixa. */
export const TIPOS_SEMPRE_LIGADOS: readonly TipoAviso[] = [
  'removido', 'grupo_excluido', 'grupo_reaberto', 'organizacao_transferida', 'conta_restrita',
  'conta_bloqueada', 'conta_desbloqueada', 'conta_reativada',
  'atendimento_respondido', 'alerta_administracao',
  // O convite para cuidar de uma criança só se responde pelo aviso: não dá para desligar.
  'kids_convite_responsavel',
  // Spec 0003, seção 16: bloqueio e suspensão do grupo sempre avisam.
  'grupo_bloqueado', 'grupo_desbloqueado', 'grupo_suspenso', 'grupo_reativado',
];

/** As chaves das linhas, na ordem da tela (a lista fechada do banco). */
export const CATEGORIAS_DE_AVISO: readonly CategoriaDeAviso[] = LINHAS_DE_AVISO.map((l) => l.chave);

/** O valor vindo do navegador é uma das categorias da lista? */
export function ehCategoriaDeAviso(valor: unknown): valor is CategoriaDeAviso {
  return typeof valor === 'string' && (CATEGORIAS_DE_AVISO as readonly string[]).includes(valor);
}

/** A linha de um tipo de aviso, ou null para os sempre ligados. */
export function linhaDoTipo(tipo: TipoAviso): LinhaDeAviso | null {
  return LINHAS_DE_AVISO.find((l) => l.tipos.includes(tipo)) ?? null;
}

export type EscolhaDeAviso = { no_site: boolean; no_navegador: boolean };
export type EscolhasDeAvisos = Partial<Record<CategoriaDeAviso, Partial<EscolhaDeAviso>>>;

/**
 * O que vale para um tipo: a escolha gravada, canal a canal, ou o padrão da linha. Os
 * sempre ligados ignoram qualquer escolha (RN-262 não vale para eles).
 */
export function escolhaDoTipo(tipo: TipoAviso, escolhas: EscolhasDeAvisos): EscolhaDeAviso {
  const linha = linhaDoTipo(tipo);
  if (!linha) return { no_site: true, no_navegador: true };
  const gravada = escolhas[linha.chave] ?? {};
  return {
    no_site: gravada.no_site ?? linha.padrao.no_site,
    no_navegador: gravada.no_navegador ?? linha.padrao.no_navegador,
  };
}
