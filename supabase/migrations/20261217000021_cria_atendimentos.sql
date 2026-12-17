-- Fale conosco e Atendimentos (spec 0003, fatia 1b) e o botão de denunciar ao lado de
-- tudo que pode ser denunciado.
--
-- Por que uma tabela nova e não `denuncias`: denúncia aponta para um alvo (grupo, recado,
-- mensagem) e tem medidas próprias; atendimento é um pedido livre de quem usa o site
-- (conta, LGPD, sugestão), com protocolo, prazo e resposta para a própria pessoa. A tela
-- Atendimentos da administração junta as duas.
--
-- Compatível com o código anterior: só acrescenta tabela, colunas e valores de `check`.
-- Rollback: drop table public.atendimentos; alter table public.denuncias drop column
-- alvo_id, drop column denunciado_id (os valores novos de `check` podem ficar).

create table public.atendimentos (
  -- O id é o número do protocolo mostrado à pessoa.
  id bigint generated always as identity (start with 1000) primary key,
  assunto text not null check (assunto in ('conta', 'lgpd', 'denuncia', 'outro')),
  pedido_lgpd text check (pedido_lgpd is null or pedido_lgpd in (
    'acesso', 'correcao', 'exclusao', 'portabilidade', 'revogar_consentimento'
  )),
  -- Nulo depois do prazo de retenção do texto (seção 7 da spec 0003).
  texto text check (texto is null or char_length(texto) between 10 and 2000),
  usuario_id uuid references public.perfis (id) on delete set null,
  -- Só para quem escreveu sem entrar, e só nos assuntos conta e LGPD.
  email_contato text check (email_contato is null or char_length(email_contato) between 6 and 254),
  grupo_id uuid references public.grupos (id) on delete set null,
  status text not null default 'aberto' check (status in ('aberto', 'respondido', 'arquivado')),
  prazo_em timestamptz,
  resposta text check (resposta is null or char_length(resposta) between 2 and 2000),
  respondido_por uuid references public.perfis (id) on delete set null,
  respondido_em timestamptz,
  criado_em timestamptz not null default now(),
  constraint atendimentos_pedido_lgpd check ((assunto = 'lgpd') = (pedido_lgpd is not null)),
  constraint atendimentos_email_so_sem_login check (
    email_contato is null or (usuario_id is null and assunto in ('conta', 'lgpd'))
  )
);
create index atendimentos_usuario_idx on public.atendimentos (usuario_id, criado_em desc);
create index atendimentos_status_idx on public.atendimentos (status, assunto, criado_em);
create index atendimentos_grupo_idx on public.atendimentos (grupo_id);
create index atendimentos_respondido_por_idx on public.atendimentos (respondido_por);

-- A pessoa lê só os próprios atendimentos, sem o e-mail e sem quem respondeu. Escrita só
-- pela via 2, depois da sessão conferida.
alter table public.atendimentos enable row level security;
revoke all on public.atendimentos from anon, authenticated;
grant select (id, assunto, pedido_lgpd, texto, usuario_id, status, prazo_em, resposta, respondido_em, criado_em)
  on public.atendimentos to authenticated;
drop policy if exists atendimentos_select_dono on public.atendimentos;
create policy atendimentos_select_dono on public.atendimentos for select to authenticated
  using (usuario_id = (select auth.uid()));

-- Denúncias: alvo exato (para apagar o conteúdo na fatia 3) e quem é denunciado, quando
-- isso não entrega par nem autor anônimo. Denúncia de desejo não guarda quem denunciou:
-- só quem tirou a pessoa vê a lista dela, então guardar as duas pontas guardaria o par.
alter table public.denuncias add column if not exists alvo_id bigint;
alter table public.denuncias add column if not exists denunciado_id uuid references public.perfis (id) on delete set null;
create index if not exists denuncias_denunciado_idx on public.denuncias (denunciado_id);
select privado.ampliar_check('public.denuncias', 'denuncias_tipo_check', 'tipo', array['desejo', 'apelido', 'capa']);
alter table public.denuncias drop constraint if exists denuncias_sem_autor_anonimo;
alter table public.denuncias add constraint denuncias_sem_autor_anonimo
  check (tipo not in ('mensagem_anonima', 'desejo') or denunciado_id is null);
alter table public.denuncias drop constraint if exists denuncias_desejo_sem_denunciante;
alter table public.denuncias add constraint denuncias_desejo_sem_denunciante
  check (tipo <> 'desejo' or denunciante_id is null);

select privado.ampliar_check('public.notificacoes', 'notificacoes_tipo_check', 'tipo', array['atendimento_respondido']);
