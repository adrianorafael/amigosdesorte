-- Mensagens privadas com nome entre pessoas do mesmo grupo (spec 0001, adendo 1).
-- O canal com nome NÃO tem coluna, marca nem referência a sorteio ou atribuição: nada nele
-- diz quem tirou quem (regra 2). O texto vem cifrado do servidor, como nas anônimas.
-- Escrita só pelo servidor (via 2); a API lê o que a RLS deixa. lida_em fica fora do grant.
--
-- Compatível com o código anterior: só cria tabelas e função, e os dois `check` de tipo
-- apenas ganham um valor. Rollback: `drop table public.mensagens_privadas,
-- public.bloqueios_mensagens; drop function privado.conferir_mensagem_privada();` e os
-- dois `check` de volta à lista anterior (depois de apagar as linhas com o tipo novo).

create table public.mensagens_privadas (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  remetente_id uuid not null references public.perfis (id) on delete cascade,
  destinatario_id uuid not null references public.perfis (id) on delete cascade,
  texto_cifrado text not null check (char_length(texto_cifrado) <= 2000),
  lida_em timestamptz,
  criado_em timestamptz not null default now(),
  constraint mensagens_privadas_pessoas_diferentes check (remetente_id <> destinatario_id)
);
create index mensagens_privadas_conversa_idx on public.mensagens_privadas (grupo_id, remetente_id, destinatario_id, criado_em);
create index mensagens_privadas_destinatario_idx on public.mensagens_privadas (destinatario_id);
create index mensagens_privadas_remetente_idx on public.mensagens_privadas (remetente_id);
create index mensagens_privadas_nao_lidas_idx on public.mensagens_privadas (destinatario_id, grupo_id) where lida_em is null;

create table public.bloqueios_mensagens (
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  quem_bloqueou uuid not null references public.perfis (id) on delete cascade,
  bloqueado uuid not null references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (grupo_id, quem_bloqueou, bloqueado),
  constraint bloqueios_mensagens_pessoas_diferentes check (quem_bloqueou <> bloqueado)
);
create index bloqueios_mensagens_quem_bloqueou_idx on public.bloqueios_mensagens (quem_bloqueou);
create index bloqueios_mensagens_bloqueado_idx on public.bloqueios_mensagens (bloqueado);

-- Segunda barreira, depois da conferência do servidor: as duas pessoas são do grupo e não há
-- bloqueio entre elas no grupo. Vale também para a via 2, que ignora a RLS.
create or replace function privado.conferir_mensagem_privada() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.membros m where m.grupo_id = new.grupo_id and m.usuario_id = new.remetente_id)
     or not exists (select 1 from public.membros m where m.grupo_id = new.grupo_id and m.usuario_id = new.destinatario_id) then
    raise exception 'mensagem_privada_fora_do_grupo' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.bloqueios_mensagens b
              where b.grupo_id = new.grupo_id
                and ((b.quem_bloqueou = new.destinatario_id and b.bloqueado = new.remetente_id)
                  or (b.quem_bloqueou = new.remetente_id and b.bloqueado = new.destinatario_id))) then
    raise exception 'mensagem_privada_bloqueada' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function privado.conferir_mensagem_privada() from public, anon, authenticated;

drop trigger if exists mensagens_privadas_conferir on public.mensagens_privadas;
create trigger mensagens_privadas_conferir before insert on public.mensagens_privadas
  for each row execute function privado.conferir_mensagem_privada();

alter table public.mensagens_privadas enable row level security;
alter table public.bloqueios_mensagens enable row level security;
revoke all on public.mensagens_privadas from anon, authenticated;
revoke all on public.bloqueios_mensagens from anon, authenticated;
grant select (id, grupo_id, remetente_id, destinatario_id, texto_cifrado, criado_em)
  on public.mensagens_privadas to authenticated;
grant select (grupo_id, quem_bloqueou, bloqueado, criado_em) on public.bloqueios_mensagens to authenticated;

-- Só os dois lados da conversa, e só enquanto a pessoa ainda é do grupo.
drop policy if exists mensagens_privadas_select on public.mensagens_privadas;
create policy mensagens_privadas_select on public.mensagens_privadas for select to authenticated
  using ((remetente_id = (select auth.uid()) or destinatario_id = (select auth.uid()))
         and privado.eh_membro(grupo_id));

-- Quem foi bloqueado não descobre o bloqueio pela API.
drop policy if exists bloqueios_mensagens_select on public.bloqueios_mensagens;
create policy bloqueios_mensagens_select on public.bloqueios_mensagens for select to authenticated
  using (quem_bloqueou = (select auth.uid()));

-- Tipos novos de aviso e de denúncia (só acrescenta).
alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (
  'membro_entrou', 'grupo_cheio', 'sorteio_feito', 'sorteio_refeito', 'sorteio_desfeito',
  'mensagem_anonima', 'removido', 'organizacao_transferida', 'grupo_excluido',
  'grupo_reaberto', 'lembrete_lista', 'lembrete_sortear', 'lembrete_porta', 'lembrete_troca',
  'mensagem_privada'
));
alter table public.denuncias drop constraint if exists denuncias_tipo_check;
alter table public.denuncias add constraint denuncias_tipo_check
  check (tipo in ('grupo', 'mensagem_anonima', 'recado', 'mensagem_privada'));
