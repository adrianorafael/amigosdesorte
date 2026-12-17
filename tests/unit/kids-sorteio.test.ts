/**
 * Amigos Kids, fatia 3 (spec 0002): irmãos (RN-55), o serviço `sortear()` reutilizado sem
 * mudança com famílias (RF-087), as frases de erro (RN-60), os avisos do sorteio das
 * crianças (RN-69) e as rotas novas, sem a palavra "porta".
 */
import { describe, expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { sortear } from '@/lib/servicos/sorteio';
import { kidsJuntoDoSorteio, paresDeIrmaos, textoDoErroKids, type VinculoAceito } from '@/lib/servicos/kids';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import { notificacaoDoAviso } from '@/lib/textos-do-push';
import type { TipoAviso } from '@/lib/dados/avisos';
import { rota } from '@/lib/rotas';

const aleatorio = (max: number) => randomInt(max);
const criancas = (ids: string[]) => ids.map((id) => ({ id, apelido: id.toUpperCase() }));

describe('paresDeIrmaos (RN-55)', () => {
  it('um responsável em comum faz irmãos; sem ninguém em comum, não', () => {
    const v: VinculoAceito[] = [
      { criancaId: 'alice', usuarioId: 'marina' },
      { criancaId: 'theo', usuarioId: 'marina' },
      { criancaId: 'pedro', usuarioId: 'juliana' },
    ];
    expect(paresDeIrmaos(v)).toEqual([['alice', 'theo']]);
  });

  it('dois responsáveis em comum dão um par só', () => {
    const v: VinculoAceito[] = [
      { criancaId: 'theo', usuarioId: 'marina' },
      { criancaId: 'alice', usuarioId: 'marina' },
      { criancaId: 'alice', usuarioId: 'bruno' },
      { criancaId: 'theo', usuarioId: 'bruno' },
    ];
    expect(paresDeIrmaos(v)).toEqual([['alice', 'theo']]);
  });

  it('convite pendente não conta: só entram vínculos aceitos', () => {
    // A função recebe só os aceitos; o convite pendente de Juliana para Alice fica de fora.
    const aceitos: VinculoAceito[] = [
      { criancaId: 'alice', usuarioId: 'marina' },
      { criancaId: 'pedro', usuarioId: 'juliana' },
    ];
    expect(paresDeIrmaos(aceitos)).toEqual([]);
  });

  it('três irmãos dão três pares, em ordem estável', () => {
    const v = ['c', 'a', 'b'].map((c) => ({ criancaId: c, usuarioId: 'mae' }));
    expect(paresDeIrmaos(v)).toEqual([['a', 'b'], ['a', 'c'], ['b', 'c']]);
  });
});

describe('sortear() com famílias (RF-087, serviço sem mudança)', () => {
  it('2 irmãos e 1 primo devolve opcoes_insuficientes', () => {
    const r = sortear({ participantes: criancas(['alice', 'theo', 'pedro']), exclusoes: [['alice', 'theo']], aleatorio });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toBe('opcoes_insuficientes');
  });

  it('com a chave ligada, 2 irmãos e 1 primo sorteiam', () => {
    const r = sortear({ participantes: criancas(['alice', 'theo', 'pedro']), exclusoes: [], aleatorio });
    expect(r.ok).toBe(true);
  });

  it('3 irmãos e 2 avulsos não fecham', () => {
    const ids = ['a', 'b', 'c', 'x', 'y'];
    const irmaos = paresDeIrmaos(['a', 'b', 'c'].map((c) => ({ criancaId: c, usuarioId: 'mae' })));
    const r = sortear({ participantes: criancas(ids), exclusoes: irmaos, aleatorio });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(['inviavel', 'opcoes_insuficientes']).toContain(r.erro);
  });

  it('2 famílias de 2 crianças sorteiam sempre cruzado', () => {
    const v: VinculoAceito[] = [
      { criancaId: 'a1', usuarioId: 'fa' }, { criancaId: 'a2', usuarioId: 'fa' },
      { criancaId: 'b1', usuarioId: 'fb' }, { criancaId: 'b2', usuarioId: 'fb' },
    ];
    const casa = new Map(v.map((x) => [x.criancaId, x.usuarioId]));
    for (let i = 0; i < 50; i++) {
      const r = sortear({ participantes: criancas(['a1', 'a2', 'b1', 'b2']), exclusoes: paresDeIrmaos(v), aleatorio });
      expect(r.ok).toBe(true);
      if (r.ok) for (const p of r.pares) expect(casa.get(p.quemTira)).not.toBe(casa.get(p.quemRecebe));
    }
  });

  it('propriedade: famílias aleatórias nunca dão par de irmãos', () => {
    for (let rodada = 0; rodada < 200; rodada++) {
      const n = 3 + randomInt(10);
      const ids = Array.from({ length: n }, (_, i) => `c${i}`);
      const v: VinculoAceito[] = [];
      for (const id of ids) {
        v.push({ criancaId: id, usuarioId: `f${randomInt(Math.max(2, Math.ceil(n / 2)))}` });
        if (randomInt(4) === 0) v.push({ criancaId: id, usuarioId: `f${randomInt(n)}` });
      }
      const irmaos = paresDeIrmaos(v);
      const proibido = new Set(irmaos.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
      const r = sortear({ participantes: criancas(ids), exclusoes: irmaos, aleatorio });
      if (r.ok) for (const p of r.pares) expect(proibido.has(`${p.quemTira}|${p.quemRecebe}`)).toBe(false);
    }
  });
});

describe('frases de erro (RN-60)', () => {
  it('menos de 3, opções insuficientes com o nome sem artigo, e inviável', () => {
    expect(textoDoErroKids({ erro: 'poucas_criancas' })).toBe('Precisa de pelo menos 3 crianças para sortear. Chame mais uma família e tente de novo.');
    expect(textoDoErroKids({ erro: 'opcoes_insuficientes', nome: 'Alice' })).toBe('Com irmãos e pares que não se tiram, Alice só teria uma criança para tirar. Chame mais uma família ou tire um par da lista.');
    expect(textoDoErroKids({ erro: 'inviavel' })).toMatch(/não dá para fechar o sorteio das crianças/);
  });
});

describe('avisos do sorteio das crianças (RN-69)', () => {
  const G = '11111111-1111-4111-8111-111111111111';
  const aviso = (tipo: TipoAviso, numero = 2) => ({ id: 1, grupoId: G, tipo, dados: { grupo: 'Natal', numero }, lido: false, criadoEm: new Date() });
  const tipos: TipoAviso[] = ['kids_sorteio_feito', 'kids_sorteio_refeito', 'kids_sorteio_desfeito', 'kids_crianca_removida'];

  it('levam ao Amigos Kids, com o número quando refaz ou desfaz, e sem nome de criança', () => {
    for (const t of tipos) {
      const a = textoDoAviso(aviso(t));
      expect(a.link, t).toBe(rota.amigosKids(G));
      expect(a.texto, t).not.toMatch(/porta/i);
      expect(notificacaoDoAviso(aviso(t))?.url, t).toBe(rota.amigosKids(G));
      expect(notificacaoDoAviso(aviso(t))?.corpo, t).toBe('Novidade no grupo Natal.');
    }
    expect(textoDoAviso(aviso('kids_sorteio_refeito', 3)).texto).toMatch(/sorteio 3/);
    expect(textoDoAviso(aviso('kids_sorteio_desfeito', 4)).texto).toMatch(/número 4/);
  });

  it('as rotas novas ficam em português, sem query string e sem "porta"', () => {
    const C = '22222222-2222-4222-8222-222222222222';
    expect(rota.quemACriancaTirou(G, C)).toBe(`/grupos/${G}/amigos-kids/${C}/quem-tirou`);
    expect(rota.kidsQuemNaoSeTira(G)).toBe(`/grupos/${G}/amigos-kids/quem-nao-se-tira`);
    expect(rota.organizacaoKids(G)).toBe(`/grupos/${G}/amigos-kids/organizacao`);
  });
});

describe('kidsJuntoDoSorteio (caixa no sorteio dos adultos)', () => {
  const base = { ativo: true, organizoOKids: true, sorteado: false, criancasProntas: 3 };

  it('some com o Amigos Kids desligado ou para quem não organiza o Amigos Kids', () => {
    expect(kidsJuntoDoSorteio({ ...base, ativo: false })).toBeNull();
    expect(kidsJuntoDoSorteio({ ...base, organizoOKids: false })).toBeNull();
  });

  it('vem pronta com pelo menos 3 crianças e o sorteio das crianças por fazer', () => {
    expect(kidsJuntoDoSorteio(base)).toEqual({ pronto: true });
  });

  it('trava com o motivo: poucas crianças ou sorteio das crianças já feito', () => {
    expect(kidsJuntoDoSorteio({ ...base, criancasProntas: 2 })).toEqual({
      pronto: false, motivo: '2 crianças até agora. Precisa de pelo menos 3 crianças para sortear.',
    });
    expect(kidsJuntoDoSorteio({ ...base, criancasProntas: 1 })).toMatchObject({ motivo: expect.stringMatching(/^1 criança até agora/) });
    expect(kidsJuntoDoSorteio({ ...base, sorteado: true })).toEqual({ pronto: false, motivo: 'O sorteio das crianças já foi feito.' });
  });

  it('nenhum texto tem travessão', () => {
    for (const r of [kidsJuntoDoSorteio({ ...base, criancasProntas: 0 }), kidsJuntoDoSorteio({ ...base, sorteado: true })]) {
      expect(JSON.stringify(r)).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
