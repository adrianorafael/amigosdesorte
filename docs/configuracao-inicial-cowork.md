# Configuração inicial para o Claude Cowork

Passos para o Claude Cowork deixar o Amigos de Sorte pronto para publicar. Cada passo diz
onde clicar, o que preencher e como conferir. O Cowork não publica o site: isso fica para
depois, com o sim do dono.

## Regras para quem executa

- **Nunca escreva um segredo no chat, num relatório, num print ou num arquivo.** Segredo vai
  direto do gerador para o campo do painel. Os segredos são: chave secret do Supabase, senha
  do banco, `POSTGRES_URL`, `CRON_SECRET`, `SAL_DO_IP`, `CHAVE_CIFRA_MENSAGENS` e os client
  secrets do Google, do Facebook e da Microsoft.
- Não pause, não exclua e não mude nenhum outro projeto da Vercel ou do Supabase.
- Não mude nada que não esteja nesta lista. Se uma tela estiver diferente do descrito, pare e
  avise o dono, sem improvisar.
- Ao terminar, entregue o checklist do fim com OK ou FALTOU em cada linha.

## Dados fixos

| O quê | Valor |
| --- | --- |
| Projeto da Vercel | `amigos-de-sorte`, no time "adrianorafael's projects" |
| Projeto do Supabase | `amigos-de-sorte`, ref `kzqlmuptzmcjcgthxfzw`, região São Paulo |
| URL do Supabase | `https://kzqlmuptzmcjcgthxfzw.supabase.co` |
| Endereço do site | `https://amigos-de-sorte.vercel.app` |
| Retorno do login (no Supabase) | `https://amigos-de-sorte.vercel.app/autenticacao/retorno` |
| Callback dos provedores (no Google, Meta e Microsoft) | `https://kzqlmuptzmcjcgthxfzw.supabase.co/auth/v1/callback` |
| Repositório | `https://github.com/adrianorafael/amigosdesorte`, ramo `claude/compassionate-ramanujan-j9f9qb` |

---

## Passo 1. Ligar o banco ao projeto da Vercel

1. Abra `https://vercel.com`, entre no time "adrianorafael's projects" e abra o projeto
   `amigos-de-sorte`.
2. Vá na aba **Storage**. Se o banco `amigos-de-sorte` (Supabase) aparecer, toque em
   **Connect Project**, escolha `amigos-de-sorte` e marque **Production** e **Preview**.
   Não marque Development.
3. Abra **Settings, Environment Variables**. **Confira** que existem
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` e `POSTGRES_URL`.

**Se o banco não aparecer em Storage**, cadastre as quatro variáveis à mão, em Settings,
Environment Variables, para Production e Preview:

| Variável | De onde vem | Tipo na Vercel |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://kzqlmuptzmcjcgthxfzw.supabase.co` | Plain |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase, projeto, Project Settings, API Keys: a chave que começa com `sb_publishable_` | Plain |
| `SUPABASE_SECRET_KEY` | Mesma tela: a chave que começa com `sb_secret_` | **Sensitive** |
| `POSTGRES_URL` | Supabase, botão **Connect**, aba de connection string, **Transaction pooler** (porta 6543), com a senha do banco no lugar de `[YOUR-PASSWORD]` | **Sensitive** |

A senha do banco não aparece em lugar nenhum. Se o dono não souber, redefina em Supabase,
Project Settings, Database, **Reset database password**, gerando uma senha forte. Ela vai
direto para a `POSTGRES_URL`, nunca para o chat.

**Se a conexão pela aba Storage deu certo, nunca redefina a senha do banco:** a
`POSTGRES_URL` que a integração criou leva a senha atual e pararia de funcionar.

## Passo 2. Cadastrar os segredos do app

`SAL_DO_IP` e `CHAVE_CIFRA_MENSAGENS` não precisam ser cadastradas: o app deriva as duas
da `SUPABASE_SECRET_KEY` ([ADR 0005](decisoes/0005-segredos-derivados.md)).

