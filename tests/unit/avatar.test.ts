/**
 * Perfil e avatar (spec 0005): as iniciais (RN-249, CT-INT-019), a cor do fundo (RN-250) e a
 * lista fechada de desenhos, igual no site e no `check` do banco (RN-251).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORES_DO_AVATAR, corDoAvatar, iniciais } from '@/lib/iniciais';
import { AVATARES, ehAvatar, nomeDoAvatar } from '@/lib/avatares';

describe('iniciais (RN-249, CT-INT-019)', () => {
  it('uma letra para um nome só, duas para dois ou mais', () => {
    expect(iniciais('Adriano')).toBe('A');
    expect(iniciais('Adriano Rafael')).toBe('AR');
    expect(iniciais('Adriano Rafael Souza Lima')).toBe('AR');
  });

  it('ignora da, de, do, das, dos e e', () => {
    expect(iniciais('Maria da Silva')).toBe('MS');
    expect(iniciais('João dos Santos')).toBe('JS');
    expect(iniciais('Ana e Bruno')).toBe('AB');
    expect(iniciais('Pedro DE Souza')).toBe('PS');
  });

  it('mantém o acento e passa para maiúscula', () => {
    expect(iniciais('Ícaro')).toBe('Í');
    expect(iniciais('élida ávila')).toBe('ÉÁ');
  });

  it('sem letra nenhuma, "?"', () => {
    expect(iniciais('123')).toBe('?');
    expect(iniciais('   ')).toBe('?');
    expect(iniciais(null, null)).toBe('?');
  });

  it('sem nome completo, usa o apelido; com ele, o apelido não conta', () => {
    expect(iniciais(null, 'Dudu')).toBe('D');
    expect(iniciais('', 'Bia Lima')).toBe('BL');
    expect(iniciais('Eduardo Prado', 'Dudu')).toBe('EP');
  });

  it('pula a parte sem letra de uma palavra', () => {
    expect(iniciais('2Pac Shakur')).toBe('PS');
    expect(iniciais('Ana 007')).toBe('A');
  });
});

describe('corDoAvatar (RN-250)', () => {
  const ids = ['8f3c1a52-1d2e-4c55-9a7b-0c1d2e3f4a5b', '00000000-0000-0000-0000-000000000000', 'ffffffff-ffff-ffff-ffff-ffffffffffff'];

  it('é sempre a mesma para o mesmo id e fica entre 0 e 5', () => {
    for (const id of ids) {
      expect(corDoAvatar(id)).toBe(corDoAvatar(id));
      expect(corDoAvatar(id)).toBeGreaterThanOrEqual(0);
      expect(corDoAvatar(id)).toBeLessThan(CORES_DO_AVATAR);
    }
  });

  it('espalha as cores: 600 ids usam as 6', () => {
    const usadas = new Set<number>();
    for (let i = 0; i < 600; i++) usadas.add(corDoAvatar(`id-${i}-${i * 7919}`));
    expect(usadas.size).toBe(CORES_DO_AVATAR);
  });
});

describe('a lista de avatares (RN-251, seção 4)', () => {
  const chaves = AVATARES.map((a) => a.chave);
  const migracao = readFileSync('supabase/migrations/20261218000050_perfil_e_avatar.sql', 'utf8');
  /** As chaves de um `check (avatar is null or avatar in (...))` da migração. */
  function chavesDoCheck(nome: string): string[] {
    const inicio = migracao.indexOf(`add constraint ${nome} check`);
    expect(inicio, nome).toBeGreaterThan(-1);
    const trecho = migracao.slice(inicio, migracao.indexOf('));', inicio));
    return [...trecho.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]!);
  }

  it('tem 24 desenhos, com chave e nome sem repetir', () => {
    expect(chaves).toHaveLength(24);
    expect(new Set(chaves).size).toBe(24);
    expect(new Set(AVATARES.map((a) => a.nome)).size).toBe(24);
    for (const c of chaves) expect(c).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it('o check do banco tem exatamente as mesmas chaves, em perfis e em kids_criancas', () => {
    expect(chavesDoCheck('perfis_avatar_check').sort()).toEqual([...chaves].sort());
    expect(chavesDoCheck('kids_criancas_avatar_check').sort()).toEqual([...chaves].sort());
  });

  it('ehAvatar aceita só as chaves da lista', () => {
    expect(ehAvatar('gorro')).toBe(true);
    expect(ehAvatar('oculos-sol')).toBe(true);
    for (const x of ['', 'Gorro', 'https://exemplo.com/foto.png', '<svg>', null, undefined, 7]) expect(ehAvatar(x)).toBe(false);
    expect(nomeDoAvatar('xicara')).toBe('Xícara de café');
  });
});
