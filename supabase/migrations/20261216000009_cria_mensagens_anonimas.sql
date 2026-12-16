-- Mensagens anônimas. A tabela NÃO tem coluna de autor nem referência à
-- atribuição: a conversa é identificada por (sorteio, presenteado). O texto vem
-- cifrado do servidor (AES-256-GCM). lida_em fica fora do grant.
create table public.mensagens_anonimas (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  sorteio_id bigint not null references public.sorteios (id) on delete cascade,
  presenteado_id uuid not null references public.perfis (id) on delete cascade,
  sentido text not null check (sentido in ('de_quem_tirou', 'de_quem_recebe')),
  texto_cifrado text not null check (char_length(texto_cifrado) <= 2000),
  lida_em timestamptz,
  criado_em timestamptz not null default now()
);
create index mensagens_conversa_idx on public.mensagens_anonimas (sorteio_id, presenteado_id, criado_em);
create index mensagens_grupo_idx on public.mensagens_anonimas (grupo_id);
create index mensagens_presenteado_idx on public.mensagens_anonimas (presenteado_id);

alter table public.mensagens_anonimas enable row level security;
revoke all on public.mensagens_anonimas from anon, authenticated;
grant select (id, grupo_id, sorteio_id, presenteado_id, sentido, texto_cifrado, criado_em)
  on public.mensagens_anonimas to authenticated;

drop policy if exists mensagens_select on public.mensagens_anonimas;
create policy mensagens_select on public.mensagens_anonimas for select to authenticated
  using (presenteado_id = (select auth.uid()) or privado.tirei(sorteio_id, presenteado_id));
