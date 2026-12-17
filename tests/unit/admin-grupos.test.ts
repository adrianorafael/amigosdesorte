/** Spec 0003, seção 16: regras puras de Administração > Grupos e da auditoria do grupo. */
import { describe, expect, it } from 'vitest';
import {
  codificarCursorDeGrupos, decodificarCursorDeGrupos, descreverEvento, lerFiltroDeEventos, lerFiltroDeGrupos,
  medidasPossiveis, motivoOpcional, partesDaAcao, prefixosDoFiltro, TIPOS_COM_ROTULO, TIPOS_DE_EVENTO,
} from '@/lib/servicos/admin-grupos';
import { TIPOS_SEMPRE_LIGADOS } from '@/lib/preferencias-de-avisos';
import { notificacaoDoAviso } from '@/lib/textos-do-push';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import { rota } from '@/lib/rotas';

const G = '0b6f5c8e-1f2a-4c3d-9e8f-1234567890ab';

describe('lista de grupos', () => {
  it('filtro fora da lista vira "todos"; nunca aceita nome de grupo', () => {
    expect(lerFiltroDeGrupos('sorteado', 'bloqueado')).toEqual({ estado: 'sorteado', situacao: 'bloqueado' });
    expect(lerFiltroDeGrupos('Natal da família', 42)).toEqual({ estado: 'todos', situacao: 'todas' });
    expect(Object.keys(lerFiltroDeGrupos(undefined, undefined))).toEqual(['estado', 'situacao']);
  });

  it('cursor vai e volta, e cursor adulterado volta ao começo', () => {
    const d = new Date('2026-12-17T10:00:00.000Z');
    expect(decodificarCursorDeGrupos(codificarCursorDeGrupos(d, G))).toEqual({ criadoEm: d, id: G });
    expect(decodificarCursorDeGrupos('lixo')).toBeNull();
    expect(decodificarCursorDeGrupos(Buffer.from(`ontem|${G}`).toString('base64url'))).toBeNull();
    expect(decodificarCursorDeGrupos(Buffer.from(`${d.toISOString()}|1 or 1=1`).toString('base64url'))).toBeNull();
    expect(decodificarCursorDeGrupos(null)).toBeNull();
  });

  it('medidas possíveis seguem o estado', () => {
    expect(medidasPossiveis(false, false)).toEqual(['bloquear', 'suspender']);
    expect(medidasPossiveis(true, false)).toEqual(['desbloquear', 'suspender']);
    expect(medidasPossiveis(false, true)).toEqual(['bloquear', 'reativar']);
  });

  it('motivo é opcional, até 500 caracteres', () => {
    expect(motivoOpcional('')).toBeNull();
    expect(motivoOpcional('   ')).toBeNull();
    expect(motivoOpcional(' spam ')).toBe('spam');
    expect(motivoOpcional('x'.repeat(501))).toBe(false);
    expect(motivoOpcional(3)).toBe(false);
  });
});

describe('auditoria do grupo', () => {
  it('filtro: tipo da lista, pessoa só por id, período válido e na ordem', () => {
    expect(lerFiltroDeEventos({ tipo: 'mural', pessoa: G, de: '2026-12-20', ate: '2026-12-01' }))
      .toEqual({ tipo: 'mural', pessoa: G, de: '2026-12-01', ate: '2026-12-20' });
    expect(lerFiltroDeEventos({ tipo: 'drop table', pessoa: 'Ana', de: '2026-02-31', ate: 'amanhã' }))
      .toEqual({ tipo: 'todos', pessoa: null, de: null, ate: null });
  });

  it('cada filtro de tipo tem prefixos conhecidos', () => {
    expect(prefixosDoFiltro('todos')).toBeNull();
    const prefixos = new Set(TIPOS_COM_ROTULO.map((t) => t.split('.')[0]));
    for (const t of Object.keys(TIPOS_DE_EVENTO) as (keyof typeof TIPOS_DE_EVENTO)[]) {
      for (const p of prefixosDoFiltro(t) ?? []) expect(prefixos.has(p)).toBe(true);
    }
  });

  it('nenhum texto de evento fala de par, de quem tirou ou de mensagem', () => {
    for (const tipo of TIPOS_COM_ROTULO) {
      const { acao } = descreverEvento(tipo, {});
      expect(acao).not.toMatch(/tirou quem|quem tirou|par do sorteio|mensagem/i);
      expect(acao).not.toContain('\u2014');
    }
  });

  it('detalhes viram texto curto, sem o que não está na lista', () => {
    expect(descreverEvento('sorteio.refeito', { numero: 2 })).toEqual({ acao: 'refez o sorteio', extra: 'número 2' });
    expect(descreverEvento('grupo.editado', { campos: ['nome', 'data_troca'] }).extra).toBe('nome, dia da troca');
    expect(descreverEvento('sorteio.cancelado', { numero: 1, motivo: 'membro_removido' }).extra).toBe('número 1 · alguém foi tirado do grupo');
    expect(descreverEvento('admin.grupo_suspenso', { motivo: 'spam no mural' }).extra).toBe('motivo: spam no mural');
    expect(descreverEvento('denuncia.recebida', { tipo: 'desejo' }).extra).toBe('de item de lista');
    expect(descreverEvento('tipo.novo', {})).toEqual({ acao: 'tipo.novo', extra: null });
  });

  it('o nome de quem sofreu entra no lugar certo, ou sai com a preposição', () => {
    expect(partesDaAcao('tirou {alvo} do grupo', true)).toEqual(['tirou ', ' do grupo']);
    expect(partesDaAcao('apagou um post de {alvo}', false)).toEqual(['apagou um post']);
    expect(partesDaAcao('passou a organização para {alvo}', false)).toEqual(['passou a organização']);
    expect(partesDaAcao('entrou no grupo', true)).toEqual(['entrou no grupo']);
  });
});

describe('avisos de bloqueio e suspensão', () => {
  const tipos = ['grupo_bloqueado', 'grupo_desbloqueado', 'grupo_suspenso', 'grupo_reativado'] as const;

  it('sempre ligados', () => {
    for (const t of tipos) expect(TIPOS_SEMPRE_LIGADOS).toContain(t);
  });

  it('texto sem motivo e link para o aviso ou para o grupo', () => {
    const base = { id: 1, grupoId: G, dados: { grupo: 'Natal' }, lido: false, criadoEm: new Date() };
    expect(textoDoAviso({ ...base, tipo: 'grupo_bloqueado' })).toEqual({ texto: 'A administração bloqueou Natal. Por enquanto ninguém entra no grupo.', link: rota.avisoDoGrupo(G) });
    expect(textoDoAviso({ ...base, tipo: 'grupo_suspenso' }).link).toBe(rota.avisoDoGrupo(G));
    expect(textoDoAviso({ ...base, tipo: 'grupo_reativado' }).link).toBe(rota.grupo(G));
    expect(textoDoAviso({ ...base, tipo: 'grupo_desbloqueado' }).texto).toContain('desbloqueado');
  });

  it('notificação genérica no aparelho', () => {
    const n = notificacaoDoAviso({ tipo: 'grupo_bloqueado', grupoId: G, dados: { grupo: 'Natal' } });
    expect(n).toEqual({ titulo: 'Amigos de Sorte', corpo: 'Novidade no grupo Natal.', url: rota.avisoDoGrupo(G), tag: `grupo-${G}` });
  });
});
