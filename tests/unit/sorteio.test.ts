import { describe, expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { sortear, type Participante } from '@/lib/servicos/sorteio';

const pessoas = (n: number): Participante[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, apelido: `Pessoa ${i}` }));
const aleatorio = (max: number) => randomInt(max);

function validar(pares: { quemTira: string; quemRecebe: string }[], ids: string[]) {
  expect(pares).toHaveLength(ids.length);
  expect(new Set(pares.map((p) => p.quemTira))).toEqual(new Set(ids));
  expect(new Set(pares.map((p) => p.quemRecebe))).toEqual(new Set(ids));
  for (const p of pares) expect(p.quemTira).not.toBe(p.quemRecebe);
}

describe('sortear', () => {
  it('CT-040: recusa menos de 3 participantes', () => {
    expect(sortear({ participantes: pessoas(2), exclusoes: [], aleatorio })).toEqual({ ok: false, erro: 'poucos_participantes' });
  });

  it('sorteia 3 pessoas sem ninguém tirar a si mesmo', () => {
    for (let i = 0; i < 200; i++) {
      const r = sortear({ participantes: pessoas(3), exclusoes: [], aleatorio });
      expect(r.ok).toBe(true);
      if (r.ok) validar(r.pares, ['p0', 'p1', 'p2']);
    }
  });

  it('sorteia 200 pessoas com 60 casais', () => {
    const ps = pessoas(200);
    const casais: Array<[string, string]> = Array.from({ length: 60 }, (_, i) => [`p${2 * i}`, `p${2 * i + 1}`]);
    const r = sortear({ participantes: ps, exclusoes: casais, aleatorio });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    validar(r.pares, ps.map((p) => p.id));
    const proibido = new Set(casais.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
    for (const p of r.pares) expect(proibido.has(`${p.quemTira}>${p.quemRecebe}`)).toBe(false);
  });

  it('CT-041: regra das duas opções aponta quem ficaria com uma só', () => {
    // Com 3 pessoas e o casal p0-p1, p0 só poderia tirar p2.
    const r = sortear({ participantes: pessoas(3), exclusoes: [['p0', 'p1']], aleatorio });
    expect(r).toEqual({ ok: false, erro: 'opcoes_insuficientes', apelido: 'Pessoa 0' });
  });

  it('CT-042: quem fica com uma opção só barra o sorteio', () => {
    // p0, p1 e p2 não se tiram entre si: com 4 pessoas, cada um só pode tirar p3.
    const exclusoes: Array<[string, string]> = [['p0', 'p1'], ['p0', 'p2'], ['p1', 'p2']];
    const r = sortear({ participantes: pessoas(4), exclusoes, aleatorio });
    expect(r).toMatchObject({ ok: false, erro: 'opcoes_insuficientes' });
  });

  it('inviável sem ninguém abaixo de duas opções', () => {
    // 5 pessoas; p0..p2 não se tiram entre si e cada um pode tirar só p3 e p4.
    // Três pessoas disputando dois destinos: não existe emparelhamento.
    const ps = pessoas(5);
    const exclusoes: Array<[string, string]> = [['p0', 'p1'], ['p0', 'p2'], ['p1', 'p2']];
    const r = sortear({ participantes: ps, exclusoes, aleatorio });
    expect(r).toEqual({ ok: false, erro: 'inviavel' });
  });

  it('CT-046: evita o par do ano anterior quando dá', () => {
    const ps = pessoas(6);
    const anteriores = ps.map((p, i) => ({ quemTira: p.id, quemRecebe: `p${(i + 1) % 6}` }));
    for (let i = 0; i < 100; i++) {
      const r = sortear({ participantes: ps, exclusoes: [], paresAnteriores: anteriores, aleatorio });
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.regraParAnteriorAplicada).toBe(true);
      for (const a of anteriores) expect(r.pares).not.toContainEqual(a);
    }
  });

  it('CT-047: descarta a regra do ano anterior quando ela impede o sorteio', () => {
    const ps = pessoas(3);
    // Com 3 pessoas, proibir p0>p1 e p0>p2 deixa p0 sem opção: só a regra flexível atrapalha.
    const anteriores = [{ quemTira: 'p0', quemRecebe: 'p1' }, { quemTira: 'p0', quemRecebe: 'p2' }];
    const r = sortear({ participantes: ps, exclusoes: [], paresAnteriores: anteriores, aleatorio });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.regraParAnteriorAplicada).toBe(false);
  });

  it('distribui de forma uniforme entre os resultados válidos (4 pessoas)', () => {
    // 4 pessoas têm 9 desarranjos. Cada um deve sair perto de 1/9.
    const contagem = new Map<string, number>();
    const total = 18000;
    for (let i = 0; i < total; i++) {
      const r = sortear({ participantes: pessoas(4), exclusoes: [], aleatorio });
      if (!r.ok) throw new Error('falhou');
      const k = r.pares.map((p) => p.quemRecebe).join(',');
      contagem.set(k, (contagem.get(k) ?? 0) + 1);
    }
    expect(contagem.size).toBe(9);
    for (const n of contagem.values()) expect(Math.abs(n / total - 1 / 9)).toBeLessThan(0.015);
  });

  it('usa a reserva quando a rejeição esgota as tentativas', () => {
    const r = sortear({ participantes: pessoas(10), exclusoes: [], aleatorio, tentativas: 0 });
    expect(r.ok).toBe(true);
  });
});
