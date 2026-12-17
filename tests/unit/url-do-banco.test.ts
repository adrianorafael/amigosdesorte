import { describe, expect, it } from 'vitest';
import { urlDoBanco } from '@/lib/servicos/url-do-banco';

describe('URL do banco', () => {
  it('mantém o sslmode e tira os extras da integração', () => {
    const u = urlDoBanco('postgres://usuario.ref:SENHA@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x'); // scan-secrets:allow (URL fictícia de teste)
    expect(u).toBe('postgres://usuario.ref:SENHA@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?sslmode=require'); // scan-secrets:allow (URL fictícia de teste)
  });
  it('não mexe na URL sem parâmetros', () => {
    expect(urlDoBanco('postgresql://u:p@127.0.0.1:54322/postgres')).toBe('postgresql://u:p@127.0.0.1:54322/postgres'); // scan-secrets:allow (URL fictícia de teste)
  });
  it('preserva senha com caractere especial já codificado', () => {
    expect(urlDoBanco('postgres://u:a%40b%2Fc@h:6543/postgres?x=1')).toBe('postgres://u:a%40b%2Fc@h:6543/postgres'); // scan-secrets:allow (URL fictícia de teste)
  });
});