`CRON_SECRET` liga a tarefa diária (lembretes, encerramento e limpeza). Quem cadastra é o
dono, nunca o Cowork: em Vercel, Settings, Environment Variables, tipo **Sensitive**, para
**Production e Preview**, com um valor de um gerador de senha (43 letras e números, sem
caracteres especiais) ou de `openssl rand -hex 32`. Depois, faça um redeploy.

Crie também, tipo **Plain**, para Production e Preview:

- `ADMIN_EMAIL`: o e-mail com que o dono vai entrar no site (pergunte a ele).

**Não cadastre** `LOGIN_DE_TESTE` nem `SENHA_USUARIOS_DE_TESTE`: elas são só para a
máquina local.

**Confira:** `NEXT_PUBLIC_SITE_URL` já existe com `https://amigos-de-sorte.vercel.app`.
Não mexa nela, nem nas variáveis extras que a integração criou (`SUPABASE_JWT_SECRET`,
`SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_PASSWORD` e outras).

## Passo 3. Criar as tabelas no Supabase

O banco está vazio, então não há o que salvar antes. Num terminal com Node.js 22 ou mais novo:

```bash
git clone https://github.com/adrianorafael/amigosdesorte.git
```

```bash
cd amigosdesorte && git checkout claude/compassionate-ramanujan-j9f9qb && npm install
```

```bash
npx supabase login
```

```bash
npx supabase db push --remote=kzqlmuptzmcjcgthxfzw --dry-run
```

**Confira:** a lista mostra 13 migrações, de `20261216000001_cria_funcoes_privadas.sql` a
`20261216000013_cria_bucket_capas.sql`. Então aplique. Com o `supabase login` feito, o
comando não pede a senha do banco; se pedir, pare e avise o dono, sem redefinir a senha:

```bash
npx supabase db push --remote=kzqlmuptzmcjcgthxfzw
```

**Confira** no Supabase, Table Editor, schema `public`: existem `perfis`, `grupos`,
`membros`, `convites`, `sorteios`, `atribuicoes`, `desejos`, `mural_recados`,
`mensagens_anonimas`, `notificacoes`, `denuncias`, `auditoria`, `eventos_limite`,
`exclusoes` e `grupo_bloqueios`. Em Storage, existe o bucket `capas`, **privado**.

Não use o SQL Editor do painel para colar as migrações: o histórico não fica registrado e
a próxima migração quebra.

## Passo 4. Configurar o login no Supabase

Em Supabase, projeto `amigos-de-sorte`, **Authentication**:

1. **URL Configuration**
   - Site URL: `https://amigos-de-sorte.vercel.app`
   - Redirect URLs: adicione só `https://amigos-de-sorte.vercel.app/autenticacao/retorno`.
     Nunca um padrão com `*`.
2. **Sign In / Providers**
   - **Email**: desligue. Em produção não existe login por e-mail e senha.
   - Google: passo 5. Facebook e Azure (passos 6 e 7) estão ocultos no site por ora; só
     faça esses passos quando o dono pedir.

## Passo 5. Google

1. Abra `https://console.cloud.google.com`, crie o projeto "Amigos de Sorte".
2. **Google Auth Platform** (ou "OAuth consent screen"): app externo, nome "Amigos de
   Sorte", e-mail de suporte escolhido pelo dono (ele aparece para todo mundo na tela de
   login do Google). Em **Branding**:
   - Página inicial: `https://amigos-de-sorte.vercel.app`
   - Política de privacidade: `https://amigos-de-sorte.vercel.app/politica-de-privacidade`
   - Termos de serviço: `https://amigos-de-sorte.vercel.app/termos-de-uso`
   - Domínios autorizados: `amigos-de-sorte.vercel.app` e `kzqlmuptzmcjcgthxfzw.supabase.co`.
     Nunca só `vercel.app` ou `supabase.co`: são sufixos públicos e o Google recusa.
   - Sem logotipo: com logotipo, o Google exige verificação do app.

   Escopos: `openid`, `email` e `profile`, nada além. Publique o app ("In production"),
   senão só contas de teste entram. Se "Publicar app" continuar desabilitado, a página de
   Branding diz qual campo falta: pare e avise o dono.
