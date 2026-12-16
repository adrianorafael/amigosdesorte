-- Casais que não se tiram. O par vale nos dois sentidos e é gravado uma vez (a < b).
create table public.exclusoes (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  usuario_a_id uuid not null references public.perfis (id) on delete cascade,
  usuario_b_id uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  check (usuario_a_id < usuario_b_id),
  unique (grupo_id, usuario_a_id, usuario_b_id)
);
create index exclusoes_a_idx on public.exclusoes (usuario_a_id);
create index exclusoes_b_idx on public.exclusoes (usuario_b_id);

alter table public.exclusoes enable row level security;
revoke all on public.exclusoes from anon, authenticated;
grant select on public.exclusoes to authenticated;
drop policy if exists exclusoes_select_membro on public.exclusoes;
create policy exclusoes_select_membro on public.exclusoes for select to authenticated
  using (privado.eh_membro(grupo_id));
