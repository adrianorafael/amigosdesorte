import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

/** Só as páginas institucionais. Grupo e convite nunca entram (ninguém pesquisa grupos). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = env.NEXT_PUBLIC_SITE_URL;
  return [rota.inicio(), rota.comoFunciona(), rota.ajuda(), rota.amigoOculto(), rota.termos(), rota.privacidade()].map((p) => ({
    url: `${base}${p}`,
    changeFrequency: 'monthly' as const,
    priority: p === '/' ? 1 : 0.6,
  }));
}
