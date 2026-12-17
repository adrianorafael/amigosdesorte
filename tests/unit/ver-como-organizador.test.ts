/**
 * Spec 0003, seção 17: "Ver como organizador". As rotas espelhadas, a janela de 30 minutos do
 * registro, a visão do administrador e os controles desabilitados na leitura.
 */
import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ehCaminhoDeLeitura, rota, rotaDeLeitura } from '@/lib/rotas';
import { descreverEvento, JANELA_DO_VER_COMO_MINUTOS, precisaRegistrarVerComo, TIPOS_COM_ROTULO } from '@/lib/servicos/admin-grupos';
import { papelNoKidsDaVisao, visaoDaLeitura } from '@/lib/visao-do-grupo';
import { SomenteLeitura } from '@/components/somente-leitura';
import { BotaoDeAcao } from '@/components/botao-de-acao';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { MenuDeOpcoes } from '@/components/menu-de-opcoes';
import { BotaoEnviar } from '@/components/botao-enviar';
import { BotaoWhatsApp } from '@/components/botao-whatsapp';
import { ChameATurma } from '@/components/chame-a-turma';
import Link from '@/components/link';

const G = '0b6f5c8e-1f2a-4c3d-9e8f-1234567890ab';
const ADMIN = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const acao = async () => ({ ok: true });
const naLeitura = (filho: React.ReactNode) => renderToStaticMarkup(h(SomenteLeitura, { grupoId: G, children: filho }));

describe('rotas da leitura', () => {
  it('cada aba e subpágina do organizador tem espelho em português, sem query string', () => {
    expect(rotaDeLeitura(rota.grupo(G), G)).toBe(`/administracao/grupos/${G}/ver-como-organizador`);
    expect(rotaDeLeitura(rota.participantes(G), G)).toBe(rota.adminVerComoTurma(G));
    expect(rotaDeLeitura(rota.mural(G), G)).toBe(rota.adminVerComoMural(G));
    expect(rotaDeLeitura(rota.organizacao(G), G)).toBe(rota.adminVerComoOrganizar(G));
    expect(rotaDeLeitura(rota.casais(G), G)).toBe(rota.adminVerComoCasais(G));
    expect(rotaDeLeitura(rota.chamarATurma(G), G)).toBe(rota.adminVerComoConvite(G));
    expect(rotaDeLeitura(rota.celularesDoGrupo(G), G)).toBe(rota.adminVerComoCelulares(G));
    expect(rotaDeLeitura(rota.organizacaoKids(G), G)).toBe(rota.adminVerComoKids(G));
    for (const r of [rota.adminVerComo(G), rota.adminVerComoMuralAntesDe(G, 42)]) {
      expect(r).not.toContain('?');
      expect(r).toMatch(/^[a-z0-9/-]+$/);
    }
  });

  it('chat, Quem tirei, lista de desejos, perfil e criança não têm espelho', () => {
    for (const r of [
      rota.quemTirei(G), rota.listaDeDesejos(G), rota.mensagens(G), rota.paraQuemTirei(G), rota.deQuemMeTirou(G),
      rota.conversaPrivada(G, ORG), rota.perfilNoGrupo(G, ORG), rota.editarGrupo(G), rota.copiarGrupo(G),
      rota.crianca(G, ORG), rota.quemACriancaTirou(G, ORG), rota.listaDaCrianca(G, ORG), rota.caixaDeMensagens(),
      rota.grupos(), rota.faleConosco(), rota.grupo('0b6f5c8e-1f2a-4c3d-9e8f-000000000000'),
    ]) expect(rotaDeLeitura(r, G), r).toBeNull();
  });

  it('links da administração passam como estão', () => {
    expect(rotaDeLeitura(rota.adminGrupo(G), G)).toBe(rota.adminGrupo(G));
  });

  it('reconhece as páginas da leitura', () => {
    expect(ehCaminhoDeLeitura(rota.adminVerComo(G))).toBe(true);
    expect(ehCaminhoDeLeitura(rota.adminVerComoMuralAntesDe(G, 9))).toBe(true);
    expect(ehCaminhoDeLeitura(rota.adminGrupo(G))).toBe(false);
    expect(ehCaminhoDeLeitura(rota.mural(G))).toBe(false);
    expect(ehCaminhoDeLeitura(null)).toBe(false);
  });
});

