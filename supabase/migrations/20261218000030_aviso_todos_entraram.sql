-- Aviso "todo mundo da lista entrou" (spec 0004, RN-248). Expandir: só acrescenta um valor
-- ao check de notificacoes.tipo, lido do próprio banco, sem reescrever a lista.
--
-- Rollback: `delete from public.notificacoes where tipo = 'todos_entraram';` e o check sem o valor.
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
       from (select distinct v from unnest(coalesce(atuais, '{}') || array['todos_entraram']) v) x));
end;
$$;
