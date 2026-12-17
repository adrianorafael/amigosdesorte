/** Spec 0003: regras puras da administração e do Fale conosco (CT-201 a CT-203). */
import { describe, expect, it } from 'vitest';
import {
  confirmouBanimento, detalhesValidos, efeitosDaMedida, estadoDaMedida, fimDaIdentidadeBanida, hmacDaIdentidade,
  identidadeBanidaVale, identidadeDoCelular, MESES_DA_IDENTIDADE_BANIDA,
  identidadesDaConta, mascararEmail, medidaVale, MOTIVO_PADRAO, motivoOuPadrao, motivoValido, NOME_DA_MEDIDA,
  normalizarEmail, padraoDeBusca, prazoApertado, prazoValido, TIPO_DO_ESTADO,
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

describe('CT-202: prazo da identidade banida (24 meses)', () => {
  const banida = new Date('2026-12-18T12:00:00Z');
  const expiraEm = fimDaIdentidadeBanida(banida);

  it('vale 24 meses a partir do banimento', () => {
    expect(MESES_DA_IDENTIDADE_BANIDA).toBe(24);
    expect(expiraEm.toISOString()).toBe('2028-12-18T12:00:00.000Z');
  });

  it('dentro do prazo bloqueia', () => {
    expect(identidadeBanidaVale({ criadoEm: banida, expiraEm }, banida)).toBe(true);
    expect(identidadeBanidaVale({ criadoEm: banida, expiraEm }, new Date('2028-12-18T11:59:59Z'))).toBe(true);
  });

  it('vencida não bloqueia', () => {
    expect(identidadeBanidaVale({ criadoEm: banida, expiraEm }, new Date('2028-12-18T12:00:00Z'))).toBe(false);
    expect(identidadeBanidaVale({ criadoEm: banida, expiraEm }, new Date('2029-06-01T00:00:00Z'))).toBe(false);
  });

  it('gravada sem prazo também vence 24 meses depois do banimento', () => {
    const semPrazo = { criadoEm: banida, expiraEm: new Date(8.64e15) };
    expect(identidadeBanidaVale(semPrazo, new Date('2028-12-17T12:00:00Z'))).toBe(true);
    expect(identidadeBanidaVale(semPrazo, new Date('2028-12-19T12:00:00Z'))).toBe(false);
  });

  it('expira_em mais curto (regra antiga) vale o que vencer antes', () => {
    const curto = { criadoEm: banida, expiraEm: new Date('2027-01-01T00:00:00Z') };
    expect(identidadeBanidaVale(curto, new Date('2027-02-01T00:00:00Z'))).toBe(false);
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
    expect(prazoValido('restricao', null)).toBe(true); // seção 15: suspensão sem prazo é o padrão
    expect(prazoValido('restricao', 3)).toBe(false);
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

describe('Seção 15: lista de usuários, estados e banimento', () => {
  it('estado da conta pelo nome do dono: suspensa é restricao, bloqueada é suspensao', () => {
    expect(estadoDaMedida(null)).toBe('ativa');
    expect(estadoDaMedida('restricao')).toBe('suspensa');
    expect(estadoDaMedida('suspensao')).toBe('bloqueada');
    expect(estadoDaMedida('banimento')).toBe('banida');
    expect(TIPO_DO_ESTADO.suspensa).toBe('restricao');
    expect(TIPO_DO_ESTADO.bloqueada).toBe('suspensao');
    expect(NOME_DA_MEDIDA.restricao).toBe('Suspensão');
    expect(NOME_DA_MEDIDA.suspensao).toBe('Bloqueio');
  });

  it('suspensa entra e lê, mas não escreve; bloqueada não lê', () => {
    expect(efeitosDaMedida('restricao')).toEqual({ entra: true, le: true, escreve: false });
    expect(efeitosDaMedida('suspensao').le).toBe(false);
  });

  it('motivo opcional: vazio vira o padrão; curto é recusado', () => {
    expect(motivoOuPadrao('')).toBe(MOTIVO_PADRAO);
    expect(motivoOuPadrao('   ')).toBe(MOTIVO_PADRAO);
    expect(motivoOuPadrao('curto')).toBeNull();
    expect(motivoOuPadrao('  Spam repetido no mural  ')).toBe('Spam repetido no mural');
    expect(motivoValido(MOTIVO_PADRAO)).toBe(true);
  });

  it('banir só com BANIR digitado', () => {
    expect(confirmouBanimento('BANIR')).toBe(true);
    expect(confirmouBanimento(' BANIR ')).toBe(true);
    expect(confirmouBanimento('banir')).toBe(false);
    expect(confirmouBanimento('Carla')).toBe(false);
  });

  it('busca sem curingas do usuário e com no mínimo 2 caracteres', () => {
    expect(padraoDeBusca('')).toBeNull();
    expect(padraoDeBusca(' a ')).toBeNull();
    expect(padraoDeBusca('carla')).toBe('%carla%');
    expect(padraoDeBusca('50%_x')).toBe('%50\\%\\_x%');
    expect(padraoDeBusca('a\\b')).toBe('%a\\\\b%');
    expect(padraoDeBusca('x'.repeat(200))!.length).toBe(82);
  });

  it('o celular entra nas identidades banidas, só com os dígitos', () => {
    expect(identidadeDoCelular('(31) 99999-8888')).toBe('celular:31999998888'); // scan-secrets:allow (número de exemplo)
    expect(identidadesDaConta('Ana@Example.com', [], '31999998888')).toEqual(['email:ana@example.com', 'celular:31999998888']);
    expect(identidadesDaConta(null, [{ provedor: 'google', idNoProvedor: '1' }])).toEqual(['provedor:google:1']);
  });
});
