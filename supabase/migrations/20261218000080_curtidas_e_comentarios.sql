-- Curtir e comentar no mural (spec 0006, fatia 3). Expandir: duas tabelas novas, duas colunas
-- com padrão 0 em `mural_recados`, gatilhos que mantêm os totais e um valor a mais no check de
-- denuncias.tipo, lido do próprio banco. O código anterior não lê nada disso e segue
-- funcionando (CT-MIG-015).
--
-- mural_comentarios: um nível só, 1 a 900 caracteres no banco (500 à vista, mais as marcações
-- `@[id]`). Membro lê; apaga o próprio, ou qualquer um quem organiza (RF-264). Inserção só pelo
-- servidor (via 2). O grupo do comentário é sempre o do post (gatilho).
-- mural_curtidas: um coração por pessoa por post. Membro lê; curtir e descurtir só pelo
-- servidor (via 2), sem grant de escrita.
-- Apagar o post apaga os comentários e as curtidas (cascata).
--
-- Rollback: `drop table if exists public.mural_curtidas, public.mural_comentarios;
-- drop function if exists privado.mural_filho_do_grupo(), privado.mural_contar_curtidas(),
-- privado.mural_contar_comentarios();
-- alter table public.mural_recados drop column if exists total_curtidas, drop column if exists total_comentarios;`
-- e, sem denúncia de comentário gravada, o check de denuncias.tipo sem 'comentario'.

alter table public.mural_recados add column if not exists total_curtidas integer not null default 0;
alter table public.mural_recados add column if not exists total_comentarios integer not null default 0;

create table if not exists public.mural_comentarios (
  id bigint generated always as identity primary key,
  recado_id bigint not null references public.mural_recados (id) on delete cascade,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  autor_id uuid references public.perfis (id) on delete set null,
  texto text not null check (char_length(texto) between 1 and 900),
  criado_em timestamptz not null default now()
);
create index if not exists mural_comentarios_recado_idx on public.mural_comentarios (recado_id, id);
create index if not exists mural_comentarios_grupo_idx on public.mural_comentarios (grupo_id);
create index if not exists mural_comentarios_autor_idx on public.mural_comentarios (autor_id);

create table if not exists public.mural_curtidas (
  recado_id bigint not null references public.mural_recados (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (recado_id, usuario_id)
);
create index if not exists mural_curtidas_usuario_idx on public.mural_curtidas (usuario_id);
create index if not exists mural_curtidas_grupo_idx on public.mural_curtidas (grupo_id);

-- O grupo do filho é sempre o do post, venha de onde vier.
create or replace function privado.mural_filho_do_grupo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select r.grupo_id into new.grupo_id from public.mural_recados r where r.id = new.recado_id;
  if new.grupo_id is null then
    raise exception 'post_inexistente' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function privado.mural_filho_do_grupo() from public, anon, authenticated;

create or replace function privado.mural_contar_curtidas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.mural_recados set total_curtidas = total_curtidas + 1 where id = new.recado_id;
  else
    update public.mural_recados set total_curtidas = greatest(0, total_curtidas - 1) where id = old.recado_id;
  end if;
  return null;
end;
$$;
revoke execute on function privado.mural_contar_curtidas() from public, anon, authenticated;

create or replace function privado.mural_contar_comentarios() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.mural_recados set total_comentarios = total_comentarios + 1 where id = new.recado_id;
  else
    update public.mural_recados set total_comentarios = greatest(0, total_comentarios - 1) where id = old.recado_id;
  end if;
  return null;
end;
$$;
revoke execute on function privado.mural_contar_comentarios() from public, anon, authenticated;

drop trigger if exists mural_comentarios_grupo on public.mural_comentarios;
create trigger mural_comentarios_grupo before insert or update of recado_id, grupo_id on public.mural_comentarios
  for each row execute function privado.mural_filho_do_grupo();
drop trigger if exists mural_curtidas_grupo on public.mural_curtidas;
create trigger mural_curtidas_grupo before insert or update of recado_id, grupo_id on public.mural_curtidas
  for each row execute function privado.mural_filho_do_grupo();
drop trigger if exists mural_comentarios_contar on public.mural_comentarios;
create trigger mural_comentarios_contar after insert or delete on public.mural_comentarios
  for each row execute function privado.mural_contar_comentarios();
drop trigger if exists mural_curtidas_contar on public.mural_curtidas;
create trigger mural_curtidas_contar after insert or delete on public.mural_curtidas
  for each row execute function privado.mural_contar_curtidas();

alter table public.mural_comentarios enable row level security;
alter table public.mural_curtidas enable row level security;
revoke all on public.mural_comentarios from anon, authenticated;
revoke all on public.mural_curtidas from anon, authenticated;
grant select, delete on public.mural_comentarios to authenticated;
grant select on public.mural_curtidas to authenticated;

drop policy if exists mural_comentarios_select_membro on public.mural_comentarios;
create policy mural_comentarios_select_membro on public.mural_comentarios for select to authenticated
  using (privado.eh_membro(grupo_id));
drop policy if exists mural_comentarios_delete on public.mural_comentarios;
create policy mural_comentarios_delete on public.mural_comentarios for delete to authenticated
  using (autor_id = (select auth.uid()) or privado.eh_organizador(grupo_id));
drop policy if exists mural_curtidas_select_membro on public.mural_curtidas;
create policy mural_curtidas_select_membro on public.mural_curtidas for select to authenticated
  using (privado.eh_membro(grupo_id));

-- Denúncia de comentário (RF-265).
do $$
declare
  atuais text[];
begin
  select array_agg(distinct m[1]) into atuais
    from pg_constraint c,
         regexp_matches(replace(pg_get_constraintdef(c.oid), '::text', ''), '''([a-z][a-z0-9_]*)''', 'g') as m
   where c.conrelid = 'public.denuncias'::regclass and c.conname = 'denuncias_tipo_check';
  alter table public.denuncias drop constraint if exists denuncias_tipo_check;
  execute format('alter table public.denuncias add constraint denuncias_tipo_check check (tipo in (%s))',
    (select string_agg(quote_literal(v), ', ' order by v)
       from (select distinct v from unnest(coalesce(atuais, '{}') || array['comentario']) v) x));
end;
$$;
