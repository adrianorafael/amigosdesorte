import type { MetadataRoute } from 'next';

/** Só as páginas públicas de texto são indexáveis; o resto já leva noindex. */
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/api/'] }], sitemap: `${base}/sitemap.xml` };
}
