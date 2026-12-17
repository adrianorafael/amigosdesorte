import Link from '@/components/link';
import { rota } from '@/lib/rotas';

/**
 * Miolo da página não encontrada (RN-10): a mesma frase para convite inexistente e revogado,
 * e um botão principal só. Logada, leva a Meus grupos; deslogada, ao início.
 */
export function NaoEncontrada({ logada }: { logada: boolean }) {
  return (
    <div className="nao-encontrada">
      <p>Se você veio por um convite, o código pode estar errado ou já ter sido trocado. Peça o link de novo para quem organiza o grupo.</p>
      {logada ? (
        <Link className="btn btn-gold" href={rota.grupos()}>Meus grupos</Link>
      ) : (
        <Link className="btn btn-gold" href={rota.inicio()}>Ir para o início</Link>
      )}
    </div>
  );
}
