-- Limite de taxa. RLS ligada, sem política e sem grant: só o servidor (via 2) usa.
create table public.eventos_limite (
  id bigint generated always as identity primary key,
  chave text not null check (char_length(chave) <= 200),
  criado_em timestamptz not null default now()
);
create index eventos_limite_chave_criado_idx on public.eventos_limite (chave, criado_em);
create index eventos_limite_criado_idx on public.eventos_limite (criado_em);

alter table public.eventos_limite enable row level security;
revoke all on public.eventos_limite from anon, authenticated;
