-- Administração, pedido do dono de 17/12/2026 (spec 0003, seção 15): a conta suspensa
-- entra e vê, mas não muda nada. A guarda principal fica nas ações do servidor
-- (recusaDeEscrita); esta migração fecha também o que a pessoa conseguiria gravar direto
-- pela API com o próprio token.
--
-- Na interface, "Suspender" grava `sancoes.tipo = 'restricao'` e "Bloquear" grava
-- `sancoes.tipo = 'suspensao'` (a tabela de nomes está na seção 15 da spec). Os valores do
-- banco não mudam.
--
-- Expandir: uma função nova e políticas restritivas novas, que só somam uma condição às
-- políticas que já existem. O código anterior grava pela via 2 (fora da RLS) e não é
-- afetado. O que continua livre para a conta suspensa: marcar aviso como lido, ver o mural
-- (mural_visto_em), abrir a própria porta (revelado_em) e escolher os avisos.
--
-- Rollback: drop policy desejos_insert_conta_liberada, desejos_update_conta_liberada,
-- desejos_delete_conta_liberada on public.desejos; drop policy perfis_update_conta_liberada
-- on public.perfis; drop policy mural_delete_conta_liberada on public.mural_recados; drop
-- policy mural_comentarios_delete_conta_liberada on public.mural_comentarios; drop function
-- privado.conta_pode_escrever(uuid).

-- Nenhuma medida que impeça escrever: suspensão (restricao), bloqueio (suspensao) ou banimento.
create or replace function privado.conta_pode_escrever(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.sancoes s
     where s.usuario_id = p_usuario and s.tipo in ('restricao', 'suspensao', 'banimento')
       and s.desfeita_em is null and s.inicio <= now() and (s.ate is null or s.ate > now())
  );
$$;
revoke execute on function privado.conta_pode_escrever(uuid) from public, anon;
grant execute on function privado.conta_pode_escrever(uuid) to authenticated;

drop policy if exists desejos_insert_conta_liberada on public.desejos;
create policy desejos_insert_conta_liberada on public.desejos as restrictive for insert to authenticated
  with check (privado.conta_pode_escrever((select auth.uid())));

drop policy if exists desejos_update_conta_liberada on public.desejos;
create policy desejos_update_conta_liberada on public.desejos as restrictive for update to authenticated
  using (privado.conta_pode_escrever((select auth.uid())))
  with check (privado.conta_pode_escrever((select auth.uid())));

drop policy if exists desejos_delete_conta_liberada on public.desejos;
create policy desejos_delete_conta_liberada on public.desejos as restrictive for delete to authenticated
  using (privado.conta_pode_escrever((select auth.uid())));

drop policy if exists perfis_update_conta_liberada on public.perfis;
create policy perfis_update_conta_liberada on public.perfis as restrictive for update to authenticated
  using (privado.conta_pode_escrever((select auth.uid())))
  with check (privado.conta_pode_escrever((select auth.uid())));

drop policy if exists mural_delete_conta_liberada on public.mural_recados;
create policy mural_delete_conta_liberada on public.mural_recados as restrictive for delete to authenticated
  using (privado.conta_pode_escrever((select auth.uid())));

drop policy if exists mural_comentarios_delete_conta_liberada on public.mural_comentarios;
create policy mural_comentarios_delete_conta_liberada on public.mural_comentarios as restrictive for delete to authenticated
  using (privado.conta_pode_escrever((select auth.uid())));

-- "Sempre é importante ter aviso de bloqueio ou suspensão" (pedido do dono): avisos novos para
-- bloquear, desbloquear e reativar. Suspender continua usando `conta_restrita`.
-- Rollback (depois de voltar o código): delete from public.notificacoes where tipo in
-- ('conta_bloqueada', 'conta_desbloqueada', 'conta_reativada'); e recriar o check sem eles.
select privado.ampliar_check('public.notificacoes', 'notificacoes_tipo_check', 'tipo',
  array['conta_bloqueada', 'conta_desbloqueada', 'conta_reativada']);
