-- Marcações com @ no mural (spec 0006, fatia 4). Expandir: uma tabela nova, que o código
-- anterior não conhece (CT-MIG-015).
--
-- mural_mencoes: quem foi marcado em cada post (comentario_id nulo) ou comentário
-- (comentario_id preenchido; recado_id é o post do comentário). Serve para avisar e para o
-- teste: ninguém lê nem grava pela API (RLS ligada, sem política e sem grant). Só o servidor
-- grava, pela via 2, e só para quem é membro do grupo (RN-256). Apagar o post, o comentário ou
-- a conta apaga a marcação (cascata). O grupo vem sempre do post (gatilho).
--
-- Rollback: `drop table if exists public.mural_mencoes;`

create table if not exists public.mural_mencoes (
  id bigint generated always as identity primary key,
  recado_id bigint not null references public.mural_recados (id) on delete cascade,
  comentario_id bigint references public.mural_comentarios (id) on delete cascade,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now()
);
create unique index if not exists mural_mencoes_unica
  on public.mural_mencoes (recado_id, comentario_id, usuario_id) nulls not distinct;
create index if not exists mural_mencoes_usuario_idx on public.mural_mencoes (usuario_id);
create index if not exists mural_mencoes_comentario_idx on public.mural_mencoes (comentario_id) where comentario_id is not null;

drop trigger if exists mural_mencoes_grupo on public.mural_mencoes;
create trigger mural_mencoes_grupo before insert or update of recado_id, grupo_id on public.mural_mencoes
  for each row execute function privado.mural_filho_do_grupo();

alter table public.mural_mencoes enable row level security;
revoke all on public.mural_mencoes from anon, authenticated;
