-- Avisos dentro do site. dados guarda o nome do grupo para o aviso sobreviver à
-- exclusão dele; nunca guarda nome de quem tirou ou foi tirado.
create table public.notificacoes (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  grupo_id uuid references public.grupos (id) on delete set null,
  tipo text not null check (tipo in (
    'membro_entrou', 'grupo_cheio', 'sorteio_feito', 'sorteio_refeito', 'sorteio_desfeito',
    'mensagem_anonima', 'removido', 'organizacao_transferida', 'grupo_excluido',
    'grupo_reaberto', 'lembrete_lista', 'lembrete_sortear', 'lembrete_porta', 'lembrete_troca'
  )),
  dados jsonb not null default '{}'::jsonb,
  chave_unica text unique,
  lida_em timestamptz,
  criado_em timestamptz not null default now()
);
create index notificacoes_usuario_criado_idx on public.notificacoes (usuario_id, criado_em desc);
create index notificacoes_grupo_idx on public.notificacoes (grupo_id);

alter table public.notificacoes enable row level security;
revoke all on public.notificacoes from anon, authenticated;
grant select on public.notificacoes to authenticated;
grant update (lida_em) on public.notificacoes to authenticated;

drop policy if exists notificacoes_select_dono on public.notificacoes;
create policy notificacoes_select_dono on public.notificacoes for select to authenticated
  using (usuario_id = (select auth.uid()));
drop policy if exists notificacoes_update_dono on public.notificacoes;
create policy notificacoes_update_dono on public.notificacoes for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
