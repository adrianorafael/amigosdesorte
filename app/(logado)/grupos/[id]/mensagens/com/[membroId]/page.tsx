import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { montarConversa } from '@/lib/dados/chat';
import { Conversa } from '@/components/chat/conversa';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Mensagens' };
export const dynamic = 'force-dynamic';

/**
 * Conversa com nome com outra pessoa do grupo (adendo 1, RN-41), no formato de chat: no
 * celular ocupa a tela, como o direct dos apps. O `membroId` da rota é conferido no servidor
 * como membro do mesmo grupo; qualquer outro valor dá 404. A tela é a mesma para todo mundo:
 * só quem tirou a outra pessoa, depois de abrir a porta, vê o alerta e o atalho para o
 * canal anônimo.
 */
export default async function Pagina({ params }: { params: Promise<{ id: string; membroId: string }> }) {
  const { id, membroId } = await params;
  if (!ehUuid(id) || !ehUuid(membroId)) notFound();
  const { sessao } = await exigirMembro(id);
  const conversa = await montarConversa(sessao.usuarioId, { tipo: 'privada', grupoId: id, membroId });
  if (!conversa) notFound();
  return (
    <div className="chat-tela-envoltorio">
      <Conversa inicial={conversa} modo="tela" idDoCampo="mensagem" voltar={{ href: rota.caixaDeMensagens() }} />
    </div>
  );
}
