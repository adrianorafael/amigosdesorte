-- Amigos Kids, fatia 1 (spec 0002, seção 8): a roda kids do grupo, as crianças e os
-- responsáveis. A linha de kids_rodas existir é o "ligado". Criança não tem conta: guarda
-- só o primeiro nome e a idade, mais o aceite do responsável (LGPD, art. 14).
-- Nenhuma tabela kids_* aceita escrita pela API: toda escrita é do servidor (via 2), depois
-- dos helpers de acesso. A lista de crianças (nome e idade) e os responsáveis aceitos são
-- lidos por todo o grupo (decisão do dono, 17/12/2026); o aceite e quem cadastrou ficam
-- fora do grant, e total_desejos também (só responsáveis e quem organiza sabem se a lista
-- está pronta, e leem pelo servidor).
--
-- Compatível com o código anterior: só cria tabelas e funções; a FK em cascata para
-- membros (grupo_id, usuario_id) é a única ligação com tabela antiga, e o efeito no código
-- anterior é o desejado (sair do grupo ou excluir a conta apaga o vínculo e, sem outro
-- responsável aceito, a criança). O `check` de notificacoes.tipo só ganha dois valores.
-- Rollback: `delete from public.notificacoes where tipo in ('kids_ligado', 'kids_desligado');`,
-- o `check` de volta à lista anterior sem os dois valores, `drop table public.kids_responsaveis,
-- public.kids_criancas, public.kids_rodas;` e `drop function privado.kids_criancas_antes(),
-- privado.kids_criancas_contar(), privado.kids_responsaveis_antes(),
-- privado.kids_responsaveis_depois_de_apagar();`.

create table public.kids_rodas (
  grupo_id uuid primary key references public.grupos (id) on delete cascade,
  status text not null default 'aberto' check (status in ('aberto', 'sorteado')),
  organizador_id uuid references public.perfis (id) on delete set null,
  valor_centavos integer check (valor_centavos is null or valor_centavos between 100 and 1000000),
  combinado text check (combinado is null or char_length(combinado) <= 120),
  evitar_par_anterior boolean not null default false,
  irmaos_podem_se_tirar boolean not null default false,
  total_criancas integer not null default 0 check (total_criancas between 0 and 100),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index kids_rodas_organizador_idx on public.kids_rodas (organizador_id);

create trigger kids_rodas_atualizado_em before update on public.kids_rodas
  for each row execute function privado.tocar_atualizado_em();

create table public.kids_criancas (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.kids_rodas (grupo_id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 24),
  idade_valor smallint not null,
  idade_unidade text not null check (idade_unidade in ('meses', 'anos')),
  cadastrada_por uuid references public.perfis (id) on delete set null,
  consentimento_versao text not null check (char_length(consentimento_versao) between 1 and 40),
  consentimento_em timestamptz not null,
  origem_id uuid references public.kids_criancas (id) on delete set null,
  total_desejos integer not null default 0 check (total_desejos between 0 and 20),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint kids_criancas_idade check (
    (idade_unidade = 'meses' and idade_valor between 0 and 23)
    or (idade_unidade = 'anos' and idade_valor between 1 and 12))
);
create index kids_criancas_grupo_idx on public.kids_criancas (grupo_id);
create index kids_criancas_cadastrada_por_idx on public.kids_criancas (cadastrada_por);
create index kids_criancas_origem_idx on public.kids_criancas (origem_id);

create table public.kids_responsaveis (
  crianca_id uuid not null references public.kids_criancas (id) on delete cascade,
  usuario_id uuid not null,
  grupo_id uuid not null,
  convidado_por uuid references public.perfis (id) on delete set null,
  aceito_em timestamptz,
  criado_em timestamptz not null default now(),
  primary key (crianca_id, usuario_id),
  constraint kids_responsaveis_membro_fk foreign key (grupo_id, usuario_id)
    references public.membros (grupo_id, usuario_id) on delete cascade
);
create index kids_responsaveis_usuario_grupo_idx on public.kids_responsaveis (usuario_id, grupo_id);
create index kids_responsaveis_grupo_usuario_idx on public.kids_responsaveis (grupo_id, usuario_id);
create index kids_responsaveis_convidado_por_idx on public.kids_responsaveis (convidado_por);

-- Antes de gravar a criança: grupo encerrado fica só para leitura; grupo e aceite não mudam.
create or replace function privado.kids_criancas_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
begin
  select g.status into v_status from public.grupos g where g.id = new.grupo_id;
  if v_status is null or v_status = 'encerrado' then
    raise exception 'grupo_encerrado' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and new.grupo_id <> old.grupo_id then
    raise exception 'crianca_imutavel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Depois de inserir ou apagar a criança: mantém kids_rodas.total_criancas (o check de 0 a
-- 100 recusa a 101ª criança do grupo).
create or replace function privado.kids_criancas_contar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grupo uuid := coalesce(new.grupo_id, old.grupo_id);
begin
  update public.kids_rodas r
     set total_criancas = (select count(*) from public.kids_criancas c where c.grupo_id = v_grupo)
   where r.grupo_id = v_grupo;
  return null;
