/** CT-INT-018: lib/celular.ts (spec 0004, RN-227 a RN-231 e RN-237). Números fictícios. */
import { describe, expect, it } from 'vitest';
import {
  DDDS_VALIDOS, ERRO_CELULAR, ERRO_PIN, LIMITE_DO_ARQUIVO, dddValido, formatarCelular, lerArquivoDeCelulares, mascararCelular,
  normalizarCelular, separarCelulares, validarCelular, validarPin,
} from '@/lib/celular';

const NUMERO = '11900000001';

describe('DDDs da Anatel (RN-228)', () => {
  it('são exatamente os 67 da lista', () => {
    const faixa = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String(a + i));
    const esperados = [
      ...faixa(11, 19), '21', '22', '24', '27', '28', ...faixa(31, 35), '37', '38', ...faixa(41, 49),
      '51', '53', '54', '55', ...faixa(61, 69), '71', '73', '74', '75', '77', '79', ...faixa(81, 89), ...faixa(91, 99),
    ];
    expect(esperados).toHaveLength(67);
    expect([...DDDS_VALIDOS].sort()).toEqual(esperados.sort());
  });

  it('recusa DDD inexistente, com 0 e fora da lista', () => {
    for (const d of ['10', '20', '23', '25', '26', '29', '30', '36', '39', '40', '50', '52', '56', '60', '70', '72', '76', '78', '80', '90', '01', '00']) {
      expect(dddValido(d), d).toBe(false);
    }
  });
});

describe('validarCelular', () => {
  it('aceita 11 dígitos com DDD válido e nono dígito', () => {
    expect(validarCelular(NUMERO)).toEqual({ ok: true, numero: NUMERO });
    expect(validarCelular('(11) 90000-0001')).toEqual({ ok: true, numero: NUMERO }); // scan-secrets:allow (número fictício)
    expect(validarCelular('11 9 0000 0001')).toEqual({ ok: true, numero: NUMERO });
  });

  it('tira +55 e 55 do começo (RN-227)', () => {
    expect(validarCelular('+55 11 90000-0001')).toEqual({ ok: true, numero: NUMERO });
    expect(validarCelular('5511900000001')).toEqual({ ok: true, numero: NUMERO });
    expect(normalizarCelular('+55 (11) 9.0000-0001')).toBe(NUMERO);
  });

  it('DDD 55 com 11 dígitos não perde o DDD', () => {
    expect(validarCelular('55900000001')).toEqual({ ok: true, numero: '55900000001' });
  });

  it('recusa menos e mais de 11 dígitos', () => {
    expect(validarCelular('1190000000')).toEqual({ ok: false, erro: ERRO_CELULAR.digitos });
    expect(validarCelular('119000000011')).toEqual({ ok: false, erro: ERRO_CELULAR.digitos });
    expect(validarCelular('')).toEqual({ ok: false, erro: ERRO_CELULAR.digitos });
  });

  it('recusa DDD inexistente e 0 no começo', () => {
    expect(validarCelular('20900000001')).toEqual({ ok: false, erro: ERRO_CELULAR.ddd });
    expect(validarCelular('01900000001')).toEqual({ ok: false, erro: ERRO_CELULAR.ddd });
  });

  it('exige o 9 depois do DDD (RN-229)', () => {
    expect(validarCelular('11800000001')).toEqual({ ok: false, erro: ERRO_CELULAR.nono });
  });
});

describe('formatarCelular e mascararCelular (RN-230)', () => {
  it('formata 11 dígitos', () => {
    expect(formatarCelular(NUMERO)).toBe('(11) 90000-0001'); // scan-secrets:allow (número fictício)
    expect(formatarCelular('123')).toBe('123');
  });

  it('mascara enquanto digita e corta zeros do começo', () => {
    expect(mascararCelular('')).toBe('');
    expect(mascararCelular('0')).toBe('');
    expect(mascararCelular('011')).toBe('(11');
    expect(mascararCelular('119')).toBe('(11) 9');
    expect(mascararCelular('1190000')).toBe('(11) 90000');
    expect(mascararCelular('11900000')).toBe('(11) 90000-0');
    expect(mascararCelular('1190000000199')).toBe('(11) 90000-0001'); // scan-secrets:allow (número fictício)
    expect(mascararCelular('+55 11 90000-0001')).toBe('(11) 90000-0001'); // scan-secrets:allow (número fictício)
  });
});

