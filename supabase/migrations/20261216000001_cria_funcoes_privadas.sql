-- Funções de apoio das políticas (spec 0001, seção 2.5).
-- Ficam no schema `privado`, que a API do Supabase não expõe. São security definer
-- porque uma política de `membros` que consulta `membros` entraria em recursão, e
-- porque `desejos` e `mensagens_anonimas` precisam conferir `atribuicoes` sem que a
-- pessoa possa ler a linha. Todas devolvem só boolean (ou uuid nulo, na conversão).
-- Os corpos referenciam tabelas criadas nas migrações seguintes: por isso
-- check_function_bodies fica desligado só aqui.

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

set check_function_bodies = off;

-- A pessoa logada participa do grupo?
create or replace function privado.eh_membro(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid()));
$$;

-- A pessoa logada organiza o grupo?
create or replace function privado.eh_organizador(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid())
                    and m.papel = 'organizador');
$$;

-- A pessoa logada divide algum grupo com p_usuario?
create or replace function privado.compartilha_grupo(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros eu
                   join public.membros outro on outro.grupo_id = eu.grupo_id
                  where eu.usuario_id = (select auth.uid()) and outro.usuario_id = p_usuario);
$$;

-- A pessoa logada tirou p_presenteado no sorteio p_sorteio?
create or replace function privado.tirei(p_sorteio bigint, p_presenteado uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.atribuicoes a
                  where a.sorteio_id = p_sorteio and a.quem_recebe_id = p_presenteado
                    and a.quem_tira_id = (select auth.uid()));
$$;

-- A pessoa logada tirou p_usuario no sorteio ativo do grupo?
create or replace function privado.tirei_no_grupo(p_grupo uuid, p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.atribuicoes a
                   join public.sorteios s on s.id = a.sorteio_id
                  where a.grupo_id = p_grupo and a.quem_recebe_id = p_usuario
                    and a.quem_tira_id = (select auth.uid()) and s.status = 'ativo');
$$;

-- Primeira pasta de um caminho do Storage convertida para uuid, sem erro: pasta
-- inválida devolve null e a política nega.
create or replace function privado.pasta_uuid(p_caminho text) returns uuid
language sql immutable set search_path = '' as $$
  select case
    when split_part(p_caminho, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_caminho, '/', 1)::uuid
    else null
  end;
$$;

-- Gatilho genérico de atualizado_em.
create or replace function privado.tocar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

reset check_function_bodies;

revoke execute on all functions in schema privado from public, anon;
grant execute on function privado.eh_membro(uuid), privado.eh_organizador(uuid),
  privado.compartilha_grupo(uuid), privado.tirei(bigint, uuid),
  privado.tirei_no_grupo(uuid, uuid), privado.pasta_uuid(text),
  privado.tocar_atualizado_em() to authenticated;
