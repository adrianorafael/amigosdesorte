import type { MetadataRoute } from 'next';
import { env } from '@/lib/env';

/** Só as páginas públicas de texto são indexáveis; o resto já leva noindex. */
export default function robots(): MetadataRoute.Robots {
  const base = env.NEXT_PUBLIC_SITE_URL;
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }], sitemap: `${base}/sitemap.xml` };
}
