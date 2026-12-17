/**
 * Sessão da conta de convidado (spec 0004, seção 8, provada no P1). Sempre pelo Supabase
 * Auth: o servidor cria o usuário com um e-mail interno que não existe
 * (`<uuid>@celular.invalid`), gera um link mágico que nunca é enviado e o confere ali mesmo,
 * no cliente de servidor, que grava os cookies da sessão. O link vale uma vez.
 *
 * E o cookie `celular_pendente`, que leva o número de uma tela do convite para a seguinte
 * sem query string (regra 9). Não é prova de nada: toda ação confere o número de novo.
 */
import 'server-only';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { criarClienteAdmin, criarClienteServidor } from '@/lib/supabase/server';

const DOMINIO_INTERNO = 'celular.invalid';

/** Cria o usuário da conta de convidado no Supabase Auth. Devolve o id, ou null. */
export async function criarUsuarioDeConvidado(): Promise<string | null> {
  const { data, error } = await criarClienteAdmin().auth.admin.createUser({
    email: `${randomUUID()}@${DOMINIO_INTERNO}`,
    email_confirm: true,
    app_metadata: { conta_de_convidado: true },
  });
  if (error || !data.user) {
    console.error('[criarUsuarioDeConvidado]', error?.message ?? 'sem usuário');
    return null;
  }
  return data.user.id;
}

/** Apaga o usuário recém-criado quando o resto do cadastro não deu certo. */
export async function apagarUsuario(usuarioId: string): Promise<void> {
  await criarClienteAdmin().auth.admin.deleteUser(usuarioId);
}

/**
 * Abre a sessão da conta no navegador de quem pediu: link mágico gerado e conferido no
 * servidor. Só chame depois de conferir número e PIN.
 */
export async function abrirSessao(usuarioId: string): Promise<boolean> {
  const admin = criarClienteAdmin();
  const { data: u, error: e1 } = await admin.auth.admin.getUserById(usuarioId);
  const email = u?.user?.email;
  if (e1 || !email) return false;
  const { data, error: e2 } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  const token = data?.properties?.hashed_token;
  if (e2 || !token) {
    console.error('[abrirSessao] generateLink', e2?.message ?? 'sem token');
    return false;
  }
  const supabase = await criarClienteServidor();
  const { error: e3 } = await supabase.auth.verifyOtp({ token_hash: token, type: 'magiclink' });
  if (e3) console.error('[abrirSessao] verifyOtp', e3.message);
  return !e3;
}

/** E-mail interno da conta de convidado: nunca aparece na tela. */
export function ehEmailInterno(email: string | null): boolean {
  return Boolean(email?.endsWith(`@${DOMINIO_INTERNO}`));
}

const COOKIE = 'celular_pendente';

/** Guarda o número digitado no convite por 15 minutos. */
export async function guardarCelularPendente(codigo: string, numero: string): Promise<void> {
  const loja = await cookies();
  loja.set(COOKIE, `${codigo}.${numero}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60,
  });
}

/** O número guardado para este código de convite, ou null. */
export async function lerCelularPendente(codigo: string): Promise<string | null> {
  const loja = await cookies();
  const [cod, numero] = (loja.get(COOKIE)?.value ?? '').split('.');
  return cod === codigo && numero && /^\d{11}$/.test(numero) ? numero : null;
}

export async function apagarCelularPendente(): Promise<void> {
  const loja = await cookies();
  loja.delete(COOKIE);
}
