import { describe, expect, it } from 'vitest';
import {
  enderecoDePushAceito,
  notificacaoDeMensagemAnonima,
  notificacaoDeMensagemPrivada,
  notificacaoDoAviso,
  resumirNavegador,
  TIPOS_DE_AVISO,
  type NotificacaoPush,
} from '@/lib/textos-do-push';
import { rota } from '@/lib/rotas';

const G = '11111111-1111-4111-8111-111111111111';
const CARLA = '22222222-2222-4222-8222-222222222222';
const QUEM_TIREI = 'Beatriz Tirada';
const TEXTO_SECRETO = 'comprei o perfume que você queria';

/** Dados com tudo que NUNCA pode ir para a tela bloqueada. */
const DADOS_COM_SEGREDOS = {
  grupo: 'Natal da Família',
  apelido: QUEM_TIREI,
  de: CARLA,
  lado: 'de-quem-me-tirou',
  codigo: 'ABCD1234',
  numero: 2,
  texto: TEXTO_SECRETO,
  presenteado: QUEM_TIREI,
};

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/** O conteúdo inteiro, como vai cifrado para o serviço de push. */
function semSegredo(n: NotificacaoPush) {
  const json = JSON.stringify(n);
  expect(json).not.toContain(QUEM_TIREI);
  expect(json).not.toContain(TEXTO_SECRETO);
  expect(json).not.toContain(CARLA);
  expect(json).not.toContain('ABCD1234');
  // Só o id do grupo pode aparecer (no caminho e na etiqueta); nunca id de pessoa.
  for (const id of json.match(UUID) ?? []) expect(id).toBe(G);
  expect(Object.keys(n).sort()).toEqual(['corpo', 'tag', 'titulo', 'url']);
  // Caminho relativo do próprio site.
  expect(n.url).toMatch(/^\/[a-z0-9/-]*$/);
  expect(n.url.startsWith('//')).toBe(false);
}

describe('avisos no navegador: privacidade de cada aviso', () => {
  it('a lista de tipos cobre todos os avisos', () => {
    expect(TIPOS_DE_AVISO.length).toBeGreaterThanOrEqual(20);
  });

  for (const tipo of TIPOS_DE_AVISO) {
    it(`${tipo}: frase genérica, sem nome, sem texto, sem id de pessoa`, () => {
      for (const grupoId of [G, null]) {
        const n = notificacaoDoAviso({ tipo, grupoId, dados: DADOS_COM_SEGREDOS });
        if (tipo === 'mensagem_anonima' || tipo === 'mensagem_privada') {
          // As mensagens têm notificação própria, a cada mensagem.
          expect(n).toBeNull();
          continue;
        }
        expect(n).not.toBeNull();
        semSegredo(n!);
        expect(n!.titulo).toBe('Amigos de Sorte');
        expect(n!.corpo).not.toMatch(/\u2014/);
      }
    });
  }

  it('aviso de grupo diz o grupo e leva à tela certa', () => {
    expect(notificacaoDoAviso({ tipo: 'sorteio_feito', grupoId: G, dados: { grupo: 'Natal' } })).toEqual({
      titulo: 'Amigos de Sorte', corpo: 'Novidade no grupo Natal.', url: rota.minhaPorta(G), tag: `grupo-${G}`,
    });
    expect(notificacaoDoAviso({ tipo: 'lembrete_lista', grupoId: G, dados: { grupo: 'Natal' } })!.url).toBe(rota.listaDeDesejos(G));
  });

  it('grupo reaberto não leva o código do convite: abre os avisos', () => {
    expect(notificacaoDoAviso({ tipo: 'grupo_reaberto', grupoId: G, dados: { grupo: 'Natal', codigo: 'ABCD1234' } })!.url).toBe(rota.avisos());
  });

  it('nome de grupo comprido é cortado', () => {
    const n = notificacaoDoAviso({ tipo: 'membro_entrou', grupoId: G, dados: { grupo: 'x'.repeat(200) } })!;
    expect(n.corpo.length).toBeLessThan(70);
  });
});

describe('avisos no navegador: mensagens', () => {
  it('anônima recebida do amigo secreto: sem nome de ninguém, sem texto', () => {
    const n = notificacaoDeMensagemAnonima({ grupoId: G, grupo: 'Natal', lado: 'de-quem-me-tirou' });
    semSegredo(n);
    expect(n.corpo).toBe('Mensagem nova do seu amigo secreto no grupo Natal.');
    expect(n.url).toBe(rota.deQuemMeTirou(G));
  });

  it('resposta de quem a pessoa tirou: nunca o nome de quem ela tirou', () => {
    const n = notificacaoDeMensagemAnonima({ grupoId: G, grupo: 'Natal', lado: 'para-quem-tirei' });
    semSegredo(n);
    expect(n.corpo).toBe('Resposta nova de quem você tirou no grupo Natal.');
    expect(n.url).toBe(rota.paraQuemTirei(G));
  });

  it('as duas conversas anônimas têm etiquetas diferentes, por conversa', () => {
    const a = notificacaoDeMensagemAnonima({ grupoId: G, grupo: 'Natal', lado: 'de-quem-me-tirou' });
    const b = notificacaoDeMensagemAnonima({ grupoId: G, grupo: 'Natal', lado: 'para-quem-tirei' });
    expect(a.tag).not.toBe(b.tag);
  });

  it('mensagem com nome: o apelido de quem escreveu, sem o texto e sem o id da pessoa', () => {
    const n = notificacaoDeMensagemPrivada({ grupoId: G, grupo: 'Natal', apelido: 'Carla' });
    expect(n.corpo).toBe('Mensagem nova de Carla no grupo Natal.');
    expect(n.url).toBe(rota.mensagens(G));
    expect(JSON.stringify(n)).not.toContain(CARLA);
    expect(JSON.stringify(n)).not.toContain(TEXTO_SECRETO);
  });

  it('mensagem com nome sem apelido cai numa frase genérica', () => {
    expect(notificacaoDeMensagemPrivada({ grupoId: G, grupo: null, apelido: null }).corpo).toBe('Mensagem nova.');
  });
});

describe('avisos no navegador: endereço da inscrição', () => {
  it('aceita os serviços de push dos navegadores', () => {
    for (const e of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://jmt17.google.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/QGf',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) expect(enderecoDePushAceito(e), e).toBe(true);
  });

  it('recusa qualquer outro endereço (o servidor não chama endereço de fora)', () => {
    for (const e of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://localhost/fcm',
      'https://127.0.0.1/x',
      'https://169.254.169.254/latest/meta-data',
      'https://fcm.googleapis.com.exemplo.com/x',
      'https://google.com.exemplo.com/x',
      'https://naogoogle.com/x',
      'https://exemplofcm.googleapis.com.br/x',
      'https://user:senha@fcm.googleapis.com/x', // scan-secrets:allow (endereço falso, de propósito)
      'https://fcm.googleapis.com:8443/x',
      'javascript:alert(1)',
      'não é endereço',
    ]) expect(enderecoDePushAceito(e), e).toBe(false);
  });
});

describe('avisos no navegador: resumo do navegador', () => {
  it('guarda só navegador e sistema, curto', () => {
    expect(resumirNavegador('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36')).toBe('Chrome no Android');
    expect(resumirNavegador('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari no iPhone ou iPad');
    expect(resumirNavegador('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0')).toBe('Edge no Windows');
    expect(resumirNavegador(null)).toBeNull();
  });
});
