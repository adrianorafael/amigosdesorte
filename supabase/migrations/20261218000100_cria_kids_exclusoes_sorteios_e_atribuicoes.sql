-- Amigos Kids, fatia 3 (spec 0002, seção 8): quem não se tira, o sorteio das crianças e os
-- pares. O par (kids_atribuicoes) é o segredo do sorteio das crianças: pela API, só os
-- responsáveis aceitos de quem tira leem a própria linha. NÃO existe política para quem
-- organiza, para o administrador nem para o lado de quem recebe. Nenhuma tabela kids_*
-- aceita escrita pela API: toda escrita é do servidor (via 2), depois dos helpers de acesso.
--
-- Gatilhos de segurança (segunda barreira; a ação faz o mesmo na transação, com os avisos):
--   - antes de apagar uma criança que está no sorteio ativo de grupo não encerrado, o
--     sorteio é cancelado (motivo crianca_saiu), os pares dele saem e a roda volta a aberto;
--   - antes de gravar um par, recusa crianças com responsável aceito em comum (irmãos),
--     salvo se o sorteio foi feito com "Irmãos podem se tirar" ligada (RN-59).
--
-- Compatível com o código anterior: só cria tabelas e funções e amplia o `check` de
-- notificacoes.tipo. O código anterior não conhece kids_sorteios; a roda dele nunca fica
-- `sorteado`, então o gatilho novo de kids_criancas não acha sorteio e não faz nada.
-- Rollback: `delete from public.notificacoes where tipo in ('kids_sorteio_feito',
-- 'kids_sorteio_refeito', 'kids_sorteio_desfeito', 'kids_crianca_removida');`, o `check` de
-- volta à lista anterior sem os quatro valores, `update public.kids_rodas set status = 'aberto';`,
-- `drop trigger kids_criancas_antes_de_apagar on public.kids_criancas;`,
-- `drop table public.kids_atribuicoes, public.kids_sorteios, public.kids_exclusoes;` e
-- `drop function privado.kids_criancas_antes_de_apagar(), privado.kids_atribuicoes_antes(),
-- privado.kids_exclusoes_antes(), privado.cuido_de(uuid), privado.eh_do_kids(uuid);`.

create table public.kids_exclusoes (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.kids_rodas (grupo_id) on delete cascade,
  crianca_a_id uuid not null references public.kids_criancas (id) on delete cascade,
  crianca_b_id uuid not null references public.kids_criancas (id) on delete cascade,
  criado_em timestamptz not null default now(),
  check (crianca_a_id < crianca_b_id),
  unique (grupo_id, crianca_a_id, crianca_b_id)
);
create index kids_exclusoes_a_idx on public.kids_exclusoes (crianca_a_id);
create index kids_exclusoes_b_idx on public.kids_exclusoes (crianca_b_id);

create table public.kids_sorteios (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.kids_rodas (grupo_id) on delete cascade,
  numero integer not null check (numero >= 1),
  status text not null default 'ativo' check (status in ('ativo', 'cancelado')),
  feito_por uuid references public.perfis (id) on delete set null,
  cancelado_em timestamptz,
  motivo_cancelamento text check (motivo_cancelamento is null
    or motivo_cancelamento in ('refeito', 'desfeito', 'crianca_saiu', 'conta_excluida')),
  irmaos_podem_se_tirar boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (grupo_id, numero)
);
create unique index kids_sorteios_um_ativo on public.kids_sorteios (grupo_id) where status = 'ativo';
create index kids_sorteios_feito_por_idx on public.kids_sorteios (feito_por);

create table public.kids_atribuicoes (
  id bigint generated always as identity primary key,
  sorteio_id bigint not null references public.kids_sorteios (id) on delete cascade,
  grupo_id uuid not null references public.kids_rodas (grupo_id) on delete cascade,
  quem_tira_id uuid not null references public.kids_criancas (id) on delete cascade,
  quem_recebe_id uuid not null references public.kids_criancas (id) on delete cascade,
  revelado_em timestamptz,
  silenciada_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (sorteio_id, quem_tira_id),
  unique (sorteio_id, quem_recebe_id),
  check (quem_tira_id <> quem_recebe_id)
);
create index kids_atribuicoes_quem_tira_idx on public.kids_atribuicoes (quem_tira_id);
create index kids_atribuicoes_quem_recebe_idx on public.kids_atribuicoes (quem_recebe_id);
create index kids_atribuicoes_grupo_idx on public.kids_atribuicoes (grupo_id);

