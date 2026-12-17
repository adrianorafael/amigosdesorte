import type { NextConfig } from 'next';

const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';

const cabecalhosDeSeguranca = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  {
    // Começa em modo relatório (spec 2.10); vira obrigatória depois de observada no preview.
    key: 'Content-Security-Policy-Report-Only',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      `connect-src 'self' ${supabase}`,
      "frame-ancestors 'none'",
    ].join('; '),
  },
  { key: 'X-Frame-Options', value: 'DENY' },
];

const naoIndexar = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];

const nextConfig: NextConfig = {
  // O selo do modo dev fica no canto de baixo e cobre botões no celular (e nos testes E2E).
  devIndicators: false,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  // O AGENTS.md do projeto é escrito à mão (R13).
  agentRules: false,
  experimental: {
    // Capa de até 2 MB mais o envelope do formulário.
    serverActions: { bodySizeLimit: '3mb' },
    agentUpgrade: false,
  },
  // O endereço antigo de "Quem tirei" (avisos e notificações antigas ainda levam para ele).
  async redirects() {
    return [{ source: '/grupos/:id/minha-porta', destination: '/grupos/:id/quem-tirei', permanent: true }];
  },
  async headers() {
    return [
      { source: '/:path*', headers: cabecalhosDeSeguranca },
      {
        source: '/convite/:path*',
        headers: [...naoIndexar, { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Cache-Control', value: 'private, no-store' }],
      },
      ...['/grupos/:path*', '/grupos', '/criar-grupo', '/avisos', '/minha-conta/:path*', '/minha-conta', '/administracao/:path*',
        '/entrar', '/concluir-cadastro', '/entrar-no-grupo', '/conta-excluida', '/entrar-de-teste', '/conta-suspensa', '/conta-bloqueada', '/sessao-encerrada'].map((source) => ({
        source,
        headers: naoIndexar,
      })),
      // Service worker dos avisos no navegador: sempre a versão nova, só scripts do site.
      {
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self'" },
        ],
      },
      // Administração e conta bloqueada (spec 0003): nada fica em cache.
      ...['/administracao/:path*', '/conta-suspensa', '/conta-bloqueada'].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      })),
    ];
  },
};

export default nextConfig;
