import { describe, expect, it } from 'vitest';
import { frase } from '@/components/cartao-kids';

describe('cartão do Amigos Kids: a frase das crianças', () => {
  it('uma, três e mais de três', () => {
    expect(frase(['Alice'])).toBe('1 criança: Alice.');
    expect(frase(['Alice', 'Lucas'])).toBe('2 crianças: Alice e Lucas.');
    expect(frase(['Alice', 'Lucas', 'Teo'])).toBe('3 crianças: Alice, Lucas e Teo.');
    expect(frase(['Alice', 'Lucas', 'Teo', 'Bia', 'Davi'])).toBe('5 crianças: Alice, Lucas, Teo e mais 2.');
  });
});