describe('separarCelulares (RF-233)', () => {
  it('separa por linha, vírgula e ponto e vírgula, sem repetir', () => {
    const r = separarCelulares(`${NUMERO}\n21900000002; 123,${NUMERO}`);
    expect(r.validos).toEqual([NUMERO, '21900000002']);
    expect(r.invalidos).toEqual([{ texto: '123', erro: ERRO_CELULAR.digitos }]);
  });
});

describe('validarPin (RN-237)', () => {
  it('aceita 6 dígitos sem padrão', () => {
    expect(validarPin('274913', NUMERO)).toEqual({ ok: true });
  });

  it('recusa formato errado', () => {
    for (const p of ['12345', '1234567', 'abcdef', '']) expect(validarPin(p, NUMERO)).toEqual({ ok: false, erro: ERRO_PIN.formato });
  });

  it('recusa todos iguais, sequências e o final do celular', () => {
    for (const p of ['111111', '000000', '123456', '654321', '345678', '987654', NUMERO.slice(-6)]) {
      expect(validarPin(p, NUMERO), p).toEqual({ ok: false, erro: ERRO_PIN.fraco });
    }
  });
});

describe('arquivo de telefones', () => {
  const B = '21900000002';
  const C = '31900000003';
  const mascara = (n: string) => `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;

  it('aceita vírgula, ponto e vírgula, quebra de linha, +55, máscara e espaços', () => {
    const r = lerArquivoDeCelulares(`${NUMERO}, +55${B};\r\n${mascara(C)}\n\n  55 ${NUMERO.slice(0, 2)} ${NUMERO.slice(2)}`);
    expect(r).toEqual({ ok: true, linhas: [
      { texto: NUMERO, numero: NUMERO },
      { texto: `+55${B}`, numero: B },
      { texto: mascara(C), numero: C },
    ] });
  });

  it('número que não tem 11 dígitos, ou 13 começando com 55, volta com o motivo', () => {
    const r = lerArquivoDeCelulares(`12345\n44${B}\n+55 ${B}9`);
    expect(r.ok && r.linhas.map((l) => l.numero)).toEqual([null, null, null]);
    expect(r.ok && r.linhas[0]!.erro).toMatch(/11 dígitos/);
  });

  it('11 dígitos com DDD inexistente volta com o erro do DDD', () => {
    const r = lerArquivoDeCelulares('20900000001');
    expect(r.ok && r.linhas[0]!.erro).toBe(ERRO_CELULAR.ddd);
  });

  it('qualquer outro caractere recusa o arquivo, dizendo a linha', () => {
    expect(lerArquivoDeCelulares(`${NUMERO}\n${B}\nTia ${C}`)).toEqual({ ok: false, erro: expect.stringContaining('linha 3') });
    expect(lerArquivoDeCelulares(`${NUMERO}.${B}`).ok).toBe(false);
    expect(lerArquivoDeCelulares('<script>').ok).toBe(false);
  });

  it('arquivo vazio ou com mais de 200 números é recusado', () => {
    expect(lerArquivoDeCelulares(' ,;\n').ok).toBe(false);
    const muitos = Array.from({ length: LIMITE_DO_ARQUIVO.numeros + 1 }, (_, i) => `119${String(i).padStart(8, '0')}`).join('\n');
    expect(lerArquivoDeCelulares(muitos)).toEqual({ ok: false, erro: expect.stringContaining('201') });
  });
});

