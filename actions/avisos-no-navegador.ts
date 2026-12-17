'use server';
/** Avisos no navegador (Web Push): ligar, desligar e conferir este aparelho. */
import { headers } from 'next/headers';
import { z } from 'zod';
import { exigirSessao } from '@/lib/acesso';
import { consumir, HORA } from '@/lib/limite';
import { chavePublicaDoPush, lembrarInscricaoDesteAparelho } from '@/lib/push';
import { inscricaoAtiva, removerInscricao, salvarInscricao } from '@/lib/dados/inscricoes-push';
import { enderecoDePushAceito, resumirNavegador } from '@/lib/textos-do-push';
import { ERRO_LIMITE, type Resultado } from '@/lib/resultado';

const BASE64URL = /^[A-Za-z0-9_-]+=*$/;
const endereco = z.string().max(1000).refine(enderecoDePushAceito);
const esquemaInscricao = z.object({
  endpoint: endereco,
  keys: z.object({
    p256dh: z.string().min(40).max(200).regex(BASE64URL),
    auth: z.string().min(8).max(100).regex(BASE64URL),
  }),
});

const NAO_DEU = 'Não deu para ligar os avisos neste navegador. Tente de novo em instantes.';

/** Grava a inscrição deste aparelho para quem está logado. */
export async function ligarAvisosNoNavegador(inscricao: unknown): Promise<Resultado> {
  const sessao = await exigirSessao();
  if (!chavePublicaDoPush()) return { erro: NAO_DEU };
  const v = esquemaInscricao.safeParse(inscricao);
  if (!v.success) return { erro: NAO_DEU };
  if (!(await consumir(`push-inscricao:${sessao.usuarioId}`, 20, HORA))) return { erro: ERRO_LIMITE };
  const navegador = resumirNavegador((await headers()).get('user-agent'));
  const id = await salvarInscricao(sessao.usuarioId, { endpoint: v.data.endpoint, p256dh: v.data.keys.p256dh, auth: v.data.keys.auth }, navegador);
  await lembrarInscricaoDesteAparelho(id);
  return { ok: true };
}

/** Apaga a inscrição deste aparelho (só se for de quem está logado). */
export async function desligarAvisosNoNavegador(endpoint: unknown): Promise<Resultado> {
  const sessao = await exigirSessao();
  const v = endereco.safeParse(endpoint);
  if (v.success) await removerInscricao(sessao.usuarioId, v.data);
  return { ok: true };
}

/** Este aparelho está recebendo os avisos de quem está logado? */
export async function avisosLigadosNesteAparelho(endpoint: unknown): Promise<boolean> {
  const sessao = await exigirSessao();
  const v = endereco.safeParse(endpoint);
  return v.success ? inscricaoAtiva(sessao.usuarioId, v.data) : false;
}
