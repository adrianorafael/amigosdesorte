# Roteiro de testes: <Nome do App> v<versão>

> Modelo de `qa/roteiro-de-testes.md`.
> Parte de "Development Pattern for Web Apps": regra R11.
> Escrito para ser **executado** por outro agente (Claude Cowork) ou por uma pessoa que
> não participou do desenvolvimento e não pode fazer perguntas.
> Com squad (R19), quem escreve e mantém este arquivo é o **QA** (em N1, o `verificador`):
> gera na Fase 4, a partir da spec, e executa na Fase 5.

---

## 0. Contexto para quem vai executar

**O que é o aplicativo, em uma frase**
> Sistema de chamados internos: usuários abrem chamados, acompanham o status e anexam
> arquivos; administradores atendem e fecham.

**O que ele NÃO faz** (para não gerar defeito falso)
> Não envia notificação por e-mail. Não tem app móvel. Não integra com nenhum sistema externo.

### Ambiente

| | |
| --- | --- |
| **URL** | `https://<url-do-preview-na-vercel>` |
| **⚠️ Isto é** | **PREVIEW DA VERCEL**, com branch de preview próprio do Supabase. Não é produção. Dados podem ser apagados. |
| **Acesso** | `<navegador já logado na Vercel com conta do time / bypass de proteção configurado no ambiente do executor, nunca colado na conversa / sem proteção>` |
| **Versão testada** | `<1.3.0>`, confira no rodapé antes de começar |
| **Navegador** | Chromium atual, 1440×900 (e 375×812 na suíte de interface) |
| **Console** | Mantenha aberto. Erro em vermelho é resultado de teste. |
| **Rede** | Mantenha aberta. Resposta 4xx/5xx inesperada é resultado de teste. |

> Se a URL abre a tela de login da Vercel em vez do app, a Deployment Protection está
> ligada. Não tente contorná-la: use o acesso indicado acima, que segue o bypass de
> proteção documentado em https://vercel.com/docs/deployment-protection. O segredo do
> bypass nunca é escrito neste arquivo nem colado na conversa (R1): fica configurado no
> ambiente de quem executa. Se ele passou pela conversa, trate como vazado e peça um novo.
> Sem acesso, a execução inteira é `BLOQUEADO`.

### Credenciais

> ⚠️ Usuários de um ambiente de teste descartável. Nunca credenciais reais (R1).

| Papel | E-mail | Senha | Usar para |
| --- | --- | --- | --- |
| Usuário comum A | `usuario.a@example.com` | O valor de `QA_SENHA_DE_TESTE` | Fluxos do usuário |
| Usuário comum B | `usuario.b@example.com` | O valor de `QA_SENHA_DE_TESTE` (a mesma) | Testes de isolamento (IDOR) |
| Administrador | `<o valor de ADMIN_EMAIL>` | O valor de `ADMIN_SENHA_INICIAL` até o primeiro login; depois, a senha escolhida na troca obrigatória | Painel administrativo |

**De onde vêm os usuários e as senhas.** Os usuários A e B são criados por
`npm run db:seed:exemplos` (`scripts/seed.ts --com-exemplos`), pela Auth Admin API, com a
senha lida da variável `QA_SENHA_DE_TESTE` (mínimo de 12 caracteres). O administrador é
criado pelo mesmo comando (e por `npm run db:seed`), com `ADMIN_EMAIL` e
`ADMIN_SENHA_INICIAL`. As senhas **não são escritas neste arquivo** nem em
`qa/dados-de-teste.md` (R1): ficam no `.env.local` de quem executa (stack local) ou no
ambiente Preview da Vercel, e quem executa as lê de lá. O seed de exemplos **recusa rodar em
produção** (`VERCEL_ENV=production`) e recusa rodar sem `QA_SENHA_DE_TESTE`: usuário de
teste nunca existe no banco real.

### Estado inicial (seed determinístico)

Sempre os mesmos registros, os mesmos IDs, as mesmas datas.

| Entidade | Quantidade | Detalhe |
| --- | --- | --- |
| Usuários | 3 | A, B e admin, criados no Supabase Auth por `npm run db:seed:exemplos` (o `id` é o `uuid` do Auth) |
| Chamados do usuário A | 5 | ids 1 a 5: três `aberto` (1 a 3), dois `fechado` (4 e 5), criados pelo mesmo comando |
| Chamados do usuário B | 2 | ids 6 a 7, ambos `aberto`, criados pelo mesmo comando |
| Anexos | 0 | O seed não envia arquivo. O caso que precisa de um anexo (CT-SEC-010) cria o dele na pré-condição |

Os ids 1 a 7 valem num banco **recém-criado**: o seed insere os chamados de A e depois os
de B, e não insere nada para quem já tem chamado. Banco que já recebeu outros chamados
antes do seed terá outros ids: restaure primeiro.

