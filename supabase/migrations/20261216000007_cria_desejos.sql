-- Lista de desejos: até 20 itens por pessoa por grupo. Lida só pela dona e por
-- quem a tirou no sorteio ativo. Os outros veem só membros.total_desejos.
create table public.desejos (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  usuario_id uuid not null default auth.uid() references public.perfis (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  observacao text check (observacao is null or char_length(observacao) <= 200),
  preco_centavos integer check (preco_centavos is null or preco_centavos between 0 and 10000000),
  link text check (link is null or (char_length(link) <= 500 and link ~ '^https://')),
  ordem integer not null default 0,
  criado_em timestamptz not null default now()
);
create index desejos_grupo_usuario_ordem_idx on public.desejos (grupo_id, usuario_id, ordem);
create index desejos_usuario_idx on public.desejos (usuario_id);

-- Antes de gravar: recusa o 21º item e a escrita em grupo encerrado.
create or replace function privado.desejos_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
  v_total integer;
begin
  select g.status into v_status from public.grupos g where g.id = new.grupo_id;
  if v_status is null or v_status = 'encerrado' then
    raise exception 'grupo_encerrado' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    select count(*) into v_total from public.desejos d
     where d.grupo_id = new.grupo_id and d.usuario_id = new.usuario_id;
    if v_total >= 20 then
      raise exception 'limite_desejos' using errcode = 'P0001';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.grupo_id <> old.grupo_id or new.usuario_id <> old.usuario_id) then
    raise exception 'desejo_imutavel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Depois de inserir ou apagar: mantém membros.total_desejos.
create or replace function privado.desejos_contar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grupo uuid := coalesce(new.grupo_id, old.grupo_id);
  v_usuario uuid := coalesce(new.usuario_id, old.usuario_id);
begin
  update public.membros m
     set total_desejos = (select count(*) from public.desejos d
                           where d.grupo_id = v_grupo and d.usuario_id = v_usuario)
   where m.grupo_id = v_grupo and m.usuario_id = v_usuario;
  return null;
end;
$$;
revoke execute on function privado.desejos_antes(), privado.desejos_contar() from public, anon;
grant execute on function privado.desejos_antes(), privado.desejos_contar() to authenticated;

create trigger desejos_antes before insert or update on public.desejos
  for each row execute function privado.desejos_antes();
create trigger desejos_contar after insert or delete on public.desejos
  for each row execute function privado.desejos_contar();

alter table public.desejos enable row level security;
revoke all on public.desejos from anon, authenticated;
grant select, delete on public.desejos to authenticated;
grant insert (grupo_id, titulo, observacao, preco_centavos, link, ordem) on public.desejos to authenticated;
grant update (titulo, observacao, preco_centavos, link, ordem) on public.desejos to authenticated;

drop policy if exists desejos_select on public.desejos;
create policy desejos_select on public.desejos for select to authenticated
  using (usuario_id = (select auth.uid()) or privado.tirei_no_grupo(grupo_id, usuario_id));
drop policy if exists desejos_insert_dono on public.desejos;
create policy desejos_insert_dono on public.desejos for insert to authenticated
  with check (usuario_id = (select auth.uid()) and privado.eh_membro(grupo_id));
drop policy if exists desejos_update_dono on public.desejos;
create policy desejos_update_dono on public.desejos for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and privado.eh_membro(grupo_id));
drop policy if exists desejos_delete_dono on public.desejos;
create policy desejos_delete_dono on public.desejos for delete to authenticated
  using (usuario_id = (select auth.uid()));
