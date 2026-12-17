-- Privilégios padrão fechados no schema public.
-- O Supabase concede, por padrão, todos os privilégios a anon e authenticated em toda
-- tabela, sequência e função nova criada em public. Com isso, uma tabela nova sem
-- `enable row level security` ficaria aberta pela API. A partir daqui, objeto novo nasce
-- sem acesso para anon e authenticated, e cada migração concede só o que precisa (regra 6
-- do AGENTS.md). Objetos que já existem não mudam: os grants deles ficam como estão.
-- As funções também perdem o EXECUTE padrão de PUBLIC, senão anon e authenticated o
-- herdariam por PUBLIC. Esse padrão do Postgres é global, e um `in schema` não consegue
-- retirá-lo; por isso a última linha vale para funções novas do papel postgres em
-- qualquer schema (inclusive `privado`). As migrações já fazem `revoke` e `grant execute`
-- explícitos em cada função, então nada muda na prática: função nova continua precisando
-- do seu `grant execute ... to authenticated` quando uma política a chama.
--
-- Só vale para objetos criados pelo papel postgres (o que roda as migrações). Os padrões
-- de supabase_admin não são alterados: o papel postgres não é membro de supabase_admin e
-- o Postgres recusa com "permission denied to change default privileges".
--
-- Compatível com o código anterior: nenhum objeto existente perde privilégio.
-- Rollback: `alter default privileges for role postgres in schema public grant all on
-- tables to anon, authenticated;` (o mesmo para sequences e functions) e
-- `alter default privileges for role postgres grant execute on functions to public;`.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;