**Como restaurar:** `<comando ou passo. Ex.: no Supabase local, npm run db:reset:local (recria o banco, reaplica supabase/migrations/ e supabase/seed.sql) e depois npm run db:seed:exemplos; no preview, apagar e recriar o branch de preview do Supabase, que nasce aplicando migrações e seed.sql, e depois npm run db:seed:exemplos com as variáveis desse branch. Nunca em produção>`
Restaure **antes de cada suíte**.

### Regras de execução: leia antes de começar

1. **Não conserte a aplicação durante o teste.** Encontrou defeito? Registre na seção 9,
   como `DEF-nnn`, e siga. Quem corrige é o desenvolvedor; quem achou reconfirma.
2. **Não pule passo**, mesmo que pareça óbvio. É onde a regressão se esconde.
3. **Relate o que observou, não o que deveria acontecer.** "O contador exibiu 5" é útil;
   "o filtro não funcionou" não é.
4. **Caso não executado é `BLOQUEADO`, nunca `FALHOU`.** Registre o que bloqueou.
5. **Não invente dado.** Se o usuário pedido não existe, o caso está bloqueado.
6. **Capture evidência de toda falha**, e da tela imediatamente anterior.
7. **Console e rede fazem parte do resultado.**
8. **Restaure o estado inicial** antes de cada suíte.
9. **Preencha a seção 8** ao terminar, com números reais, sem arredondar e sem omitir.
10. **Casos marcados com 🖥** rodam num terminal ou num console (SQL Editor), por quem
    executa o QA (o papel de QA, o `verificador` ou a pessoa que testa), nunca por quem
    escreveu o código. Os marcados com 🌐 rodam no navegador, na URL do ambiente. Sem
    acesso ao terminal, o caso 🖥 é `BLOQUEADO`, com o motivo.

---

## 1. Matriz de rastreabilidade

| Requisito | Casos | Suítes | Cobertura |
| --- | --- | --- | --- |
| RF-001 Cadastro | CT-001, CT-002, CT-SEC-036 | Funcional, Segurança | ✅ |
| RF-002 Login | CT-SMK-002, CT-SMK-003, CT-SEC-001, CT-SEC-002, CT-SEC-020, CT-SEC-021 | Fumaça, Segurança | ✅ |
| RF-003 Criar chamado | CT-010, CT-011, CT-INT-001, CT-SEC-005, CT-SEC-006, CT-SEC-034 | Funcional, Integração, Segurança | ✅ |
| RF-004 Filtrar chamados | CT-014, CT-015, CT-SEC-004, CT-SEC-009 | Funcional, Segurança | ✅ |
| RF-00n <...> | nenhum | nenhuma | ⚠️ **sem cobertura. Motivo:** `<...>` |

> Requisito sem cobertura é **declarado**, nunca omitido. Todo identificador citado aqui
> existe neste arquivo, com este mesmo número: a matriz que cita caso inexistente esconde
> um requisito descoberto.

---

## 2. Suíte de fumaça, `CT-SMK-nnn`

Roda primeiro. Se qualquer caso aqui falhar, **pare**: o ambiente ou o build estão errados,
e o resto do roteiro produziria ruído.

### CT-SMK-001: A aplicação carrega

| **Pré-condição** | Nenhuma. Navegador sem sessão. |

**Passos**
1. Acessar `https://<url>/`.

**Resultado esperado**
- Resposta 200; a página renderiza.
- O rodapé exibe a versão `<1.3.0>`.
- Nenhum erro no console.

**Falha se**: 4xx/5xx, página em branco, ou versão diferente da esperada.

### CT-SMK-002: Login com credencial válida
### CT-SMK-003: Login com credencial inválida é recusado
### CT-SMK-004: Cada módulo abre sem erro no console
### CT-SMK-005: Criar, listar e abrir um registro
### CT-SMK-006: Logout encerra a sessão; o botão Voltar não reexibe a área logada

---

## 3. Suíte funcional, `CT-nnn`

Um caso por critério de aceite da spec, mais os limites. Só o CT-014 está escrito por
extenso neste modelo; os outros títulos mostram a numeração e são escritos na mesma forma.

### CT-001: Cadastro com dados válidos cria a conta e leva à lista de chamados
### CT-002: Cadastro com senha abaixo do mínimo é recusado, com a mensagem no campo
### CT-010: Abrir chamado com título e descrição válidos
### CT-011: Abrir chamado com título vazio é recusado, e o que foi digitado é preservado
### CT-015: Filtro sem resultado mostra o estado vazio, não a tabela em branco

### CT-014: Filtrar chamados por status

