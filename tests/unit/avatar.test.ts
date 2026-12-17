/** Perfil e avatar (spec 0005): as iniciais (RN-249, CT-INT-019) e a cor do fundo (RN-250). */
import { describe, expect, it } from 'vitest';
import { CORES_DO_AVATAR, corDoAvatar, iniciais } from '@/lib/iniciais';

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
