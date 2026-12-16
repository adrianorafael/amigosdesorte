-- perfis: um por usuário do Auth, criado por gatilho. O e-mail fica só em auth.users.
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome_completo text check (nome_completo is null or char_length(nome_completo) between 3 and 80),
  apelido text check (apelido is null or char_length(apelido) between 2 and 24),
  termos_versao text,
  termos_aceitos_em timestamptz,
  cadastro_completo_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant select (id, nome_completo, apelido, cadastro_completo_em) on public.perfis to authenticated;
grant update (nome_completo, apelido) on public.perfis to authenticated;

drop policy if exists perfis_select on public.perfis;
create policy perfis_select on public.perfis for select to authenticated
  using (id = (select auth.uid()) or privado.compartilha_grupo(id));
drop policy if exists perfis_update_dono on public.perfis;
create policy perfis_update_dono on public.perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create trigger perfis_atualizado_em before update on public.perfis
  for each row execute function privado.tocar_atualizado_em();

-- Cria o perfil vazio quando o Auth cria o usuário. Nada vem do provedor aqui:
-- o nome é confirmado pela pessoa em /concluir-cadastro.
create or replace function privado.criar_perfil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function privado.criar_perfil() from public, anon, authenticated;

create trigger auth_usuario_criado after insert on auth.users
  for each row execute function privado.criar_perfil();