-- Funções de apoio das políticas: só boolean, com auth.uid() conferido dentro e, como
-- privado.eh_membro, falso para conta suspensa ou banida (privado.conta_liberada).
-- Sou responsável aceito da criança? Definição idêntica à de 20261218000121_cria_kids_desejos
-- (a ordem em que as duas chegam à produção não muda o resultado).
create or replace function privado.cuido_de(p_crianca uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kids_responsaveis r
                  where r.crianca_id = p_crianca and r.usuario_id = (select auth.uid())
                    and r.aceito_em is not null)
     and privado.conta_liberada((select auth.uid()));
$$;

-- Sou do Amigos Kids do grupo: responsável aceito de alguma criança, quem organiza o grupo
-- ou quem organiza o Amigos Kids (ainda membro).
create or replace function privado.eh_do_kids(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (exists (select 1 from public.kids_responsaveis r
                  where r.grupo_id = p_grupo and r.usuario_id = (select auth.uid()) and r.aceito_em is not null)
      or exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid()) and m.papel = 'organizador')
      or exists (select 1 from public.kids_rodas k join public.membros m
                     on m.grupo_id = k.grupo_id and m.usuario_id = k.organizador_id
                  where k.grupo_id = p_grupo and k.organizador_id = (select auth.uid())))
     and privado.conta_liberada((select auth.uid()));
$$;

-- Antes de marcar um par que não se tira: as duas crianças são do grupo do par.
create or replace function privado.kids_exclusoes_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.kids_criancas c
       where c.id in (new.crianca_a_id, new.crianca_b_id) and c.grupo_id = new.grupo_id) <> 2 then
    raise exception 'kids_grupo_diferente' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Antes de gravar um par sorteado (RN-59): mesmo grupo do sorteio e das crianças; e, com a
-- chave "Irmãos podem se tirar" desligada no sorteio, nenhum responsável aceito em comum.
create or replace function privado.kids_atribuicoes_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grupo uuid;
  v_irmaos boolean;
begin
  select s.grupo_id, s.irmaos_podem_se_tirar into v_grupo, v_irmaos
    from public.kids_sorteios s where s.id = new.sorteio_id;
  if v_grupo is null or v_grupo <> new.grupo_id
     or (select count(*) from public.kids_criancas c
          where c.id in (new.quem_tira_id, new.quem_recebe_id) and c.grupo_id = new.grupo_id) <> 2 then
    raise exception 'kids_grupo_diferente' using errcode = 'P0001';
  end if;
  if not v_irmaos and exists (
       select 1 from public.kids_responsaveis a
         join public.kids_responsaveis b on b.usuario_id = a.usuario_id
        where a.crianca_id = new.quem_tira_id and b.crianca_id = new.quem_recebe_id
          and a.aceito_em is not null and b.aceito_em is not null) then
    raise exception 'kids_irmaos' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Antes de apagar a criança (tirar, deixar sem responsável, sair do grupo, excluir a conta):
-- se ela está no sorteio ativo de um grupo não encerrado, o sorteio é cancelado, os pares
-- dele saem (as conversas também, quando a tabela delas existir) e a roda volta a aberto.
-- Nunca sobra roda quebrada. Com o grupo ou a roda já apagados (cascata), não faz nada.
create or replace function privado.kids_criancas_antes_de_apagar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_sorteio bigint;
begin
  if not exists (select 1 from public.grupos g join public.kids_rodas k on k.grupo_id = g.id
                  where g.id = old.grupo_id and g.status <> 'encerrado') then
    return old;
  end if;
  select s.id into v_sorteio
    from public.kids_sorteios s
   where s.grupo_id = old.grupo_id and s.status = 'ativo'
     and exists (select 1 from public.kids_atribuicoes a
                  where a.sorteio_id = s.id and (a.quem_tira_id = old.id or a.quem_recebe_id = old.id));
  if v_sorteio is null then
    return old;
  end if;
  update public.kids_sorteios
     set status = 'cancelado', cancelado_em = now(), motivo_cancelamento = 'crianca_saiu'
   where id = v_sorteio;
  if to_regclass('public.kids_mensagens') is not null then
    execute 'delete from public.kids_mensagens where sorteio_id = $1' using v_sorteio;
  end if;
  delete from public.kids_atribuicoes where sorteio_id = v_sorteio;
  update public.kids_rodas set status = 'aberto' where grupo_id = old.grupo_id and status = 'sorteado';
  return old;
