-- Amigos Kids, fatia 4 (spec 0002, RF-091, RN-64): a lista de desejos da criança.
-- Como a lista dos adultos (RN-23): até 20 itens, os mesmos campos e limites, sem foto.
-- Lida só pelos responsáveis aceitos da criança e, depois do sorteio das crianças, pelos
-- responsáveis aceitos da criança que a tirou. Nunca pelo grupo todo, nem por quem organiza,
-- nem por convite pendente. Nenhuma escrita pela API: o servidor grava (via 2) depois de
-- `exigirResponsavel`.
--
-- O par do sorteio kids mora em kids_atribuicoes e kids_sorteios, que chegam na fatia 3.
-- Para esta migração não depender da fatia 3, `privado.kids_tirei_no_grupo` confere se as
-- tabelas existem e só então consulta (SQL dinâmico com parâmetro, nunca concatenação de
-- valor). Sem a fatia 3, devolve falso: só os responsáveis leem a lista.
--
-- Compatível com o código anterior: só cria tabela e funções; kids_criancas.total_desejos
-- já existia (fatia 1) e passa a ser mantida pelo gatilho.
-- Rollback: `drop table public.kids_desejos;` e `drop function privado.kids_desejos_antes(),
-- privado.kids_desejos_contar(), privado.kids_tirei_no_grupo(uuid), privado.cuido_de(uuid);`
-- (as duas últimas só se a fatia 3 não estiver no ar, porque ela também as usa).

create table public.kids_desejos (
  id bigint generated always as identity primary key,
  grupo_id uuid not null references public.kids_rodas (grupo_id) on delete cascade,
  crianca_id uuid not null references public.kids_criancas (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 80),
  observacao text check (observacao is null or char_length(observacao) <= 200),
  preco_centavos integer check (preco_centavos is null or preco_centavos between 0 and 10000000),
  link text check (link is null or (char_length(link) <= 500 and link ~ '^https://')),
  ordem integer not null default 0,
  criado_em timestamptz not null default now()
);
create index kids_desejos_crianca_ordem_idx on public.kids_desejos (crianca_id, ordem);
create index kids_desejos_grupo_idx on public.kids_desejos (grupo_id);

-- Sou responsável aceito da criança.
create or replace function privado.cuido_de(p_crianca uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kids_responsaveis r
                  where r.crianca_id = p_crianca and r.usuario_id = (select auth.uid())
                    and r.aceito_em is not null)
     and privado.conta_liberada((select auth.uid()));
$$;

-- Alguma criança de que cuido (responsável aceito) tirou p_crianca no sorteio kids ativo
-- (que continua ativo quando o grupo encerra). Sem as tabelas da fatia 3, falso.
create or replace function privado.kids_tirei_no_grupo(p_crianca uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v boolean;
begin
  if to_regclass('public.kids_atribuicoes') is null or to_regclass('public.kids_sorteios') is null then
    return false;
  end if;
  if not privado.conta_liberada((select auth.uid())) then
    return false;
  end if;
  execute 'select exists (select 1 from public.kids_atribuicoes a
                            join public.kids_sorteios s on s.id = a.sorteio_id
                            join public.kids_responsaveis r on r.crianca_id = a.quem_tira_id
                           where a.quem_recebe_id = $1 and s.status = ''ativo''
                             and r.usuario_id = $2 and r.aceito_em is not null)'
    into v using p_crianca, (select auth.uid());
  return coalesce(v, false);
end;
$$;

-- Antes de gravar: mesmo grupo da criança, grupo não encerrado, no máximo 20 itens, e a
-- criança e o grupo do item não mudam.
create or replace function privado.kids_desejos_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_grupo uuid;
  v_status text;
begin
  select c.grupo_id into v_grupo from public.kids_criancas c where c.id = new.crianca_id;
  if v_grupo is null or v_grupo <> new.grupo_id then
    raise exception 'kids_grupo_diferente' using errcode = 'P0001';
  end if;
  select g.status into v_status from public.grupos g where g.id = new.grupo_id;
  if v_status is null or v_status = 'encerrado' then
    raise exception 'grupo_encerrado' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    if (select count(*) from public.kids_desejos d where d.crianca_id = new.crianca_id) >= 20 then
      raise exception 'limite_desejos' using errcode = 'P0001';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.grupo_id <> old.grupo_id or new.crianca_id <> old.crianca_id) then
    raise exception 'desejo_imutavel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Depois de inserir ou apagar: mantém kids_criancas.total_desejos. Em grupo encerrado a
-- ficha da criança não muda (kids_criancas_antes recusa): a retenção apaga a lista e o
-- total fica como estava, só para leitura.
create or replace function privado.kids_desejos_contar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_crianca uuid := coalesce(new.crianca_id, old.crianca_id);
  v_grupo uuid := coalesce(new.grupo_id, old.grupo_id);
begin
  if exists (select 1 from public.grupos g where g.id = v_grupo and g.status = 'encerrado') then
    return null;
  end if;
  update public.kids_criancas c
     set total_desejos = (select count(*) from public.kids_desejos d where d.crianca_id = v_crianca)
   where c.id = v_crianca;
  return null;
end;
$$;

revoke execute on function privado.kids_desejos_antes(), privado.kids_desejos_contar() from public, anon, authenticated;
revoke execute on function privado.cuido_de(uuid), privado.kids_tirei_no_grupo(uuid) from public, anon;
grant execute on function privado.cuido_de(uuid), privado.kids_tirei_no_grupo(uuid) to authenticated;

create trigger kids_desejos_antes before insert or update on public.kids_desejos
  for each row execute function privado.kids_desejos_antes();
create trigger kids_desejos_contar after insert or delete on public.kids_desejos
  for each row execute function privado.kids_desejos_contar();

alter table public.kids_desejos enable row level security;
revoke all on public.kids_desejos from anon, authenticated;
grant select (id, grupo_id, crianca_id, titulo, observacao, preco_centavos, link, ordem, criado_em)
  on public.kids_desejos to authenticated;

drop policy if exists kids_desejos_select on public.kids_desejos;
create policy kids_desejos_select on public.kids_desejos for select to authenticated
  using (privado.cuido_de(crianca_id) or privado.kids_tirei_no_grupo(crianca_id));
