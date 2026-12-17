# Dados de teste

Os usuários de teste só existem no Supabase local e em ambiente que não seja produção. O
seed recusa rodar em produção (`VERCEL_ENV=production`).

## Criar do zero

```bash
npx supabase start
npx supabase db reset
npm run db:seed -- --com-exemplos
```

O `db reset` recria o banco local e reaplica as 13 migrações. O seed cria os usuários pela
Auth Admin API e marca o administrador.

## Usuários

| E-mail | Papel | Cadastro |
| --- | --- | --- |
| `ana@example.com` | Organizadora nos testes | Completo (Ana Prado) |
| `bruno@example.com` | Participante | Completo |
| `carla@example.com` | Participante | Completo |
| `davi@example.com` | Participante | Completo |
| `eva@example.com` | Fica de fora do grupo nos testes | Completo |
| `fabio@example.com` | Usado para excluir a conta | Completo |
| `novo@example.com` | Primeira entrada | **Sem** cadastro: cai em Concluir cadastro |
| `admin@example.com` | Administrador (`app_metadata.papel = admin`) | Completo |

Toda conta completa tem celular (spec 0004, RN-243). O seed dá números fictícios, na ordem
da tabela: Ana termina em 0001, Bruno em 0002 e assim até Fábio em 0006, todos na faixa
(11) 98000; o administrador termina em 0099. `novo@example.com` não tem: depois de concluir
o cadastro, cai em "Qual é o seu celular?".

A senha de todos vem da variável `SENHA_USUARIOS_DE_TESTE` do `.env.local`. Ela nunca é
escrita neste repositório.

## Entrar como um deles

Abra `/entrar-de-teste`, preencha e-mail e senha e toque em "Entrar". A tela só existe com
`LOGIN_DE_TESTE=ligado` e fora de produção; em produção ela responde 404.

## Depois do teste de exclusão de conta

O caso CT-062 apaga `fabio@example.com`. Rode o seed de novo para recriá-lo:

```bash
npm run db:seed -- --com-exemplos
```
