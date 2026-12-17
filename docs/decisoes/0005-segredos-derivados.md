# 0005. Segredos derivados da chave do Supabase

**Status:** aceita · **Data:** 2026-12-17

## Contexto

O sal do IP e a chave das mensagens anônimas precisavam ser gerados num terminal e colados
na Vercel. O dono não tem terminal, e o valor não pode passar por conversa com agente.

## Decisão

Sem `SAL_DO_IP` e `CHAVE_CIFRA_MENSAGENS` definidas, `lib/env.ts` deriva cada uma da
`SUPABASE_SECRET_KEY` com HKDF-SHA256 (`lib/servicos/segredos.ts`), com um rótulo por uso.
Definidas, valem as variáveis. `CRON_SECRET` não pode ser derivada, porque é a Vercel quem a
envia ao agendamento: sem ela, a tarefa diária fica desligada (503).

## Consequências

- Nenhum segredo novo é digitado, colado ou exibido.
- Custo aceito: quem vazar a `SUPABASE_SECRET_KEY` já lê o banco inteiro e, agora, também
  decifra as mensagens anônimas. Com a chave separada, só o banco não bastaria. Para voltar
  a separar, defina as duas variáveis antes da primeira mensagem.
- Trocar a `SUPABASE_SECRET_KEY` sem as duas variáveis definidas torna as mensagens antigas
  ilegíveis. Para desacoplar, defina as duas antes da primeira mensagem.
