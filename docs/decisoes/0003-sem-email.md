# 0003. Avisos só dentro do site, sem e-mail

**Status:** aceita · **Data:** 2026-12-16

## Contexto

O site é gratuito e não pode depender de serviço pago de e-mail ou push. O e-mail da conta
existe só para o login.

## Decisão

Todo aviso é uma linha em `notificacoes`, gravada na mesma transação do evento, com
`chave_unica` para não duplicar. A organizadora recebe texto pronto para avisar a turma no
WhatsApp, sem nome sorteado.

## Consequências

Quem não abre o site não fica sabendo. Por isso o WhatsApp é o canal principal e os botões
de texto pronto aparecem depois de sortear e nos lembretes.
