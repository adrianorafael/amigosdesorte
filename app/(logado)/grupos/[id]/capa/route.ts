/** Foto de capa para quem é do grupo. Pela via 1: a política do bucket confere. */
import { lerSessao, lerMembro, lerSituacaoDoGrupo, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { baixarCapa } from '@/lib/dados/capas';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessao = await lerSessao();
  if (!ehUuid(id) || !sessao || !(await lerMembro(id, sessao.usuarioId))) return new Response('Não encontrado', { status: 404 });
  // Grupo bloqueado pela administração: nem a capa sai (spec 0003, seção 16).
  if ((await lerSituacaoDoGrupo(id)) === 'bloqueado') return new Response('Não encontrado', { status: 404 });
  const g = await lerGrupo(id);
  const bytes = g?.capaCaminho ? await baixarCapa(g.capaCaminho, false) : null;
  if (!bytes) return new Response('Não encontrado', { status: 404 });
  return new Response(bytes, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}
