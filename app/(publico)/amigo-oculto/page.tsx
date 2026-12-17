import type { Metadata } from 'next';
import Link from '@/components/link';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = {
  title: 'Amigo oculto online: sorteio grátis pelo celular',
  description: 'Amigo oculto ou amigo secreto: o nome muda de região para região, a brincadeira é a mesma. Faça o sorteio online, de graça, com convite pelo WhatsApp.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/amigo-oculto' },
};

export default function AmigoOculto() {
  return (
    <PaginaInstitucional titulo="Amigo oculto ou amigo secreto?" chamada="Depende de onde você mora. A brincadeira é a mesma.">
      <h2>Um nome para cada canto do país</h2>
      <p>Em Minas Gerais e em boa parte do Rio de Janeiro, a brincadeira se chama amigo oculto. Em São Paulo e no Sul, quase todo mundo diz amigo secreto. Funciona igual: cada um tira um nome em segredo e dá um presente a essa pessoa no dia da troca.</p>
      <h2>Sem papelzinho, sem ninguém tirar o próprio nome</h2>
      <p>No papelzinho sempre tem alguém que tira o próprio nome, e o sorteio volta do começo. Aqui o sorteio já sai certo: ninguém se tira, casais podem ficar de fora um do outro e quem mora longe participa pelo celular.</p>
      <h2>Como começar</h2>
      <p>Crie o grupo, mande o link no grupo da família e espere a turma entrar. Veja o <Link href={rota.comoFunciona()}>passo a passo</Link>.</p>
    </PaginaInstitucional>
  );
}