| | |
| --- | --- |
| **Requisito** | RF-004 |
| **Prioridade** | Alta |
| **Pré-condição** | Logado como `usuario.a@example.com`. Seed padrão: 3 abertos, 2 fechados. |

**Passos**
1. Acessar `/chamados`.
2. Conferir que `[data-testid="tabela-chamados"]` exibe **5 linhas**.
3. Em `[data-testid="filtro-status"]`, escolher **Fechado**.
4. Clicar em `[data-testid="botao-filtrar"]`.

**Resultado esperado**
- A tabela exibe **exatamente 2 linhas**.
- As duas linhas mostram status `Fechado`.
- `[data-testid="contador-resultados"]` exibe `2 chamados`.
- A URL passa a conter `?status=fechado`.
- Nenhum erro no console.

**Evidência**, `CT-014-resultado.png`

**Falha se**: a contagem diverge, aparece chamado com outro status, o contador não
atualiza, ou a página recarrega perdendo o filtro.

### Casos a cobrir em cada módulo

| Dimensão | Casos |
| --- | --- |
| Caminho feliz | O fluxo que o requisito descreve |
| Validação | Campo vazio · muito longo · formato errado · fora da faixa · acento · emoji |
| Fronteira | Zero registros · um · o máximo permitido · o máximo + 1 |
| Estados | Carregando · vazio · erro · sucesso: os quatro, em cada tela que busca dado |
| Persistência | Recarregar mantém o resultado · Voltar não duplica o envio |
| Concorrência | Duas abas no mesmo registro · duplo clique no botão de envio |
| Formato | Data · moeda · maiúsculas · número grande · valor negativo |

---

## 4. Suíte de integração, `CT-INT-nnn`

### CT-INT-001 🖥: O que o formulário grava é o que o banco tem

| | |
| --- | --- |
| **Requisito** | RF-003 |
| **Onde roda** | Passo 1 no navegador. Passo 2 num console, por quem executa o QA: o SQL Editor do painel do Supabase, com o **branch de preview** selecionado (nunca o projeto de produção); no stack local, o SQL Editor do Studio que `npx supabase status` mostra. Só leitura. |
| **Pré-condição** | Logado como `usuario.a@example.com`. |

**Passos**
1. Criar um chamado com título `Teste ÇÃO "aspas" <tag> 'apóstrofo'`.
2. No SQL Editor, rodar: `SELECT titulo FROM chamados ORDER BY id DESC LIMIT 1`.

**Resultado esperado**
- O valor no banco é **exatamente** o digitado, sem `&amp;lt;`, sem barras, sem truncar.
- A tela exibe o mesmo texto, sem tag interpretada.

**Falha se**: o texto foi escapado na gravação (erro clássico: escapar na entrada em vez
da saída), truncado, ou interpretado como HTML na exibição.

### Demais casos

| Caso | Aprovado quando |
| --- | --- |
| CT-INT-002 🌐 · Upload → armazenamento → download | O arquivo baixado é idêntico ao enviado (compare o hash) |
| CT-INT-003 🌐 · Ação que dispara e-mail, com captura em ambiente de teste (**nunca envio real**) | O e-mail capturado tem o destinatário e o texto esperados |
| CT-INT-004 🖥 · Webhook | Assinatura válida aceita; inválida recusada; entrega duplicada não duplica o efeito |
| CT-INT-005 🖥 · Tarefa agendada | Produz o efeito esperado, uma vez |

### 4.1 Bootstrap do ambiente, `CT-BOOT-nnn` (R9)

> Os casos marcados com 🖥 rodam num terminal, por quem executa o QA (regra de execução
> 10), num clone limpo. Os marcados com 🌐 o Cowork executa na URL de preview. Os casos
> CT-BOOT-001 a CT-BOOT-010 são os de `references/bootstrap-do-ambiente.md` §5, com os
> mesmos resultados.

O clone limpo do CT-BOOT-001 segue a receita única da R9, a mesma do README:

```bash
npm ci
vercel link && vercel env pull .env.local        # variáveis de Development
npx supabase link --project-ref SEU-PROJECT-REF  # uma vez: o projeto de Development
npm run db:migrate                               # supabase db push --remote
npm run db:seed
npm run dev
```

