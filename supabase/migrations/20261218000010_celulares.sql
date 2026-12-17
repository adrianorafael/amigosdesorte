-- Entrar pelo celular (spec 0004, seção 6). Expandir: só acrescenta.
--
-- celulares: o celular de cada conta, um por conta e um dono por número. Na conta de
-- convidado guarda também o hash bcrypt do PIN (RN-237), os erros seguidos e o bloqueio
-- de 15 minutos (RN-239). O PIN chega ao banco só como parâmetro e é transformado aqui,
-- por `extensions.crypt`, nunca no app.
--
-- grupo_celulares: a lista de números de um grupo, vista só por quem organiza (RN-233),
-- e quem entrou com cada número.
--
-- As duas tabelas têm RLS ligada, nenhuma política e nenhum grant para anon e
-- authenticated: só o servidor lê e grava (via 2), depois de conferir a sessão.
--
-- Compatível com o código anterior: as colunas novas têm padrão e o código antigo não as
-- lê. A política de perfis passa a recusar a troca de nome pela API na conta de convidado
-- (RF-239); conta comum continua igual.
--
-- Rollback: drop table
-- public.grupo_celulares, public.celulares; alter table public.grupos drop column
-- entrar_pelo_celular; alter table public.perfis drop column conta_de_convidado; recriar
-- perfis_update_dono como em 20261216000002; drop function privado.ddd_valido(text).

-- RN-228: os 67 DDDs da Anatel. A mesma lista de lib/celular.ts.
create or replace function privado.ddd_valido(p_ddd text) returns boolean
language sql immutable set search_path = '' as $$
  select p_ddd = any (array[
    '11','12','13','14','15','16','17','18','19',
    '21','22','24','27','28',
    '31','32','33','34','35','37','38',
    '41','42','43','44','45','46','47','48','49',
    '51','53','54','55',
    '61','62','63','64','65','66','67','68','69',
    '71','73','74','75','77','79',
    '81','82','83','84','85','86','87','88','89',
    '91','92','93','94','95','96','97','98','99'
  ]);
$$;
revoke execute on function privado.ddd_valido(text) from public, anon, authenticated;

create table if not exists public.celulares (
  usuario_id uuid primary key references public.perfis (id) on delete cascade,
  numero text not null unique
    check (numero ~ '^[1-9][0-9]9[0-9]{8}$' and privado.ddd_valido(left(numero, 2))),
  -- Só na conta de convidado; null na conta completa e depois de zerado (RF-235).
  pin_hash text check (pin_hash is null or pin_hash like '$2%'),
  pin_erros smallint not null default 0 check (pin_erros between 0 and 100),
  bloqueado_ate timestamptz,
  criado_em timestamptz not null default now()
);

alter table public.celulares enable row level security;
revoke all on public.celulares from anon, authenticated;

create table if not exists public.grupo_celulares (
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  numero text not null
    check (numero ~ '^[1-9][0-9]9[0-9]{8}$' and privado.ddd_valido(left(numero, 2))),
  -- Quem entrou com o número. Excluir a conta apaga a entrada da lista (RF-246).
  usuario_id uuid references public.perfis (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (grupo_id, numero)
);
create index if not exists grupo_celulares_numero_idx on public.grupo_celulares (numero);
create index if not exists grupo_celulares_usuario_idx on public.grupo_celulares (usuario_id) where usuario_id is not null;

alter table public.grupo_celulares enable row level security;
revoke all on public.grupo_celulares from anon, authenticated;

alter table public.grupos add column if not exists entrar_pelo_celular boolean not null default false;
alter table public.perfis add column if not exists conta_de_convidado boolean not null default false;

-- RF-239: a conta de convidado não muda nome nem apelido, nem pela API. A coluna
-- conta_de_convidado não tem grant de update para authenticated, então a pessoa não a desliga.
drop policy if exists perfis_update_dono on public.perfis;
create policy perfis_update_dono on public.perfis for update to authenticated
  using (id = (select auth.uid()) and not conta_de_convidado)
  with check (id = (select auth.uid()) and not conta_de_convidado);
