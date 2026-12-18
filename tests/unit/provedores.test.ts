/**
 * Login social: só os provedores de `PROVEDORES_ATIVOS` aparecem e passam pela ação
 * `entrarCom`. Facebook e Microsoft estão ocultos por ora.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { signInWithOAuth, redirect } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(async (pedido: { provider: string }) => ({
    data: { url: `https://provedor.example/${pedido.provider}` },
    error: null,
  })),
  redirect: vi.fn((url: string) => { throw new Error(`redirect:${url}`); }),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/navigation', () => ({ redirect }));
vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_SITE_URL: 'https://site.example' } }));
vi.mock('@/lib/db', () => ({ sql: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  criarClienteServidor: async () => ({ auth: { signInWithOAuth } }),
  criarClienteAdmin: () => ({}),
}));

import { ehProvedorAtivo, nomesDosProvedoresAtivos, PROVEDORES_ATIVOS } from '@/lib/provedores';
import { entrarCom } from '@/actions/conta';

const comProvedor = (valor: string) => {
  const dados = new FormData();
  dados.set('provedor', valor);
  return dados;
};

beforeEach(() => {
  signInWithOAuth.mockClear();
  redirect.mockClear();
});

describe('provedores ativos', () => {
  it('por ora só o Google está ligado', () => {
    expect(PROVEDORES_ATIVOS).toEqual(['google']);
    expect(nomesDosProvedoresAtivos()).toBe('Google');
    expect(ehProvedorAtivo('google')).toBe(true);
    for (const v of ['facebook', 'azure', 'email', '', 'GOOGLE', null, 42]) expect(ehProvedorAtivo(v)).toBe(false);
  });
});

describe('entrarCom', () => {
  it.each(['facebook', 'azure', 'email', 'github', ''])('recusa %s sem chamar o Supabase', async (valor) => {
    const r = await entrarCom(null, comProvedor(valor));
    expect(r).toEqual({ erro: 'Entre com Google.' });
    expect(signInWithOAuth).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it('sem provedor no formulário também recusa', async () => {
    expect(await entrarCom(null, new FormData())).toEqual({ erro: 'Entre com Google.' });
    expect(signInWithOAuth).not.toHaveBeenCalled();
  });

  it('o Google segue para o provedor', async () => {
    await expect(entrarCom(null, comProvedor('google'))).rejects.toThrow('redirect:https://provedor.example/google');
    expect(signInWithOAuth).toHaveBeenCalledTimes(1);
    expect(signInWithOAuth.mock.calls[0]).toMatchObject([{ provider: 'google' }]);
  });
});
