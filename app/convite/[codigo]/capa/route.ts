/** Entrega a foto de capa do convite (bucket privado). 20 por minuto por IP. */
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { caminhoDaCapaPorCodigo } from '@/lib/dados/convites';
import { baixarCapa } from '@/lib/dados/capas';
import { consumir, hashDoIp, MINUTO } from '@/lib/limite';

export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = normalizarCodigo((await params).codigo);
  if (!codigo) return new Response('Não encontrado', { status: 404 });
  if (!(await consumir(`convite:ip:${await hashDoIp()}`, 20, MINUTO))) return new Response('Muitas tentativas', { status: 429 });
  const caminho = await caminhoDaCapaPorCodigo(codigo);
  const bytes = caminho ? await baixarCapa(caminho, true) : null;
  if (!bytes) return new Response('Não encontrado', { status: 404 });
  return new Response(bytes, {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=300', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' },
  });
}
