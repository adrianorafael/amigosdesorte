-- Juntar contas (spec 0004, RN-245 e RN-246). Expandir: só acrescenta uma função e muda o
-- corpo de um gatilho, sem mudar o que ele faz para o código anterior.
--
-- privado.juntar_contas(origem, destino): a conta de convidado (origem) passa tudo para a
-- conta com Google (destino), dentro do banco, numa transação: participações, listas de
-- desejos, pares do sorteio, mensagens anônimas e privadas, bloqueios, casais, recados,
-- avisos, crianças do Amigos Kids, aparelhos com avisos, denúncias, atendimentos, medidas,
-- auditoria, a lista de celulares dos grupos e o próprio número. O par do sorteio nunca passa
-- pelo app. Se as duas contas estão num mesmo grupo, não move nada e devolve o nome do
-- grupo (RN-246). A origem fica sem número e sem dados; o servidor apaga o usuário dela no
-- Auth logo depois.
--
-- Quem chama é só o servidor (via 2), depois de conferir a sessão do destino e o PIN da
-- origem. Sem execute para public, anon e authenticated.
--
-- desejos_antes: o desejo continua imutável para todo mundo, menos durante a junção, que
-- liga privado.juntando_contas só na própria transação (set_config local). A API não muda
-- essa configuração, e a RLS de desejos já recusa trocar o dono.
--
-- Rollback: drop function privado.juntar_contas(uuid, uuid); recriar privado.desejos_antes
-- como em 20261216000007.

create or replace function privado.desejos_antes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
  v_total integer;
