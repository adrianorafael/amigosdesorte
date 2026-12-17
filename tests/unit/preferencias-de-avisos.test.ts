/** Escolha dos avisos (spec 0006, seção 3, RF-272 e RN-262). */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CATEGORIAS_DE_AVISO, escolhaDoTipo, ehCategoriaDeAviso, LINHAS_DE_AVISO, linhaDoTipo, TIPOS_SEMPRE_LIGADOS } from '@/lib/preferencias-de-avisos';
import { notificacaoDoAviso, TIPOS_DE_AVISO } from '@/lib/textos-do-push';
import { textoDoAviso } from '@/lib/textos-dos-avisos';

const G = '11111111-1111-4111-8111-111111111111';

describe('linhas de "O que avisar"', () => {
  it('todo tipo de aviso está numa linha só ou entre os sempre ligados', () => {
    for (const tipo of TIPOS_DE_AVISO) {
      const linhas = LINHAS_DE_AVISO.filter((l) => l.tipos.includes(tipo));
      const sempre = TIPOS_SEMPRE_LIGADOS.includes(tipo);
      expect(linhas.length + (sempre ? 1 : 0), tipo).toBe(1);
    }
  });

  it('as categorias são as mesmas do check da migração', () => {
    const migracao = readFileSync('supabase/migrations/20261218000060_preferencias_avisos.sql', 'utf8');
    const check = migracao.slice(migracao.indexOf('categoria text not null check'), migracao.indexOf('no_site boolean'));
    const noBanco = [...check.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect(noBanco).toEqual([...CATEGORIAS_DE_AVISO].sort());
  });

  it('padrões da tabela da seção 3: tudo ligado, menos curtidas no navegador', () => {
    for (const l of LINHAS_DE_AVISO) {
      expect(l.padrao.no_site).toBe(true);
      expect(l.padrao.no_navegador).toBe(l.chave !== 'mural_curtida');
    }
    expect(linhaDoTipo('lembrete_porta')!.rotulo).toBe('Lembretes');
    expect(linhaDoTipo('removido')).toBeNull();
  });

  it('a escolha gravada vale canal a canal; os sempre ligados ignoram a escolha', () => {
    expect(escolhaDoTipo('mural_post', {})).toEqual({ no_site: true, no_navegador: true });
    expect(escolhaDoTipo('mural_post', { mural_post: { no_site: false } })).toEqual({ no_site: false, no_navegador: true });
    expect(escolhaDoTipo('sorteio_refeito', { sorteio: { no_navegador: false } })).toEqual({ no_site: true, no_navegador: false });
    expect(escolhaDoTipo('mural_curtida', {})).toEqual({ no_site: true, no_navegador: false });
    expect(escolhaDoTipo('removido', { mural_post: { no_site: false, no_navegador: false } })).toEqual({ no_site: true, no_navegador: true });
  });

  it('só aceita categoria da lista', () => {
    expect(ehCategoriaDeAviso('sorteio')).toBe(true);
    expect(ehCategoriaDeAviso('removido')).toBe(false);
    expect(ehCategoriaDeAviso('sorteio; drop table')).toBe(false);
  });

  it('os textos da tela não têm travessão', () => {
    for (const l of LINHAS_DE_AVISO) expect(l.rotulo).not.toMatch(/\u2014/);
  });
});

describe('avisos do mural (RN-261)', () => {
  const dados = { grupo: 'Natal', apelido: 'Carla', texto: 'segredo do post' };
  it('no navegador: genérico, sem nome e sem texto, e leva ao mural', () => {
    expect(notificacaoDoAviso({ tipo: 'mural_post', grupoId: G, dados })).toEqual({
      titulo: 'Amigos de Sorte', corpo: 'Novidade no mural de Natal.', url: `/grupos/${G}/mural`, tag: `grupo-${G}`,
    });
    expect(notificacaoDoAviso({ tipo: 'mural_mencao', grupoId: G, dados })!.corpo).toBe('Marcaram você no mural de Natal.');
    for (const tipo of ['mural_comentario', 'mural_curtida', 'mural_fixado'] as const) {
      const n = notificacaoDoAviso({ tipo, grupoId: G, dados })!;
      expect(JSON.stringify(n)).not.toContain('Carla');
      expect(JSON.stringify(n)).not.toContain('segredo');
    }
  });

  it('no sino: o apelido de quem fez, nunca o texto do post', () => {
    const aviso = (tipo: 'mural_post' | 'mural_mencao' | 'mural_comentario' | 'mural_curtida' | 'mural_fixado') =>
      textoDoAviso({ id: 1, grupoId: G, tipo, dados, lido: false, criadoEm: new Date() });
    expect(aviso('mural_post')).toEqual({ texto: 'Carla postou no mural de Natal.', link: `/grupos/${G}/mural` });
    expect(aviso('mural_mencao').texto).toBe('Carla marcou você no mural de Natal.');
    for (const t of ['mural_post', 'mural_mencao', 'mural_comentario', 'mural_curtida', 'mural_fixado'] as const) {
      expect(aviso(t).texto).not.toContain('segredo');
    }
  });
});
