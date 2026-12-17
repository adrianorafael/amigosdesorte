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
import { consumirMarcaDeLigacao, identidadeDoGoogle, trocarEmailInternoPeloDoGoogle } from '@/lib/sessao-pelo-celular';
import { completarContaDeConvidado } from '@/lib/dados/entrada-pelo-celular';

export async function GET(request: NextRequest) {
  const codigo = request.nextUrl.searchParams.get('code');
  const destino = (caminho: string) => NextResponse.redirect(new URL(caminho, request.nextUrl.origin));
  // Spec 0004, RF-241: a volta de "Completar a conta com Google". O Google ou o Supabase
  // recusou (o Google já é de outra conta, ou a pessoa cancelou): a sessão de convidado fica.
  const ligando = await consumirMarcaDeLigacao();
  const falhou = () => destino(ligando ? rota.completarContaFalhou() : rota.entrarFalhou());
  if (!codigo) return falhou();
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.exchangeCodeForSession(codigo);
  if (error || !data.user) return falhou();
  if (await contaNovaDeIdentidadeBanida(data.user.id)) {
    // Spec 0003, RN-210: identidade banida não cria conta nova. A frase é a comum.
    await sql`insert into public.auditoria (usuario_id, acao, alvo) values (null, 'conta.identidade_banida_recusada', null)`;
    await criarClienteAdmin().auth.admin.deleteUser(data.user.id);
    await supabase.auth.signOut();
    return destino(rota.entrarFalhou());
  }
  const perfil = await lerPerfil(data.user.id);
  const google = perfil.contaDeConvidado ? identidadeDoGoogle(data.user) : null;
  if (google && (await completarContaDeConvidado(data.user.id, google.nome))) {
    await trocarEmailInternoPeloDoGoogle(data.user.id, google.email);
    return destino(rota.minhaConta());
  }
  if (ligando) return destino(rota.minhaConta());
  if (!perfil.cadastroCompleto) return destino(rota.concluirCadastro());
  if (await lerCodigoPendente()) return destino(rota.entrarNoGrupo());
  return destino(rota.grupos());
}
