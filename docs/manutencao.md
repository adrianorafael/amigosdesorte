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
| Tamanho da equipe da administração (3 além do dono) | `TETO_DA_EQUIPE` em `lib/servicos/administracao.ts` |
| Limites da administração | `LIMITES` em `lib/admin/limites.ts` |
| Prazo da LGPD nos atendimentos (15 dias) | `PRAZO_LGPD_DIAS` em `lib/servicos/administracao.ts` |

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
| `ADMIN_EMAIL` | Não | O e-mail da sua conta social. É o **dono** da administração |
| `NEXT_PUBLIC_SITE_URL` | Não | O domínio de produção, com `https://` |
| `LOGIN_DE_TESTE`, `SENHA_USUARIOS_DE_TESTE` | A senha, sim | Só local. Não cadastre na Vercel |

## Administração: dono, equipe e acesso

**Quem é o dono.** A conta social com o e-mail do `ADMIN_EMAIL`. O seed grava nela
`app_metadata.papel = 'admin'` e `app_metadata.dono = true`; nenhuma tela grava `dono`. Só o
dono vê `/administracao/equipe`, onde dá o papel de administrador a até 3 pessoas (pelo
e-mail exato de uma conta com cadastro completo) e tira o papel, sempre com motivo. Tirar o
papel vale na hora e encerra as sessões da pessoa. O papel novo aparece para a pessoa depois
de ela sair e entrar de novo, ou em até 1 hora.

**Primeira vez, ou recuperar o acesso do dono.** Entre no site uma vez com a conta do
`ADMIN_EMAIL` e rode o seed com as variáveis de produção, na sua máquina:

```bash
vercel env pull .env.production.local --environment=production
node --conditions=react-server --env-file=.env.production.local scripts/seed.ts
rm .env.production.local
```

O seed só marca a conta (não cria nem apaga nada) e pode rodar quantas vezes precisar. Se a
conta do dono foi perdida, troque o `ADMIN_EMAIL` na Vercel pelo e-mail novo, entre com ele
uma vez e rode o seed. Para tirar a marca de dono de uma conta antiga, no SQL Editor do
Supabase: `update auth.users set raw_app_meta_data = raw_app_meta_data - 'dono' - 'papel'
where email = 'email-antigo';` (depois disso, a conta antiga perde o acesso na próxima
requisição).

**Segurança da conta.** Até a fatia 7 (verificação em duas etapas dentro do site), ligue a
verificação em duas etapas na conta do Google (ou Microsoft, Facebook) que usa para entrar,
e peça o mesmo a quem entrar na equipe.

**Rotina.** Abra o Painel em `/administracao` toda semana, e todo dia de 15 de novembro a 10
de janeiro: denúncias e atendimentos abertos, pedidos da LGPD perto do prazo de 15 dias e a
última execução da tarefa diária. O site não envia e-mail: atendimento de quem escreveu sem
login é respondido pelo e-mail informado, que aparece na tela depois de um motivo.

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
