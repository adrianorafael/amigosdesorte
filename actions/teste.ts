'use server';
/** Login de teste por e-mail e senha. Só fora de produção e com LOGIN_DE_TESTE ligado. */
import { notFound, redirect } from 'next/navigation';
import { z } from 'zod';
import { criarClienteServidor } from '@/lib/supabase/server';
import { loginDeTesteLigado } from '@/lib/teste';
import { consumir, MINUTO } from '@/lib/limite';
import { rota } from '@/lib/rotas';
import { ERRO_LIMITE, type Resultado } from '@/lib/resultado';
import { lerPerfil } from '@/lib/acesso';
import { lerCodigoPendente } from '@/lib/convite-pendente';

const esquema = z.object({ email: z.email(), senha: z.string().min(12).max(200) });

export async function entrarDeTeste(_: Resultado | null, dados: FormData): Promise<Resultado> {
  if (!loginDeTesteLigado()) notFound();
  const v = esquema.safeParse({ email: dados.get('email'), senha: dados.get('senha') });
  if (!v.success) return { erro: 'E-mail ou senha inválidos.' };
  if (!(await consumir(`teste:${v.data.email.toLowerCase()}`, 5, 15 * MINUTO))) return { erro: ERRO_LIMITE };
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email: v.data.email, password: v.data.senha });
  if (error || !data.user) return { erro: 'E-mail ou senha inválidos.' };
  const perfil = await lerPerfil(data.user.id);
  if (!perfil.cadastroCompleto) redirect(rota.concluirCadastro());
  if (await lerCodigoPendente()) redirect(rota.entrarNoGrupo());
  redirect(rota.grupos());
}
