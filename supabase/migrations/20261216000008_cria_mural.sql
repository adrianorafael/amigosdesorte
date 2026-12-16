-- Mural: recados públicos dentro do grupo, com o apelido de quem escreveu.
create table public.mural_recados (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  autor_id uuid references public.perfis (id) on delete set null,
  texto text not null check (char_length(texto) between 1 and 500),
  criado_em timestamptz not null default now()
);
create index mural_grupo_criado_idx on public.mural_recados (grupo_id, criado_em desc);
create index mural_autor_idx on public.mural_recados (autor_id);

alter table public.mural_recados enable row level security;
revoke all on public.mural_recados from anon, authenticated;
grant select, delete on public.mural_recados to authenticated;

drop policy if exists mural_select_membro on public.mural_recados;
create policy mural_select_membro on public.mural_recados for select to authenticated
  using (privado.eh_membro(grupo_id));
drop policy if exists mural_delete on public.mural_recados;
create policy mural_delete on public.mural_recados for delete to authenticated
  using (autor_id = (select auth.uid()) or privado.eh_organizador(grupo_id));
