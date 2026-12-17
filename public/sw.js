/*
 * Service worker do Amigos de Sorte: só avisos no navegador (Web Push).
 * Não guarda páginas em cache nem intercepta requisições.
 *
 * O conteúdo chega cifrado do servidor (lib/push.ts) com título, frase, um caminho
 * relativo do site e uma etiqueta. O clique só abre caminhos deste próprio site.
 */
const PADRAO = '/avisos';

function caminhoSeguro(url) {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//') || url.includes('\\')) return PADRAO;
  try {
    const alvo = new URL(url, self.location.origin);
    return alvo.origin === self.location.origin ? alvo.pathname : PADRAO;
  } catch {
    return PADRAO;
  }
}

function texto(valor, padrao, tamanho) {
  return typeof valor === 'string' && valor.trim() ? valor.slice(0, tamanho) : padrao;
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let dados = {};
  try {
    dados = event.data ? event.data.json() : {};
  } catch {
    dados = {};
  }
  const titulo = texto(dados.titulo, 'Amigos de Sorte', 80);
  event.waitUntil(
    self.registration.showNotification(titulo, {
      body: texto(dados.corpo, 'Tem novidade para você.', 160),
      icon: '/icone-192.png',
      badge: '/selo-aviso.png',
      tag: texto(dados.tag, 'amigos-de-sorte', 80),
      renotify: true,
      lang: 'pt-BR',
      data: { url: caminhoSeguro(dados.url) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const caminho = caminhoSeguro(event.notification.data && event.notification.data.url);
  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const doSite = janelas.filter((j) => new URL(j.url).origin === self.location.origin);
      const mesma = doSite.find((j) => new URL(j.url).pathname === caminho);
      if (mesma) return mesma.focus();
      const qualquer = doSite[0];
      if (qualquer && 'navigate' in qualquer) {
        try {
          const navegada = await qualquer.navigate(caminho);
          if (navegada) return navegada.focus();
        } catch {
          // Janela fora do controle deste service worker: abre outra.
        }
      }
      return self.clients.openWindow(caminho);
    })(),
  );
});
