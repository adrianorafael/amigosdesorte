# 0001. Escritas pelo SQL direto, não pela API do Supabase

**Status:** aceita · **Data:** 2026-12-16

## Contexto

Entrar no grupo precisa conferir vaga, bloqueio e limite de grupos ao mesmo tempo que grava.
O sorteio precisa ler todos os membros, as exclusões e gravar os pares de uma vez. Pela API
REST, cada passo é uma ida ao banco e duas pessoas entrando juntas podem estourar o limite.

## Decisão

Toda escrita que depende de outro registro roda em `sql.begin` (`lib/db.ts`), com o grupo
travado por `FOR UPDATE`. O papel `postgres` ignora a RLS, então a regra é: o `usuarioId`
vem sempre da sessão e entra no `WHERE` de toda consulta.

## Consequências

- A API REST não tem grant de escrita nas tabelas sensíveis: mesmo com a publishable key,
  ninguém sorteia ou entra em grupo por fora do site.
- Cada consulta da via 2 precisa ser revisada como se a RLS não existisse.