end;
$$;

revoke execute on function privado.kids_exclusoes_antes(), privado.kids_atribuicoes_antes(),
  privado.kids_criancas_antes_de_apagar() from public, anon, authenticated;
revoke execute on function privado.cuido_de(uuid), privado.eh_do_kids(uuid) from public, anon;
grant execute on function privado.cuido_de(uuid), privado.eh_do_kids(uuid) to authenticated;

create trigger kids_exclusoes_antes before insert on public.kids_exclusoes
  for each row execute function privado.kids_exclusoes_antes();
create trigger kids_atribuicoes_antes before insert on public.kids_atribuicoes
  for each row execute function privado.kids_atribuicoes_antes();
create trigger kids_criancas_antes_de_apagar before delete on public.kids_criancas
  for each row execute function privado.kids_criancas_antes_de_apagar();

alter table public.kids_exclusoes enable row level security;
alter table public.kids_sorteios enable row level security;
alter table public.kids_atribuicoes enable row level security;
revoke all on public.kids_exclusoes from anon, authenticated;
revoke all on public.kids_sorteios from anon, authenticated;
revoke all on public.kids_atribuicoes from anon, authenticated;
grant select (id, grupo_id, crianca_a_id, crianca_b_id, criado_em) on public.kids_exclusoes to authenticated;
grant select (id, grupo_id, numero, status, irmaos_podem_se_tirar, criado_em) on public.kids_sorteios to authenticated;
grant select (id, sorteio_id, grupo_id, quem_tira_id, quem_recebe_id, revelado_em, criado_em)
  on public.kids_atribuicoes to authenticated;

-- Quem não se tira: todo o grupo vê, como a lista de crianças (RN-57).
drop policy if exists kids_exclusoes_select_membro on public.kids_exclusoes;
create policy kids_exclusoes_select_membro on public.kids_exclusoes for select to authenticated
  using (privado.eh_membro(grupo_id));
-- O sorteio (número e estado, nunca os pares): responsáveis e quem organiza.
drop policy if exists kids_sorteios_select_do_kids on public.kids_sorteios;
create policy kids_sorteios_select_do_kids on public.kids_sorteios for select to authenticated
  using (privado.eh_do_kids(grupo_id));
-- O par: só os responsáveis aceitos de quem tira. Nenhuma outra política.
drop policy if exists kids_atribuicoes_select_quem_tira on public.kids_atribuicoes;
create policy kids_atribuicoes_select_quem_tira on public.kids_atribuicoes for select to authenticated
  using (privado.cuido_de(quem_tira_id));

-- Tipos novos de aviso (só acrescenta). O `check` é lido do próprio banco e ganha os valores,
-- sem reescrever a lista: outra migração pode já tê-lo ampliado.
do $$
declare
  atuais text[];
begin
  select array_agg(distinct m[1]) into atuais
    from pg_constraint c,
         regexp_matches(replace(pg_get_constraintdef(c.oid), '::text', ''), '''([a-z][a-z0-9_]*)''', 'g') as m
   where c.conrelid = 'public.notificacoes'::regclass and c.conname = 'notificacoes_tipo_check';
  alter table public.notificacoes drop constraint if exists notificacoes_tipo_check;
  execute format('alter table public.notificacoes add constraint notificacoes_tipo_check check (tipo in (%s))',
    (select string_agg(quote_literal(v), ', ' order by v)
       from (select distinct v from unnest(coalesce(atuais, '{}') || array['kids_sorteio_feito',
             'kids_sorteio_refeito', 'kids_sorteio_desfeito', 'kids_crianca_removida']) v) x));
end;
$$;