3. **Clients, Create client**: tipo "Web application", nome "Amigos de Sorte".
   - Authorized JavaScript origins: `https://amigos-de-sorte.vercel.app`
   - Authorized redirect URIs: `https://kzqlmuptzmcjcgthxfzw.supabase.co/auth/v1/callback`
4. Copie o Client ID e o Client Secret **direto** para Supabase, Authentication,
   Providers, **Google**. Ligue e salve.

## Passo 6. Facebook (Meta)

Oculto no site por ora. Depois de ligar no Supabase, acrescente `'facebook'` em
`PROVEDORES_ATIVOS` (`lib/provedores.ts`) para o botão voltar.

1. Abra `https://developers.facebook.com`, **My Apps, Create App**, caso de uso "Autenticar
   e solicitar dados de usuários com o Login do Facebook". Nome "Amigos de Sorte".
2. Em **Login do Facebook, Configurações**: em "URIs de redirecionamento do OAuth válidos",
   ponha `https://kzqlmuptzmcjcgthxfzw.supabase.co/auth/v1/callback`.
3. Em **Permissões**, deixe `email` e `public_profile`, nada além.
4. Em **Configurações do app, Básico**: URL da Política de Privacidade
   `https://amigos-de-sorte.vercel.app/politica-de-privacidade`, URL dos Termos
   `https://amigos-de-sorte.vercel.app/termos-de-uso`, categoria "Estilo de vida".
5. Copie o ID do app e a Chave secreta **direto** para Supabase, Authentication,
   Providers, **Facebook**. Ligue e salve.
6. Ponha o app em modo **Ativo (Live)**. Se a Meta pedir verificação de empresa ou revisão,
   pare e avise o dono: até lá, só quem tem papel no app consegue entrar.

## Passo 7. Microsoft

Oculto no site por ora. Depois de ligar no Supabase, acrescente `'azure'` em
`PROVEDORES_ATIVOS` (`lib/provedores.ts`) para o botão voltar.

1. Abra `https://entra.microsoft.com`, **App registrations, New registration**.
   - Nome: "Amigos de Sorte"
   - Supported account types: **Accounts in any organizational directory and personal
     Microsoft accounts**
   - Redirect URI: plataforma **Web**,
     `https://kzqlmuptzmcjcgthxfzw.supabase.co/auth/v1/callback`
2. **Certificates & secrets, New client secret**, validade de 24 meses. Copie o **Value**
   (não o Secret ID) na hora: ele some depois.
3. **API permissions**: confira `openid`, `email`, `profile` e `User.Read` (delegated).
4. Em Supabase, Authentication, Providers, **Azure**: Application (client) ID da tela
   Overview, o secret do item 2 e "Azure Tenant URL" vazio (vale para qualquer conta).
   Ligue e salve.
5. Anote para o dono a data em que o secret vence: depois dela o login Microsoft para.

---

## Checklist para entregar ao dono

Responda OK ou FALTOU em cada linha, com o motivo quando faltar. Sem valores de segredo.

- [ ] Vercel: as 4 variáveis do Supabase existem em Production e Preview
- [ ] Vercel: `CRON_SECRET` existe, Sensitive, em Production e Preview (sem ela, a tarefa diária fica desligada)
- [ ] Vercel: `ADMIN_EMAIL` existe
- [ ] Supabase: `db push` aplicou as 13 migrações; as 15 tabelas e o bucket privado `capas` existem
- [ ] Supabase: Site URL e a única Redirect URL estão certas
- [ ] Supabase: provedor Email desligado
- [ ] Google ligado no Supabase, app publicado
- [ ] Facebook ligado no Supabase, app em modo Live (ou o que a Meta pediu), só quando o dono pedir
- [ ] Microsoft ligado no Supabase; data de vencimento do secret anotada, só quando o dono pedir

Com tudo OK, o dono avisa o Claude Code para publicar.
