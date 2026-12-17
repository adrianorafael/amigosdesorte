/** Spec 0003: regras puras da administração e do Fale conosco (CT-201 a CT-203). */
import { describe, expect, it } from 'vitest';
import {
  detalhesValidos, efeitosDaMedida, hmacDaIdentidade, identidadesDaConta, mascararEmail, medidaVale,
  motivoValido, normalizarEmail, prazoApertado, prazoValido,
} from '@/lib/servicos/administracao';
import { esquemaAtendimento } from '@/lib/servicos/atendimentos';

describe('CT-201: motivo e detalhes da auditoria', () => {
  it('motivo curto, longo ou ausente é recusado', () => {
    expect(motivoValido('curto')).toBe(false);
    expect(motivoValido('   espaços   ')).toBe(false);
    expect(motivoValido(undefined)).toBe(false);
    expect(motivoValido('x'.repeat(501))).toBe(false);
    expect(motivoValido('Assédio repetido no mural do grupo')).toBe(true);
  });

  it('detalhes só com chaves da lista e sem e-mail', () => {
    expect(detalhesValidos({ via: 'email', dias: 7 })).toBe(true);
    expect(detalhesValidos({ email: 'a@example.com' })).toBe(false);
    expect(detalhesValidos({ via: 'ana@example.com' })).toBe(false);
    expect(detalhesValidos({ par: 'x' })).toBe(false);
    expect(detalhesValidos(undefined)).toBe(true);
  });
});

describe('CT-202: identidade banida', () => {
  it('HMAC é estável para o mesmo segredo, muda com outro e não contém o e-mail', () => {
    const a = hmacDaIdentidade('segredo-um', 'email:ana@example.com');
    expect(hmacDaIdentidade('segredo-um', 'email:ana@example.com')).toBe(a);
    expect(hmacDaIdentidade('segredo-dois', 'email:ana@example.com')).not.toBe(a);
    expect(a).not.toContain('ana');
    expect(a.length).toBeGreaterThanOrEqual(32);
  });

  it('e-mail normalizado e provedores viram identidades distintas', () => {
    expect(normalizarEmail('  Ana@Example.COM ')).toBe('ana@example.com');
    expect(identidadesDaConta(' Ana@Example.com', [{ provedor: 'google', idNoProvedor: '123' }])).toEqual([
      'email:ana@example.com',
      'provedor:google:123',
    ]);
    expect(identidadesDaConta(null, [])).toEqual([]);
  });
});

describe('CT-203: o que cada medida recusa', () => {
  it('tabela da seção 5.2', () => {
    expect(efeitosDaMedida(null)).toEqual({ entra: true, le: true, escreve: true });
    expect(efeitosDaMedida('restricao')).toEqual({ entra: true, le: true, escreve: false });
    expect(efeitosDaMedida('suspensao')).toEqual({ entra: true, le: false, escreve: false });
    expect(efeitosDaMedida('banimento')).toEqual({ entra: false, le: false, escreve: false });
  });

  it('medida vencida ou desfeita não vale; futura também não', () => {
    const agora = new Date('2026-12-20T12:00:00Z');
    const ontem = new Date('2026-12-19T12:00:00Z');
    const amanha = new Date('2026-12-21T12:00:00Z');
    expect(medidaVale({ inicio: ontem, ate: amanha, desfeitaEm: null }, agora)).toBe(true);
    expect(medidaVale({ inicio: ontem, ate: null, desfeitaEm: null }, agora)).toBe(true);
    expect(medidaVale({ inicio: ontem, ate: ontem, desfeitaEm: null }, agora)).toBe(false);
    expect(medidaVale({ inicio: ontem, ate: null, desfeitaEm: ontem }, agora)).toBe(false);
    expect(medidaVale({ inicio: amanha, ate: null, desfeitaEm: null }, agora)).toBe(false);
  });

  it('prazos aceitos por tipo', () => {
    expect(prazoValido('restricao', 7)).toBe(true);
    expect(prazoValido('restricao', null)).toBe(false);
    expect(prazoValido('suspensao', null)).toBe(true);
    expect(prazoValido('suspensao', 3)).toBe(false);
  });

  it('e-mail mascarado', () => {
    expect(mascararEmail('ana.prado@example.com')).toBe('a***@example.com');
    expect(mascararEmail(null)).toBe('sem e-mail');
  });
});

describe('Fale conosco', () => {
  const base = { assunto: 'conta', pedidoLgpd: '', texto: 'Não consigo entrar na conta.', codigo: '', email: '' };

  it('sem login, só conta e LGPD, e com e-mail', () => {
    expect(esquemaAtendimento(false).safeParse({ ...base, email: 'ana@example.com' }).success).toBe(true);
    expect(esquemaAtendimento(false).safeParse(base).success).toBe(false);
    expect(esquemaAtendimento(false).safeParse({ ...base, assunto: 'denuncia', email: 'ana@example.com' }).success).toBe(false);
    expect(esquemaAtendimento(true).safeParse({ ...base, assunto: 'denuncia' }).success).toBe(true);
  });

  it('pedido LGPD precisa do tipo de pedido; texto entre 10 e 2000', () => {
    expect(esquemaAtendimento(true).safeParse({ ...base, assunto: 'lgpd' }).success).toBe(false);
    expect(esquemaAtendimento(true).safeParse({ ...base, assunto: 'lgpd', pedidoLgpd: 'exclusao' }).success).toBe(true);
    expect(esquemaAtendimento(true).safeParse({ ...base, texto: 'curto' }).success).toBe(false);
    expect(esquemaAtendimento(true).safeParse({ ...base, texto: 'x'.repeat(2001) }).success).toBe(false);
  });

  it('prazo da LGPD fica apertado a 3 dias do fim', () => {
    const agora = new Date('2026-12-20T12:00:00Z');
    expect(prazoApertado(new Date('2026-12-22T12:00:00Z'), agora)).toBe(true);
    expect(prazoApertado(new Date('2026-12-30T12:00:00Z'), agora)).toBe(false);
    expect(prazoApertado(null, agora)).toBe(false);
  });
});
