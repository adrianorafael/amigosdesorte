# Manutenção

## Onde mudar cada coisa

| Quero mudar | Arquivo |
| --- | --- |
| Limite de pessoas por grupo (3 a 200) | `lib/esquemas/grupo.ts` e o `check` de `grupos.limite` (migração nova) |
| Grupos organizando por pessoa (10) | `MAX_ORGANIZANDO` em `lib/dados/grupos.ts` |
| Grupos participando por pessoa (30) | `lib/dados/entrada.ts` |
| Limites de taxa | Chamadas a `consumir(...)` em `actions/` e `app/convite/` |
| Prazos de retenção | `lib/dados/tarefa-diaria.ts` e a tabela da Política de privacidade |
| Prazo das cópias de segurança | `PRAZO_DO_BACKUP` em `lib/textos-legais.ts` |
| Versão dos termos | `VERSAO_DOS_TERMOS` em `lib/termos.ts` (muda o aceite pedido) |
| Texto dos avisos | `lib/textos-dos-avisos.ts` |
| Limite de mensagens com nome (30 por hora) | `LIMITE_POR_HORA` em `lib/dados/mensagens-privadas.ts` e o texto do erro em `actions/mensagens-privadas.ts` |
| Horário da tarefa diária | `vercel.json`, chave `schedules.tarefa-diaria` (não renomeie a chave) |
| Rotas | `lib/rotas.ts` |

## Variáveis de ambiente

Todas descritas em `.env.example` e validadas em `lib/env.ts`: o build falha com a mensagem
da variável que falta. Na Vercel, cadastre por ambiente (Production e Preview).

| Variável | Secreta | Onde obter |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Não | Supabase, Project Settings, API |
| `SUPABASE_SECRET_KEY` | **Sim** | Supabase, API Keys, secret |
| `POSTGRES_URL` | **Sim** | Supabase, Connect, Transaction pooler (porta 6543) |
| `CRON_SECRET` | **Sim** | Opcional. `openssl rand -hex 32`, ou um gerador de senha com 43 letras e números. Sem ela, a tarefa diária fica desligada |
| `SAL_DO_IP`, `CHAVE_CIFRA_MENSAGENS` | **Sim** | Opcionais: sem elas, o app deriva as duas da `SUPABASE_SECRET_KEY` ([ADR 0005](decisoes/0005-segredos-derivados.md)). **Trocar a chave das mensagens, ou a `SUPABASE_SECRET_KEY` sem as duas definidas, apaga a leitura das mensagens antigas** |
| `ADMIN_EMAIL` | Não | O e-mail da sua conta social |
| `NEXT_PUBLIC_SITE_URL` | Não | O domínio de produção, com `https://` |
| `LOGIN_DE_TESTE`, `SENHA_USUARIOS_DE_TESTE` | A senha, sim | Só local. Não cadastre na Vercel |

## Tarefa diária

Todo dia às 12h UTC (9h em Brasília) a Vercel chama `/api/tarefas/diaria`, que lembra de
sortear, da lista, da porta e da troca; encerra grupos; e apaga dados nos prazos. Cada
passo é idempotente: rodar duas vezes não duplica nada. Para rodar na mão:

```bash
curl -H "Authorization: Bearer SEU-CRON-SECRET" https://SEU-DOMINIO/api/tarefas/diaria
```

No painel da Vercel, em Schedules, dá para ver o histórico e rodar agora. No plano gratuito,
a execução pode atrasar até 15 minutos.

A tarefa diária também evita que o projeto gratuito do Supabase seja pausado por falta de uso.

## Backup (o plano gratuito não tem)

Antes de toda migração e toda semana de novembro a janeiro:

```bash
npx supabase db dump --remote=REF-DO-PROJETO -f backup-$(date +%F)-schema.sql
```

```bash
npx supabase db dump --remote=REF-DO-PROJETO --data-only -f backup-$(date +%F)-dados.sql
```

Guarde fora do repositório (o `.gitignore` ignora `*.sql` fora de `supabase/migrations/`, por segurança) e apague
depois de 30 dias. Ensaie a restauração num Supabase local:

```bash
npx supabase db reset
```

```bash
psql "URL-DO-BANCO-LOCAL" -f backup-AAAA-MM-DD-dados.sql
```

A URL do banco local é a linha `DB URL` de `npx supabase status`.

## Migração em produção

1. Backup (acima).
2. Confira o que vai mudar: `npx supabase db push --remote=REF-DO-PROJETO --dry-run`.
3. Aplique: `npx supabase db push --remote=REF-DO-PROJETO`.
4. Só então promova o deploy que depende dela.

A migração nunca roda no build. Toda migração aceita a versão anterior do código, então
voltar o deploy não quebra o banco.

Exceção de ordem (contração): quando a migração retira algo que o código antigo usa, a ordem
se inverte. Primeiro publique o código, confira que está no ar, e só depois aplique a
migração. É o caso de `20261217000001_capas_sem_escrita_direta.sql`, que tira as políticas de
escrita do bucket `capas`: com o código antigo no ar, a troca de capa da organizadora falharia.
A `20261217000002_privilegios_padrao_fechados.sql` só muda objetos novos e pode ir junto.
Ordem para essas duas: deploy do código, backup, `db push --dry-run`, `db push`.

## Deploy e volta

- Projeto na Vercel: `amigos-de-sorte` (time adrianorafael's projects, região gru1).
  Supabase: projeto `amigos-de-sorte`, ref `kzqlmuptzmcjcgthxfzw`, região sa-east-1, plano gratuito.
- O ramo de produção é o ramo padrão do GitHub (hoje `claude/compassionate-ramanujan-j9f9qb`):
  todo push nele publica em produção; outros ramos viram preview.
- Para voltar: no painel da Vercel, Deployments, escolha o anterior e "Instant Rollback".
  O banco não volta junto: por isso as migrações são compatíveis.
- Build quebrado: leia o log do deploy, reproduza com `npm run build` local, corrija, prove
  e só então faça o push.

## Rotina de fim de ano

- Novembro: confira se o Supabase não está pausado e se os provedores de login funcionam.
- Dezembro: backup semanal; olhe a tela de denúncias.
- Janeiro: os grupos se encerram sozinhos 7 dias depois da troca.
