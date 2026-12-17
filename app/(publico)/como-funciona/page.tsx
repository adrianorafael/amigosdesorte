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

const PASSOS = [
  ['Quem organiza cria o grupo', 'Dá um nome, escolhe a capa, diz quantas pessoas cabem (de 3 a 200) e, se quiser, o dia da troca, o valor do presente e o lugar.'],
  ['A turma entra pelo link', 'Cada grupo tem um código de 8 letras e números. Mande o link no WhatsApp. Quem abre entra com a conta do Google, do Facebook ou da Microsoft, diz como é chamado e já cai no grupo. Ninguém acha o grupo procurando: só entra quem tem o link ou o código.'],
  ['Cada um escreve a lista de desejos', 'Até 20 ideias, com tamanho, cor, preço e link de loja. Só a própria pessoa vê a lista, e, depois do sorteio, quem a tirou.'],
  ['Quem organiza faz o sorteio', 'Na hora que quiser. Ninguém tira o próprio nome, e dá para marcar casais que não se tiram. Nem quem organiza vê quem tirou quem.'],
  ['Cada um descobre quem tirou', 'Toque em “Ver quem eu tirei” e descubra o nome. Ficou na dúvida do presente? Mande uma mensagem anônima para a pessoa. Ela responde sem saber que é você.'],
] as const;

/** Passo a passo com número em círculo dourado, título curto e uma frase; no fim, Criar grupo. */
export default function ComoFunciona() {
  return (
    <PaginaInstitucional titulo="Como funciona" chamada="Do convite à troca de presentes, em cinco passos. Tudo de graça.">
      <ol className="passos">
        {PASSOS.map(([titulo, texto], i) => (
          <li key={titulo}>
            <span className="passo-n" aria-hidden="true">{i + 1}</span>
            <div>
              <h2>{titulo}</h2>
              <p>{texto}</p>
            </div>
          </li>
        ))}
      </ol>
      <h2>E as crianças?</h2>
      <p>Quem organiza pode ligar o Amigos Kids. Os responsáveis cadastram as crianças da casa, só com o primeiro nome e a idade, e as crianças são sorteadas entre si, à parte dos adultos. Irmãos não se tiram, e só os responsáveis de cada criança veem quem ela tirou.</p>
      <Link className="btn btn-gold passos-acao" href={rota.criarGrupo()}>Criar grupo</Link>
      <p style={{ marginTop: 24 }}>
        Dúvidas? Veja a <Link href={rota.ajuda()}>ajuda</Link>.
      </p>
    </PaginaInstitucional>
  );
}
