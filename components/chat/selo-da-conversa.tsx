import { Avatar } from '@/components/avatar';
import type { PessoaDoAvatar } from '@/lib/iniciais';

/**
 * O selo à esquerda de cada conversa. Com nome, o avatar da outra pessoa (spec 0005, RF-256).
 * Anônima, o selo anônimo de sempre: "?" enquanto não se sabe quem é, e nunca o avatar de
 * ninguém, nem depois de abrir a porta.
 */
export function SeloDaConversa({ titulo, anonima, pessoa }: { titulo: string; anonima: boolean; pessoa: PessoaDoAvatar | null }) {
  if (!anonima && pessoa) return <Avatar {...pessoa} className="chat-avatar" />;
  return (
    <span className={`chat-avatar${anonima ? ' anonimo' : ''}`} aria-hidden="true">
      {anonima && (titulo === 'Seu amigo secreto' || titulo === 'Quem você tirou') ? '?' : titulo.slice(0, 1).toUpperCase()}
    </span>
  );
}
