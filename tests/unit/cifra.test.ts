import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { cifrar, decifrar } from '@/lib/servicos/cifra';

const chave = randomBytes(32).toString('base64');

describe('cifra das mensagens', () => {
  it('CT-SEC-115: cifra e decifra, com IV diferente a cada vez', () => {
    const a = cifrar('Qual seu tamanho de camiseta?', chave);
    const b = cifrar('Qual seu tamanho de camiseta?', chave);
    expect(a).not.toBe(b);
    expect(a).not.toContain('camiseta');
    expect(decifrar(a, chave)).toBe('Qual seu tamanho de camiseta?');
  });

  it('recusa chave errada e texto adulterado', () => {
    const g = cifrar('oi', chave);
    expect(() => decifrar(g, randomBytes(32).toString('base64'))).toThrow();
    const partes = g.split('.');
    partes[3] = Buffer.from('xx').toString('base64');
    expect(() => decifrar(partes.join('.'), chave)).toThrow();
  });
});
