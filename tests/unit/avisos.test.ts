import { describe, expect, it } from 'vitest';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import type { AvisoLido } from '@/lib/dados/avisos';
import { rota } from '@/lib/rotas';

const G = '11111111-1111-4111-8111-111111111111';
const CARLA = '22222222-2222-4222-8222-222222222222';
const aviso = (tipo: AvisoLido['tipo'], dados: AvisoLido['dados']): AvisoLido => ({ id: 1, grupoId: G, tipo, dados, lido: false, criadoEm: new Date() });

describe('avisos de mensagem', () => {
  it('CT-081: mensagem com nome traz o apelido e leva à conversa', () => {
    const t = textoDoAviso(aviso('mensagem_privada', { grupo: 'Natal', apelido: 'Carla', de: CARLA }));
    expect(t.texto).toBe('Carla te mandou mensagem em Natal.');
    expect(t.link).toBe(`/grupos/${G}/mensagens/com/${CARLA}`);
  });

  it('sem remetente válido, o aviso com nome leva à central de mensagens', () => {
    expect(textoDoAviso(aviso('mensagem_privada', { grupo: 'Natal', apelido: null })).link).toBe(rota.mensagens(G));
  });

  it('a mensagem anônima recebida continua sem nome de quem escreveu', () => {
    const t = textoDoAviso(aviso('mensagem_anonima', { grupo: 'Natal', lado: 'de-quem-me-tirou', apelido: 'Carla' }));
    expect(t.texto).toBe('Seu amigo secreto te escreveu em Natal.');
    expect(t.texto).not.toContain('Carla');
  });

  it('a rota da conversa com nome é em português, kebab-case e sem query string', () => {
    expect(rota.conversaPrivada(G, CARLA)).toMatch(/^\/grupos\/[0-9a-f-]{36}\/mensagens\/com\/[0-9a-f-]{36}$/);
  });
});

describe('aviso de tipo desconhecido', () => {
  it('gravado por uma versão mais nova, vira um texto neutro em vez de quebrar a página', () => {
    const t = textoDoAviso(aviso('tipo_de_outra_versao' as AvisoLido['tipo'], { grupo: 'Natal' }));
    expect(t).toEqual({ texto: 'Tem novidade em Natal.', link: rota.grupo(G) });
  });
});
