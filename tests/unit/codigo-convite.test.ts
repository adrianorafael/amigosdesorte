import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { ALFABETO, formatarCodigo, gerarCodigo, normalizarCodigo } from '@/lib/servicos/codigo-convite';

describe('código do convite', () => {
  it('CT-004: gera 8 caracteres do alfabeto sem ambíguos', () => {
    for (let i = 0; i < 2000; i++) {
      const c = gerarCodigo((n) => randomBytes(n));
      expect(c).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    }
    expect(ALFABETO).toHaveLength(32);
    expect(ALFABETO).not.toMatch(/[01OI]/);
  });

  it('não repete em 20 mil códigos', () => {
    const vistos = new Set<string>();
    for (let i = 0; i < 20000; i++) vistos.add(gerarCodigo((n) => randomBytes(n)));
    expect(vistos.size).toBe(20000);
  });

  it('recusa trecho ofensivo e tenta de novo', () => {
    let chamada = 0;
    // Primeiro "PUTA...", depois só 'A'.
    const fonte = (n: number) => {
      chamada++;
      if (chamada === 1) return Uint8Array.from([13, 18, 17, 0, 0, 0, 0, 0].slice(0, n));
      return new Uint8Array(n);
    };
    expect(gerarCodigo(fonte)).toBe('AAAAAAAA');
  });

  it('normaliza o que a pessoa digita', () => {
    expect(normalizarCodigo(' k7qm-4xzp ')).toBe('K7QM4XZP');
    expect(normalizarCodigo('K7QM 4XZP')).toBe('K7QM4XZP');
    expect(normalizarCodigo('K7QM4XZ0')).toBeNull();
    expect(normalizarCodigo('K7QM')).toBeNull();
    expect(normalizarCodigo("' OR 1=1")).toBeNull();
  });

  it('formata como XXXX-XXXX', () => {
    expect(formatarCodigo('K7QM4XZP')).toBe('K7QM-4XZP');
  });
});
