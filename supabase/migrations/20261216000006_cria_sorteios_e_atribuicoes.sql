-- sorteios e atribuicoes. A atribuição é o segredo do sorteio: só quem tira lê a
-- própria linha. NÃO existe política para organizador, administrador ou quem recebe.
create table public.sorteios (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  numero integer not null check (numero >= 1),
  status text not null default 'ativo' check (status in ('ativo', 'cancelado')),
  feito_por uuid references public.perfis (id) on delete set null,
  cancelado_em timestamptz,
  motivo_cancelamento text check (motivo_cancelamento is null or motivo_cancelamento in ('refeito', 'desfeito', 'membro_removido', 'conta_excluida')),
  regra_par_anterior_aplicada boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (grupo_id, numero)
);
create unique index sorteios_um_ativo on public.sorteios (grupo_id) where status = 'ativo';

create table public.atribuicoes (
  id bigint generated always as identity primary key,
  sorteio_id bigint not null references public.sorteios (id) on delete cascade,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  quem_tira_id uuid not null references public.perfis (id) on delete cascade,
  quem_recebe_id uuid not null references public.perfis (id) on delete cascade,
  revelado_em timestamptz,
  silenciada_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (sorteio_id, quem_tira_id),
  unique (sorteio_id, quem_recebe_id),
  check (quem_tira_id <> quem_recebe_id)
);
create index atribuicoes_quem_tira_idx on public.atribuicoes (quem_tira_id);
create index atribuicoes_quem_recebe_idx on public.atribuicoes (quem_recebe_id);
create index atribuicoes_grupo_idx on public.atribuicoes (grupo_id);

alter table public.sorteios enable row level security;
alter table public.atribuicoes enable row level security;
revoke all on public.sorteios from anon, authenticated;
revoke all on public.atribuicoes from anon, authenticated;
grant select (id, grupo_id, numero, status, criado_em) on public.sorteios to authenticated;
grant select (id, sorteio_id, grupo_id, quem_tira_id, quem_recebe_id, revelado_em) on public.atribuicoes to authenticated;
grant update (revelado_em) on public.atribuicoes to authenticated;

drop policy if exists sorteios_select_membro on public.sorteios;
create policy sorteios_select_membro on public.sorteios for select to authenticated
  using (privado.eh_membro(grupo_id));
drop policy if exists atribuicoes_select_quem_tira on public.atribuicoes;
create policy atribuicoes_select_quem_tira on public.atribuicoes for select to authenticated
  using (quem_tira_id = (select auth.uid()));
drop policy if exists atribuicoes_update_quem_tira on public.atribuicoes;
create policy atribuicoes_update_quem_tira on public.atribuicoes for update to authenticated
  using (quem_tira_id = (select auth.uid())) with check (quem_tira_id = (select auth.uid()));
