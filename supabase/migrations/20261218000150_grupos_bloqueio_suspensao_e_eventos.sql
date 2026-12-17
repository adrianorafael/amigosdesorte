-- Administração > Grupos (pedido do dono de 17/12/2026, spec 0003, seção 16): bloquear e
-- suspender grupo, e a auditoria de tudo o que acontece dentro de cada grupo.
--
-- Bloqueado (`grupos.bloqueado_em`): ninguém lê nem grava nada do grupo pela API. O grupo
-- continua em Meus grupos (o servidor lê pela via 2), com o selo e a página de aviso.
-- Suspenso (`grupos.suspenso_em`): todos leem, ninguém grava. Ficam livres só o que é
-- leitura: marcar o mural como visto (`membros.mural_visto_em`) e abrir a própria porta
-- (`atribuicoes.revelado_em`).
--
-- Duas barreiras no banco, além da guarda das ações (`exigirMembro(id, { escrita: true })`):
--   1. políticas restritivas, que só somam uma condição às políticas que já existem (via 1);
--   2. um gatilho que recusa `insert` nas tabelas do grupo, mesmo pela via 2 (como a RN-215
--      pede). Apagar e mudar pela via 2 ficam com a guarda das ações, para não travar a
--      exclusão de conta, o banimento e a tarefa diária, que apagam em cascata.
--
-- Auditoria do grupo: `eventos_dos_grupos`, sem escrita pela API, gravada por gatilhos (e pelas
-- ações da administração). Sem par de sorteio, sem texto de post, comentário ou mensagem,
-- sem nada das mensagens anônimas e privadas, sem quem denunciou, sem nome de criança.
-- RLS ligada, sem política e sem grant (RN-226): só o servidor lê, depois de exigirAdmin().
-- Sem chave estrangeira de propósito: o evento gravado durante uma cascata (conta ou grupo
-- apagados) não pode travar a exclusão. Os eventos de um grupo saem quando ele é apagado.
--
-- Expandir: colunas novas nulas, funções, políticas restritivas e gatilhos novos. O código
-- anterior nunca preenche as duas colunas, então nada muda para ele.
--
-- Rollback (depois de voltar o código): drop trigger zz_grupo_parado em cada tabela da lista
-- abaixo e drop trigger eventos_do_grupo em cada tabela da segunda lista; drop trigger
-- grupos_apagar_eventos on public.grupos; drop policy <tabela>_grupo_liberado e
-- <tabela>_grupo_editavel_{ins,upd,del} em cada tabela; drop policy capas_grupo_liberado,
-- capas_grupo_editavel_ins, capas_grupo_editavel_upd, capas_grupo_editavel_del on
-- storage.objects; drop table public.eventos_dos_grupos; drop function
-- privado.grupo_liberado(uuid), privado.grupo_editavel(uuid), privado.recusar_grupo_parado(),
-- privado.ator_do_evento(uuid), privado.organizador_do_grupo(uuid),
-- privado.registrar_evento_do_grupo(uuid, text, uuid, uuid, jsonb),
-- privado.eventos_do_grupo(), privado.apagar_eventos_do_grupo(); delete from
-- public.notificacoes where tipo in ('grupo_bloqueado', 'grupo_desbloqueado',
-- 'grupo_suspenso', 'grupo_reativado') e recriar o check sem eles; alter table public.grupos
-- drop column bloqueado_em, drop column suspenso_em.

alter table public.grupos add column if not exists bloqueado_em timestamptz;
alter table public.grupos add column if not exists suspenso_em timestamptz;
create index if not exists grupos_criado_idx on public.grupos (criado_em desc, id desc);

-- O grupo não está bloqueado (grupo que não existe também responde verdadeiro: as políticas
-- de sempre já recusam).
create or replace function privado.grupo_liberado(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.grupos g where g.id = p_grupo and g.bloqueado_em is not null);
$$;

-- O grupo não está bloqueado nem suspenso.
create or replace function privado.grupo_editavel(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.grupos g
     where g.id = p_grupo and (g.bloqueado_em is not null or g.suspenso_em is not null)
  );
$$;
revoke execute on function privado.grupo_liberado(uuid) from public, anon;
revoke execute on function privado.grupo_editavel(uuid) from public, anon;
grant execute on function privado.grupo_liberado(uuid) to authenticated;
grant execute on function privado.grupo_editavel(uuid) to authenticated;

-- Barreira 1: políticas restritivas nas tabelas do grupo que a API alcança.
do $$
declare
  t text;
  so_leitura constant text[] := array['membros', 'atribuicoes'];
