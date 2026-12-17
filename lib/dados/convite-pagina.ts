import 'server-only';
import { cache } from 'react';
import { buscarGrupoPorCodigo, type GrupoPublico } from '@/lib/dados/convites';
import { lerSessao } from '@/lib/acesso';
import { consumir, hashDoIp, MINUTO } from '@/lib/limite';
import { codigoErradoEstourou, registrarCodigoErrado } from '@/lib/fluxo-convite';

/** Uma consulta por requisição, para a página e os metadados. */
export const grupoDoConvite = cache(buscarGrupoPorCodigo);

export type AcessoAoConvite =
  | { estado: 'limite'; grupo: null }
  | { estado: 'nao_achou'; grupo: null }
  | { estado: 'ok'; grupo: GrupoPublico };

/**
 * Abre o convite pela página, já com os limites de taxa e a conta de códigos errados.
 * Roda uma vez por requisição, para os metadados e a página: o título nunca revela se o
 * código existe quando o limite estourou.
 */
export const acessoAoConvite = cache(async (codigo: string): Promise<AcessoAoConvite> => {
  const ip = await hashDoIp();
  const sessao = await lerSessao();
  const usuarioId = sessao?.usuarioId ?? null;
  if (!(await consumir(`convite:ip:${ip}`, 20, MINUTO)) || (await codigoErradoEstourou(ip, usuarioId))) {
    return { estado: 'limite', grupo: null };
  }
  const grupo = await grupoDoConvite(codigo);
  if (!grupo) {
    await registrarCodigoErrado(ip, usuarioId);
    return { estado: 'nao_achou', grupo: null };
  }
  return { estado: 'ok', grupo };
});