begin
  -- Spec 0004, RN-245: a junção de contas troca o dono dos desejos, também em grupo encerrado.
  if tg_op = 'UPDATE' and current_setting('privado.juntando_contas', true) = 'sim'
     and new.grupo_id = old.grupo_id then
    return new;
  end if;
  select g.status into v_status from public.grupos g where g.id = new.grupo_id;
  if v_status is null or v_status = 'encerrado' then
    raise exception 'grupo_encerrado' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' then
    select count(*) into v_total from public.desejos d
     where d.grupo_id = new.grupo_id and d.usuario_id = new.usuario_id;
    if v_total >= 20 then
      raise exception 'limite_desejos' using errcode = 'P0001';
    end if;
  end if;
  if tg_op = 'UPDATE' and (new.grupo_id <> old.grupo_id or new.usuario_id <> old.usuario_id) then
    raise exception 'desejo_imutavel' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function privado.juntar_contas(p_origem uuid, p_destino uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_grupo text;
  v_numero text;
  v_organiza uuid[];
begin
  if p_origem is null or p_destino is null or p_origem = p_destino then
    raise exception 'juntar_contas_invalido' using errcode = 'P0001';
  end if;
  -- As duas linhas de perfil travadas: duas junções ao mesmo tempo esperam uma pela outra.
  perform 1 from public.perfis p where p.id in (p_origem, p_destino) order by p.id for update;
  if not exists (select 1 from public.perfis p where p.id = p_origem and p.conta_de_convidado)
     or not exists (select 1 from public.perfis p where p.id = p_destino and not p.conta_de_convidado) then
    raise exception 'juntar_contas_invalido' using errcode = 'P0001';
  end if;

  -- RN-246: as duas contas no mesmo grupo. Não move nada.
  select g.nome into v_grupo
    from public.membros a
    join public.membros b on b.grupo_id = a.grupo_id and b.usuario_id = p_destino
    join public.grupos g on g.id = a.grupo_id
   where a.usuario_id = p_origem
   order by g.criado_em
   limit 1;
  if v_grupo is not null then
    return v_grupo;
  end if;

  perform set_config('privado.juntando_contas', 'sim', true);

  -- Participações: kids_responsaveis aponta para (grupo, usuário) de membros, então a linha
  -- nova entra antes, as crianças mudam de responsável e só então a antiga sai. Sem apagar
  -- responsável, nenhuma criança some.
  insert into public.membros (grupo_id, usuario_id, papel, participa_sorteio, total_desejos, entrou_em, mural_visto_em, criado_em)
  select m.grupo_id, p_destino, 'participante', m.participa_sorteio, m.total_desejos, m.entrou_em, m.mural_visto_em, m.criado_em
    from public.membros m where m.usuario_id = p_origem;
  update public.kids_responsaveis set usuario_id = p_destino where usuario_id = p_origem;
  update public.kids_responsaveis set convidado_por = p_destino where convidado_por = p_origem;
  -- Um organizador por grupo: o papel passa depois que a linha antiga sai.
  select array_agg(m.grupo_id) into v_organiza from public.membros m
   where m.usuario_id = p_origem and m.papel = 'organizador';
  delete from public.membros where usuario_id = p_origem;
  update public.membros set papel = 'organizador'
   where usuario_id = p_destino and grupo_id = any (coalesce(v_organiza, '{}'));

  update public.desejos set usuario_id = p_destino where usuario_id = p_origem;
  update public.atribuicoes set quem_tira_id = p_destino where quem_tira_id = p_origem;
  update public.atribuicoes set quem_recebe_id = p_destino where quem_recebe_id = p_origem;
  update public.mensagens_anonimas set presenteado_id = p_destino where presenteado_id = p_origem;
  update public.mensagens_privadas set remetente_id = p_destino where remetente_id = p_origem;
  update public.mensagens_privadas set destinatario_id = p_destino where destinatario_id = p_origem;
  update public.bloqueios_mensagens set quem_bloqueou = p_destino where quem_bloqueou = p_origem;
  update public.bloqueios_mensagens set bloqueado = p_destino where bloqueado = p_origem;
  update public.exclusoes
     set usuario_a_id = least(case when usuario_a_id = p_origem then p_destino else usuario_a_id end,
                              case when usuario_b_id = p_origem then p_destino else usuario_b_id end),
         usuario_b_id = greatest(case when usuario_a_id = p_origem then p_destino else usuario_a_id end,
                                 case when usuario_b_id = p_origem then p_destino else usuario_b_id end)
   where p_origem in (usuario_a_id, usuario_b_id);
  update public.mural_recados set autor_id = p_destino where autor_id = p_origem;
  update public.notificacoes set usuario_id = p_destino where usuario_id = p_origem;
  update public.inscricoes_push set usuario_id = p_destino where usuario_id = p_origem;
  -- Bloqueio de volta a um grupo: o destino herda; se já tinha, a linha da origem sai.
  update public.grupo_bloqueios o set usuario_id = p_destino
   where o.usuario_id = p_origem
     and not exists (select 1 from public.grupo_bloqueios d where d.grupo_id = o.grupo_id and d.usuario_id = p_destino);
  delete from public.grupo_bloqueios where usuario_id = p_origem;
  update public.convites set criado_por = p_destino where criado_por = p_origem;
  update public.sorteios set feito_por = p_destino where feito_por = p_origem;
  update public.kids_rodas set organizador_id = p_destino where organizador_id = p_origem;
  -- Em grupo encerrado a ficha da criança não muda (kids_criancas_antes); lá o campo fica
  -- vazio quando a origem sai, como em qualquer exclusão de conta.
  update public.kids_criancas c set cadastrada_por = p_destino
   where c.cadastrada_por = p_origem
     and exists (select 1 from public.grupos g where g.id = c.grupo_id and g.status <> 'encerrado');
  update public.denuncias set denunciante_id = p_destino where denunciante_id = p_origem;
  update public.denuncias set denunciado_id = p_destino where denunciado_id = p_origem;
  update public.atendimentos set usuario_id = p_destino where usuario_id = p_origem;
  update public.sancoes set usuario_id = p_destino where usuario_id = p_origem;
  update public.auditoria set usuario_id = p_destino where usuario_id = p_origem;
  update public.grupo_celulares set usuario_id = p_destino where usuario_id = p_origem;

  -- O número da origem passa a ser do destino, sem PIN (conta completa entra pelo Google).
  delete from public.celulares where usuario_id = p_origem returning numero into v_numero;
  if v_numero is not null then
    insert into public.celulares (usuario_id, numero, pin_hash, pin_erros, bloqueado_ate)
    values (p_destino, v_numero, null, 0, null)
    on conflict (usuario_id) do update set numero = excluded.numero, pin_hash = null, pin_erros = 0, bloqueado_ate = null;
  end if;

  perform set_config('privado.juntando_contas', '', true);
  return null;
end;
$$;

revoke all on function privado.juntar_contas(uuid, uuid) from public, anon, authenticated;
