import { describe, expect, it } from 'vitest';
import { diasEntre, formatarData, formatarReais, hojeEmSaoPaulo, somarDias, textoDias } from '@/lib/servicos/datas';

describe('datas', () => {
  it('usa o fuso de São Paulo', () => {
    // 02h UTC do dia 17 ainda é dia 16 em São Paulo (UTC-3).
    expect(hojeEmSaoPaulo(new Date('2026-12-17T02:00:00Z'))).toBe('2026-12-16');
  });
  it('conta dias', () => {
    expect(diasEntre('2026-12-16', '2026-12-23')).toBe(7);
    expect(diasEntre('2026-12-23', '2026-12-16')).toBe(-7);
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(textoDias(1)).toBe('1 dia');
  });
  it('formata em pt-BR', () => {
    expect(formatarData('2026-12-23')).toBe('23 de dezembro');
    expect(formatarData('2026-12-23', 'dia-da-semana')).toBe('quarta-feira, 23');
    expect(formatarReais(10000)).toMatch(/R\$\s100$/);
    expect(formatarReais(8990)).toMatch(/R\$\s89,90$/);
  });
});

import { anoDaCopia, nomeComAnoNovo } from '@/lib/valores-do-grupo';

describe('cópia do grupo', () => {
  it('troca o ano do nome pelo seguinte', () => {
    expect(nomeComAnoNovo('Natal 2025 da firma', anoDaCopia('Natal 2025 da firma', null, '2026-12-16'))).toBe('Natal 2026 da firma');
  });
  it('usa o ano da troca quando existe', () => {
    expect(anoDaCopia('Família', '2026-12-24', '2027-01-10')).toBe(2027);
  });
  it('sem ano no nome nem data, usa o ano atual', () => {
    expect(nomeComAnoNovo('Família', anoDaCopia('Família', null, '2026-12-16'))).toBe('Família 2026');
  });
});