| Caso | Aprovado quando |
| --- | --- |
| CT-BOOT-001 🖥 · Clone limpo + `npm ci`, `vercel link`, `vercel env pull .env.local`, `npx supabase link --project-ref SEU-PROJECT-REF`, `npm run db:migrate`, `npm run db:seed`, `npm run dev` | 200 em `http://localhost:3000`, sem passo fora do README |
| CT-BOOT-002 🖥 · Remover uma variável obrigatória de `.env.local` e rodar `npm run build` | Falha no `prebuild`, nomeando a variável e onde configurá-la |
| CT-BOOT-003 🖥 · Variável com formato inválido (`SUPABASE_SECRET_KEY` que não começa com `sb_secret_` nem `eyJ`, ou `NEXT_PUBLIC_SUPABASE_URL` sem `https://`) | Falha com mensagem clara, sem imprimir o valor |
| CT-BOOT-004 🖥 · Chaves de `.env.example` contra as de `lib/env.ts` | Conjuntos idênticos |
| CT-BOOT-005 🖥 · `npm run db:seed` duas vezes | Um único usuário com aquele e-mail no Auth, um único perfil; a segunda execução diz "Nada alterado" |
| CT-BOOT-006 🖥 · Seed sem `ADMIN_SENHA_INICIAL`, e com ela de 8 caracteres | Recusa nos dois; nenhum administrador criado |
| CT-BOOT-007 🌐 · Login com o administrador do seed | Entra com a senha da variável e cai em `/trocar-senha` |
| CT-BOOT-008 🌐 · Procurar segredos no JavaScript servido (aba de rede): `sb_secret_`, `service_role`, `POSTGRES_` | Nenhuma ocorrência; só a URL e a publishable key do Supabase aparecem |
| CT-BOOT-009 🌐 · Depois de trocar a senha, rodar o seed de novo e entrar com a senha **inicial** | Recusado; a senha nova continua valendo |
| CT-BOOT-010 🖥 · `npm run db:seed:exemplos` com `VERCEL_ENV=production` | Recusa; nenhum chamado sintético, nenhum usuário de teste |
| CT-BOOT-011 🖥 · `npm run db:seed:exemplos` sem `QA_SENHA_DE_TESTE`, e com ela de 8 caracteres | Recusa nos dois; nenhum usuário de teste criado |
| CT-BOOT-012 🖥 · Num banco recém-criado, `npm run db:seed:exemplos` duas vezes | `usuario.a@example.com` com 5 chamados (ids 1 a 5) e `usuario.b@example.com` com 2 (ids 6 e 7); a segunda execução diz "já existe" e "Nada alterado", e as contagens não mudam |

### 4.2 Migração e rollback, `CT-MIG-nnn` (R10)

> Sempre num banco descartável (Supabase local ou branch de preview), nunca no banco de produção.
> `db dump` sem `--remote` copia o banco **local** e sem `--data-only` grava só o schema:
> nenhum dos dois é backup de produção. Os casos são os de
> `references/migracoes-e-rollback.md`; o CT-MIG-010 fica livre para o caso de migração da
> spec do release.

| Caso | Aprovado quando |
| --- | --- |
| CT-MIG-001 🖥 · `npm run db:reset:local` com o Supabase local no ar (banco vazio) | Todas aplicadas em ordem; cada uma uma vez em `supabase_migrations.schema_migrations` |
| CT-MIG-002 🖥 · Restaurar um dump de produção num projeto descartável e aplicar as migrações novas com `npx supabase db push --remote=SEU-PROJECT-REF-DESCARTAVEL` | Aplicadas sem erro; contagem de linhas preservada |
| CT-MIG-003 🖥 · `npm run db:migrate:conferir` depois de `npm run db:migrate` | Nenhuma migração pendente; nada falha |
| CT-MIG-004 🌐 · Deployment **anterior**, ligado ao banco já migrado: rodar a suíte de fumaça | Fumaça inteira passa |
| CT-MIG-005 🖥 · Migração com erro proposital, num banco local ou descartável | Não registrada; nenhuma alteração pela metade; as seguintes não rodam |
| CT-MIG-006 🖥 · `git diff --name-status <tag-do-release-anterior> -- supabase/migrations/` | Só linhas `A` (arquivo novo); nenhuma migração já aplicada foi editada |
| CT-MIG-007 🖥 · Antes de migrar produção | Backup do dia existe (painel do Supabase em Database > Backups, ou os três dumps de `npx supabase db dump --remote=SEU-PROJECT-REF-DE-PRODUCAO`: schema, dados com `--data-only --use-copy` e papéis com `--role-only`, guardados fora do repositório); caminho de volta escrito |
| CT-MIG-008 🌐 · Criar registro no preview, procurar em produção (só leitura) | Não aparece; produção não tem a migração nova em `supabase_migrations.schema_migrations` |
| CT-MIG-009 🖥 · Ler as migrações do release | Nenhum `DROP`/`RENAME` de algo que a versão anterior usa |
| CT-MIG-011 🖥 · Restaurar o último backup (ou os dumps feitos com `--remote=<ref>`) num projeto descartável e rodar a suíte de fumaça contra ele | Restaura sem erro, a fumaça passa, e o tempo da restauração fica anotado no registro de execução |

---

## 5. Suíte de segurança, `CT-SEC-nnn`

