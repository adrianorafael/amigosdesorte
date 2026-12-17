/** Partes do fluxo do convite usadas pelas ações. Não são ações: não ficam em 'use server'. */
import 'server-only';
import { redirect } from 'next/navigation';
import { estourou, registrar, consumir, MINUTO, HORA, DIA } from '@/lib/limite';
import { entrarPeloCodigo, TEXTO_DA_RECUSA } from '@/lib/dados/entrada';
import { lerCodigoPendente, apagarCodigoPendente } from '@/lib/convite-pendente';
import { rota } from '@/lib/rotas';
import { recusaDeEscrita } from '@/lib/dados/medidas';
import { marcarMomentoDoConvite } from '@/lib/push';
import { ERRO_LIMITE, type Resultado } from '@/lib/resultado';

/** Confere os limites de códigos inexistentes por IP (e por pessoa, se logada). */
export async function codigoErradoEstourou(ip: string, usuarioId: string | null): Promise<boolean> {
  if (await estourou(`codigo-errado:ip10m:${ip}`, 10, 10 * MINUTO)) return true;
  if (await estourou(`codigo-errado:ipdia:${ip}`, 50, DIA)) return true;
  if (usuarioId && (await estourou(`codigo-errado:usuario:${usuarioId}`, 10, HORA))) return true;
  return false;
}

export async function registrarCodigoErrado(ip: string, usuarioId: string | null): Promise<void> {
  await registrar(`codigo-errado:ip10m:${ip}`);
  await registrar(`codigo-errado:ipdia:${ip}`);
  if (usuarioId) await registrar(`codigo-errado:usuario:${usuarioId}`);
}

/** Usa o cookie pendente; apaga o cookie em qualquer desfecho. */
export async function executarEntrada(usuarioId: string): Promise<Resultado<string>> {
  const codigo = await lerCodigoPendente();
  if (!codigo) redirect(rota.grupos());
  const recusa = await recusaDeEscrita(usuarioId);
  if (recusa) return { erro: recusa };
  try {
    if (!(await consumir(`entrar:${usuarioId}`, 10, HORA))) return { erro: ERRO_LIMITE };
    const d = await entrarPeloCodigo(codigo, usuarioId);
    if (!d.ok) return { erro: TEXTO_DA_RECUSA[d.motivo] };
    // Entrou num grupo: bom momento para o convite de ligar os avisos no navegador.
    await marcarMomentoDoConvite();
    return { ok: true, dados: d.grupoId };
  } finally {
    await apagarCodigoPendente();
  }
}
