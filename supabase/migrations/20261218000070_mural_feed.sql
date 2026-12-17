-- Mural como feed (spec 0006, fatia 2). Expandir: `mural_recados` continua com o nome e com
-- tudo que o código anterior lê e grava; só ganha uma coluna que aceita nulo, um índice e um
-- check mais largo. O mural antigo segue funcionando (CT-MIG-015).
--
-- texto: a pessoa vê até 1.000 caracteres no campo (o servidor confere). Cada "@Apelido"
-- escolhido é guardado como `@[id]` (39 caracteres), e cabem 10 marcações: o banco aceita até
-- 1.400 para isso caber.
--
-- fixado_em: o post fixado por quem organiza (RF-266). Um por grupo, pelo índice único
-- parcial. Quem fixa e desafixa é só o servidor (via 2), depois de exigirOrganizador: não há
-- grant de update para authenticated.
--
-- Rollback: `drop index if exists public.mural_um_fixado_por_grupo;
-- alter table public.mural_recados drop column if exists fixado_em;` e, se nenhum texto
-- passou de 500 (`select count(*) from public.mural_recados where char_length(texto) > 500`),
-- o check de volta a `char_length(texto) between 1 and 500`.

alter table public.mural_recados drop constraint if exists mural_recados_texto_check;
alter table public.mural_recados add constraint mural_recados_texto_check check (char_length(texto) between 1 and 1400);

alter table public.mural_recados add column if not exists fixado_em timestamptz;
create unique index if not exists mural_um_fixado_por_grupo on public.mural_recados (grupo_id) where fixado_em is not null;
