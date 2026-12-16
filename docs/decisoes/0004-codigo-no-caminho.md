# 0004. Código do convite no caminho da URL

**Status:** aceita · **Data:** 2026-12-16

## Contexto

O convite precisa ser um link curto para o WhatsApp e não pode ser adivinhado.

## Decisão

`/convite/ABCD2345`, com 8 caracteres de um alfabeto de 32 sem letras ambíguas (40 bits).
Minúsculas e hífen são normalizados. Inexistente e revogado dão o mesmo 404. A página manda
`Referrer-Policy: no-referrer` e `noindex`, e o código não aparece em log. No login, o
código fica num cookie `HttpOnly` e nunca vai para o provedor.

## Consequências

- Quem tem o link entra; quem não tem não acha o grupo.
- Vazou o link: a organizadora gera código novo e o antigo para de funcionar.
