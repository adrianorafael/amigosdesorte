/**
 * RN-210. Conta nova com a identidade de quem foi banido: a conta recém-criada é apagada
 * e a pessoa cai em /entrar/nao-deu-certo, com a frase comum (sem dizer por quê).
 */
import 'server-only';
import { redirect } from 'next/navigation';
import { criarClienteAdmin, criarClienteServidor } from '@/lib/supabase/server';
import { sql } from '@/lib/db';
import { rota } from '@/lib/rotas';

export async function recusarIdentidadeBanida(usuarioId: string): Promise<never> {
  await sql`insert into public.auditoria (usuario_id, acao, alvo) values (null, 'conta.identidade_banida_recusada', null)`;
  await criarClienteAdmin().auth.admin.deleteUser(usuarioId);
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect(rota.entrarFalhou());
}
