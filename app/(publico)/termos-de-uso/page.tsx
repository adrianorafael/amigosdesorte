import type { Metadata } from 'next';
import Link from '@/components/link';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { rota } from '@/lib/rotas';

import { VERSAO_DOS_TERMOS } from '@/lib/termos';

export const metadata: Metadata = {
  title: 'Termos de uso',
  description: 'As regras de uso do Amigos de Sorte, site gratuito de amigo secreto e amigo oculto.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/termos-de-uso' },
};

export default function Termos() {
  return (
    <PaginaInstitucional titulo="Termos de uso" chamada={`Versão de ${VERSAO_DOS_TERMOS.split('-').reverse().join('/')}. Rascunho pendente de revisão jurídica.`}>
      <h2>O que é o site</h2>
      <p>O Amigos de Sorte organiza amigo secreto (amigo oculto) entre pessoas que se conhecem. Todas as funções são gratuitas. Não há plano pago nem anúncio.</p>
      <h2>Sua conta</h2>
      <p>Você entra com uma conta do Google, do Facebook ou da Microsoft. Informe um nome verdadeiro, pelo qual a turma te reconheça. Menores de 13 anos só usam o site com um responsável.</p>
      <h2>O que não pode</h2>
      <ul>
        <li>Usar o site para ofender, ameaçar, enganar ou expor alguém, inclusive pelas mensagens anônimas.</li>
        <li>Publicar foto de capa de outra pessoa sem autorização, ou conteúdo ilegal.</li>
        <li>Tentar adivinhar códigos de convite, burlar limites ou acessar dados de grupos dos quais você não participa.</li>
      </ul>
      <h2>Denúncias</h2>
      <p>Qualquer pessoa pode denunciar um grupo pela página do convite e uma mensagem anônima pela conversa. Grupos e capas que desrespeitarem estes termos podem ser removidos.</p>
      <h2>Responsabilidade</h2>
      <p>O site organiza o sorteio e as mensagens. A compra e a entrega dos presentes são combinadas entre as pessoas do grupo. O serviço pode ficar fora do ar por algum tempo, e fazemos o possível para que isso não aconteça em dezembro.</p>
      <h2>Seus dados</h2>
      <p>Veja a <Link href={rota.privacidade()}>Política de privacidade</Link>.</p>
    </PaginaInstitucional>
  );
}
