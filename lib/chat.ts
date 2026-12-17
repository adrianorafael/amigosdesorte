/**
 * Tipos e regras puras do chat (caixa de mensagens, painel no computador e tela no celular).
 * Sem acesso a banco: serve ao servidor e ao navegador. O alvo de uma conversa anônima leva
 * só o grupo e o lado, nunca id de pessoa (regra 3); o de uma conversa com nome leva o id da
 * outra pessoa, que o servidor confere como membro do mesmo grupo.
 */
import { rota } from '@/lib/rotas';
import type { PessoaDoAvatar } from '@/lib/iniciais';

export type Lado = 'para-quem-tirei' | 'de-quem-me-tirou';

export type Alvo =
  | { tipo: 'privada'; grupoId: string; membroId: string }
  | { tipo: 'anonima'; grupoId: string; lado: Lado };

/** Uma linha da caixa de mensagens. `quando` em ISO; null quando ainda não há mensagem. */
export type ItemDaCaixa = {
  chave: string;
  alvo: Alvo;
  titulo: string;
  anonima: boolean;
  grupoNome: string;
  previa: string | null;
  minha: boolean;
  quando: string | null;
  novas: number;
  /** O avatar da outra pessoa, só na conversa com nome. Na anônima, sempre null (RF-256). */
  pessoa: PessoaDoAvatar | null;
};

export type MensagemDoChat = { id: number; texto: string; quando: string; minha: boolean };

/** Ações do menu ⋮ da conversa. */
export type AcoesDaConversa = { bloquear: boolean; desbloquear: boolean; silenciar: boolean; denunciar: boolean };

/** Uma conversa aberta, pronta para a tela. Nunca leva id, nome ou apelido de quem escreve anônimo. */
export type ConversaDoChat = {
  alvo: Alvo;
  titulo: string;
  anonima: boolean;
  grupoNome: string;
  /** Como a outra pessoa aparece em cada mensagem dela. */
  nomeDoOutro: string;
  explicacao: string;
  alerta: { texto: string; link: { alvo: Alvo | null; href: string; texto: string } | null } | null;
  /** Atalho para a outra forma de falar com a mesma pessoa (anônimo ou com nome). */
  trocar: { alvo: Alvo; texto: string } | null;
  lembrete: string | null;
  mensagens: MensagemDoChat[];
  podeEscrever: boolean;
  /** Por que não dá para escrever (grupo encerrado, bloqueio, silêncio, porta fechada). */
  aviso: string | null;
  placeholder: string;
  acoes: AcoesDaConversa;
  /** O avatar da outra pessoa, só na conversa com nome. Na anônima, sempre null (RF-256). */
  pessoa: PessoaDoAvatar | null;
};

/** Uma opção da tela de nova mensagem. */
export type OpcaoDeConversa = { alvo: Alvo; titulo: string; detalhe: string | null; pessoa: PessoaDoAvatar | null };
/**
 * Um grupo da nova mensagem. `anonimasDepois`: a pessoa participa do sorteio, que ainda não
 * aconteceu (as conversas anônimas abrem depois dele).
 */
export type GrupoDaNovaMensagem = { grupoId: string; nome: string; opcoes: OpcaoDeConversa[]; anonimasDepois: boolean };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LADOS: readonly Lado[] = ['para-quem-tirei', 'de-quem-me-tirou'];

export function chaveDoAlvo(alvo: Alvo): string {
  return alvo.tipo === 'privada' ? `p:${alvo.grupoId}:${alvo.membroId}` : `a:${alvo.grupoId}:${alvo.lado}`;
}

/**
 * O que abrir na janela do chat: a lista de conversas, a nova mensagem (de todos os grupos ou
 * de um só) ou uma conversa. O chat não tem tela própria: tudo acontece na janela do balão.
 */
export type Intencao = { tipo: 'lista' } | { tipo: 'nova'; grupoId: string | null } | Alvo;

/** Nome do cookie de curta duração que leva a intenção de um endereço antigo até a janela. */
export const COOKIE_ABRIR_CHAT = 'abrir-chat';
/** Um minuto basta para o redirecionamento chegar à página e a janela ler o cookie. */
export const DURACAO_DO_COOKIE_S = 60;

/**
 * O endereço de cada intenção. São os endereços antigos das telas de mensagens: hoje só
 * redirecionam para uma página que existe e abrem a janela do chat (links salvos, avisos,
 * notificações do navegador e navegação sem JS).
 */
export function rotaDaIntencao(i: Intencao): string {
  if (i.tipo === 'lista') return rota.caixaDeMensagens();
  if (i.tipo === 'nova') return i.grupoId ? rota.mensagens(i.grupoId) : rota.novaMensagem();
  if (i.tipo === 'privada') return rota.conversaPrivada(i.grupoId, i.membroId);
  return i.lado === 'para-quem-tirei' ? rota.paraQuemTirei(i.grupoId) : rota.deQuemMeTirou(i.grupoId);
}

/** O endereço que abre esta conversa na janela do chat. */
export function rotaDoAlvo(alvo: Alvo): string {
  return rotaDaIntencao(alvo);
}

