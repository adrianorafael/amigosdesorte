import { corDoAvatar, iniciais, type PessoaDoAvatar } from '@/lib/iniciais';

export type { PessoaDoAvatar };
export type Tamanho = 'p' | 'm' | 'g';

/**
 * Avatar de uma pessoa (spec 0005, RF-256): as iniciais (RN-249) sobre uma das 6 cores do
 * tema, escolhida pelo id (RN-250). Fica escondido do leitor de tela, porque o nome está
 * sempre ao lado. Nunca serve à conversa anônima, que tem o selo próprio.
 */
export function Avatar({ id, nome, apelido, tamanho = 'm', className }: PessoaDoAvatar & { tamanho?: Tamanho; className?: string }) {
  return (
    <span className={`avatar-pessoa av-${tamanho} av-cor-${corDoAvatar(id)}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {iniciais(nome, apelido)}
    </span>
  );
}
