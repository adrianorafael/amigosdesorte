-- Denúncias e auditoria: só o administrador lê (papel em app_metadata).
create table public.denuncias (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('grupo', 'mensagem_anonima', 'recado')),
  grupo_id uuid references public.grupos (id) on delete set null,
  alvo_texto text check (alvo_texto is null or char_length(alvo_texto) <= 500),
  motivo text not null default '' check (char_length(motivo) <= 500),
  denunciante_id uuid references public.perfis (id) on delete set null,
  status text not null default 'aberta' check (status in ('aberta', 'arquivada', 'resolvida')),
  resolvida_por uuid references public.perfis (id) on delete set null,
  resolvida_em timestamptz,
  criado_em timestamptz not null default now()
);
create index denuncias_status_idx on public.denuncias (status, criado_em desc);
create index denuncias_grupo_idx on public.denuncias (grupo_id);
create index denuncias_denunciante_idx on public.denuncias (denunciante_id);
create index denuncias_resolvida_por_idx on public.denuncias (resolvida_por);

create table public.auditoria (
  id bigint generated always as identity primary key,
  usuario_id uuid references public.perfis (id) on delete set null,
  acao text not null,
  alvo text,
  ip_hash text,
  criado_em timestamptz not null default now()
);
create index auditoria_usuario_idx on public.auditoria (usuario_id);
create index auditoria_criado_idx on public.auditoria (criado_em);

alter table public.denuncias enable row level security;
alter table public.auditoria enable row level security;
revoke all on public.denuncias from anon, authenticated;
revoke all on public.auditoria from anon, authenticated;
grant select on public.denuncias to authenticated;
grant select on public.auditoria to authenticated;

drop policy if exists denuncias_select_admin on public.denuncias;
create policy denuncias_select_admin on public.denuncias for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'papel') = 'admin');
drop policy if exists auditoria_select_admin on public.auditoria;
create policy auditoria_select_admin on public.auditoria for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'papel') = 'admin');
