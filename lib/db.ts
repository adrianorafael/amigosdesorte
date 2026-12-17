/**
 * Via 2: SQL direto, para as operações que precisam de transação e trava
 * (entrar no grupo, sortear, excluir conta). O papel `postgres` ignora a RLS,
 * então TODA consulta aqui filtra pelo id que veio da sessão, nunca do formulário.
 * Todo valor entra como parâmetro da tagged template (R5).
 */
import 'server-only';
import postgres from 'postgres';
import { env } from '@/lib/env';
import { urlDoBanco } from '@/lib/servicos/url-do-banco';

const global_ = globalThis as unknown as { __sql?: postgres.Sql };

export const sql: postgres.Sql =
  global_.__sql ?? postgres(urlDoBanco(env.POSTGRES_URL), { prepare: false, max: 5, idle_timeout: 20 });
if (process.env.NODE_ENV !== 'production') global_.__sql = sql;

export type Transacao = postgres.TransactionSql;

/** Erro com mensagem que pode ir para a tela, em português. */
export class ErroDeNegocio extends Error {}