const CAMINHOS_DO_CHAT: [RegExp, (m: RegExpMatchArray) => Intencao][] = [
  [/^\/mensagens\/?$/, () => ({ tipo: 'lista' })],
  [/^\/mensagens\/nova\/?$/, () => ({ tipo: 'nova', grupoId: null })],
  [/^\/grupos\/([^/]+)\/mensagens\/?$/, (m) => ({ tipo: 'nova', grupoId: m[1]! })],
  [/^\/grupos\/([^/]+)\/mensagens\/com\/([^/]+)\/?$/, (m) => ({ tipo: 'privada', grupoId: m[1]!, membroId: m[2]! })],
  [/^\/grupos\/([^/]+)\/mensagens\/(para-quem-tirei|de-quem-me-tirou)\/?$/, (m) => ({ tipo: 'anonima', grupoId: m[1]!, lado: m[2] as Lado })],
];

/**
 * A intenção de um endereço do chat (o inverso de `rotaDaIntencao`). Null para qualquer
 * outro caminho, ou quando os ids não têm o formato certo.
 */
export function intencaoDoCaminho(caminho: string): Intencao | null {
  const semAncora = caminho.split('#')[0]!.toLowerCase();
  for (const [re, montar] of CAMINHOS_DO_CHAT) {
    const m = semAncora.match(re);
    if (m) return intencaoValida(montar(m));
  }
  return null;
}

/** Confere uma intenção vinda do navegador ou do cookie. Fora do formato, null. */
export function intencaoValida(x: unknown): Intencao | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (o.tipo === 'lista') return { tipo: 'lista' };
  if (o.tipo === 'nova') {
    if (o.grupoId === null || o.grupoId === undefined) return { tipo: 'nova', grupoId: null };
    return grupoValido(o.grupoId) ? { tipo: 'nova', grupoId: o.grupoId } : null;
  }
  return alvoValido(x);
}

/** Um id de grupo no formato certo. */
export function grupoValido(x: unknown): x is string {
  return typeof x === 'string' && UUID.test(x);
}

/** Confere um alvo vindo do navegador. Qualquer coisa fora do formato vira null. */
export function alvoValido(x: unknown): Alvo | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (typeof o.grupoId !== 'string' || !UUID.test(o.grupoId)) return null;
  if (o.tipo === 'privada' && typeof o.membroId === 'string' && UUID.test(o.membroId)) {
    return { tipo: 'privada', grupoId: o.grupoId, membroId: o.membroId };
  }
  if (o.tipo === 'anonima' && LADOS.includes(o.lado as Lado)) return { tipo: 'anonima', grupoId: o.grupoId, lado: o.lado as Lado };
  return null;
}

/** Prévia de uma linha: espaços juntados e corte com reticências. */
export function previa(texto: string, max = 80): string {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return limpo;
  return limpo.slice(0, max - 1).trimEnd() + '…';
}

/** Mais recente primeiro; conversa sem mensagem vai para o fim, na ordem em que veio. */
export function ordenarConversas<T extends { quando: string | null }>(itens: T[]): T[] {
  return itens
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      if (a.item.quando && b.item.quando) return b.item.quando.localeCompare(a.item.quando) || a.i - b.i;
      if (a.item.quando) return -1;
      if (b.item.quando) return 1;
      return a.i - b.i;
    })
    .map((x) => x.item);
}

/** Quantas conversas têm mensagem nova (é o número da bolinha). */
export function conversasComNovas(itens: { novas: number }[]): number {
  return itens.filter((i) => i.novas > 0).length;
}

const FUSO = 'America/Sao_Paulo';
const dia = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });
const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' });
const diaCurto = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: 'numeric', month: 'short' });

/**
 * Hora curta da lista: "agora" no primeiro minuto, a hora no mesmo dia, "ontem", e
 * depois o dia ("12 de dez."). Sempre no fuso de São Paulo.
 */
export function horaCurta(iso: string, agora: Date = new Date()): string {
  const d = new Date(iso);
  const ms = agora.getTime() - d.getTime();
  if (ms >= 0 && ms < 60_000) return 'agora';
  const hoje = dia.format(agora);
  if (dia.format(d) === hoje) return hora.format(d);
  const ontem = dia.format(new Date(agora.getTime() - 86_400_000));
  if (dia.format(d) === ontem) return 'ontem';
  return diaCurto.format(d);
}

/** Hora de cada balão: só a hora no mesmo dia; com o dia nos outros. */
export function horaDaMensagem(iso: string, agora: Date = new Date()): string {
  const d = new Date(iso);
  if (dia.format(d) === dia.format(agora)) return hora.format(d);
  return `${diaCurto.format(d)}, ${hora.format(d)}`;
}

/** "1 conversa com mensagem nova" e variações, para leitor de tela. */
export function textoDeNovas(n: number): string {
  if (n === 0) return 'nenhuma mensagem nova';
  return n === 1 ? '1 conversa com mensagem nova' : `${n} conversas com mensagens novas`;
}
