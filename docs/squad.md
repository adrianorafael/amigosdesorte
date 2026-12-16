# Como o trabalho foi feito (R19)

A skill do projeto prevê, no nível N3, oito papéis (arquiteto, UX, desenvolvedor, QA,
segurança, revisor, documentador, release), cada um num contexto que não escreveu o código
que verifica, mais um revisor humano.

## Desvio pedido pelo dono

O dono pediu que **todo o trabalho fosse feito numa sessão só, sem subagentes, sem
teammates e sem paralelismo**. Os papéis foram cumpridos em sequência pela mesma sessão.
A spec foi escrita antes, em outra sessão, e aprovada pelo dono.

Consequência: quem escreveu o código também o revisou. O princípio "quem escreve não
aprova" fica sem a independência de contexto. O risco foi aceito pelo dono.

## O que compensa, em parte

| Papel | O que foi feito |
| --- | --- |
| Desenvolvedor | Código em camadas e 23 testes unitários (sorteio, código, cifra, datas) |
| QA | 16 testes de RLS no banco local, 4 testes E2E no navegador, roteiro em `qa/roteiro-de-testes.md` |
| Segurança | Scanners de segredo e SQL, `npm audit` (0 vulnerabilidades), revisão de que toda ação confere sessão e permissão |
| UX | Telas conferidas por captura no celular, contra o protótipo aprovado |
| Documentador | README, CHANGELOG, `AGENTS.md` e `docs/` |
| Release | Build de produção conferido localmente; deploy só com o sim do dono |

## Revisor humano

O próprio dono (revisão pelo autor do pedido, risco aceito). Antes do push para produção,
ele lê o código de autenticação (`lib/acesso.ts`, `proxy.ts`, `app/autenticacao/`), de RLS
(`supabase/migrations/`), do sorteio (`lib/servicos/sorteio.ts`, `lib/dados/sorteio.ts`,
`lib/dados/segredo.ts`), das mensagens anônimas (`lib/dados/mensagens-anonimas.ts`) e da
exclusão de conta (`lib/dados/conta.ts`).

Data da revisão: _a preencher pelo dono_.

## Defeitos achados na validação

| Defeito | Correção |
| --- | --- |
| A ação de excluir grupo não tinha botão em nenhuma tela | Botão na página do grupo, com confirmação pelo nome; caso E2E novo |
| Copiar "Natal 2025" sem data sugeria "Natal 2027" | Ano tirado do nome quando não há data; testes unitários |
| `robots` e `sitemap` liam variável sem passar pela validação | Passam por `lib/env.ts` |
| Seções de Minha conta sem respiro | Espaçamento e divisória entre blocos |
