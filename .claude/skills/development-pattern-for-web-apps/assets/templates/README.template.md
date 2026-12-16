# <Nome do App>

> Modelo de `README.md` para um aplicativo construído sob o
> **[Development Pattern for Web Apps](https://github.com/adrianorafael/development-pattern-for-web-apps)**.
> Regra **R13**: este arquivo muda na mesma entrega que muda o comportamento (com squad, no
> mesmo ramo, antes do portão do push).

<Uma frase dizendo o que o aplicativo faz e para quem.>

**Versão:** 1.3.0 · **Repositório:** privado (R2)

---

## Índice

1. [O que é](#o-que-é)
2. [Tecnologias](#tecnologias)
3. [Requisitos](#requisitos)
4. [Subir do zero](#subir-do-zero)
5. [Variáveis de ambiente](#variáveis-de-ambiente)
6. [Como usar](#como-usar)
7. [Deploy e atualização](#deploy-e-atualização)
8. [Migrações, backup e rollback](#migrações-backup-e-rollback)
9. [Estrutura do projeto](#estrutura-do-projeto)
10. [Desenvolvimento](#desenvolvimento)
11. [Testes](#testes)
12. [Segurança](#segurança)
13. [Documentação complementar](#documentação-complementar)
14. [Solução de problemas](#solução-de-problemas)

---

## O que é

<Dois ou três parágrafos: o problema que resolve, quem usa, o que ele deliberadamente não faz.>

**Não faz:** <lista curta: evita expectativa errada e defeito falso no QA.>

---

## Tecnologias

| Camada | O que usa | Para quê |
| --- | --- | --- |
| Interface e servidor | Next.js (App Router) + React + TypeScript | Páginas, Server Actions e Route Handlers num projeto só |
| Estilo | Tailwind CSS, com tokens do tema | Cores e espaçamentos definidos uma vez, usados por nome |
| Banco, login e arquivos | Supabase: Postgres com RLS, Auth, Storage | Dados, usuários e anexos, com a regra de acesso no próprio banco |
| Validação | Zod | Entrada de formulário e variáveis de ambiente (`lib/env.ts`) |
| Hospedagem | Vercel | Production, Preview por ramo, Development local |
| Testes | Vitest, Playwright e o roteiro do Claude Cowork | Unitário (de quem desenvolve), integração e ponta a ponta (do QA) e o roteiro de QA guiado |
| `<outra: e-mail, pagamento>` | `<pacote ou serviço>` | `<por que está aqui>` |

Cada dependência nova entra nesta tabela (se a pessoa precisa saber que ela existe) e no
CHANGELOG, com versão e motivo.

---

## Requisitos

| Item | Versão | Observação |
| --- | --- | --- |
| Node.js | 24 | `npm run db:seed` e `npm run check:env` executam `.ts` direto pelo Node, por remoção de tipos. O mínimo do `next@16.4.6` é 20.9 (campo `engines`, conferido em 2026-11-28); a Vercel usa a versão do projeto |
| Next.js | 16 | App Router |
| Tailwind CSS | 4 | Configuração em CSS, com `@theme` |
| Banco, login e arquivos | Supabase (Postgres, Auth, Storage) | Pelo Marketplace da Vercel |
| CLI do Supabase | `npx supabase`, versão 3 (pacote `supabase` no `devDependencies`) | Migrações, banco local e dump. Na 3.x o alvo padrão é o banco **local**; o projeto hospedado pede `--remote` |
| Docker | Atual | Só para o Supabase local (`npx supabase start`) |
| CLI da Vercel | `npm i -g vercel` | Para `vercel link` e `vercel env pull` |
| Conta | Vercel, com acesso ao projeto `<nome-do-projeto>` | |

---

## Subir do zero

Num clone limpo, nesta ordem. Se algum passo extra for necessário, é defeito deste README
(R9): registre e corrija.

```bash
git clone git@github.com:SEU-USUARIO/SEU-REPOSITORIO.git && cd SEU-REPOSITORIO
npm ci                                           # instala exatamente o que está no package-lock.json
vercel link && vercel env pull .env.local        # variáveis de Development
npx supabase link --project-ref SEU-PROJECT-REF  # uma vez: o projeto de Development
npm run db:migrate                               # supabase db push --remote: aplica as migrações pendentes
npm run db:seed                                  # cria o administrador no Auth (idempotente)
npm run dev                                      # http://localhost:3000
```

- `vercel env pull` grava `.env.local`, que está no `.gitignore`, e **sobrescreve** o arquivo
  a cada execução. Nunca o versione (R1).
- Se faltar uma variável, `lib/env.ts` interrompe a execução dizendo qual e onde
  configurá-la. Não invente valor: cadastre-a no painel da Vercel e rode o `pull` de novo.
- O vínculo do Supabase (`supabase link`) é com o projeto de **Development**, uma vez, e
  nunca é trocado para produção. `npm run db:migrate` aplica as migrações nesse projeto e
  pede confirmação: leia e responda. Produção é sempre nomeada no comando (ver
  [Deploy e atualização](#deploy-e-atualização)).
- `npm run db:seed` grava no projeto das variáveis carregadas, o mesmo de Development que o
  `vercel env pull` trouxe. Pode rodar quantas vezes for preciso: não duplica nada. A senha
  do administrador vem de variável de ambiente, nunca do código.
- Antes do primeiro `db:migrate`, confira para qual projeto Supabase apontam as variáveis do
  ambiente Development. Se for o de produção, não rode nada: use a alternativa abaixo ou
  crie um projeto separado para desenvolvimento.

### Alternativa: o Supabase inteiro na sua máquina

Para trabalhar sem rede e para os testes de integração. Exige Docker. Nada sai da máquina,
e o banco pode ser apagado à vontade.

```bash
npx supabase start        # Postgres, Auth e Storage locais
npm run db:reset:local    # supabase db reset: recria o banco LOCAL, reaplica supabase/migrations/ e supabase/seed.sql
npx supabase status       # mostra a URL e as chaves do stack local
```

Copie para o `.env.local` os valores que `npx supabase status` mostrou, nas chaves
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`.
Sem esse passo, o seed e o app continuam apontando para o projeto remoto. Só então:

```bash
npm run db:seed           # o administrador, agora no Auth local
npm run db:seed:exemplos  # opcional: os usuários de teste A e B e os chamados do roteiro de QA
npm run dev
```

- Um `vercel env pull .env.local` posterior sobrescreve o arquivo e devolve as variáveis do
  projeto remoto: refaça a cópia dos valores de `npx supabase status`.
- `npm run db:reset:local` só alcança o banco local. O comando perigoso é
  `npx supabase db reset --remote`, que apaga o banco hospedado: ele não está em nenhum
  script deste projeto, e nunca deve estar.
- `npm run db:seed:exemplos` lê a senha dos usuários de teste da variável
  `QA_SENHA_DE_TESTE` e **recusa rodar em produção**.

> Projeto preso ao CLI do Supabase 2.x: lá o alvo padrão era o projeto vinculado e a flag
> tinha outro nome. Os comandos deste README valem para a 3.x (conferido em `supabase`
> 3.4.0, 2026-11-28).

---

## Variáveis de ambiente

A lista completa, com placeholder e comentário, está em [`.env.example`](.env.example). O
esquema que as valida está em `lib/env.ts`.

| Chave | Ambientes na Vercel | O que colocar |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview, Development | Criada pela integração do Supabase; `https://SEU-PROJETO.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Production, Preview, Development | Criada pela integração; `sb_publishable_SUA-CHAVE`. Pública por definição: só alcança o que a RLS permite |
| `SUPABASE_SECRET_KEY` | Production, Preview, Development | Criada pela integração; `sb_secret_SUA-CHAVE`. **Só no servidor**: ignora a RLS |
| `POSTGRES_URL` | Production, Preview, Development | Criada pela integração; `postgres://SEU-USUARIO:SUA-SENHA@SEU-HOST/SEU-BANCO`. Conexão direta: não passa pela RLS |
| `ADMIN_EMAIL`, `ADMIN_SENHA_INICIAL` | Onde o seed roda | Lidas por `npm run db:seed`; a senha vale só até o primeiro login |
| `QA_SENHA_DE_TESTE` | Preview e máquina local; **nunca** Production | Lida só por `npm run db:seed:exemplos`: é a senha de `usuario.a@example.com` e `usuario.b@example.com`, os usuários do roteiro de QA. Mínimo de 12 caracteres |
| `<CHAVE-NOVA>` | `<quais>` | `<de onde vem>` |

> ⚠️ Nenhum desses valores fica no repositório (R1). Tudo com prefixo `NEXT_PUBLIC_` vai
> para o navegador: nunca use esse prefixo em senha, token ou string de conexão.

---

## Como usar

<Fluxos principais, com o caminho de tela. Uma seção por módulo.>

### Rotas

| URL | O que é |
| --- | --- |
| `/` | Início |
| `/entrar` | Login |
| `/cadastrar-novo-usuario` | Cadastro |
| `/chamados` | Lista de chamados (filtros opcionais `?status=`, `?ordenar=`, `?pagina=`) |
| `/abrir-chamado` | Formulário de novo chamado |
| `/chamados/[id]` | Detalhe |
| `/administracao` | Painel administrativo |
| `/politica-de-privacidade` | Política de privacidade, pública, com link no rodapé |

<Quando uma rota for renomeada, mantenha a antiga respondendo 301 (em `next.config.ts`) e
registre no CHANGELOG.>

---

## Deploy e atualização

| Ambiente | Como chega lá | Banco |
| --- | --- | --- |
| Preview | `git push` em qualquer ramo: a Vercel publica uma URL própria | Branch de preview do Supabase (Branching), ou projeto separado; nunca o de produção |
| Produção | Merge em `main`, ou `vercel promote <url-do-preview>` | Banco de produção |

Ordem de um release com migração (R10, R14):

1. Preview publicado, roteiro de QA executado nele (R11).
2. Backup do banco de produção: o backup do dia conferido no painel do Supabase (Database >
   Backups), ou os três dumps abaixo, guardados fora do repositório.
3. O que vai ser aplicado, e depois a aplicação, com a produção **nomeada no comando**. O
   vínculo da pasta continua sendo o de Development. A migração é compatível com a versão
   no ar.
4. Promoção do deploy para produção.
5. Suíte de fumaça do roteiro de QA na URL de produção (só leitura).

```bash
REF=SEU-PROJECT-REF-DE-PRODUCAO
npx supabase db dump --remote=$REF -f backups/antes-<versao>-schema.sql
npx supabase db dump --remote=$REF -f backups/antes-<versao>-dados.sql --data-only --use-copy
npx supabase db dump --remote=$REF -f backups/antes-<versao>-papeis.sql --role-only
npx supabase db push --remote=$REF --dry-run     # o que vai ser aplicado
npx supabase db push --remote=$REF               # pede confirmação: leia e responda
```

`db dump` **sem** `--remote` copia o banco local: nunca é backup. `db dump` sem `--data-only`
grava só o schema. A pasta `backups/` está no `.gitignore`. A migração **nunca** roda dentro
do build.

---

## Migrações, backup e rollback

- Migrações em `supabase/migrations/<timestamp>_<nome>.sql`, criadas com
  `npx supabase migration new <nome>`, aplicadas pelo Supabase CLI e registradas em
  `supabase_migrations.schema_migrations`.
- Toda migração funciona com a versão **anterior** do código: acrescentar antes, remover só
  num release seguinte (expand → migrate → contract).
- Voltar o código: `vercel rollback`, ou Instant Rollback no painel da Vercel. Ele **não**
  volta o banco, e é por isso que a regra acima existe.
- Backup: `<plano Pro: diário, últimos 7 dias, no painel em Database > Backups / plano Free:
  sem backup automático; os três dumps semanais (schema, dados e papéis) com
  npx supabase db dump --remote=SEU-PROJECT-REF-DE-PRODUCAO, como no bloco da seção anterior,
  guardados em <onde, fora do repositório>>`.
- Voltar o banco: restaurar o backup pelo painel (o projeto fica indisponível durante a
  restauração) ou os três dumps. Escreva aqui o procedimento do seu projeto.
- Restauração ensaiada em `<data>`, num projeto descartável, em `<tempo>` (CT-MIG-011).
  Repita a cada trimestre.

> Um backup nunca restaurado não é um backup.

---

## Estrutura do projeto

```
<cole aqui a árvore real do projeto>
```

---

## Desenvolvimento

Este projeto segue o
[Development Pattern for Web Apps](https://github.com/adrianorafael/development-pattern-for-web-apps).
Antes de qualquer mudança, leia `AGENTS.md`, ele traz as convenções e as armadilhas já
encontradas aqui.

```bash
# Quem desenvolve
npx tsc --noEmit && npm run lint && npm test && npm run build   # npm test: unitários (tests/unit/)

# QA, com o Supabase local no ar (npx supabase start)
npm run test:integration   # integração e RLS (tests/integration/)
npx playwright test        # ponta a ponta (e2e/)

vercel pull --environment=preview && vercel build   # reproduz o build de preview da Vercel
npm audit --omit=dev

# Sempre, antes de qualquer push: os quatro scanners, versionados em scripts/scan/
bash scripts/scan/scan-secrets.sh
bash scripts/scan/scan-sql-injection.sh
bash scripts/scan/scan-linguagem.sh
bash scripts/scan/scan-doc-sync.sh
```

Quem escreveu o código não escreve o teste de integração dele: os unitários são de quem
desenvolve, a integração e o ponta a ponta são do QA.

---

## Testes

Testes automatizados, cada um com dono:

| Suíte | Onde | Comando | Quem escreve | Roda quando |
| --- | --- | --- | --- | --- |
| Unitário | `tests/unit/` | `npm test` | Quem desenvolve | Em todo commit de código |
| Integração (inclui RLS) | `tests/integration/` | `npm run test:integration` | QA | Antes de todo release, com o Supabase local |
| Ponta a ponta | `e2e/` | `npx playwright test` | QA | Antes de todo release |

O roteiro de QA está em [`qa/roteiro-de-testes.md`](qa/roteiro-de-testes.md): escrito
para ser executado pelo **Claude Cowork** ou por uma pessoa, sem conhecimento prévio do
código. O registro de execução dele traz também o resultado dos três comandos acima.

| Suíte do roteiro | Casos | Quem executa | Roda quando |
| --- | --- | --- | --- |
| Fumaça | 6 | QA | Toda execução, primeiro |
| Funcional | 34 | QA | Antes de todo release |
| Integração | 5 | QA | Antes de todo release |
| Bootstrap | 12 | QA, no terminal | Quando muda variável, seed ou o passo de subir do zero |
| Migração | 10 | QA, no terminal | Antes de todo release com migração |
| Segurança | 36 | QA | Antes de todo release |
| LGPD | 4 | QA | Antes de todo release, se o app trata dado pessoal |
| Interface (inclui rotas) | 28 | QA | Antes de todo release |
| Regressão | 7 | QA | Antes de todo release, inteira |

Os números são os do exemplo: troque pelos do roteiro deste projeto.

Usuários de teste e seed: [`qa/dados-de-teste.md`](qa/dados-de-teste.md). Os usuários A e B
do roteiro são criados por `npm run db:seed:exemplos`, com a senha de `QA_SENHA_DE_TESTE`,
nunca em produção.
**Nunca execute a suíte de segurança contra produção.**

---

## Segurança

Nível **N2** (área logada, dados dos próprios usuários): ver R7 do padrão. O detalhe, com
as proteções ativas e **o que foi configurado à mão fora do código** (URLs do Supabase Auth,
chaves, teto de gasto, Deployment Protection, Dependabot, backup), está em
[`docs/seguranca.md`](docs/seguranca.md). Em resumo:

- Login pelo Supabase Auth: o app não guarda nem faz hash de senha.
- RLS ligada em toda tabela, com política por dono, **e** autorização conferida no
  servidor. A secret key do Supabase só existe no servidor.
- Consultas parametrizadas; uploads em bucket privado; cabeçalhos de segurança no
  `next.config.ts`; nenhuma credencial no repositório.

**Encontrou uma falha?** Escreva para `seguranca@seu-dominio.com.br` (detalhes em
[`docs/seguranca.md`](docs/seguranca.md)). Não publique detalhes antes da correção.

---

## Documentação complementar

Liste só o que existe neste repositório; apague a linha do que o projeto não tem.

| Documento | O que tem |
| --- | --- |
| [`docs/arquitetura.md`](docs/arquitetura.md) | Visão geral, diagrama e onde cada parte vive no código |
| [`docs/decisoes/`](docs/decisoes/) | As decisões que atravessam o projeto, uma por arquivo |
| [`docs/seguranca.md`](docs/seguranca.md) | Autenticação, autorização, proteções, ações manuais fora do código, como reportar falha |
| [`docs/banco-de-dados.md`](docs/banco-de-dados.md) | Tabelas, relacionamentos, quem lê e altera cada dado, migrações |
| [`docs/api.md`](docs/api.md) | Route Handlers, webhooks e Server Actions que mudam estado |
| [`docs/manutencao.md`](docs/manutencao.md) | Onde mudar cada coisa, a rotina (dependências, skills, backup, segredos), diagnóstico e dívida técnica |
| [`docs/squad.md`](docs/squad.md) | Os papéis do squad ativos neste projeto e as skills do ecossistema em uso |
| [`docs/seguranca/`](docs/seguranca/) | O relatório de segurança de cada release, um arquivo por data e versão |
| [`skills-lock.json`](skills-lock.json) | O commit de cada skill do ecossistema instalada; quem restaura e confere é o CLI `skills` |
| [`specs/`](specs/) | Uma spec por funcionalidade: requisitos, critérios de aceite, casos de teste |
| [`qa/roteiro-de-testes.md`](qa/roteiro-de-testes.md) | O roteiro de QA, para o Claude Cowork ou uma pessoa |
| [`CHANGELOG.md`](CHANGELOG.md) | O que mudou em cada versão, inclusive dependências |
| [`AGENTS.md`](AGENTS.md) | Convenções e armadilhas, para quem (pessoa ou agente) for mexer no código |

---

## Solução de problemas

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| Build falha com mensagem de variável ausente | Variável não cadastrada naquele ambiente da Vercel | Cadastrar no painel (Production, Preview ou Development) e refazer o deploy |
| `npm run dev` falha ao iniciar, citando `lib/env.ts` | `.env.local` desatualizado | `vercel env pull .env.local` |
| "relation does not exist" no log | Migração não aplicada naquele banco | `npm run db:status` (`supabase migration list --remote`) para ver o que falta no projeto de Development, e `npm run db:migrate`; em produção, os mesmos comandos com `--remote=SEU-PROJECT-REF-DE-PRODUCAO` |
| `npm run db:migrate` diz que não há nada a aplicar, e a tabela não existe no projeto hospedado | CLI do Supabase 3.x sem `--remote` age no banco local | Conferir que o script é `supabase db push --remote` |
| `npm run db:seed:exemplos` recusa | `QA_SENHA_DE_TESTE` ausente ou com menos de 12 caracteres, ou `VERCEL_ENV=production` | Definir a variável no `.env.local` ou no ambiente Preview; nunca rodar em produção |
| Preview mostra dados de produção | As variáveis do Supabase no Preview apontam para produção | Corrigir já: o preview precisa de branch ou projeto próprio (R10) |
| Lista vazia para usuário logado, sem erro | RLS ligada sem política para aquela operação | Criar a política por dono na migração; nunca desligar a RLS |
| URL de preview abre a tela de login da Vercel | Deployment Protection ligada | Entrar com conta do time, ou usar o bypass documentado em https://vercel.com/docs/deployment-protection, configurado no ambiente, nunca colado na conversa |
| Depois de `vercel rollback`, erro de coluna inexistente | Migração incompatível com a versão anterior | Restaurar o banco pelo backup; rever a migração (R10) |
| Upload some depois de um tempo | Arquivo gravado em disco da função | Usar o Supabase Storage; o disco da função é efêmero |

---

## Licença

<MIT / proprietária / uso pessoal>
