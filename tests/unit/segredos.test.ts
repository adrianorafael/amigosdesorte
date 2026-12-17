import { describe, expect, it } from 'vitest';
import { derivar } from '@/lib/servicos/segredos';
import { cifrar, decifrar } from '@/lib/servicos/cifra';

const MESTRA = 'sb_secret_chave-de-teste-que-nao-existe-em-lugar-nenhum'; // scan-secrets:allow

describe('derivar', () => {
  it('dá 32 bytes, sempre os mesmos para a mesma chave e o mesmo rótulo', () => {
    const a = derivar(MESTRA, 'chave-cifra-mensagens/v1');
    expect(a.length).toBe(32);
    expect(derivar(MESTRA, 'chave-cifra-mensagens/v1').equals(a)).toBe(true);
  });

  it('separa os usos pelo rótulo e muda com a chave mestra', () => {
    const chave = derivar(MESTRA, 'chave-cifra-mensagens/v1');
    expect(derivar(MESTRA, 'sal-do-ip/v1').equals(chave)).toBe(false);
    expect(derivar(MESTRA + 'x', 'chave-cifra-mensagens/v1').equals(chave)).toBe(false);
  });

  it('serve de chave para a cifra das mensagens', () => {
    const chave = derivar(MESTRA, 'chave-cifra-mensagens/v1').toString('base64');
    expect(decifrar(cifrar('oi, amigo', chave), chave)).toBe('oi, amigo');
  });
});
