-- Administração, fatia 1 (spec 0003): medidas em pessoas, identidade banida, auditoria
-- com motivo, membresia que respeita suspensão e banimento, e a contração da RN-226.
--
-- Compatível com o código anterior: tabelas e colunas novas, funções reescritas com a
-- mesma assinatura. A única contração é a RN-226 (políticas de leitura de `denuncias` e
-- `auditoria` pela API): o código anterior já lê as duas pela via 2.
--
-- Rollback: drop table public.identidades_banidas, public.sancoes; alter table
-- public.auditoria drop column motivo, drop column alvo_tipo, drop column detalhes;
-- recriar privado.eh_membro, eh_organizador e compartilha_grupo como na migração
-- 20261216000001; drop function privado.conta_liberada(uuid), privado.ampliar_check(regclass, text, text, text[]); e, se precisar, recriar
-- as duas políticas *_select_admin com o grant select (migração 20261216000011).

-- Medidas aplicadas pela administração. RLS ligada, sem política e sem grant.
create table public.sancoes (
  id bigint generated always as identity primary key,
  alvo_tipo text not null check (alvo_tipo in ('usuario', 'grupo')),
  usuario_id uuid references public.perfis (id) on delete cascade,
  grupo_id uuid references public.grupos (id) on delete cascade,
  tipo text not null check (tipo in (
    'restricao', 'suspensao', 'banimento', 'saida_forcada', 'convite_congelado', 'grupo_suspenso'
  )),
  categoria text not null check (categoria in (
    'assedio', 'conteudo_improprio', 'spam', 'fraude', 'protecao_de_crianca', 'seguranca_da_conta', 'outro'
  )),
  motivo text not null check (char_length(motivo) between 10 and 500),
  denuncia_id bigint references public.denuncias (id) on delete set null,
  inicio timestamptz not null default now(),
  ate timestamptz,
  aplicada_por uuid references public.perfis (id) on delete set null,
  desfeita_por uuid references public.perfis (id) on delete set null,
  desfeita_em timestamptz,
  motivo_da_reversao text check (motivo_da_reversao is null or char_length(motivo_da_reversao) between 10 and 500),
  revisao_texto text check (revisao_texto is null or char_length(revisao_texto) between 20 and 1000),
  revisao_pedida_em timestamptz,
  revisao_resposta text check (revisao_resposta is null or revisao_resposta in ('mantida', 'desfeita')),
  revisao_respondida_em timestamptz,
  criado_em timestamptz not null default now(),
  constraint sancoes_um_alvo check (
    (alvo_tipo = 'usuario' and usuario_id is not null and grupo_id is null)
    or (alvo_tipo = 'grupo' and grupo_id is not null and usuario_id is null)
  ),
  constraint sancoes_tipo_do_alvo check (
    (alvo_tipo = 'usuario' and tipo in ('restricao', 'suspensao', 'banimento', 'saida_forcada'))
    or (alvo_tipo = 'grupo' and tipo in ('convite_congelado', 'grupo_suspenso'))
  ),
  constraint sancoes_prazo check (ate is null or ate > inicio)
);
create index sancoes_usuario_ativa_idx on public.sancoes (usuario_id) where desfeita_em is null;
create index sancoes_grupo_ativa_idx on public.sancoes (grupo_id) where desfeita_em is null;
create index sancoes_revisao_pendente_idx on public.sancoes (revisao_pedida_em) where revisao_respondida_em is null;
create index sancoes_denuncia_idx on public.sancoes (denuncia_id);
create index sancoes_aplicada_por_idx on public.sancoes (aplicada_por);
create index sancoes_desfeita_por_idx on public.sancoes (desfeita_por);

-- RN-212: medida em pessoa nunca nasce de denúncia de mensagem anônima.
create or replace function privado.conferir_sancao() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.alvo_tipo = 'usuario' and new.denuncia_id is not null and exists (
    select 1 from public.denuncias d where d.id = new.denuncia_id and d.tipo = 'mensagem_anonima'
  ) then
    raise exception 'sancao_de_mensagem_anonima' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function privado.conferir_sancao() from public, anon, authenticated;
create trigger sancoes_conferir before insert or update of denuncia_id, alvo_tipo on public.sancoes
  for each row execute function privado.conferir_sancao();

alter table public.sancoes enable row level security;
revoke all on public.sancoes from anon, authenticated;