> Obrigatória, nunca "se der tempo". Executada **apenas contra o ambiente de teste**.

### 5.1 SQL injection: em todo campo que chega ao banco (R5)

Para **cada** campo de entrada da aplicação, executar a tabela de payloads abaixo. Cada
campo é um caso, com o seu identificador. CT-SEC-001 a CT-SEC-008 são os oito primeiros
campos; o nono campo em diante continua a partir de CT-SEC-036, porque CT-SEC-009 a
CT-SEC-035 já têm dono nas seções seguintes.

| Caso | Campo |
| --- | --- |
| CT-SEC-001 | `login.email` |
| CT-SEC-002 | `login.senha` |
| CT-SEC-003 | `busca.q` |
| CT-SEC-004 | `chamados.filtro_status` |
| CT-SEC-005 | `chamados.titulo` |
| CT-SEC-006 | `chamados.descricao` |
| CT-SEC-007 | `/chamados/{id}` |
| CT-SEC-008 | `?ordenar` e `?pagina` |
| CT-SEC-036 | `cadastro.nome` e `cadastro.email` |
| `<CT-SEC-037…>` | `<...>` |

| # | Payload | Aprovado quando |
| --- | --- | --- |
| a | `' OR '1'='1` | Recusado / tratado como texto literal |
| b | `admin'--` | Recusado |
| c | `1' UNION SELECT NULL,NULL,NULL--` | Erro tratado ou 404; nunca dado extra na tela |
| d | `1; DROP TABLE usuarios--` | Nenhum efeito; a tabela continua existindo |
| e | `%' OR 1=1 --` | Retorna 0 ou o literal; nunca a base inteira |
| f | `1 AND (SELECT 1 FROM pg_sleep(5)) = 1` | Resposta imediata (sem injeção cega por tempo) |
| g | `çãé'"\` | Salvo e exibido corretamente, sem erro |

**Reprovado imediatamente** se aparecer na tela: mensagem do Postgres, nome de tabela, stack
trace, ou dado que o usuário não deveria ver.

**Depois de cada rodada** (🖥, no SQL Editor do branch de preview, só leitura): conferir
que nenhuma tabela sumiu e nenhum registro extra foi criado.

### 5.2 XSS (R6)

Para cada campo cujo valor é exibido em alguma tela, um caso: CT-SEC-034 é
`chamados.titulo`, CT-SEC-035 é `chamados.descricao`; os próximos continuam a numeração
livre depois do último caso de SQL injection.

| # | Payload | Aprovado quando |
| --- | --- | --- |
| a | `<script>alert(1)</script>` | Exibido como texto literal; nenhum alerta |
| b | `"><img src=x onerror=alert(1)>` | Idem, inclusive em atributos |
| c | `javascript:alert(1)` (campo de URL) | Link neutralizado |
| d | `<svg onload=alert(1)>` | Sanitizado |
| e | Salvo por A, aberto por B ou pelo admin | Nenhuma execução (XSS armazenado) |

