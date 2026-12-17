import { describe, expect, it } from 'vitest';
import {
  alvoValido,
  chaveDoAlvo,
  conversasComNovas,
  horaCurta,
  horaDaMensagem,
  ordenarConversas,
  previa,
  rotaDoAlvo,
  textoDeNovas,
} from '@/lib/chat';

const G = '11111111-2222-4333-8444-555555555555';
const P = '66666666-7777-4888-9999-000000000000';

describe('chat', () => {
  it('confere o alvo vindo do navegador', () => {
    expect(alvoValido({ tipo: 'privada', grupoId: G, membroId: P })).toEqual({ tipo: 'privada', grupoId: G, membroId: P });
    expect(alvoValido({ tipo: 'anonima', grupoId: G, lado: 'de-quem-me-tirou' })).toEqual({ tipo: 'anonima', grupoId: G, lado: 'de-quem-me-tirou' });
    // O alvo anônimo nunca carrega id de pessoa, mesmo que o navegador mande.
    expect(alvoValido({ tipo: 'anonima', grupoId: G, lado: 'para-quem-tirei', membroId: P })).toEqual({ tipo: 'anonima', grupoId: G, lado: 'para-quem-tirei' });
    expect(alvoValido({ tipo: 'anonima', grupoId: G, lado: 'quem-tirou-fulano' })).toBeNull();
    expect(alvoValido({ tipo: 'privada', grupoId: G, membroId: "1' or 1=1" })).toBeNull();
    expect(alvoValido({ tipo: 'privada', grupoId: 'x', membroId: P })).toBeNull();
    expect(alvoValido(null)).toBeNull();
    expect(alvoValido('texto')).toBeNull();
  });

  it('monta chave e rota da conversa', () => {
    expect(chaveDoAlvo({ tipo: 'privada', grupoId: G, membroId: P })).toBe(`p:${G}:${P}`);
    expect(chaveDoAlvo({ tipo: 'anonima', grupoId: G, lado: 'para-quem-tirei' })).toBe(`a:${G}:para-quem-tirei`);
    expect(rotaDoAlvo({ tipo: 'privada', grupoId: G, membroId: P })).toBe(`/grupos/${G}/mensagens/com/${P}`);
    expect(rotaDoAlvo({ tipo: 'anonima', grupoId: G, lado: 'para-quem-tirei' })).toBe(`/grupos/${G}/mensagens/para-quem-tirei`);
    expect(rotaDoAlvo({ tipo: 'anonima', grupoId: G, lado: 'de-quem-me-tirou' })).toBe(`/grupos/${G}/mensagens/de-quem-me-tirou`);
  });

  it('corta a prévia', () => {
    expect(previa('  oi   tudo\nbem? ')).toBe('oi tudo bem?');
    const longa = 'a'.repeat(100);
    expect(previa(longa)).toHaveLength(80);
    expect(previa(longa).endsWith('…')).toBe(true);
    expect(previa('curta', 10)).toBe('curta');
  });

  it('ordena da mais recente para a mais antiga, vazias no fim', () => {
    const itens = [
      { id: 'vazia-1', quando: null },
      { id: 'antiga', quando: '2026-12-10T10:00:00.000Z' },
      { id: 'nova', quando: '2026-12-16T10:00:00.000Z' },
      { id: 'vazia-2', quando: null },
    ];
    expect(ordenarConversas(itens).map((i) => i.id)).toEqual(['nova', 'antiga', 'vazia-1', 'vazia-2']);
  });

  it('conta conversas com mensagem nova, não mensagens', () => {
    expect(conversasComNovas([{ novas: 3 }, { novas: 0 }, { novas: 1 }])).toBe(2);
    expect(conversasComNovas([])).toBe(0);
    expect(textoDeNovas(0)).toBe('nenhuma mensagem nova');
    expect(textoDeNovas(1)).toBe('1 conversa com mensagem nova');
    expect(textoDeNovas(4)).toBe('4 conversas com mensagens novas');
  });

  it('mostra a hora curta no fuso de São Paulo', () => {
    const agora = new Date('2026-12-17T15:00:00Z'); // 12h em São Paulo
    expect(horaCurta('2026-12-17T14:59:30Z', agora)).toBe('agora');
    expect(horaCurta('2026-12-17T13:05:00Z', agora)).toBe('10:05');
    // 02h UTC do dia 17 ainda é dia 16 em São Paulo: ontem.
    expect(horaCurta('2026-12-17T02:00:00Z', agora)).toBe('ontem');
    expect(horaCurta('2026-12-12T15:00:00Z', agora)).toMatch(/^12 de dez/);
    expect(horaDaMensagem('2026-12-17T13:05:00Z', agora)).toBe('10:05');
    expect(horaDaMensagem('2026-12-12T15:00:00Z', agora)).toMatch(/^12 de dez.*, 12:00$/);
  });
});
