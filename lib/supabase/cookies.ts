/**
 * Opções dos cookies de sessão do Supabase, iguais no proxy.ts e no servidor.
 *
 * httpOnly: o navegador não lê a sessão por script; todo acesso ao Supabase com
 * sessão roda no servidor (Server Actions, rotas e o proxy), inclusive o PKCE.
 * secure: ligado sempre que o site é https. Só fica desligado quando a URL do
 * site é http (o localhost do desenvolvimento e dos testes).
 */
import type { CookieOptionsWithName } from '@supabase/ssr';

function siteEmHttps(): boolean {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (site) return !site.startsWith('http://');
  return process.env.NODE_ENV === 'production';
}

export const OPCOES_COOKIE_SESSAO: CookieOptionsWithName = {
  httpOnly: true,
  secure: siteEmHttps(),
  sameSite: 'lax',
  path: '/',
};
