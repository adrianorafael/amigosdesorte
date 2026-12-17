import type { Metadata } from 'next';
import Link from '@/components/link';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = {
  title: 'Como funciona o amigo secreto online',
  description: 'Passo a passo do amigo secreto (amigo oculto) no Amigos de Sorte: criar o grupo, chamar a turma, sortear e descobrir quem você tirou.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/como-funciona' },
};

export default function ComoFunciona() {
  return (
    <PaginaInstitucional titulo="Como funciona" chamada="Do convite à troca de presentes, em cinco passos. Tudo de graça.">
      <h2>1. Quem organiza cria o grupo</h2>
      <p>Dá um nome, escolhe a capa, diz quantas pessoas cabem (de 3 a 200) e, se quiser, o dia da troca, o valor do presente e o lugar.</p>
      <h2>2. A turma entra pelo link</h2>
      <p>Cada grupo tem um código de 8 letras e números. Mande o link no WhatsApp. Quem abre entra com a conta do Google, do Facebook ou da Microsoft, diz como é chamado e já cai no grupo. Ninguém acha o grupo procurando: só entra quem tem o link ou o código.</p>
      <h2>3. Cada um escreve a lista de desejos</h2>
      <p>Até 20 ideias, com tamanho, cor, preço e link de loja. Só a própria pessoa vê a lista, e, depois do sorteio, quem a tirou.</p>
      <h2>4. Quem organiza faz o sorteio</h2>
      <p>Na hora que quiser. Ninguém tira o próprio nome, e dá para marcar casais que não se tiram. Nem quem organiza vê quem tirou quem.</p>
      <h2>5. Cada um descobre quem tirou</h2>
      <p>Toque em &ldquo;Ver quem eu tirei&rdquo; e descubra o nome. Ficou na dúvida do presente? Mande uma mensagem anônima para a pessoa. Ela responde sem saber que é você.</p>
      <h2>E as crianças?</h2>
      <p>Quem organiza pode ligar o Amigos Kids. Os responsáveis cadastram as crianças da casa, só com o primeiro nome e a idade, e as crianças são sorteadas entre si, à parte dos adultos. Irmãos não se tiram, e só os responsáveis de cada criança veem quem ela tirou.</p>
      <p style={{ marginTop: 24 }}>
        Dúvidas? Veja a <Link href={rota.ajuda()}>ajuda</Link>.
      </p>
    </PaginaInstitucional>
  );
}
