/**
 * Entrega a foto de capa do convite (bucket privado). 20 por minuto por IP, e a mesma conta
 * de códigos errados de `abrirCodigo`, para a rota não servir de oráculo de convites.
 */
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { buscarGrupoPorCodigo, caminhoDaCapaPorCodigo } from '@/lib/dados/convites';
import { baixarCapa } from '@/lib/dados/capas';
import { lerSessao } from '@/lib/acesso';
import { consumir, hashDoIp, MINUTO } from '@/lib/limite';
import { codigoErradoEstourou, registrarCodigoErrado } from '@/lib/fluxo-convite';

export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = normalizarCodigo((await params).codigo);
  if (!codigo) return new Response('Não encontrado', { status: 404 });
  const ip = await hashDoIp();
  if (!(await consumir(`convite:ip:${ip}`, 20, MINUTO))) return new Response('Muitas tentativas', { status: 429 });
  const usuarioId = (await lerSessao())?.usuarioId ?? null;
  if (await codigoErradoEstourou(ip, usuarioId)) return new Response('Muitas tentativas', { status: 429 });
  const grupo = await buscarGrupoPorCodigo(codigo);
  if (!grupo) {
    await registrarCodigoErrado(ip, usuarioId);
    return new Response('Não encontrado', { status: 404 });
  }
  const caminho = grupo.temFoto ? await caminhoDaCapaPorCodigo(codigo) : null;
  const bytes = caminho ? await baixarCapa(caminho, true) : null;
  if (!bytes) return new Response('Não encontrado', { status: 404 });
  return new Response(bytes, {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=300', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' },
  });
}