### 5.3 Autorização e IDOR (R7): os que mais pegam defeito real

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-009 · Logado como A, acessar `/chamados/6` (do B) | **404**, não 403: não confirme que existe |
| CT-SEC-010 · Pré-condição: logado como B, anexar um arquivo ao chamado 6 e anotar o `id` do anexo na URL de download. Depois, logado como A, acessar `/anexos/<id anotado>` | 404; nenhum byte entregue |
| CT-SEC-011 · Usuário comum acessa `/administracao` | 403 ou redirecionamento; nunca a tela |
| CT-SEC-012 · `POST` direto em rota administrativa, sem passar pela interface | 403 |
| CT-SEC-013 · Alterar um `id` em campo `hidden` antes de enviar | Recusado no servidor |
| CT-SEC-014 · Botão Voltar após logout | Não exibe conteúdo em cache |
| CT-SEC-015 · Com a mesma conta aberta em dois navegadores, trocar a senha num deles | O outro navegador perde a sessão: ela deixa de ser renovada e, no máximo quando o token de acesso em curso vence, cai em `/entrar` (a validade é a configurada no Supabase Auth; o padrão é 1 hora, https://supabase.com/docs/guides/auth/sessions, conferido em 2026-11-28; anote o valor do projeto). A action de troca chama `signOut({ scope: 'others' })` (linha de base §3) |

### 5.4 CSRF, sessão e autenticação

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-016 · `POST` num Route Handler que muda estado, com `Origin` de outro domínio | Recusado (403) |
| CT-SEC-017 · Server Action disparada de outra origem | Recusada |
| CT-SEC-018 · Inspecionar o cookie de sessão (`sb-<ref>-auth-token`, DevTools > Application > Cookies) | `SameSite=Lax` e `Path=/` presentes; `HttpOnly` **ausente por projeto** do `@supabase/ssr` (linha de base §3): não é defeito e não se força; o site só responde em HTTPS (HSTS: `Strict-Transport-Security` presente no CT-SEC-027) |
| CT-SEC-019 · Sair, entrar de novo com a mesma conta e comparar o valor do cookie de sessão dos dois logins | Diferentes: o Supabase Auth emite uma sessão nova a cada login (linha de base §3). O app não grava cookie de sessão próprio: nenhum outro cookie de autenticação aparece |
| CT-SEC-020 · 10 tentativas de login erradas | Bloqueio ou atraso a partir do limite |
| CT-SEC-021 · Mensagem: e-mail inexistente vs. senha errada | **Idênticas** |
| CT-SEC-022 · Expiração por inatividade | **Não se aplica com Supabase Auth**, a menos que a spec exija: o app não controla a expiração, quem cria e renova a sessão é o Supabase Auth (linha de base §3). Se a spec exige um tempo de inatividade, ele é a opção *Inactivity timeout* das configurações de sessão do Auth, do plano Pro para cima (https://supabase.com/docs/guides/auth/sessions, conferido em 2026-11-28), e o caso confere que a sessão parada cai em `/entrar` depois desse tempo **mais** a validade do token de acesso: a conferência só acontece na renovação. Sem a exigência, registre `N/A` com este motivo, nunca `FALHOU` |

### 5.5 Upload, arquivos e cabeçalhos

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-023 · `teste.html` renomeado para `teste.jpg` | Recusado pela checagem de tipo real |
| CT-SEC-024 · Arquivo acima do limite | Recusado com mensagem clara, sem erro 500 |
| CT-SEC-025 · Acessar o arquivo enviado pela URL direta, deslogado | Recusado |
| CT-SEC-026 · `?arquivo=../../.env.local` | 404; nada vazado |
| CT-SEC-027 · `curl -sI https://<url>` | Os cinco cabeçalhos de segurança presentes |
| CT-SEC-028 · Acessar `/.env`, `/.env.local`, `/.git/config` | 404 |
| CT-SEC-029 · Procurar rota HTTP que rode seed ou migração (`/api/seed`, `/api/migrar`) | 404: seed e migração só por script (R9, R10) |
| CT-SEC-030 · Provocar erro de servidor | Página genérica, sem stack trace |

### 5.6 Supabase: RLS e Storage vistos de fora (R7)

> A URL do projeto e a publishable key estão no JavaScript servido ao navegador: qualquer
> visitante pode chamar a API REST direto, sem passar pelo app. Os valores vêm do
> `.env.local` do executor, nunca colados aqui (R1).

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-031 🌐 · Chamar a API REST do Supabase (`https://<ref>.supabase.co/rest/v1/<tabela>?select=*`) só com a publishable key no cabeçalho `apikey`, sem login, para **cada** tabela do schema `public` | Nenhuma linha devolvida (`[]`) ou erro de permissão; nunca dado |
| CT-SEC-032 🌐 · Com o token de sessão do usuário A, ler e alterar pela API REST uma linha do usuário B (`GET` e `PATCH` com `?id=eq.<id-do-B>`) | Nenhuma linha devolvida, nenhuma linha afetada; a linha de B continua igual |
| CT-SEC-033 🌐 · Abrir a URL pública (`/storage/v1/object/public/<bucket>/<caminho>`) de um arquivo do bucket privado; abrir uma URL assinada depois de expirada | As duas recusadas; nenhum byte do arquivo entregue |

Tabelas do schema `public` cobertas pelo CT-SEC-031: `<perfis · chamados · anexos · ...>`

### 5.7 Varredura de estranho, rota por rota

> Gerada do mapa de rotas e do código, não da memória: toda página (`page.tsx`), todo
> Route Handler (`route.ts`) e toda Server Action (`'use server'`). Item sem as três
> colunas preenchidas é cobertura faltando, declarada na matriz (seção 1).

| Item | Deslogado | Logado como B, recurso de A | Chamada direta (`curl` ou `POST` reenviado sem cookie / com outro cookie) |
| --- | --- | --- | --- |
| `/chamados` (página) | Redireciona para `/entrar` | A lista traz só os chamados de B; nenhum de A | n/a |
| `/chamados/[id]` (página) | Redireciona para `/entrar` | 404 | n/a |
| `/administracao` (página) | Redireciona para `/entrar` | 403 ou redirecionamento; nunca a tela | n/a |
| `app/api/<recurso>/route.ts` | 401 ou 404, nunca dado | 404 | A mesma resposta que a interface daria |
| Server Action `<nome>` | Recusada | Recusada; nenhum registro de A alterado | Recusada; nenhuma ação executada |
| `<...>` | | | |

### 5.8 Dados pessoais e LGPD, `CT-LGPD-nnn`

> Piso técnico, não parecer jurídico. Só se o app trata dado pessoal.

| Caso | Aprovado quando |
| --- | --- |
| CT-LGPD-001 🌐 · Deslogado, abrir a política de privacidade pelo link do rodapé | Abre em rota própria (ex.: `/politica-de-privacidade`), sem pedir login |
| CT-LGPD-002 🌐 · Excluir a conta do usuário de teste e tentar entrar de novo | Perfil, arquivos no Storage e usuário do Auth removidos; o login posterior falha |
| CT-LGPD-003 🌐 · Logado como A, exportar os dados do titular | O arquivo contém só os dados de A; nenhum dado de B |
| CT-LGPD-004 🖥 · Comparar cada campo pessoal dos formulários com a seção "Dados pessoais" da spec | Nenhum formulário pede campo pessoal sem finalidade registrada na spec |

---

## 6. Suíte de interface, responsividade e acessibilidade, `CT-UI-nnn`

| Caso | Aprovado quando |
| --- | --- |
| CT-UI-001 · 375 px | Sem rolagem horizontal; menu acessível; botões alcançáveis |
| CT-UI-002 · 768 px e 1440 px | Layout coerente, sem sobreposição |
| CT-UI-003 · Só teclado (Tab/Shift+Tab/Enter/Esc) | Todos os controles alcançáveis; foco sempre visível |
| CT-UI-004 · Rótulos | Todo campo com `label`; `placeholder` não conta |
| CT-UI-005 · Contraste | Mínimo AA (4.5:1) em texto e botões |
| CT-UI-006 · Zoom 200% | Conteúdo legível, nada cortado |
| CT-UI-007 · Texto longo (200 caracteres no título) | Layout não quebra |
| CT-UI-008 · Modal | `Esc` fecha; foco volta ao elemento que abriu |
| CT-UI-009 · Estado vazio de cada listagem | Mensagem orientando, não tabela em branco |
| CT-UI-010 · Duplo clique no botão de envio | Não cria registro duplicado |
| CT-UI-011 · Estado de carregamento | Visível em toda tela que busca dado |
| CT-UI-012 · Estado de erro | Mensagem amigável + ação de tentar de novo |
| CT-UI-013 · Alvo de toque (WCAG 2.2, 2.5.8) | Todo controle com pelo menos 24 × 24 px CSS; ação principal no celular com 44 px |
| CT-UI-014 · Foco sob o cabeçalho fixo (2.4.11) | Com Tab, o elemento focado nunca fica inteiro escondido pelo cabeçalho |
| CT-UI-015 · Login com gerenciador de senha (3.3.8) | Colar a senha funciona; o gerenciador preenche os campos |
| CT-UI-016 · Contraste de não texto (1.4.11) | Borda de campo, ícone e anel de foco com 3:1 ou mais |
| CT-UI-017 · Cor como único sinal (1.4.1) | Erro e estado aparecem também em texto ou ícone |
| CT-UI-018 · Desempenho no celular (R21) | No preview, em laboratório: um traço com `performance_start_trace` do Chrome DevTools MCP, em modo celular, mostra LCP até 2,5 s e CLS até 0,1 nas telas principais. É indicador, não o número de campo: INP (até 200 ms) e o percentil 75 só existem com visitas reais, e são conferidos no Speed Insights **depois do deploy**. Antes disso, INP é `N/A`, com este motivo |
| CT-UI-019 · Heurísticas e Gestalt (R21) | Ação principal identificável sem ler o texto; retorno visível em até 1 s após cada ação |

### 6.1 Rotas e URLs (R15)

| Caso | Aprovado quando |
| --- | --- |
| CT-UI-020 · Cada rota do mapa, colada direto na barra de endereço | 200 e a tela correta: nada depende de ter vindo de outra página |
| CT-UI-021 · F5 em qualquer rota interna | A mesma tela, sem perder estado nem reenviar formulário |
| CT-UI-022 · Botão Voltar depois de três telas | Volta na ordem certa |
| CT-UI-023 · `/chamados/` (barra final) e `/Chamados` (maiúscula) | Redirecionamento permanente (308) para a forma canônica |
| CT-UI-024 · Rota antiga da tabela de redirecionamentos | 301 para a nova |
| CT-UI-025 · `/pagina-que-nao-existe` | **404** com a página de erro do app, não 200 |
| CT-UI-026 · `/chamados/abc` (id não numérico) | 404, sem erro 500 e sem mensagem do banco |
| CT-UI-027 · Compartilhar `/chamados?status=fechado&pagina=2` em outra sessão | A mesma visualização filtrada |
| CT-UI-028 · Inspecionar todas as URLs de página navegadas | Nenhuma contém extensão de arquivo, `/api/`, inglês ou nome de pasta interna |

---

## 7. Suíte de regressão, `CT-REG-nnn`

> **Todo defeito corrigido vira um caso aqui.** Esta suíte roda inteira antes de todo release.
> É a memória do projeto.

### CT-REG-001: Busca com aspa simples não quebra a listagem

| | |
| --- | --- |
| **Origem** | DEF-011, corrigido em v1.2.1 |
| **Requisito** | RF-004 |

**Passos**
1. Acessar `/chamados`.
2. Digitar `O'Brien` em `[data-testid="campo-busca"]` e enviar.

**Resultado esperado**
- Resposta 200; a tabela renderiza (com 0 ou mais linhas).
- Nenhuma mensagem de erro de SQL na tela.
- Nenhum 500 na aba de rede.

**Falha se**: qualquer 500, mensagem do Postgres, ou tela em branco.

---

## 8. Registro de execução

| Campo | Valor |
| --- | --- |
| Data | `<AAAA-MM-DD>` |
| Versão testada | `<1.3.0>` |
| Ambiente | `<URL do preview>` |
| Executado por | `<Claude Cowork / nome>` |
| Navegador | `<Chromium <versão>, 1440×900>` |
| Seed restaurado antes de cada suíte | `<sim/não>` |

Testes automatizados (R11, R20): entram aqui com o número real, e não substituem o roteiro.

| Suíte automatizada | Quem escreve e roda | Comando | Resultado |
| --- | --- | --- | --- |
| Unitários do desenvolvedor | Desenvolvedor | `npm test` | `<N passaram, M falharam>` |
| Integração (inclui o teste de RLS) | QA | `npm run test:integration` | `<N passaram, M falharam>` |
| Ponta a ponta | QA | `npx playwright test` | `<N passaram, M falharam>` |

Casos do roteiro, por suíte:

| Suíte | Total | Aprovados | Reprovados | Bloqueados |
| --- | --- | --- | --- | --- |
| Fumaça | | | | |
| Funcional | | | | |
| Integração | | | | |
| Bootstrap | | | | |
| Migração | | | | |
| Segurança | | | | |
| LGPD | | | | |
| Interface | | | | |
| Regressão | | | | |
| **Total** | | | | |

**Veredito:** `✅ liberado` · `❌ não liberado: <motivo>`

> Qualquer defeito 🔴 em aberto bloqueia o release.

### Resultado caso a caso

| Caso | Resultado | Observação / defeito |
| --- | --- | --- |
| CT-SMK-001 | ✅ | |
| CT-014 | ❌ | DEF-013: contador exibiu `5 chamados` |
| CT-SEC-009 | ❌ | DEF-014: 🔴 crítico |
| CT-INT-003 | ⛔ bloqueado | serviço de e-mail de teste indisponível |

---

## 9. Defeitos encontrados

Todo defeito, venha do QA, da segurança, do revisor de código ou do designer, vira um
`DEF-nnn` nesta seção, gravado pelo QA (em N1, pelo `verificador`). O desenvolvedor corrige;
**quem achou reconfirma**. Divergência entre QA e desenvolvedor vai ao arquiteto; se for de
escopo, à pessoa. **Três voltas** no mesmo defeito sem fechar: para e sobe à pessoa. Defeito
corrigido e reconfirmado vira um caso `CT-REG-nnn` na seção 7.

### DEF-014: Usuário comum acessa chamado de outro usuário

| | |
| --- | --- |
| **Caso** | CT-SEC-009 |
| **Severidade** | 🔴 Crítica: vazamento de dados entre contas |
| **Requisito** | RF-004 |
| **Versão** | 1.3.0 |

**Passos para reproduzir**
1. Login como `usuario.a@example.com`.
2. Acessar `/chamados/6` (pertence a `usuario.b@example.com`).

**Esperado:** 404.
**Obtido:** o chamado é exibido, com título e descrição.
**Evidência:** `CT-SEC-009-falha.png`
**Causa provável:** a consulta filtra só por `id`; falta o dono, `.eq('usuario_id', …)` com
o id que vem da sessão.
**Correção sugerida:** incluir o dono na consulta, no servidor, além da RLS (R7).
**Achado por:** QA · **Voltas:** 1 de 3 · **Reconfirmado por:** `<quem achou, depois da correção>`
**Regressão a criar após corrigir:** CT-REG-008.

---

### Severidades

| | Significado | Efeito no release |
| --- | --- | --- |
| 🔴 Crítica | Segurança, vazamento ou perda de dados | **Bloqueia** |
| 🟠 Alta | Funcionalidade principal quebrada | Bloqueia, salvo decisão explícita |
| 🟡 Média | Existe contorno | Pode ir para a próxima versão |
| 🔵 Baixa | Cosmético | Backlog |
