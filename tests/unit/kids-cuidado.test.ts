/**
 * Amigos Kids, fatia 2 (spec 0002, RF-084, RN-54, RN-69): os avisos do convite para dividir
 * o cuidado. O aviso guarda só o id da criança; o nome vem da leitura, e sem ele o texto cai
 * para "uma criança". Nenhum texto usa artigo antes do nome da criança nem travessão.
 */
import { describe, expect, it } from 'vitest';
import type { AvisoLido } from '@/lib/dados/avisos';
import { textoDoAviso } from '@/lib/textos-dos-avisos';
import { notificacaoDoAviso } from '@/lib/textos-do-push';
import { MAX_RESPONSAVEIS_POR_CRIANCA } from '@/lib/servicos/kids';
import { rota } from '@/lib/rotas';

const G = '11111111-1111-4111-8111-111111111111';
const C = '22222222-2222-4222-8222-222222222222';
const aviso = (tipo: AvisoLido['tipo'], crianca: string | null, pendente = false): AvisoLido => ({
  id: 1, grupoId: G, tipo, dados: { grupo: 'Natal', crianca_id: C, apelido: 'Marina' }, lido: false, criadoEm: new Date(),
  crianca, convitePendente: pendente,
});

describe('avisos de dividir o cuidado', () => {
  it('o convite diz quem convidou, a criança e o grupo, e leva ao Amigos Kids', () => {
    expect(textoDoAviso(aviso('kids_convite_responsavel', 'Alice', true))).toEqual({
      texto: 'Marina quer dividir com você o cuidado de Alice no Amigos Kids de Natal.',
      link: rota.amigosKids(G),
    });
  });

  it('sem a criança (apagada ou fora do grupo), o texto não tem nome e o link cai no Amigos Kids', () => {
    expect(textoDoAviso(aviso('kids_convite_responsavel', null, true)).texto).toContain('cuidado de uma criança no');
    expect(textoDoAviso(aviso('kids_convite_responsavel', null)).texto).toBe(
      'Marina convidou você para dividir o cuidado de uma criança em Natal. Esse convite já foi respondido ou cancelado.');
    const a = textoDoAviso(aviso('kids_convite_aceito', null));
    expect(a.texto).toBe('Marina aceitou dividir com você o cuidado de uma criança sua em Natal.');
    expect(a.link).toBe(rota.amigosKids(G));
  });

  it('aceito e recusado levam à página da criança quando ela existe', () => {
    expect(textoDoAviso(aviso('kids_convite_aceito', 'Theo')).link).toBe(rota.crianca(G, C));
    expect(textoDoAviso(aviso('kids_convite_recusado', 'Theo'))).toEqual({
      texto: 'Marina recusou o convite para cuidar de Theo em Natal.',
      link: rota.crianca(G, C),
    });
  });

  it('nenhum texto usa "a"/"o" antes do nome da criança nem travessão', () => {
    for (const t of ['kids_convite_responsavel', 'kids_convite_aceito', 'kids_convite_recusado'] as const) {
      const { texto } = textoDoAviso(aviso(t, 'Alice'));
      expect(texto).not.toMatch(/\b(da|do|a|o) Alice/);
      expect(texto).not.toMatch(/\u2014|\u2013/);
    }
  });

  it('a notificação do aparelho não leva nome de criança nem de quem convidou', () => {
    for (const t of ['kids_convite_responsavel', 'kids_convite_aceito', 'kids_convite_recusado'] as const) {
      const n = notificacaoDoAviso({ tipo: t, grupoId: G, dados: { grupo: 'Natal', crianca_id: C, apelido: 'Marina', crianca: 'Alice' } })!;
      expect(JSON.stringify(n)).not.toMatch(/Alice|Marina|2222/);
    }
    expect(notificacaoDoAviso({ tipo: 'kids_convite_responsavel', grupoId: G, dados: {} })!.url).toBe(rota.avisos());
  });

  it('no máximo 2 responsáveis por criança', () => {
    expect(MAX_RESPONSAVEIS_POR_CRIANCA).toBe(2);
  });
});
