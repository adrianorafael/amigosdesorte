import type { Metadata, Viewport } from 'next';
import { Albert_Sans, Alfa_Slab_One } from 'next/font/google';
import './globals.css';
import { TransicaoDePagina } from '@/components/transicao-de-pagina';

const slab = Alfa_Slab_One({ weight: '400', subsets: ['latin'], variable: '--fonte-slab', display: 'swap' });
const texto = Albert_Sans({ weight: ['400', '500', '600', '700'], subsets: ['latin'], variable: '--fonte-texto', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Amigos de Sorte · Amigo secreto e amigo oculto de fim de ano', template: '%s · Amigos de Sorte' },
  description:
    'Monte o amigo secreto (ou amigo oculto) da família, do escritório ou da turma. Convite pelo WhatsApp, lista de desejos, sorteio justo e mensagens anônimas. Tudo de graça.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#173f33', width: 'device-width', initialScale: 1 };

export default function LayoutRaiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`${slab.variable} ${texto.variable}`}>
      <body>
        <a className="pular" href="#conteudo">Pular para o conteúdo</a>
        <TransicaoDePagina>{children}</TransicaoDePagina>
      </body>
    </html>
  );
}
