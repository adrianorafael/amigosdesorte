import { corDoAvatar, iniciais, type PessoaDoAvatar } from '@/lib/iniciais';
import { ehAvatar } from '@/lib/avatares';
import { DesenhoDoAvatar } from '@/components/avatares/desenhos';

export type { PessoaDoAvatar };
export type Tamanho = 'p' | 'm' | 'g';

/**
 * Avatar de uma pessoa (spec 0005, RF-256): o desenho que ela escolheu entre os do site ou,
 * sem escolha, as iniciais (RN-249) sobre uma das 6 cores do tema, escolhida pelo id (RN-250).
 * Fica escondido do leitor de tela, porque o nome está sempre ao lado. Nunca serve à conversa
 * anônima, que tem o selo próprio.
 */
export function Avatar({ id, nome, apelido, avatar, tamanho = 'm', className }: PessoaDoAvatar & { tamanho?: Tamanho; className?: string }) {
  const extra = className ? ` ${className}` : '';
  if (ehAvatar(avatar)) {
    return (
      <span className={`avatar-pessoa av-${tamanho} av-com-desenho${extra}`} aria-hidden="true">
        <DesenhoDoAvatar chave={avatar} />
      </span>
    );
  }
  return (
    <span className={`avatar-pessoa av-${tamanho} av-cor-${corDoAvatar(id)}${extra}`} aria-hidden="true">
      {iniciais(nome, apelido)}
    </span>
  );
}
