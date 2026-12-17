/**
 * Regras puras de Administração > Grupos (spec 0003, seção 16): filtros, cursores, nomes
 * dos estados e o texto de cada evento da auditoria do grupo. Sem banco e sem
 * `server-only`, para o teste unitário e para os componentes.
 */

/** Estado do grupo para a administração. */
export type SituacaoAdmin = 'normal' | 'bloqueado' | 'suspenso';
export type EstadoDoGrupo = 'aberto' | 'sorteado' | 'encerrado';

export const ESTADOS: Record<'todos' | EstadoDoGrupo, string> = {
  todos: 'Todos',
  aberto: 'Aberto',
  sorteado: 'Sorteado',
  encerrado: 'Encerrado',
};

export const SITUACOES: Record<'todas' | SituacaoAdmin, string> = {
  todas: 'Todas',
  normal: 'Normal',
  bloqueado: 'Bloqueado',
  suspenso: 'Suspenso',
};

export type FiltroDeGrupos = { estado: 'todos' | EstadoDoGrupo; situacao: 'todas' | SituacaoAdmin };

export const GRUPOS_POR_PAGINA = 30;
export const EVENTOS_POR_PAGINA = 50;

/** Filtro vindo do navegador: o que não for da lista vira "todos". */
export function lerFiltroDeGrupos(estado: unknown, situacao: unknown): FiltroDeGrupos {
  return {
    estado: typeof estado === 'string' && estado in ESTADOS ? (estado as FiltroDeGrupos['estado']) : 'todos',
    situacao: typeof situacao === 'string' && situacao in SITUACOES ? (situacao as FiltroDeGrupos['situacao']) : 'todas',
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Cursor da lista: data de criação e id do último grupo mostrado, em base64url. */
export function codificarCursorDeGrupos(criadoEm: Date, id: string): string {
  return Buffer.from(`${criadoEm.toISOString()}|${id}`).toString('base64url');
}

/** @returns null para cursor ausente ou adulterado (volta ao começo da lista). */
export function decodificarCursorDeGrupos(cursor: unknown): { criadoEm: Date; id: string } | null {
  if (typeof cursor !== 'string' || !cursor || cursor.length > 200) return null;
  const [data, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  if (!data || !id || !UUID.test(id)) return null;
  const criadoEm = new Date(data);
  return Number.isNaN(criadoEm.getTime()) ? null : { criadoEm, id };
}

/** Grupos de tipos de evento para o filtro "Tipo de ação". */
export const TIPOS_DE_EVENTO = {
  todos: { rotulo: 'Todas as ações', prefixos: null },
  grupo: { rotulo: 'Grupo e convite', prefixos: ['grupo', 'convite', 'organizacao'] },
  pessoas: { rotulo: 'Entradas e saídas', prefixos: ['membro'] },
  sorteio: { rotulo: 'Sorteio e casais', prefixos: ['sorteio', 'casal'] },
  mural: { rotulo: 'Mural', prefixos: ['mural'] },
  denuncias: { rotulo: 'Denúncias', prefixos: ['denuncia'] },
  kids: { rotulo: 'Amigos Kids', prefixos: ['kids'] },
  administracao: { rotulo: 'Administração', prefixos: ['admin'] },
} as const satisfies Record<string, { rotulo: string; prefixos: readonly string[] | null }>;

export type TipoDeEvento = keyof typeof TIPOS_DE_EVENTO;

export type FiltroDeEventos = { tipo: TipoDeEvento; pessoa: string | null; de: string | null; ate: string | null };

/** Os prefixos de `eventos_dos_grupos.tipo` de um filtro; null é sem filtro. */
export function prefixosDoFiltro(tipo: TipoDeEvento): string[] | null {
  const p = TIPOS_DE_EVENTO[tipo].prefixos;
  return p ? [...p] : null;
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;

function diaValido(v: unknown): string | null {
  if (typeof v !== 'string' || !DIA.test(v)) return null;
  const d = new Date(`${v}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
}

/** Filtro da auditoria vindo do navegador. Período invertido é trocado de ordem. */
export function lerFiltroDeEventos(bruto: { tipo?: unknown; pessoa?: unknown; de?: unknown; ate?: unknown }): FiltroDeEventos {
  const tipo = typeof bruto.tipo === 'string' && bruto.tipo in TIPOS_DE_EVENTO ? (bruto.tipo as TipoDeEvento) : 'todos';
  const pessoa = typeof bruto.pessoa === 'string' && UUID.test(bruto.pessoa) ? bruto.pessoa : null;
  let de = diaValido(bruto.de);
  let ate = diaValido(bruto.ate);
  if (de && ate && de > ate) [de, ate] = [ate, de];
  return { tipo, pessoa, de, ate };
}

/** Medidas que a administração aplica num grupo. */
export type MedidaDeGrupo = 'bloquear' | 'desbloquear' | 'suspender' | 'reativar';
export const MEDIDAS_DE_GRUPO: readonly MedidaDeGrupo[] = ['bloquear', 'desbloquear', 'suspender', 'reativar'];

/** Quais medidas cabem no estado atual do grupo. */
export function medidasPossiveis(bloqueado: boolean, suspenso: boolean): MedidaDeGrupo[] {
  return [bloqueado ? 'desbloquear' : 'bloquear', suspenso ? 'reativar' : 'suspender'];
}

/** Motivo da medida no grupo: opcional, até 500 caracteres. Vazio vira null. */
export function motivoOpcional(v: unknown): string | null | false {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') return false;
  const t = v.trim();
  if (!t) return null;
  return t.length <= 500 ? t : false;
}

const CAMPOS: Record<string, string> = {
  nome: 'nome', descricao: 'descrição', capa: 'capa', limite: 'limite de pessoas', data_troca: 'dia da troca',
  valor: 'valor', local: 'local', organizador_participa: 'quem organiza participa', evitar_par_anterior: 'evitar o par do ano passado',
  entrar_pelo_celular: 'entrar pelo celular',
};

const MOTIVOS_DO_CANCELAMENTO: Record<string, string> = {
  membro_removido: 'alguém foi tirado do grupo',
  conta_excluida: 'alguém excluiu a conta',
  crianca_saiu: 'uma criança saiu',
};

const TIPOS_DE_DENUNCIA: Record<string, string> = {
  grupo: 'do grupo', capa: 'da capa', recado: 'de post', comentario: 'de comentário', apelido: 'de apelido', desejo: 'de item de lista',
  mensagem_anonima: 'de mensagem anônima', mensagem_privada: 'de mensagem com nome',
};

const ROTULOS: Record<string, string> = {
  'grupo.criado': 'criou o grupo',
  'grupo.editado': 'editou o grupo',
  'grupo.encerrado': 'encerrou o grupo',
  'convite.gerado': 'gerou um código de convite',
  'organizacao.transferida': 'passou a organização para {alvo}',
  'membro.entrou': 'entrou no grupo',
  'membro.saiu': 'saiu do grupo',
  'membro.removido': 'tirou {alvo} do grupo',
  'casal.marcado': 'marcou um casal que não se tira',
  'casal.desmarcado': 'desmarcou um casal que não se tira',
  'sorteio.feito': 'fez o sorteio',
  'sorteio.refeito': 'refez o sorteio',
  'sorteio.desfeito': 'desfez o sorteio',
  'sorteio.cancelado': 'sorteio cancelado',
  'mural.post': 'postou no mural',
  'mural.post_apagado': 'apagou um post de {alvo}',
  'mural.fixado': 'fixou no topo um post de {alvo}',
  'mural.desafixado': 'tirou do topo um post de {alvo}',
  'mural.comentario': 'comentou um post',
  'mural.comentario_apagado': 'apagou um comentário de {alvo}',
  'mural.curtida': 'curtiu um post',
  'mural.curtida_desfeita': 'desfez a curtida de um post',
  'denuncia.recebida': 'denúncia recebida',
  'kids.ligado': 'ligou o Amigos Kids',
  'kids.desligado': 'desligou o Amigos Kids',
  'kids.irmaos': 'mudou a chave Irmãos podem se tirar',
  'kids.crianca_cadastrada': 'cadastrou uma criança',
  'kids.crianca_editada': 'editou os dados de uma criança',
  'kids.crianca_removida': 'tirou uma criança do Amigos Kids',
  'kids.responsavel_convidado': 'convidou {alvo} para dividir o cuidado de uma criança',
  'kids.responsavel_aceitou': 'aceitou dividir o cuidado de uma criança',
  'kids.responsavel_saiu': 'deixou de cuidar de uma criança',
  'kids.convite_desfeito': 'desfez o convite de {alvo} para cuidar de uma criança',
  'kids.par_marcado': 'marcou um par de crianças que não se tira',
  'kids.par_desmarcado': 'desmarcou um par de crianças',
  'kids.sorteio_feito': 'fez o sorteio das crianças',
  'kids.sorteio_refeito': 'refez o sorteio das crianças',
  'kids.sorteio_desfeito': 'desfez o sorteio das crianças',
  'kids.sorteio_cancelado': 'sorteio das crianças cancelado',
  'admin.grupo_bloqueado': 'bloqueou o grupo',
  'admin.grupo_desbloqueado': 'desbloqueou o grupo',
  'admin.grupo_suspenso': 'suspendeu o grupo',
  'admin.grupo_reativado': 'reativou o grupo',
  'admin.ver_como_organizador': 'viu o grupo como quem organiza vê, só para leitura',
};

/**
 * "Ver como organizador" (spec 0003, seção 17): cada abertura fica na auditoria do grupo e na da
 * administração, no máximo uma a cada 30 minutos por grupo e administrador.
 */
export const JANELA_DO_VER_COMO_MINUTOS = 30;

/** Registra de novo só sem registro ou com o último há 30 minutos ou mais (relógio do banco). */
export function precisaRegistrarVerComo(ultimo: Date | null, agora: Date): boolean {
  if (!ultimo) return true;
  return agora.getTime() - ultimo.getTime() >= JANELA_DO_VER_COMO_MINUTOS * 60_000;
}

/** Tipos que já têm texto, para o teste conferir. */
export const TIPOS_COM_ROTULO = Object.keys(ROTULOS);

/** Marca, no texto da ação, onde entra o nome de quem sofreu a ação. */
export const MARCA_DO_ALVO = '{alvo}';

/**
 * Divide o texto da ação em volta do nome de quem sofreu. Sem essa pessoa (ou quando ela é a
 * mesma que fez), a marca sai junto com o "de" ou "para" antes dela.
 */
export function partesDaAcao(acao: string, temAlvo: boolean): [string, string] | [string] {
  if (!acao.includes(MARCA_DO_ALVO)) return [acao];
  if (!temAlvo) return [acao.replace(/ (de|para) \{alvo\}| \{alvo\}/, '')];
  const [antes = '', depois = ''] = acao.split(MARCA_DO_ALVO);
  return [antes, depois];
}

/**
 * O texto do evento, sem quem fez (a tela põe o nome antes); quem sofreu entra no lugar de
 * `{alvo}` (partesDaAcao). Nunca entrega par, texto de post ou nome de criança: os detalhes
 * só têm número do sorteio, campos mudados, tipo de denúncia, motivo da administração.
 */
export function descreverEvento(tipo: string, detalhes: Record<string, unknown>): { acao: string; extra: string | null } {
  const acao = ROTULOS[tipo] ?? tipo;
  const partes: string[] = [];
  if (typeof detalhes.numero === 'number') partes.push(`número ${detalhes.numero}`);
  if (Array.isArray(detalhes.campos)) {
    const c = detalhes.campos.filter((x): x is string => typeof x === 'string').map((x) => CAMPOS[x] ?? x);
    if (c.length) partes.push(c.join(', '));
  }
  if (typeof detalhes.motivo === 'string') {
    partes.push(tipo.startsWith('admin.') ? `motivo: ${detalhes.motivo}` : MOTIVOS_DO_CANCELAMENTO[detalhes.motivo] ?? detalhes.motivo);
  }
  if (tipo === 'denuncia.recebida' && typeof detalhes.tipo === 'string') partes.push(TIPOS_DE_DENUNCIA[detalhes.tipo] ?? detalhes.tipo);
  if (tipo === 'kids.irmaos' && typeof detalhes.ligado === 'boolean') partes.push(detalhes.ligado ? 'ligada' : 'desligada');
  if (typeof detalhes.post === 'number') partes.push(`post nº ${detalhes.post}`);
  return { acao, extra: partes.length ? partes.join(' · ') : null };
}