end;
$$;

-- Antes de gravar o vínculo: mesmo grupo da criança, no máximo 2 responsáveis por criança
-- (pendente incluído) e no máximo 6 crianças por responsável no grupo.
create or replace function privado.kids_responsaveis_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grupo uuid;
begin
  select c.grupo_id into v_grupo from public.kids_criancas c where c.id = new.crianca_id;
  if v_grupo is null or v_grupo <> new.grupo_id then
    raise exception 'kids_grupo_diferente' using errcode = 'P0001';
  end if;
  if (select count(*) from public.kids_responsaveis r where r.crianca_id = new.crianca_id) >= 2 then
    raise exception 'kids_responsaveis_cheio' using errcode = 'P0001';
  end if;
  if (select count(*) from public.kids_responsaveis r
       where r.grupo_id = new.grupo_id and r.usuario_id = new.usuario_id) >= 6 then
    raise exception 'kids_limite_por_responsavel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Depois de apagar o vínculo (deixar de cuidar, sair do grupo, ser removido, excluir a
-- conta): criança sem nenhum responsável aceito é apagada, e quem deixou de cuidar de
-- todas as crianças do grupo deixa de organizar o Amigos Kids (RN-48, RN-56).
create or replace function privado.kids_responsaveis_depois_de_apagar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.kids_responsaveis r
                  where r.crianca_id = old.crianca_id and r.aceito_em is not null) then
    delete from public.kids_criancas c where c.id = old.crianca_id;
  end if;
  if not exists (select 1 from public.kids_responsaveis r
                  where r.grupo_id = old.grupo_id and r.usuario_id = old.usuario_id and r.aceito_em is not null) then
    update public.kids_rodas k set organizador_id = null
     where k.grupo_id = old.grupo_id and k.organizador_id = old.usuario_id;
  end if;
  return null;
end;
$$;

revoke execute on function privado.kids_criancas_antes(), privado.kids_criancas_contar(),
  privado.kids_responsaveis_antes(), privado.kids_responsaveis_depois_de_apagar()
  from public, anon, authenticated;

create trigger kids_criancas_antes before insert or update on public.kids_criancas
  for each row execute function privado.kids_criancas_antes();
create trigger kids_criancas_atualizado_em before update on public.kids_criancas
  for each row execute function privado.tocar_atualizado_em();
create trigger kids_criancas_contar after insert or delete on public.kids_criancas
  for each row execute function privado.kids_criancas_contar();
create trigger kids_responsaveis_antes before insert on public.kids_responsaveis
  for each row execute function privado.kids_responsaveis_antes();
create trigger kids_responsaveis_depois_de_apagar after delete on public.kids_responsaveis
  for each row execute function privado.kids_responsaveis_depois_de_apagar();

alter table public.kids_rodas enable row level security;
alter table public.kids_criancas enable row level security;
alter table public.kids_responsaveis enable row level security;
revoke all on public.kids_rodas from anon, authenticated;
revoke all on public.kids_criancas from anon, authenticated;
revoke all on public.kids_responsaveis from anon, authenticated;
grant select (grupo_id, status, organizador_id, valor_centavos, combinado, evitar_par_anterior,
  irmaos_podem_se_tirar, total_criancas, criado_em, atualizado_em) on public.kids_rodas to authenticated;
grant select (id, grupo_id, nome, idade_valor, idade_unidade, criado_em, atualizado_em)
  on public.kids_criancas to authenticated;
grant select (crianca_id, usuario_id, grupo_id, aceito_em, criado_em) on public.kids_responsaveis to authenticated;

-- A roda e a lista de crianças: todo membro do grupo. Fora do grupo, nada.
drop policy if exists kids_rodas_select_membro on public.kids_rodas;
create policy kids_rodas_select_membro on public.kids_rodas for select to authenticated
  using (privado.eh_membro(grupo_id));
drop policy if exists kids_criancas_select_membro on public.kids_criancas;
create policy kids_criancas_select_membro on public.kids_criancas for select to authenticated
  using (privado.eh_membro(grupo_id));
-- Responsáveis: a própria linha (aceita ou pendente) ou, para o grupo, só as aceitas.
drop policy if exists kids_responsaveis_select on public.kids_responsaveis;
create policy kids_responsaveis_select on public.kids_responsaveis for select to authenticated
  using ((usuario_id = (select auth.uid()) and privado.eh_membro(grupo_id))
         or (aceito_em is not null and privado.eh_membro(grupo_id)));

-- Tipos novos de aviso (só acrescenta). O `check` é lido do próprio banco e ganha os dois
-- valores, sem reescrever a lista: outra migração pode já tê-lo ampliado.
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
       from (select distinct v from unnest(coalesce(atuais, '{}') || array['kids_ligado', 'kids_desligado']) v) x));
end;
$$;