begin
  foreach t in array array[
    'membros', 'convites', 'grupo_bloqueios', 'exclusoes', 'sorteios', 'atribuicoes', 'desejos',
    'mural_recados', 'mural_comentarios', 'mural_curtidas', 'mensagens_anonimas', 'mensagens_privadas',
    'kids_rodas', 'kids_criancas', 'kids_responsaveis', 'kids_exclusoes', 'kids_sorteios',
    'kids_atribuicoes', 'kids_desejos'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_grupo_liberado', t);
    execute format('create policy %I on public.%I as restrictive for all to authenticated '
                   'using (privado.grupo_liberado(grupo_id)) with check (privado.grupo_liberado(grupo_id))',
                   t || '_grupo_liberado', t);
    if t = any (so_leitura) then continue; end if;
    execute format('drop policy if exists %I on public.%I', t || '_grupo_editavel_ins', t);
    execute format('create policy %I on public.%I as restrictive for insert to authenticated '
                   'with check (privado.grupo_editavel(grupo_id))', t || '_grupo_editavel_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_grupo_editavel_upd', t);
    execute format('create policy %I on public.%I as restrictive for update to authenticated '
                   'using (privado.grupo_editavel(grupo_id)) with check (privado.grupo_editavel(grupo_id))',
                   t || '_grupo_editavel_upd', t);
    execute format('drop policy if exists %I on public.%I', t || '_grupo_editavel_del', t);
    execute format('create policy %I on public.%I as restrictive for delete to authenticated '
                   'using (privado.grupo_editavel(grupo_id))', t || '_grupo_editavel_del', t);
  end loop;
end;
$$;

drop policy if exists grupos_grupo_liberado on public.grupos;
create policy grupos_grupo_liberado on public.grupos as restrictive for all to authenticated
  using (privado.grupo_liberado(id)) with check (privado.grupo_liberado(id));

-- A capa no Storage: as outras pastas e buckets não mudam.
drop policy if exists capas_grupo_liberado on storage.objects;
create policy capas_grupo_liberado on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'capas' or privado.grupo_liberado(privado.pasta_uuid(name)));
drop policy if exists capas_grupo_editavel_ins on storage.objects;
create policy capas_grupo_editavel_ins on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'capas' or privado.grupo_editavel(privado.pasta_uuid(name)));
drop policy if exists capas_grupo_editavel_upd on storage.objects;
create policy capas_grupo_editavel_upd on storage.objects as restrictive for update to authenticated
  using (bucket_id <> 'capas' or privado.grupo_editavel(privado.pasta_uuid(name)))
  with check (bucket_id <> 'capas' or privado.grupo_editavel(privado.pasta_uuid(name)));
drop policy if exists capas_grupo_editavel_del on storage.objects;
create policy capas_grupo_editavel_del on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'capas' or privado.grupo_editavel(privado.pasta_uuid(name)));

-- Barreira 2: nada novo entra num grupo bloqueado ou suspenso, nem pela via 2. A junção de
-- contas (spec 0004, RN-245) só move linhas que já existiam e passa.
create or replace function privado.recusar_grupo_parado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  b timestamptz;
  s timestamptz;
begin
  if current_setting('privado.juntando_contas', true) = 'sim' then return new; end if;
  select g.bloqueado_em, g.suspenso_em into b, s from public.grupos g where g.id = new.grupo_id;
  if b is not null then raise exception 'grupo_bloqueado' using errcode = 'P0001'; end if;
  if s is not null then raise exception 'grupo_suspenso' using errcode = 'P0001'; end if;
  return new;
end;
$$;
revoke execute on function privado.recusar_grupo_parado() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'membros', 'convites', 'exclusoes', 'sorteios', 'atribuicoes', 'desejos', 'mural_recados',
    'mural_comentarios', 'mural_curtidas', 'mural_mencoes', 'mensagens_anonimas', 'mensagens_privadas',
    'kids_rodas', 'kids_criancas', 'kids_responsaveis', 'kids_exclusoes', 'kids_sorteios',
    'kids_atribuicoes', 'kids_desejos', 'grupo_celulares'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    -- "zz": roda depois dos gatilhos que copiam o grupo_id do post (comentários e curtidas).
    execute format('drop trigger if exists zz_grupo_parado on public.%I', t);
    execute format('create trigger zz_grupo_parado before insert on public.%I '
                   'for each row execute function privado.recusar_grupo_parado()', t);
  end loop;
end;
$$;

-- Auditoria do grupo.
create table if not exists public.eventos_dos_grupos (
  id bigint generated always as identity primary key,
  grupo_id uuid not null,
  tipo text not null check (tipo ~ '^[a-z]+(_[a-z]+)*\.[a-z]+(_[a-z]+)*$' and char_length(tipo) <= 60),
  -- Quem fez (nulo quando não se sabe, quando foi a tarefa diária ou numa denúncia).
  ator_id uuid,
  -- Em quem (quem entrou, saiu, foi removido ou passou a organizar).
  alvo_id uuid,
  detalhes jsonb not null default '{}'::jsonb check (jsonb_typeof(detalhes) = 'object'),
  criado_em timestamptz not null default now()
);
create index if not exists eventos_dos_grupos_grupo_idx on public.eventos_dos_grupos (grupo_id, id desc);
create index if not exists eventos_dos_grupos_tipo_idx on public.eventos_dos_grupos (grupo_id, tipo, id desc);
create index if not exists eventos_dos_grupos_ator_idx on public.eventos_dos_grupos (grupo_id, ator_id, id desc);
create index if not exists eventos_dos_grupos_criado_idx on public.eventos_dos_grupos (criado_em);
alter table public.eventos_dos_grupos enable row level security;
revoke all on public.eventos_dos_grupos from anon, authenticated;

