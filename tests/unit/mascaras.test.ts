import { describe, expect, it } from 'vitest';
import { completarLink, formatarReaisDigitados, mascararCodigo } from '@/lib/mascaras';

describe('máscaras de entrada', () => {
  it('código do convite: caixa alta, hífen depois do 4º e cola com ou sem hífen', () => {
    expect(mascararCodigo('k7qm')).toBe('K7QM');
    expect(mascararCodigo('k7qm4')).toBe('K7QM-4');
    expect(mascararCodigo('K7QM-4XZP')).toBe('K7QM-4XZP');
    expect(mascararCodigo(' k7 qm 4x zp ')).toBe('K7QM-4XZP');
    expect(mascararCodigo('K7QM4XZPAAAA')).toBe('K7QM-4XZP');
    expect(mascararCodigo('')).toBe('');
  });

  it('reais: formata ao sair e deixa o que não é valor para o servidor', () => {
    expect(formatarReaisDigitados('100')).toBe('100,00');
    expect(formatarReaisDigitados('59,9')).toBe('59,90');
    expect(formatarReaisDigitados('R$ 59.90')).toBe('59,90');
    expect(formatarReaisDigitados('1.200')).toBe('1200,00');
    expect(formatarReaisDigitados('')).toBe('');
    expect(formatarReaisDigitados('abc')).toBe('abc');
  });

  it('link: completa o https e não mexe em outro esquema', () => {
    expect(completarLink('loja.com/caneca')).toBe('https://loja.com/caneca');
    expect(completarLink('https://loja.com')).toBe('https://loja.com');
    expect(completarLink('//loja.com')).toBe('https://loja.com');
    expect(completarLink('localhost:3000/x')).toBe('https://localhost:3000/x');
    expect(completarLink('javascript:alert(1)')).toBe('javascript:alert(1)');
    expect(completarLink('http://loja.com')).toBe('http://loja.com');
    expect(completarLink('  ')).toBe('');
  });
});
