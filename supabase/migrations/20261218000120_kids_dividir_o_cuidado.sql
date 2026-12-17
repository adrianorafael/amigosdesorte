-- Amigos Kids, fatia 2 (spec 0002, RF-084, RN-54): dividir o cuidado da criança.
-- A tabela kids_responsaveis já existe (fatia 1) e já guarda o convite pendente
-- (aceito_em nulo) e quem convidou. Esta migração só acrescenta:
--   1. os três tipos de aviso do convite (convite, aceito, recusado), sem reescrever a lista
--      do check: ele é lido do próprio banco, porque outras migrações também o ampliam;
--   2. a versão do texto do aceite de quem aceita dividir o cuidado (RN-52 e RN-54: quem
--      aceita marca o mesmo texto). Coluna nula, fora do grant: só o servidor lê.
--
-- Compatível com o código anterior: o código da fatia 1 não lê nem grava a coluna nova, e
-- os tipos antigos continuam valendo.
-- Rollback: `delete from public.notificacoes where tipo in ('kids_convite_responsavel',
-- 'kids_convite_aceito', 'kids_convite_recusado');`, o check sem os três valores e
-- `alter table public.kids_responsaveis drop column if exists consentimento_versao;`.

alter table public.kids_responsaveis add column if not exists consentimento_versao text;
alter table public.kids_responsaveis drop constraint if exists kids_responsaveis_consentimento_versao_check;
alter table public.kids_responsaveis add constraint kids_responsaveis_consentimento_versao_check
  check (consentimento_versao is null or char_length(consentimento_versao) between 1 and 40);

do $$
declare
  atuais text[];
begin
  select array_agg(distinct m[1]) into atuais
    from pg_constraint c,
         regexp_matches(replace(pg_get_constraintdef(c.oid), '::text', ''), '''([a-z][a-z0-9_]*)''', 'g') as m
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
  execute format('alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (%s))',
    (select string_agg(quote_literal(v), ', ' order by v)
       from (select distinct v from unnest(coalesce(atuais, '{}')
             || array['kids_convite_responsavel', 'kids_convite_aceito', 'kids_convite_recusado']) v) x));
end;
$$;
