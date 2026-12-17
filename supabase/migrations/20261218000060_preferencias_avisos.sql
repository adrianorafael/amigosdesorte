-- Escolha dos avisos (spec 0006, fatia 1, RF-272 e RN-262). Expandir: uma tabela nova e cinco
-- valores a mais no check de notificacoes.tipo, lidos do próprio banco. O código anterior não
-- lê a tabela nem grava os tipos novos, e segue funcionando.
--
-- preferencias_avisos: uma linha por pessoa e categoria ("O que avisar"), com as duas caixas.
-- Sem linha vale o padrão de lib/preferencias-de-avisos.ts (a mesma lista de categorias do
-- check abaixo). Cada pessoa lê e muda só as próprias; o servidor grava pela via 2.
--
-- Rollback: `drop table if exists public.preferencias_avisos;` e, se nenhum aviso do mural
-- foi gravado (`delete from public.notificacoes where tipo like 'mural\_%';`), o check sem
-- os cinco valores.

create table if not exists public.preferencias_avisos (
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  categoria text not null check (categoria in (
    'mural_post', 'mural_mencao', 'mural_comentario', 'mural_curtida', 'mural_fixado',
    'mensagem_privada', 'mensagem_anonima', 'sorteio', 'lembretes', 'quem_entrou', 'amigos_kids'
  )),
  no_site boolean not null,
  no_navegador boolean not null,
  atualizado_em timestamptz not null default now(),
  primary key (usuario_id, categoria)
);

alter table public.preferencias_avisos enable row level security;
revoke all on public.preferencias_avisos from anon, authenticated;
grant select, insert, update on public.preferencias_avisos to authenticated;

drop policy if exists preferencias_avisos_select_dono on public.preferencias_avisos;
create policy preferencias_avisos_select_dono on public.preferencias_avisos for select to authenticated
  using (usuario_id = (select auth.uid()));
drop policy if exists preferencias_avisos_insert_dono on public.preferencias_avisos;
create policy preferencias_avisos_insert_dono on public.preferencias_avisos for insert to authenticated
  with check (usuario_id = (select auth.uid()));
drop policy if exists preferencias_avisos_update_dono on public.preferencias_avisos;
create policy preferencias_avisos_update_dono on public.preferencias_avisos for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Avisos do mural (RF-268 a RF-271).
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
       from (select distinct v from unnest(coalesce(atuais, '{}') || array[
         'mural_post', 'mural_mencao', 'mural_comentario', 'mural_curtida', 'mural_fixado'
       ]) v) x));
end;
$$;