describe('registro da abertura', () => {
  const agora = new Date('2026-12-17T12:00:00Z');
  it('no máximo uma a cada 30 minutos', () => {
    expect(JANELA_DO_VER_COMO_MINUTOS).toBe(30);
    expect(precisaRegistrarVerComo(null, agora)).toBe(true);
    expect(precisaRegistrarVerComo(new Date('2026-12-17T11:31:00Z'), agora)).toBe(false);
    expect(precisaRegistrarVerComo(new Date('2026-12-17T11:30:00Z'), agora)).toBe(true);
  });
  it('o evento tem texto e não fala de par nem de mensagem', () => {
    expect(TIPOS_COM_ROTULO).toContain('admin.ver_como_organizador');
    expect(descreverEvento('admin.ver_como_organizador', {}).acao).toBe('viu o grupo como quem organiza vê, só para leitura');
    expect('admin.ver_como_organizador').toMatch(/^[a-z]+(_[a-z]+)*\.[a-z]+(_[a-z]+)*$/);
  });
});

describe('a visão do administrador', () => {
  it('vê como quem organiza, sem participar e só para leitura', () => {
    const v = visaoDaLeitura(G, ADMIN, ORG);
    expect(v).toEqual({ grupoId: G, eu: ADMIN, papelDe: ORG, organizo: true, participo: false, leitura: true });
  });
  it('o Amigos Kids segue o papel de quem organiza o grupo', () => {
    const roda = { grupoId: G, status: 'aberto' as const, totalCriancas: 3, irmaosPodemSeTirar: false };
    expect(papelNoKidsDaVisao(visaoDaLeitura(G, ADMIN, ORG), { ...roda, organizadorId: null }).organizoOKids).toBe(true);
    expect(papelNoKidsDaVisao(visaoDaLeitura(G, ADMIN, ORG), { ...roda, organizadorId: ORG }).organizoOKids).toBe(true);
    expect(papelNoKidsDaVisao(visaoDaLeitura(G, ADMIN, ORG), { ...roda, organizadorId: ADMIN }).organizoOKids).toBe(false);
  });
});

describe('controles na leitura', () => {
  it('botão de ação: desabilitado e sem formulário', () => {
    const html = naLeitura(h(BotaoDeAcao, { acao, campos: { grupoId: G }, rotulo: 'Fazer o sorteio agora', enviando: 'Sorteando' }));
    expect(html).toContain('Fazer o sorteio agora');
    expect(html).toContain('disabled');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('type="submit"');
  });
  it('fora da leitura, o mesmo botão continua com formulário', () => {
    const html = renderToStaticMarkup(h(BotaoDeAcao, { acao, campos: { grupoId: G }, rotulo: 'Sortear', enviando: 'Sorteando' }));
    expect(html).toContain('<form');
  });
  it('ícone, ⋮, enviar e WhatsApp: desabilitados, sem formulário nem link', () => {
    const html = naLeitura(h('div', null,
      h(BotaoDeIcone, { acao, campos: {}, rotulo: 'Liberar', icone: 'x' }),
      h(MenuDeOpcoes, { rotulo: 'Opções para Eva', itens: [] }),
      h(BotaoEnviar, { enviando: 'Publicando', children: 'Publicar' }),
      h(BotaoWhatsApp, { texto: 'oi', rotulo: 'Avisar a turma no WhatsApp' }),
    ));
    expect(html).not.toContain('<form');
    expect(html).not.toContain('type="submit"');
    expect(html).not.toContain('wa.me');
    expect(html.match(/disabled=""/g)?.length).toBe(4);
  });
  it('convite: nem código nem link', () => {
    const html = naLeitura(h(ChameATurma, { codigo: '', url: '', nomeDoGrupo: 'Natal' }));
    expect(html).toContain('Código do convite escondido');
    expect(html).not.toContain('wa.me');
    expect(html).not.toContain('/convite/');
  });
  it('links do grupo vão para o espelho; sem espelho viram texto', () => {
    const html = naLeitura(h('div', null,
      h(Link, { href: rota.participantes(G) }, 'Turma'),
      h(Link, { href: rota.quemTirei(G) }, 'Quem tirei'),
      h(Link, { href: rota.conversaPrivada(G, ORG) }, 'Mensagem'),
    ));
    expect(html).toContain(`href="${rota.adminVerComoTurma(G)}"`);
    expect(html).not.toContain('quem-tirei');
    expect(html).not.toContain('/mensagens/');
    expect(html).toContain('Quem tirei');
  });
});
