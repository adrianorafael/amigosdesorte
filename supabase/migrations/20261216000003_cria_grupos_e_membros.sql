-- grupos e membros. Escrita só pelo servidor (via 2); a API lê o que a RLS deixa.
create table public.grupos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 3 and 60),
  descricao text not null default '' check (char_length(descricao) <= 300),
  capa_tipo text not null default 'arte' check (capa_tipo in ('arte', 'foto')),
  capa_arte text not null default 'laco' check (capa_arte in ('laco', 'pinheiros', 'estrelas', 'bolas', 'neve')),
  capa_caminho text unique,
  limite integer not null default 30 check (limite between 3 and 200),
  total_membros integer not null default 0,
  data_troca date,
  valor_centavos integer check (valor_centavos is null or valor_centavos between 100 and 1000000),
  local_troca text check (local_troca is null or char_length(local_troca) <= 120),
  organizador_participa boolean not null default true,
  evitar_par_anterior boolean not null default false,
  grupo_origem_id uuid references public.grupos (id) on delete set null,
  status text not null default 'aberto' check (status in ('aberto', 'sorteado', 'encerrado')),
  encerrado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint grupos_total_no_limite check (total_membros between 0 and limite)
);
create index grupos_status_idx on public.grupos (status);
create index grupos_origem_idx on public.grupos (grupo_origem_id);
create index grupos_data_troca_idx on public.grupos (data_troca);

create trigger grupos_atualizado_em before update on public.grupos
  for each row execute function privado.tocar_atualizado_em();

create table public.membros (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  papel text not null default 'participante' check (papel in ('organizador', 'participante')),
  participa_sorteio boolean not null default true,
  total_desejos integer not null default 0 check (total_desejos between 0 and 20),
  entrou_em timestamptz not null default now(),
  mural_visto_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (grupo_id, usuario_id)
);
create unique index membros_um_organizador on public.membros (grupo_id) where papel = 'organizador';
create index membros_usuario_idx on public.membros (usuario_id);

alter table public.grupos enable row level security;
alter table public.membros enable row level security;
revoke all on public.grupos from anon, authenticated;
revoke all on public.membros from anon, authenticated;
grant select on public.grupos to authenticated;
grant select on public.membros to authenticated;
grant update (mural_visto_em) on public.membros to authenticated;

drop policy if exists grupos_select_membro on public.grupos;
create policy grupos_select_membro on public.grupos for select to authenticated
  using (privado.eh_membro(id));
drop policy if exists membros_select_membro on public.membros;
create policy membros_select_membro on public.membros for select to authenticated
  using (privado.eh_membro(grupo_id));
drop policy if exists membros_update_proprio on public.membros;
create policy membros_update_proprio on public.membros for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
