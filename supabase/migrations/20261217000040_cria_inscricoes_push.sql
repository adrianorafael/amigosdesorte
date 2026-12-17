-- Avisos no navegador (Web Push, spec 0001 seção 2.8).
--
-- Uma linha por aparelho em que a pessoa ligou os avisos: o endereço do serviço de push
-- do navegador e as duas chaves públicas da inscrição. Nada aqui é lido pela API: a
-- tabela tem RLS ligada, nenhuma política e nenhum grant para anon ou authenticated.
-- Leitura e escrita só pela via 2 (servidor, depois da sessão conferida).
--
-- O servidor guarda no máximo 10 inscrições por pessoa (as mais antigas saem) e apaga a
-- linha quando o serviço de push responde 404 ou 410. Sai junto com a conta (cascade).
--
-- Compatível com o código anterior: só acrescenta uma tabela que ele não conhece.
-- Rollback: drop table public.inscricoes_push;

create table if not exists public.inscricoes_push (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfis (id) on delete cascade,
  -- Endereço do serviço de push do navegador. Único: o aparelho pertence a quem ligou por último.
  endpoint text not null unique check (char_length(endpoint) between 12 and 1000 and endpoint like 'https://%'),
  p256dh text not null check (char_length(p256dh) between 40 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  -- Resumo curto do navegador ("Chrome no Android"), para a pessoa reconhecer o aparelho.
  user_agent text check (user_agent is null or char_length(user_agent) <= 80),
  criado_em timestamptz not null default now(),
  ultimo_uso_em timestamptz
);
create index if not exists inscricoes_push_usuario_idx on public.inscricoes_push (usuario_id, criado_em desc);

alter table public.inscricoes_push enable row level security;
revoke all on public.inscricoes_push from anon, authenticated;
