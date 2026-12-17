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
import type { User } from '@supabase/supabase-js';
import { criarClienteAdmin, criarClienteServidor } from '@/lib/supabase/server';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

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

/** Esquece o número do convite: a entrada terminou ou a pessoa desistiu. */
export async function apagarCelularPendente(): Promise<void> {
  const loja = await cookies();
  loja.delete(COOKIE);
}

// ── Completar a conta com o Google (RF-241) ──────────────────────────────────────

const COOKIE_COMPLETANDO = 'completando_conta';

/**
 * Pede ao Supabase o endereço do Google para ligar a identidade à conta da sessão
 * (`linkIdentity`, que exige "manual linking" ligado). Marca num cookie que a volta é de uma
 * ligação, para o retorno saber explicar quando o Google recusa.
 *
 * @returns o endereço do Google, ou null se o Supabase recusou
 */
export async function comecarLigacaoDoGoogle(): Promise<string | null> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: `${env.NEXT_PUBLIC_SITE_URL}${rota.retornoDoLogin()}` },
  });
  if (error || !data.url) {
    console.error('[comecarLigacaoDoGoogle]', error?.message ?? 'sem endereço');
    return null;
  }
  const loja = await cookies();
  loja.set(COOKIE_COMPLETANDO, '1', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 10 * 60,
  });
  return data.url;
}

/** Lê e apaga a marca de ligação com o Google. True se a volta é de uma ligação. */
export async function consumirMarcaDeLigacao(): Promise<boolean> {
  const loja = await cookies();
  const tinha = loja.get(COOKIE_COMPLETANDO)?.value === '1';
  if (tinha) loja.delete(COOKIE_COMPLETANDO);
  return tinha;
}

/** A identidade do Google ligada ao usuário, com o e-mail e o nome que o Google deu. */
export function identidadeDoGoogle(usuario: User): { email: string | null; nome: string | null } | null {
  const i = usuario.identities?.find((x) => x.provider === 'google');
  if (!i) return null;
  const d = i.identity_data ?? {};
  const texto = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  return { email: texto(d.email), nome: texto(d.full_name) ?? texto(d.name) };
}

/**
 * Depois de completar a conta: troca o e-mail interno pelo do Google, quando ele não é de
 * outra conta, e tira a marca de convidado do Auth. Renova a sessão para o cookie levar o
 * e-mail novo. Falhar aqui não desfaz nada: a conta já é completa no banco.
 */
export async function trocarEmailInternoPeloDoGoogle(usuarioId: string, email: string | null): Promise<void> {
  const admin = criarClienteAdmin().auth.admin;
  const metadados = { app_metadata: { conta_de_convidado: false } };
  const r = email ? await admin.updateUserById(usuarioId, { ...metadados, email, email_confirm: true }) : null;
  if (!r || r.error) {
    if (r?.error) console.error('[trocarEmailInternoPeloDoGoogle]', r.error.message);
    await admin.updateUserById(usuarioId, metadados);
  }
  const supabase = await criarClienteServidor();
  await supabase.auth.refreshSession();
}
