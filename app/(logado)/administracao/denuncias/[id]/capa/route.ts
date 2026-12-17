/** Capa do grupo denunciado, só para o administrador. Os demais recebem 404. */
import { lerSessao, papelConfirmado } from '@/lib/acesso';
import { capaDaDenuncia } from '@/lib/dados/denuncias';
import { baixarCapa } from '@/lib/dados/capas';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await lerSessao();
  const n = Number(id);
  if (!Number.isInteger(n) || !(await papelConfirmado(sessao, 'admin'))) return new Response('Não encontrado', { status: 404 });
  const caminho = await capaDaDenuncia(n);
  const bytes = caminho ? await baixarCapa(caminho, true) : null;
  if (!bytes) return new Response('Não encontrado', { status: 404 });
  return new Response(bytes, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
