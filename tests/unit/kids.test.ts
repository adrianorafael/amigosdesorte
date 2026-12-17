/** Amigos Kids, fatia 1 (spec 0002, RN-51 e RN-52): idade, ficha da criança e aceite. */
import { describe, expect, it } from 'vitest';
import { criancas, filhoDe, formatarIdade, TEXTO_ACEITE_KIDS, VERSAO_ACEITE_KIDS } from '@/lib/servicos/kids';
import { esquemaCrianca } from '@/lib/esquemas/kids';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import { rota } from '@/lib/rotas';

const ficha = (nome: string, idadeValor: string, idadeUnidade: string) => esquemaCrianca.safeParse({ nome, idadeValor, idadeUnidade });
const erroDe = (r: ReturnType<typeof ficha>, campo: string) => (r.success ? undefined : r.error.issues.find((i) => i.path[0] === campo)?.message);

describe('formatarIdade (RN-51)', () => {
  it('escreve meses e anos no singular e no plural', () => {
    expect(formatarIdade(0, 'meses')).toBe('menos de 1 mês');
    expect(formatarIdade(1, 'meses')).toBe('1 mês');
    expect(formatarIdade(8, 'meses')).toBe('8 meses');
    expect(formatarIdade(1, 'anos')).toBe('1 ano');
    expect(formatarIdade(5, 'anos')).toBe('5 anos');
  });

  it('conta crianças', () => {
    expect(criancas(1)).toBe('1 criança');
    expect(criancas(6)).toBe('6 crianças');
  });
});

describe('ficha da criança (RN-51)', () => {
  it('aceita nome e idade válidos e limpa os espaços', () => {
    const r = ficha('  Maria   Clara ', '5', 'anos');
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ nome: 'Maria Clara', idadeValor: 5, idadeUnidade: 'anos' });
    expect(ficha('Théo', '0', 'meses').success).toBe(true);
    expect(ficha("D'Ávila", '23', 'meses').success).toBe(true);
    expect(ficha('Lia', '12', 'anos').success).toBe(true);
  });

  it('recusa 13 anos ou mais, com a frase da idade máxima', () => {
    expect(erroDe(ficha('Pedro', '13', 'anos'), 'idadeValor')).toMatch(/até 12 anos/);
  });

  it('recusa 24 meses e 0 ano', () => {
    expect(erroDe(ficha('Pedro', '24', 'meses'), 'idadeValor')).toMatch(/0 a 23 meses/);
    expect(erroDe(ficha('Pedro', '0', 'anos'), 'idadeValor')).toMatch(/use meses/);
  });

  it('recusa nome curto, longo, com número ou símbolo', () => {
    expect(erroDe(ficha('A', '5', 'anos'), 'nome')).toBeDefined();
    expect(erroDe(ficha('A'.repeat(25), '5', 'anos'), 'nome')).toBeDefined();
    expect(erroDe(ficha('Alice2', '5', 'anos'), 'nome')).toBeDefined();
    expect(erroDe(ficha('<b>Alice</b>', '5', 'anos'), 'nome')).toBeDefined();
  });

  it('recusa idade vazia, fracionada e unidade desconhecida', () => {
    expect(ficha('Alice', '', 'anos').success).toBe(false);
    expect(ficha('Alice', '2.5', 'anos').success).toBe(false);
    expect(erroDe(ficha('Alice', '5', 'semanas'), 'idadeUnidade')).toBeDefined();
  });
});

describe('aceite do responsável (RN-52)', () => {
  it('tem versão e diz que o grupo vê os dados', () => {
    expect(VERSAO_ACEITE_KIDS).toBe('kids-2026-12');
    expect(TEXTO_ACEITE_KIDS).toMatch(/as pessoas deste grupo veem esses dados/);
    expect(TEXTO_ACEITE_KIDS).not.toMatch(/\u2014/);
  });
});

describe('avisos do Amigos Kids (RN-69)', () => {
  const G = '11111111-1111-4111-8111-111111111111';
  const aviso = (tipo: 'kids_ligado' | 'kids_desligado') => ({ id: 1, grupoId: G, tipo, dados: { grupo: 'Natal' }, lido: false, criadoEm: new Date() });

  it('ligar leva ao Amigos Kids; desligar, ao grupo; nenhum traz nome de criança', () => {
    expect(textoDoAviso(aviso('kids_ligado'))).toEqual({ texto: 'Natal agora tem Amigos Kids. Cadastre as crianças da sua casa.', link: rota.amigosKids(G) });
    const d = textoDoAviso(aviso('kids_desligado'));
    expect(d.link).toBe(rota.grupo(G));
    expect(d.texto).toMatch(/foi desligado/);
  });

  it('as rotas do Amigos Kids ficam em português, sem query string', () => {
    const C = '22222222-2222-4222-8222-222222222222';
    for (const r of [rota.amigosKids(G), rota.cadastrarCrianca(G), rota.crianca(G, C), rota.editarCrianca(G, C)]) {
      expect(r).toMatch(/^\/grupos\/[0-9a-f-]+\/amigos-kids(\/[a-z0-9-]+)*$/);
    }
  });
});

describe('perfil da criança (spec 0005, RF-252)', () => {
  it('junta os responsáveis aceitos com vírgula e "e"', () => {
    expect(filhoDe(['Ana'])).toBe('Filho(a) de Ana');
    expect(filhoDe(['Ana', 'Bruno'])).toBe('Filho(a) de Ana e Bruno');
    expect(filhoDe(['Ana', 'Bruno', 'Carla'])).toBe('Filho(a) de Ana, Bruno e Carla');
  });

  it('sem responsável, nenhuma linha', () => {
    expect(filhoDe([])).toBeNull();
    expect(filhoDe(['  '])).toBeNull();
  });
});