-- Quem faz: o servidor marca `app.ator` na transação (lib/auditoria-do-grupo.ts); pela via 1,
-- o dono do token; senão, o padrão que o gatilho conhece (autor da linha, quem organiza).
create or replace function privado.ator_do_evento(p_padrao uuid) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  marcado text := nullif(current_setting('app.ator', true), '');
begin
  if marcado is not null and marcado ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return marcado::uuid;
  end if;
  return coalesce((select auth.uid()), p_padrao);
end;
$$;
revoke execute on function privado.ator_do_evento(uuid) from public, anon, authenticated;

create or replace function privado.organizador_do_grupo(p_grupo uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.usuario_id from public.membros m where m.grupo_id = p_grupo and m.papel = 'organizador' limit 1;
$$;
revoke execute on function privado.organizador_do_grupo(uuid) from public, anon, authenticated;

create or replace function privado.registrar_evento_do_grupo(
  p_grupo uuid, p_tipo text, p_ator uuid, p_alvo uuid, p_detalhes jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_grupo is null or current_setting('privado.juntando_contas', true) = 'sim' then return; end if;
  -- Grupo apagado (a cascata ainda está apagando as linhas dele): nada a registrar.
  if not exists (select 1 from public.grupos g where g.id = p_grupo) then return; end if;
  insert into public.eventos_dos_grupos (grupo_id, tipo, ator_id, alvo_id, detalhes)
  values (p_grupo, p_tipo, p_ator, p_alvo, coalesce(p_detalhes, '{}'::jsonb));
end;
$$;
revoke execute on function privado.registrar_evento_do_grupo(uuid, text, uuid, uuid, jsonb) from public, anon, authenticated;

-- Um gatilho para todas as tabelas. Nunca toca em atribuicoes, kids_atribuicoes,
-- mensagens_anonimas, mensagens_privadas nem desejos (par, conversa e lista ficam de fora).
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
      if new.nome is distinct from old.nome then campos := campos || 'nome'; end if;
      if new.descricao is distinct from old.descricao then campos := campos || 'descricao'; end if;
      if new.capa_tipo is distinct from old.capa_tipo or new.capa_arte is distinct from old.capa_arte
         or new.capa_caminho is distinct from old.capa_caminho then campos := campos || 'capa'; end if;
      if new.limite is distinct from old.limite then campos := campos || 'limite'; end if;
      if new.data_troca is distinct from old.data_troca then campos := campos || 'data_troca'; end if;
      if new.valor_centavos is distinct from old.valor_centavos then campos := campos || 'valor'; end if;
      if new.local_troca is distinct from old.local_troca then campos := campos || 'local'; end if;
      if new.organizador_participa is distinct from old.organizador_participa then campos := campos || 'organizador_participa'; end if;
      if new.evitar_par_anterior is distinct from old.evitar_par_anterior then campos := campos || 'evitar_par_anterior'; end if;
      if new.entrar_pelo_celular is distinct from old.entrar_pelo_celular then campos := campos || 'entrar_pelo_celular'; end if;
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
revoke execute on function privado.eventos_do_grupo() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'grupos', 'membros', 'grupo_bloqueios', 'convites', 'exclusoes', 'sorteios', 'mural_recados',
    'mural_comentarios', 'mural_curtidas', 'denuncias', 'kids_rodas', 'kids_criancas',
    'kids_responsaveis', 'kids_exclusoes', 'kids_sorteios'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists eventos_do_grupo on public.%I', t);
    execute format('create trigger eventos_do_grupo after insert or update or delete on public.%I '
                   'for each row execute function privado.eventos_do_grupo()', t);
  end loop;
end;
$$;

-- Os eventos saem com o grupo.
create or replace function privado.apagar_eventos_do_grupo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.eventos_dos_grupos where grupo_id = old.id;
  return null;
end;
$$;
revoke execute on function privado.apagar_eventos_do_grupo() from public, anon, authenticated;
drop trigger if exists grupos_apagar_eventos on public.grupos;
create trigger grupos_apagar_eventos after delete on public.grupos
  for each row execute function privado.apagar_eventos_do_grupo();

-- Avisos novos (sempre ligados): bloquear, desbloquear, suspender e reativar o grupo.
select privado.ampliar_check('public.notificacoes', 'notificacoes_tipo_check', 'tipo',
  array['grupo_bloqueado', 'grupo_desbloqueado', 'grupo_suspenso', 'grupo_reativado']);
