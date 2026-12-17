/**
 * Retorno do provedor social: troca o código pela sessão (PKCE) e decide o
 * próximo passo. O destino é sempre um caminho interno fixo (RN-11).
 */
import { NextResponse, type NextRequest } from 'next/server';
import { criarClienteAdmin, criarClienteServidor } from '@/lib/supabase/server';
import { sql } from '@/lib/db';
import { contaNovaDeIdentidadeBanida } from '@/lib/dados/medidas';
import { lerPerfil } from '@/lib/acesso';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { rota } from '@/lib/rotas';

export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get('code');
  const destino = (caminho: string) => NextResponse.redirect(new URL(caminho, request.nextUrl.origin));
  if (!codigo) return destino(rota.entrarFalhou());
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.exchangeCodeForSession(codigo);
  if (error || !data.user) return destino(rota.entrarFalhou());
  if (await contaNovaDeIdentidadeBanida(data.user.id)) {
    // Spec 0003, RN-210: identidade banida não cria conta nova. A frase é a comum.
    await sql`insert into public.auditoria (usuario_id, acao, alvo) values (null, 'conta.identidade_banida_recusada', null)`;
    await criarClienteAdmin().auth.admin.deleteUser(data.user.id);
    await supabase.auth.signOut();
    return destino(rota.entrarFalhou());
  }
  const perfil = await lerPerfil(data.user.id);
  if (!perfil.cadastroCompleto) return destino(rota.concluirCadastro());
  if (await lerCodigoPendente()) return destino(rota.entrarNoGrupo());
  return destino(rota.grupos());
}
