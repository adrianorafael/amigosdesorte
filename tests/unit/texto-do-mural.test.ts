/** CT-INT-020: o analisador do texto do mural (spec 0006, RN-255 e RN-256). */
import { describe, expect, it } from 'vitest';
import { analisarTexto, arrobaNoCursor, envolverSelecao, filtrarPorApelido, idsMarcados, marcarNoTexto, normalizarTexto, totalDeMarcacoes, type NoDoTexto } from '@/lib/texto-do-mural';

const ANA = '11111111-1111-4111-8111-111111111111';
const BIA = '22222222-2222-4222-8222-222222222222';
const FORA = '33333333-3333-4333-8333-333333333333';
const t = (valor: string): NoDoTexto => ({ tipo: 'texto', valor });

/** Junta a árvore num texto com marcas visíveis, para comparar fácil. */
function plano(nos: NoDoTexto[]): string {
  return nos.map((n) => {
    switch (n.tipo) {
      case 'texto': return n.valor;
      case 'negrito': return `<N>${plano(n.filhos)}</N>`;
      case 'italico': return `<I>${plano(n.filhos)}</I>`;
      case 'quebra': return '|';
      case 'mencao': return `<@${n.id.slice(0, 4)}>`;
    }
  }).join('');
}

describe('analisarTexto', () => {
  it('negrito e itálico', () => {
    expect(analisarTexto('**a**')).toEqual([{ tipo: 'negrito', filhos: [t('a')] }]);
    expect(analisarTexto('_a_')).toEqual([{ tipo: 'italico', filhos: [t('a')] }]);
    expect(plano(analisarTexto('Vamos **todos** de _vermelho_!'))).toBe('Vamos <N>todos</N> de <I>vermelho</I>!');
  });

  it('marcas sem par ficam como texto', () => {
    expect(analisarTexto('**a')).toEqual([t('**a')]);
    expect(analisarTexto('a_')).toEqual([t('a_')]);
    expect(plano(analisarTexto('2 ** 3 e _ solto'))).toBe('2 ** 3 e _ solto');
    expect(plano(analisarTexto('** a**'))).toBe('** a**');
    expect(plano(analisarTexto('****'))).toBe('****');
    expect(plano(analisarTexto('nome_do_arquivo_novo'))).toBe('nome_do_arquivo_novo');
  });

  it('marcas aninhadas: negrito dentro de itálico e o contrário; negrito dentro de negrito não', () => {
    expect(plano(analisarTexto('**a _b_ c**'))).toBe('<N>a <I>b</I> c</N>');
    expect(plano(analisarTexto('_a **b** c_'))).toBe('<I>a <N>b</N> c</I>');
    expect(plano(analisarTexto('**a _b** c_'))).toBe('<N>a _b</N> c_');
  });

  it('quebra de linha vira quebra, e a marca não atravessa a linha', () => {
    expect(analisarTexto('a\nb')).toEqual([t('a'), { tipo: 'quebra' }, t('b')]);
    expect(plano(analisarTexto('**a\nb**'))).toBe('**a|b**');
    expect(plano(analisarTexto('a\r\n\r\nb'))).toBe('a||b');
  });

  it('@[id] válido vira marcação, também dentro do negrito', () => {
    expect(analisarTexto(`Oi @[${ANA}]!`)).toEqual([t('Oi '), { tipo: 'mencao', id: ANA }, t('!')]);
    expect(plano(analisarTexto(`**@[${ANA}]**`))).toBe('<N><@1111></N>');
  });

  it('@[id] inválido é texto', () => {
    expect(analisarTexto('@[nao-e-uuid]')).toEqual([t('@[nao-e-uuid]')]);
    expect(analisarTexto('@[AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA]')).toEqual([t('@[AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA]')]);
    expect(analisarTexto('@Ana')).toEqual([t('@Ana')]);
  });

  it('HTML e javascript: ficam como texto puro', () => {
    expect(analisarTexto('<b>oi</b>')).toEqual([t('<b>oi</b>')]);
    expect(analisarTexto('<img src=x onerror=alert(1)>')).toEqual([t('<img src=x onerror=alert(1)>')]);
    expect(analisarTexto('[clique](javascript:alert(1))')).toEqual([t('[clique](javascript:alert(1))')]);
    expect(analisarTexto('https://golpe.example/pix')).toEqual([t('https://golpe.example/pix')]);
  });
});

