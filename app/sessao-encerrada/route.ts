/**
 * Saída forçada (spec 0003, RN-211). Só encerra a sessão quando a administração encerrou as
 * sessões da pessoa depois de o token ser emitido; fora disso, volta para os grupos. Assim
 * um link para cá não desconecta ninguém à toa.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { lerPerfil, lerSessao, sessaoEncerradaPelaAdministracao } from '@/lib/acesso';
import { criarClienteServidor } from '@/lib/supabase/server';
import { rota } from '@/lib/rotas';

export async function GET(request: NextRequest) {
  const destino = (caminho: string) => NextResponse.redirect(new URL(caminho, request.nextUrl.origin));
  const sessao = await lerSessao();
  if (!sessao) return destino(rota.entrar());
  if (!sessaoEncerradaPelaAdministracao(sessao, await lerPerfil(sessao.usuarioId))) return destino(rota.grupos());
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut({ scope: 'local' });
  return destino(rota.entrar());
}
