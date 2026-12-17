-- Corrige privado.eventos_do_grupo() (migração 20261218000150): `campos := campos || 'nome'`
-- fazia o Postgres ler 'nome' como literal de array ("malformed array literal") e toda edição
-- de grupo (nome, descrição, capa, limite, data, valor, local, regras, entrar pelo celular)
-- falhava. Agora cada campo entra com array_append. Só troca o corpo da função; o gatilho é o mesmo.
-- Rollback: reaplicar o corpo da função como está em 20261218000150 (volta o erro).

create or replace function privado.eventos_do_grupo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  t text := tg_table_name;
  org uuid;
  a uuid;
  campos text[] := '{}';
  refeito boolean;
begin
  if current_setting('privado.juntando_contas', true) = 'sim' then return null; end if;

  if t = 'grupos' then
    if tg_op = 'UPDATE' then
      org := privado.organizador_do_grupo(new.id);
      if new.nome is distinct from old.nome then campos := array_append(campos, 'nome'); end if;
      if new.descricao is distinct from old.descricao then campos := array_append(campos, 'descricao'); end if;
      if new.capa_tipo is distinct from old.capa_tipo or new.capa_arte is distinct from old.capa_arte
         or new.capa_caminho is distinct from old.capa_caminho then campos := array_append(campos, 'capa'); end if;
      if new.limite is distinct from old.limite then campos := array_append(campos, 'limite'); end if;
      if new.data_troca is distinct from old.data_troca then campos := array_append(campos, 'data_troca'); end if;
      if new.valor_centavos is distinct from old.valor_centavos then campos := array_append(campos, 'valor'); end if;
      if new.local_troca is distinct from old.local_troca then campos := array_append(campos, 'local'); end if;
      if new.organizador_participa is distinct from old.organizador_participa then campos := array_append(campos, 'organizador_participa'); end if;
      if new.evitar_par_anterior is distinct from old.evitar_par_anterior then campos := array_append(campos, 'evitar_par_anterior'); end if;
      if new.entrar_pelo_celular is distinct from old.entrar_pelo_celular then campos := array_append(campos, 'entrar_pelo_celular'); end if;
      if cardinality(campos) > 0 then
        perform privado.registrar_evento_do_grupo(new.id, 'grupo.editado', privado.ator_do_evento(org), null,
          jsonb_build_object('campos', to_jsonb(campos)));
      end if;
      if new.status = 'encerrado' and old.status <> 'encerrado' then
        perform privado.registrar_evento_do_grupo(new.id, 'grupo.encerrado', privado.ator_do_evento(null), null, '{}'::jsonb);
      end if;
    end if;
    return null;
  end if;

  if t = 'membros' then
    if tg_op = 'INSERT' then
      if new.papel = 'organizador' then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'grupo.criado', privado.ator_do_evento(new.usuario_id), new.usuario_id, '{}'::jsonb);
      else
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'membro.entrou', privado.ator_do_evento(new.usuario_id), new.usuario_id, '{}'::jsonb);
      end if;
    elsif tg_op = 'UPDATE' then
      if new.papel = 'organizador' and old.papel <> 'organizador' then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'organizacao.transferida', privado.ator_do_evento(null), new.usuario_id, '{}'::jsonb);
      end if;
    else
      a := privado.ator_do_evento(old.usuario_id);
      if a <> old.usuario_id then
        perform privado.registrar_evento_do_grupo(old.grupo_id, 'membro.removido', a, old.usuario_id, '{}'::jsonb);
      else
        perform privado.registrar_evento_do_grupo(old.grupo_id, 'membro.saiu', old.usuario_id, old.usuario_id, '{}'::jsonb);
      end if;
    end if;
    return null;
  end if;

  if t = 'grupo_bloqueios' and tg_op = 'INSERT' then
    -- Quem é tirado pela organização não volta: a saída registrada nesta transação vira remoção.
    update public.eventos_dos_grupos e
       set tipo = 'membro.removido', ator_id = coalesce(privado.ator_do_evento(null), privado.organizador_do_grupo(new.grupo_id))
     where e.grupo_id = new.grupo_id and e.alvo_id = new.usuario_id and e.tipo = 'membro.saiu' and e.criado_em = now();
    return null;
  end if;

  if t = 'convites' and tg_op = 'INSERT' then
    perform privado.registrar_evento_do_grupo(new.grupo_id, 'convite.gerado',
      privado.ator_do_evento(coalesce(new.criado_por, privado.organizador_do_grupo(new.grupo_id))), null, '{}'::jsonb);
    return null;
  end if;

  if t = 'exclusoes' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'casal.marcado', privado.ator_do_evento(privado.organizador_do_grupo(new.grupo_id)), null, '{}'::jsonb);
    else
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'casal.desmarcado', privado.ator_do_evento(privado.organizador_do_grupo(old.grupo_id)), null, '{}'::jsonb);
    end if;
    return null;
  end if;

  if t = 'sorteios' or t = 'kids_sorteios' then
    if tg_op = 'INSERT' then
      -- Refeito: o anterior foi cancelado como 'refeito' nesta mesma transação.
      if t = 'sorteios' then
        refeito := exists (select 1 from public.sorteios s where s.grupo_id = new.grupo_id
                            and s.motivo_cancelamento = 'refeito' and s.cancelado_em = now());
      else
        refeito := exists (select 1 from public.kids_sorteios s where s.grupo_id = new.grupo_id
                            and s.motivo_cancelamento = 'refeito' and s.cancelado_em = now());
      end if;
      perform privado.registrar_evento_do_grupo(new.grupo_id,
        case when t = 'sorteios' then 'sorteio.' else 'kids.sorteio_' end || case when refeito then 'refeito' else 'feito' end,
        privado.ator_do_evento(new.feito_por), null, jsonb_build_object('numero', new.numero));
    elsif tg_op = 'UPDATE' and new.status = 'cancelado' and old.status <> 'cancelado' and new.motivo_cancelamento is distinct from 'refeito' then
      perform privado.registrar_evento_do_grupo(new.grupo_id,
        case when t = 'sorteios' then 'sorteio.' else 'kids.sorteio_' end ||
        case when new.motivo_cancelamento = 'desfeito' then 'desfeito' else 'cancelado' end,
        privado.ator_do_evento(case when new.motivo_cancelamento = 'desfeito' then privado.organizador_do_grupo(new.grupo_id) end),
        null, jsonb_build_object('numero', new.numero, 'motivo', new.motivo_cancelamento));
    end if;
    return null;
  end if;

  if t = 'mural_recados' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'mural.post', privado.ator_do_evento(new.autor_id), null, jsonb_build_object('post', new.id));
    elsif tg_op = 'UPDATE' then
      if new.fixado_em is not null and old.fixado_em is null then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'mural.fixado', privado.ator_do_evento(privado.organizador_do_grupo(new.grupo_id)), new.autor_id, jsonb_build_object('post', new.id));
      elsif new.fixado_em is null and old.fixado_em is not null then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'mural.desafixado', privado.ator_do_evento(privado.organizador_do_grupo(new.grupo_id)), new.autor_id, jsonb_build_object('post', new.id));
      end if;
    else
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'mural.post_apagado', privado.ator_do_evento(null), old.autor_id, jsonb_build_object('post', old.id));
    end if;
    return null;
  end if;

  if t = 'mural_comentarios' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'mural.comentario', privado.ator_do_evento(new.autor_id), null, jsonb_build_object('post', new.recado_id));
    elsif exists (select 1 from public.mural_recados r where r.id = old.recado_id) then
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'mural.comentario_apagado', privado.ator_do_evento(null), old.autor_id, jsonb_build_object('post', old.recado_id));
    end if;
    return null;
  end if;

  if t = 'mural_curtidas' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'mural.curtida', privado.ator_do_evento(new.usuario_id), null, jsonb_build_object('post', new.recado_id));
    elsif exists (select 1 from public.mural_recados r where r.id = old.recado_id) then
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'mural.curtida_desfeita', privado.ator_do_evento(old.usuario_id), null, jsonb_build_object('post', old.recado_id));
    end if;
    return null;
  end if;

  if t = 'denuncias' and tg_op = 'INSERT' then
    -- Nunca quem denunciou: em desejo e em mensagem anônima, isso entregaria o par.
    perform privado.registrar_evento_do_grupo(new.grupo_id, 'denuncia.recebida', null, null, jsonb_build_object('tipo', new.tipo));
    return null;
  end if;

  if t = 'kids_rodas' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.ligado', privado.ator_do_evento(privado.organizador_do_grupo(new.grupo_id)), null, '{}'::jsonb);
    elsif tg_op = 'UPDATE' then
      if new.irmaos_podem_se_tirar is distinct from old.irmaos_podem_se_tirar then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.irmaos', privado.ator_do_evento(privado.organizador_do_grupo(new.grupo_id)), null,
          jsonb_build_object('ligado', new.irmaos_podem_se_tirar));
      end if;
    else
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'kids.desligado', privado.ator_do_evento(privado.organizador_do_grupo(old.grupo_id)), null, '{}'::jsonb);
    end if;
    return null;
  end if;

  -- Crianças: só o id, nunca nome nem idade (spec 0003, premissa (a) da 0002).
  if t = 'kids_criancas' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.crianca_cadastrada', privado.ator_do_evento(new.cadastrada_por), null, jsonb_build_object('crianca', new.id));
    elsif tg_op = 'UPDATE' then
      if new.nome is distinct from old.nome or new.idade_valor is distinct from old.idade_valor
         or new.idade_unidade is distinct from old.idade_unidade or new.avatar is distinct from old.avatar then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.crianca_editada', privado.ator_do_evento(null), null, jsonb_build_object('crianca', new.id));
      end if;
    elsif exists (select 1 from public.kids_rodas k where k.grupo_id = old.grupo_id) then
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'kids.crianca_removida', privado.ator_do_evento(null), null, jsonb_build_object('crianca', old.id));
    end if;
    return null;
  end if;

  if t = 'kids_responsaveis' then
    if tg_op = 'INSERT' then
      if new.convidado_por is not null then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.responsavel_convidado', privado.ator_do_evento(new.convidado_por), new.usuario_id,
          jsonb_build_object('crianca', new.crianca_id));
      end if;
    elsif tg_op = 'UPDATE' then
      if new.aceito_em is not null and old.aceito_em is null then
        perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.responsavel_aceitou', privado.ator_do_evento(new.usuario_id), new.usuario_id,
          jsonb_build_object('crianca', new.crianca_id));
      end if;
    elsif exists (select 1 from public.kids_criancas c where c.id = old.crianca_id) then
      perform privado.registrar_evento_do_grupo(old.grupo_id,
        case when old.aceito_em is null then 'kids.convite_desfeito' else 'kids.responsavel_saiu' end,
        privado.ator_do_evento(old.usuario_id), old.usuario_id, jsonb_build_object('crianca', old.crianca_id));
    end if;
    return null;
  end if;

  if t = 'kids_exclusoes' then
    if tg_op = 'INSERT' then
      perform privado.registrar_evento_do_grupo(new.grupo_id, 'kids.par_marcado', privado.ator_do_evento(privado.organizador_do_grupo(new.grupo_id)), null, '{}'::jsonb);
    elsif exists (select 1 from public.kids_criancas c where c.id = old.crianca_a_id)
      and exists (select 1 from public.kids_criancas c where c.id = old.crianca_b_id) then
      perform privado.registrar_evento_do_grupo(old.grupo_id, 'kids.par_desmarcado', privado.ator_do_evento(privado.organizador_do_grupo(old.grupo_id)), null, '{}'::jsonb);
    end if;
    return null;
  end if;

  return null;
end;
$$;