describe('marcarNoTexto (RN-256)', () => {
  const membros = new Set([ANA, BIA]);

  it('o @Apelido escolhido vira @[id]; o mais comprido troca primeiro', () => {
    const r = marcarNoTexto('Oi @Ana Paula e @Ana!', [{ id: ANA, apelido: 'Ana' }, { id: BIA, apelido: 'Ana Paula' }], membros);
    expect(r).toBe(`Oi @[${BIA}] e @[${ANA}]!`);
  });

  it('não marca dentro de outra palavra', () => {
    expect(marcarNoTexto('@Anabela', [{ id: ANA, apelido: 'Ana' }], membros)).toBe('@Anabela');
  });

  it('id de quem não é do grupo vira texto e não marca ninguém (CT-SEC-216)', () => {
    expect(marcarNoTexto(`Oi @[${FORA}]`, [], membros)).toBe(`Oi @${FORA}`);
    expect(marcarNoTexto('Oi @Zé', [{ id: FORA, apelido: 'Zé' }], membros)).toBe('Oi @Zé');
    expect(idsMarcados(marcarNoTexto(`@[${FORA}] @[${ANA}]`, [], membros))).toEqual([ANA]);
  });

  it('conta marcações e ids', () => {
    const texto = `@[${ANA}] @[${BIA}] @[${ANA}]`;
    expect(totalDeMarcacoes(texto)).toBe(3);
    expect(idsMarcados(texto)).toEqual([ANA, BIA]);
  });
});

describe('editor', () => {
  it('envolve a seleção com a marca, sem pegar o espaço das pontas', () => {
    expect(envolverSelecao('a bola b', 2, 6, '**')).toEqual({ texto: 'a **bola** b', inicio: 4, fim: 8 });
    expect(envolverSelecao('a bola b', 1, 7, '_').texto).toBe('a _bola_ b');
    expect(envolverSelecao('ab', 1, 1, '_')).toEqual({ texto: 'a__b', inicio: 2, fim: 2 });
  });

  it('normaliza quebras e linhas em branco', () => {
    expect(normalizarTexto('  a  \r\n\r\n\r\n\r\nb \n')).toBe('a\n\nb');
  });
});

describe('lista do @ (RF-261)', () => {
  it('acha o @ no começo ou depois de espaço, até o cursor', () => {
    expect(arrobaNoCursor('@', 1)).toEqual({ inicio: 0, busca: '' });
    expect(arrobaNoCursor('oi @Ca', 6)).toEqual({ inicio: 3, busca: 'Ca' });
    expect(arrobaNoCursor('oi @Tia Lu', 10)).toEqual({ inicio: 3, busca: 'Tia Lu' });
    expect(arrobaNoCursor('ana@example', 11)).toBeNull();
    expect(arrobaNoCursor('oi @Ca\nmais', 11)).toBeNull();
    expect(arrobaNoCursor('oi @Ca e', 3)).toBeNull();
  });

  it('filtra pelo apelido sem acento nem maiúscula, quem começa primeiro', () => {
    const p = [{ apelido: 'Mariana' }, { apelido: 'Ana' }, { apelido: 'Álvaro' }, { apelido: 'Bruno' }];
    expect(filtrarPorApelido(p, 'an').map((x) => x.apelido)).toEqual(['Ana', 'Mariana']);
    expect(filtrarPorApelido(p, 'alv').map((x) => x.apelido)).toEqual(['Álvaro']);
    expect(filtrarPorApelido(p, '')).toHaveLength(4);
    expect(filtrarPorApelido(p, 'zz')).toEqual([]);
  });
});
