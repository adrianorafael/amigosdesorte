import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { montarConversa } from '@/lib/dados/chat';
import type { Lado } from '@/lib/dados/mensagens-anonimas';
import { rota } from '@/lib/rotas';
import { Conversa } from './chat/conversa';

/**
 * Uma das duas conversas anônimas da pessoa no grupo (RN-33), no formato de chat. A rota
 * não leva id de pessoa: o par sai da sessão. Quem só organiza recebe 404.
 */
export async function TelaMensagens({ grupoId, lado }: { grupoId: string; lado: Lado }) {
  if (!ehUuid(grupoId)) notFound();
  const { sessao } = await exigirMembro(grupoId);
  const conversa = await montarConversa(sessao.usuarioId, { tipo: 'anonima', grupoId, lado });
  if (!conversa) notFound();
  return (
    <div className="chat-tela-envoltorio">
      <Conversa inicial={conversa} modo="tela" idDoCampo="mensagem" voltar={{ href: rota.caixaDeMensagens() }} />
    </div>
  );
}