-- RN-210: só o HMAC da identidade de quem foi banido, por 24 meses.
create table public.identidades_banidas (
  id bigint generated always as identity primary key,
  identificador_hmac text not null unique check (char_length(identificador_hmac) between 32 and 128),
  sancao_id bigint references public.sancoes (id) on delete set null,
  expira_em timestamptz not null default (now() + interval '24 months'),
  criado_em timestamptz not null default now()
);
create index identidades_banidas_sancao_idx on public.identidades_banidas (sancao_id);
create index identidades_banidas_expira_idx on public.identidades_banidas (expira_em);
alter table public.identidades_banidas enable row level security;
revoke all on public.identidades_banidas from anon, authenticated;

-- RN-201: auditoria com motivo, tipo do alvo e detalhes de lista fechada. As linhas
-- antigas ficam com as três colunas nulas.
alter table public.auditoria add column if not exists motivo text
  check (motivo is null or char_length(motivo) <= 500);
alter table public.auditoria add column if not exists alvo_tipo text
  check (alvo_tipo is null or alvo_tipo in ('usuario', 'grupo', 'denuncia', 'atendimento', 'sancao', 'nao_encontrado'));
alter table public.auditoria add column if not exists detalhes jsonb;
create index if not exists auditoria_admin_idx on public.auditoria (criado_em desc) where acao like 'admin.%';

-- RN-208: quem tem suspensão ou banimento ativo deixa de ser membro para a API na hora,
-- sem esperar o token vencer.
create or replace function privado.conta_liberada(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.sancoes s
     where s.usuario_id = p_usuario and s.tipo in ('suspensao', 'banimento')
       and s.desfeita_em is null and s.inicio <= now() and (s.ate is null or s.ate > now())
  );
$$;

create or replace function privado.eh_membro(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid()))
     and privado.conta_liberada((select auth.uid()));
$$;

create or replace function privado.eh_organizador(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid())
                    and m.papel = 'organizador')
     and privado.conta_liberada((select auth.uid()));
$$;

create or replace function privado.compartilha_grupo(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros eu
                   join public.membros outro on outro.grupo_id = eu.grupo_id
                  where eu.usuario_id = (select auth.uid()) and outro.usuario_id = p_usuario)
     and privado.conta_liberada((select auth.uid()));
$$;

revoke execute on function privado.conta_liberada(uuid) from public, anon;
grant execute on function privado.conta_liberada(uuid) to authenticated;

-- Lista de valores de um `check (coluna in (...))` que só cresce. Lê os valores atuais do
-- próprio constraint (outra migração pode tê-lo ampliado) e soma os novos. Só a migração
-- usa; nenhum papel da API executa.
create or replace function privado.ampliar_check(p_tabela regclass, p_nome text, p_coluna text, p_novos text[])
returns void language plpgsql set search_path = '' as $$
declare
  atuais text[];
begin
  select array_agg(distinct m[1]) into atuais
    from pg_constraint c,
         regexp_matches(replace(pg_get_constraintdef(c.oid), '::text', ''), '([a-z][a-z0-9_]*)', 'g') as m
   where c.conrelid = p_tabela and c.conname = p_nome
     and m[1] not in ('check', 'any', 'array', 'in', 'or', 'and', 'is', 'null', 'not', p_coluna);
  execute format('alter table %s drop constraint if exists %I', p_tabela, p_nome);
  execute format('alter table %s add constraint %I check (%I in (%s))', p_tabela, p_nome, p_coluna,
    (select string_agg(quote_literal(v), ', ' order by v)
       from (select distinct v from unnest(coalesce(atuais, '{}') || p_novos) v) x));
end;
$$;
revoke execute on function privado.ampliar_check(regclass, text, text, text[]) from public, anon, authenticated;

-- Avisos novos.
select privado.ampliar_check('public.notificacoes', 'notificacoes_tipo_check', 'tipo',
  array['conta_restrita', 'alerta_administracao']);

-- RN-226: nenhuma política confia na claim do token. `denuncias` e `auditoria` ficam como
-- `eventos_limite`: RLS ligada, sem política e sem grant. Lidas só pela via 2.
drop policy if exists denuncias_select_admin on public.denuncias;
drop policy if exists auditoria_select_admin on public.auditoria;
revoke all on public.denuncias from anon, authenticated;
revoke all on public.auditoria from anon, authenticated;
