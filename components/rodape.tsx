import Link from '@/components/link';
import { rota } from '@/lib/rotas';

export function Rodape() {
  return (
    <footer className="rodape">
      <span className="logo slab">Amigos de Sorte</span>
      <Link href={rota.comoFunciona()}>Como funciona</Link>
      <Link href={rota.ajuda()}>Ajuda</Link>
      <Link href={rota.faleConosco()}>Fale conosco</Link>
      <Link href={rota.privacidade()}>Privacidade</Link>
      <Link href={rota.termos()}>Termos</Link>
    </footer>
  );
}
