/**
 * Proxy: canonicaliza a URL e renova a sessão do Supabase a cada requisição.
 * Não decide permissão de dado: isso é do servidor (lib/acesso.ts) e da RLS.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { OPCOES_COOKIE_SESSAO } from '@/lib/supabase/cookies';

const AREA_LOGADA = ['/grupos', '/criar-grupo', '/avisos', '/mensagens', '/minha-conta', '/administracao', '/concluir-cadastro', '/entrar-no-grupo', '/conta-suspensa'];
// /convite/ fica de fora: o código é em maiúsculas e é normalizado na página.
const SEM_CANONICALIZACAO = ['/api/', '/convite/', '/autenticacao/'];

function caminhoCanonico(caminho: string): string | null {
  if (SEM_CANONICALIZACAO.some((p) => caminho.startsWith(p))) return null;
  if (caminho.includes('%')) return null;
  const ultimo = caminho.slice(caminho.lastIndexOf('/') + 1);
  if (ultimo.includes('.')) return null;
  const minusculo = caminho.toLowerCase();
  return minusculo === caminho ? null : minusculo;
}

function exigeSessao(caminho: string): boolean {
  return AREA_LOGADA.some((r) => caminho === r || caminho.startsWith(`${r}/`));
}

export async function proxy(request: NextRequest) {
  const canonico = caminhoCanonico(request.nextUrl.pathname);
  if (canonico !== null) {
    const destino = request.nextUrl.clone();
    destino.pathname = canonico;
    return NextResponse.redirect(destino, 308);
  }

  let resposta = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
    {
      cookieOptions: OPCOES_COOKIE_SESSAO,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesParaGravar, cabecalhos) {
          for (const { name, value } of cookiesParaGravar) request.cookies.set(name, value);
          resposta = NextResponse.next({ request });
          for (const { name, value, options } of cookiesParaGravar) resposta.cookies.set(name, value, options);
          for (const [chave, valor] of Object.entries(cabecalhos)) resposta.headers.set(chave, valor);
        },
      },
    },
  );

  // Nada entre createServerClient e getClaims().
  const { data } = await supabase.auth.getClaims();
  const logado = Boolean(data?.claims?.sub);

  if (!logado && exigeSessao(request.nextUrl.pathname)) {
    const destino = request.nextUrl.clone();
    destino.pathname = '/entrar';
    destino.search = '';
    const redirecionamento = NextResponse.redirect(destino);
    for (const cookie of resposta.cookies.getAll()) redirecionamento.cookies.set(cookie);
    return redirecionamento;
  }
  return resposta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|woff2)$).*)'],
};
