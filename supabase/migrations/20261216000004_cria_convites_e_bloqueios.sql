-- Código do convite atual e histórico (nunca reutilizado), e bloqueio de quem foi removido.
create table public.convites (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  codigo text not null unique check (codigo ~ '^[A-HJ-NP-Z2-9]{8}$'),
  criado_por uuid references public.perfis (id) on delete set null,
  revogado_em timestamptz,
  criado_em timestamptz not null default now()
);
create unique index convites_um_ativo on public.convites (grupo_id) where revogado_em is null;

create table public.grupo_bloqueios (
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);
create index grupo_bloqueios_usuario_idx on public.grupo_bloqueios (usuario_id);

alter table public.convites enable row level security;
alter table public.grupo_bloqueios enable row level security;
revoke all on public.convites from anon, authenticated;
revoke all on public.grupo_bloqueios from anon, authenticated;
grant select (grupo_id, codigo, criado_em) on public.convites to authenticated;
grant select on public.grupo_bloqueios to authenticated;

drop policy if exists convites_select_membro on public.convites;
create policy convites_select_membro on public.convites for select to authenticated
  using (revogado_em is null and privado.eh_membro(grupo_id));
drop policy if exists bloqueios_select_organizador on public.grupo_bloqueios;
create policy bloqueios_select_organizador on public.grupo_bloqueios for select to authenticated
  using (privado.eh_organizador(grupo_id));
