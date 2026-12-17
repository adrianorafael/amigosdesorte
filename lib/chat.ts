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
export type GrupoDaNovaMensagem = { grupoId: string; nome: string; opcoes: OpcaoDeConversa[] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LADOS: readonly Lado[] = ['para-quem-tirei', 'de-quem-me-tirou'];

export function chaveDoAlvo(alvo: Alvo): string {
  return alvo.tipo === 'privada' ? `p:${alvo.grupoId}:${alvo.membroId}` : `a:${alvo.grupoId}:${alvo.lado}`;
}

/** A tela própria da conversa (celular, ou link sem JS). */
export function rotaDoAlvo(alvo: Alvo): string {
  if (alvo.tipo === 'privada') return rota.conversaPrivada(alvo.grupoId, alvo.membroId);
  return alvo.lado === 'para-quem-tirei' ? rota.paraQuemTirei(alvo.grupoId) : rota.deQuemMeTirou(alvo.grupoId);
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
