'use server';
/**
 * Leituras do chat (painel no computador e telas no celular). Quem pede vem da sessão; o
 * alvo vindo do navegador é conferido no formato e, no servidor, como conversa da pessoa.
 * Leitura com limite por pessoa, porque o painel aberto busca de tempos em tempos. Enviar,
 * bloquear, silenciar e denunciar usam as ações de sempre (mensagens, mensagens-privadas,
 * denuncias). Nunca registra texto em log.
 */
import { exigirSessao } from '@/lib/acesso';
import { listarConversas, montarConversa, opcoesDeNovaMensagem } from '@/lib/dados/chat';
import { alvoValido, type ConversaDoChat, type GrupoDaNovaMensagem, type ItemDaCaixa } from '@/lib/chat';
import { consumir, HORA } from '@/lib/limite';
import { ERRO_INESPERADO, ERRO_LIMITE, type Resultado } from '@/lib/resultado';

/** Leituras por hora por pessoa: a busca a cada 15 s com duas abas abertas cabe com folga. */
const LEITURAS_POR_HORA = 900;

async function quemLe(): Promise<string | null> {
  const sessao = await exigirSessao();
  return (await consumir(`chat-leitura:${sessao.usuarioId}`, LEITURAS_POR_HORA, HORA)) ? sessao.usuarioId : null;
}

export async function carregarCaixa(): Promise<Resultado<ItemDaCaixa[]>> {
  const usuarioId = await quemLe();
  if (!usuarioId) return { erro: ERRO_LIMITE };
  return { ok: true, dados: await listarConversas(usuarioId) };
}

export async function abrirConversa(alvoBruto: unknown): Promise<Resultado<ConversaDoChat>> {
  const alvo = alvoValido(alvoBruto);
  if (!alvo) return { erro: ERRO_INESPERADO };
  const usuarioId = await quemLe();
  if (!usuarioId) return { erro: ERRO_LIMITE };
  const conversa = await montarConversa(usuarioId, alvo);
  if (!conversa) return { erro: 'Esta conversa não está disponível.' };
  return { ok: true, dados: conversa };
}

export async function carregarNovaMensagem(): Promise<Resultado<GrupoDaNovaMensagem[]>> {
  const usuarioId = await quemLe();
  if (!usuarioId) return { erro: ERRO_LIMITE };
  return { ok: true, dados: await opcoesDeNovaMensagem(usuarioId) };
}
