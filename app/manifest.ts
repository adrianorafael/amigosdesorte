import type { MetadataRoute } from 'next';

/**
 * Manifesto do site (instalar na tela de início). No iPhone e no iPad, os avisos no
 * navegador só funcionam com o site instalado assim. Ícones gerados a partir de app/icon.svg.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Amigos de Sorte',
    short_name: 'Amigos de Sorte',
    description: 'Amigo secreto de fim de ano: convite, lista de desejos, sorteio e mensagens anônimas. Tudo de graça.',
    lang: 'pt-BR',
    id: '/',
    start_url: '/grupos',
    scope: '/',
    display: 'standalone',
    background_color: '#173f33',
    theme_color: '#173f33',
    icons: [
      { src: '/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
