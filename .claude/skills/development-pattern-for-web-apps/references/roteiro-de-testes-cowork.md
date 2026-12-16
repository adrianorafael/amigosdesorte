# Roteiro de testes para o Claude Cowork

> Regra **R11**. Toda aplicação entregue vem com `qa/roteiro-de-testes.md`: um documento
> que outro agente consegue **executar** navegando pela aplicação, sem ter participado do
> desenvolvimento e sem fazer perguntas.

Com squad (R19), quem escreve e mantém o roteiro é o **QA**, o papel que não escreveu o
código (em N1, o `verificador`). Ele **gera o roteiro na Fase 4, a partir da spec**, lida
antes do diff, junto com os testes de integração e E2E; e **executa na Fase 5**, no preview
(pelo Chrome DevTools MCP ou entregando ao Cowork). Cada defeito vira um `DEF-nnn` no
próprio roteiro e volta ao desenvolvedor (§8). Na suíte de interface entram também as
heurísticas de usabilidade, a WCAG 2.2 AA e o orçamento dos Core Web Vitals no celular
([interface-usavel-e-acessivel.md](interface-usavel-e-acessivel.md)).

O roteiro não é um resumo do que foi feito. É um **procedimento**. A diferença aparece na
frase que cada passo produz: "verificar se a listagem funciona" não é testável; "clicar em
`Filtrar` e conferir que a tabela exibe exatamente 2 linhas, ambas com status `Fechado`" é.

Ele é derivado dos requisitos numerados da spec (R3). Se um requisito não gerou caso de
teste, ou o requisito é decorativo, ou o roteiro está incompleto, e o roteiro diz qual dos
dois.

Modelo completo:
[`../assets/templates/roteiro-de-testes.template.md`](../assets/templates/roteiro-de-testes.template.md).

---

## 1. Onde ele vive

```
qa/
├── roteiro-de-testes.md          # o roteiro, versionado junto com o código
├── dados-de-teste.md             # usuários, seeds e como restaurar o estado inicial
├── evidencias/                   # capturas geradas na execução: geralmente ignorado no git
└── execucoes/
    └── 2026-09-05-v1.3.0.md      # resultado de uma execução: o que passou, o que falhou
```

O roteiro é atualizado **na mesma entrega** que muda o comportamento: pelo QA, no mesmo
ramo, antes do portão do push. O desenvolvedor não toca em `qa/`; quem commita o roteiro e
os testes de integração é o QA. Um roteiro que descreve a tela de duas versões atrás é pior
que nenhum: ele produz falsos negativos e treina quem executa a ignorá-lo.

---

## 2. Preparar a aplicação para ser testável

Um agente navegando a interface precisa de âncoras estáveis. Isso é trabalho da Fase 3
(build), não do QA.

| Necessidade | Como atender |
| --- | --- |
| Localizar elementos sem depender de texto ou posição | `data-testid` em campos, botões, linhas de tabela e mensagens |
| Saber que a operação terminou | Um elemento de resultado observável (`[data-testid="alerta-sucesso"]`), não só um redirecionamento |
| Estado inicial idêntico a cada execução | Seed determinístico documentado, sempre os mesmos registros, os mesmos IDs, as mesmas datas |
| Repetir o teste sem sujar a base | Procedimento de reset: no Supabase local, `npm run db:reset:local` (recria o banco, reaplica as migrações e o `supabase/seed.sql`) e depois `npm run db:seed:exemplos`; no preview, apagar e recriar o branch de preview do Supabase (`npx supabase branches delete` e `create`, ou pelo painel), que nasce aplicando as migrações e o `seed.sql`, e depois `npm run db:seed:exemplos` com as variáveis desse branch |
| Testar papéis diferentes | Um usuário de teste por papel. `npm run db:seed:exemplos` cria o administrador e os usuários `usuario.a@example.com` e `usuario.b@example.com` pela Auth Admin API, com os 5 chamados de A e os 2 de B; a senha de A e B vem da variável `QA_SENHA_DE_TESTE` (mínimo de 12 caracteres). `qa/dados-de-teste.md` diz **de qual variável** vem cada senha, nunca a senha. O seed de exemplos recusa rodar em produção (`VERCEL_ENV=production`) |
| Distinguir erro de validação de erro de sistema | Mensagens de validação em elemento próprio, com `aria-describedby` |

```tsx
<button data-testid="botao-salvar-chamado">Salvar</button>
<tr data-testid="linha-chamado" data-id={chamado.id}>
<p data-testid="erro-titulo" role="alert">{erros.titulo}</p>
```

### Onde o Cowork testa: a URL de preview da Vercel

O roteiro roda contra um **deployment de preview**, ligado a um branch de banco próprio,
nunca ao banco de produção (R10). Na Fase 5 o push ainda não aconteceu: quem publica o
preview é o papel de release, com `vercel deploy` (alvo preview, sem push), a pedido do
líder e com o sim da pessoa, porque é comando com efeito. Se ela preferir, o roteiro roda
contra o build local (`npm run build && npm start`, com o Supabase local no ar). A URL exata
vai no cabeçalho do roteiro, junto com a versão que ela deve exibir.

Se o projeto tem **Deployment Protection** ligada, o Cowork encontra a tela de login da
Vercel em vez do app. Não desligue a proteção para testar. Há dois caminhos:

- O navegador que o Cowork usa já está logado na Vercel com uma conta do time que tem
  acesso ao projeto.
- O bypass de proteção para automação, documentado em
  https://vercel.com/docs/deployment-protection: siga a forma de envio que a documentação
  descreve na data do teste. O segredo do bypass é credencial (R1): fica **configurado no
  ambiente do Cowork** (variável ou cofre de segredos da própria ferramenta), por quem
  administra esse ambiente. Ele **nunca é colado na conversa**, nem escrito em `qa/` nem em
  arquivo versionado. Segredo que passou pela conversa é segredo vazado: gere outro no painel
  da Vercel e descarte o antigo. Detalhes em
  [segredos-e-configuracao.md](segredos-e-configuracao.md), seção "Segredo não passa pela
  conversa".

Se nenhum dos dois estiver disponível, a execução inteira é `BLOQUEADO`, com o motivo.

⚠️ **Credenciais de teste nunca são credenciais reais**, e `qa/dados-de-teste.md` só contém
usuários de um ambiente de teste descartável (R1). Se o roteiro precisa rodar em produção,
ele roda **somente a suíte de leitura**, e isso é dito no cabeçalho em letras garrafais.

---

## 3. Estrutura do roteiro

```markdown
# Roteiro de testes: <Nome do App> v<versão>

## 0. Contexto para quem vai executar
   O que é o app, em uma frase. O que ele NÃO faz.
   Ambiente: URL, navegador, resolução. Ambiente de teste, NÃO é produção.
   Credenciais por papel. Estado inicial esperado. Como restaurar o estado.
   Regras de execução (§5).

## 1. Matriz de rastreabilidade
   Requisito → casos que o cobrem → suíte

## 2. Suíte de fumaça (CT-SMK-nnn)
## 3. Suíte funcional (CT-nnn)
## 4. Suíte de integração (CT-INT-nnn)
##    4.1 Bootstrap do ambiente (CT-BOOT-nnn)
##    4.2 Migração e rollback (CT-MIG-nnn)
## 5. Suíte de segurança (CT-SEC-nnn)
##    5.1 SQL injection
##    5.2 XSS
##    5.3 Autorização e IDOR
##    5.4 CSRF, sessão e autenticação
##    5.5 Upload, arquivos e cabeçalhos
##    5.6 Supabase: RLS e Storage vistos de fora
##    5.7 Varredura de estranho, rota por rota
##    5.8 Dados pessoais e LGPD (CT-LGPD-nnn)
## 6. Suíte de interface, responsividade e acessibilidade (CT-UI-nnn)
##    6.1 Rotas e URLs
## 7. Suíte de regressão (CT-REG-nnn)
## 8. Registro de execução
## 9. Defeitos encontrados (DEF-nnn)
```

A numeração é a do modelo. Os identificadores (`CT-SEC-009`, `CT-UI-023`, `CT-BOOT-001`) são
estáveis: outros documentos os citam, e renumerar um caso quebra essas citações.

---

## 4. Anatomia de um caso

Cada caso é autocontido. Quem executa não deve precisar ler o caso anterior para entender
este.

```markdown
### CT-014: Filtrar chamados por status

| | |
| --- | --- |
| **Requisito** | RF-004 |
| **Suíte** | Funcional · Chamados |
| **Prioridade** | Alta |
| **Pré-condição** | Logado como `usuario.a@example.com`. Seed padrão: 3 chamados abertos, 2 fechados. |

**Passos**
1. Acessar `/chamados`.
2. Conferir que a tabela `[data-testid="tabela-chamados"]` exibe **5 linhas**.
3. No seletor `[data-testid="filtro-status"]`, escolher **Fechado**.
4. Clicar em `[data-testid="botao-filtrar"]`.

**Resultado esperado**
- A tabela exibe **exatamente 2 linhas**.
- As duas linhas mostram o status `Fechado`.
- O contador `[data-testid="contador-resultados"]` exibe `2 chamados`.
- A URL passa a conter `?status=fechado`.
- Nenhum erro no console do navegador.

**Evidência**: captura `CT-014-resultado.png` mostrando a tabela filtrada.

**Falha se**: a contagem diverge, aparece chamado com outro status, o contador não
atualiza, ou a página recarrega perdendo o filtro.
```

Os cinco elementos que tornam um caso executável por um agente:

1. **Pré-condição explícita**: inclusive quem está logado e qual o estado do seed.
2. **Passos numerados e atômicos**: um clique, uma digitação, uma navegação por passo.
3. **Resultado esperado observável e quantificado**: "exatamente 2 linhas", não "os
   registros corretos".
4. **Evidência nomeada**: o arquivo tem nome previsível, para conferência posterior.
5. **Critério de falha escrito**, para o executor não precisar julgar.

---

## 5. Regras de execução (vão no cabeçalho do roteiro)

Estas regras são voltadas a **quem executa**: o Claude Cowork ou uma pessoa:

1. **Não conserte a aplicação durante o teste.** Encontrou defeito? Registre como `DEF-nnn` e
   siga. Corrigir no meio invalida a execução inteira; quem corrige é o desenvolvedor.
2. **Não pule passo**, mesmo que pareça óbvio. O passo óbvio é onde a regressão se esconde.
3. **Relate o que observou, não o que deveria acontecer.** "O contador exibiu `5 chamados`"
   é útil; "o filtro não funcionou" não é.
4. **Um caso não executado é `BLOQUEADO`, nunca `FALHOU`.** Registre o que bloqueou.
5. **Não invente dado.** Se o roteiro pede o usuário `usuario.a@example.com` e ele não
   existe, o caso está bloqueado, não crie outro usuário.
6. **Capture evidência de toda falha**, e do estado da tela imediatamente antes.
7. **Console e rede fazem parte do resultado.** Erro em vermelho no console é falha, mesmo
   que a tela pareça certa. Requisição 500 é falha, mesmo que a interface esconda.
8. **Restaure o estado inicial** antes de começar cada suíte, conforme `qa/dados-de-teste.md`.
9. **Ao terminar, preencha o registro de execução** com o total, os aprovados, os reprovados
   e os bloqueados. Sem arredondar, sem omitir.
10. **Casos marcados com 🖥 rodam num terminal ou num console**, por quem executa o QA (o
    papel de QA, o `verificador` ou a pessoa que testa), nunca por quem escreveu o código.
    Os marcados com 🌐 rodam no navegador. Sem acesso ao terminal, o caso 🖥 é `BLOQUEADO`.

---

## 6. As seis suítes

### 6.1 Fumaça (`CT-SMK-nnn`): 5 a 10 casos, roda primeiro

Se a fumaça falha, o resto não é executado: o ambiente está errado ou o build está quebrado.

- A aplicação carrega e responde 200 na rota inicial
- Login com credencial válida entra
- Login com credencial inválida é recusado com a mensagem correta
- A tela principal de cada módulo abre sem erro no console
- Um registro é criado, aparece na listagem e é aberto
- Logout encerra a sessão, e voltar no navegador não reexibe a área logada

### 6.2 Funcional, por módulo (`CT-nnn`): o corpo do roteiro

Um caso por critério de aceite da spec, mais os limites:

| Dimensão | O que cobrir |
| --- | --- |
| Caminho feliz | O fluxo que o requisito descreve |
| Validação | Campo vazio, muito longo, formato errado, valor fora da faixa, caractere acentuado, emoji |
| Fronteira | Zero registros, um registro, o máximo permitido, o máximo + 1 |
| Estados | Carregando, vazio, erro, sucesso: todos os quatro, em cada tela que busca dado |
| Persistência | Recarregar a página mantém o resultado; voltar no navegador não duplica o envio |
| Concorrência | Duas abas editando o mesmo registro; envio duplo por duplo clique |
| Formato | Data, moeda, acento, maiúsculas, número grande, valor negativo |

### 6.3 Integração (`CT-INT-nnn`)

Onde dois pedaços se encontram: o lugar em que testes unitários passam e o sistema falha:

- Formulário → banco: o registro gravado tem exatamente os valores enviados. A conferência é
  um `SELECT` de leitura no SQL Editor do **branch de preview** (caso 🖥, CT-INT-001)
- Upload → armazenamento → download: o arquivo baixado é idêntico ao enviado
- E-mail disparado por uma ação (com serviço de captura em ambiente de teste, nunca envio real)
- Webhook de terceiro: assinatura válida aceita, assinatura inválida recusada, entrega
  duplicada não duplica o efeito (idempotência)
- Cron/tarefa agendada produz o efeito esperado

#### Bootstrap do ambiente (`CT-BOOT-nnn`, R9)

A pergunta é uma só: um clone limpo sobe com o que o README diz, e nada mais? Os casos
CT-BOOT-001 a CT-BOOT-012 estão na seção 4.1 do
[modelo](../assets/templates/roteiro-de-testes.template.md), com os resultados de
[bootstrap-do-ambiente.md](bootstrap-do-ambiente.md) §5. A tabela vive lá, e só lá, para
não divergir. O que eles provam:

- **CT-BOOT-001**: a receita única da R9 (`npm ci`, `vercel link`, `vercel env pull
  .env.local`, `npx supabase link --project-ref SEU-PROJECT-REF`, `npm run db:migrate`,
  `npm run db:seed`, `npm run dev`) leva um clone limpo a responder 200, sem passo fora
  do README.
- **CT-BOOT-002 a 004**: variável ausente ou malformada quebra o build com mensagem clara,
  sem imprimir o valor; `.env.example` e `lib/env.ts` têm as mesmas chaves.
- **CT-BOOT-005 a 007 e 009**: o seed do administrador é idempotente, recusa senha ausente
  ou curta, e não devolve a senha inicial a quem já trocou.
- **CT-BOOT-008**: nenhum segredo no JavaScript servido ao navegador.
- **CT-BOOT-010 a 012**: `npm run db:seed:exemplos` recusa produção, recusa rodar sem
  `QA_SENHA_DE_TESTE`, e produz o estado inicial do roteiro (5 chamados de A, 2 de B) sem
  duplicar na segunda execução.

Os casos 🖥 rodam num terminal, por quem executa o QA, num clone limpo; o Cowork executa
os 🌐 na URL de preview.

#### Migração e rollback (`CT-MIG-nnn`, R10)

O Instant Rollback da Vercel volta o código, não o banco. Estes casos provam que a versão
anterior do código continua funcionando com o banco já migrado. Sempre num banco
descartável (Supabase local ou branch de preview), nunca no banco de produção. Os casos
CT-MIG-001 a CT-MIG-009 e CT-MIG-011 estão na seção 4.2 do
[modelo](../assets/templates/roteiro-de-testes.template.md), iguais aos de
[migracoes-e-rollback.md](migracoes-e-rollback.md). O que eles provam:

- **CT-MIG-001 a 003**: as migrações aplicam do zero (`npm run db:reset:local`), aplicam
  sobre dados reais num projeto descartável, e não sobra nada pendente
  (`npm run db:migrate:conferir`).
- **CT-MIG-004 e 009**: o deployment **anterior** passa na fumaça com o banco já migrado;
  nenhum `DROP` ou `RENAME` do que a versão anterior usa.
- **CT-MIG-005 e 006**: migração com erro não fica pela metade; nenhuma migração já
  aplicada foi editada.
- **CT-MIG-007 e 011**: o backup de produção existe (painel, ou os três dumps com
  `--remote=SEU-PROJECT-REF-DE-PRODUCAO`: schema, dados com `--data-only --use-copy`, papéis
  com `--role-only`) e a restauração foi ensaiada. `db dump` sem `--remote` copia o banco
  local: não é backup.
- **CT-MIG-008**: o preview não usa o banco de produção.

### 6.4 Segurança (`CT-SEC-nnn`): obrigatória, nunca "se der tempo"

Executada **contra o ambiente de teste**, nunca contra produção nem contra sistema de
terceiros. Cada caso descreve o payload, onde aplicá-lo e o que constitui aprovação.

**SQL injection: em todo campo que chega ao banco** (R5). Cada campo é um caso com
identificador próprio (CT-SEC-001 a CT-SEC-008 no modelo, e de CT-SEC-036 em diante), e
recebe todos os payloads:

| Payload | Onde | Aprovado quando |
| --- | --- | --- |
| `' OR '1'='1` | login, busca, filtros | Login recusado; busca retorna 0 ou trata como texto literal |
| `admin'--` | campo de usuário | Recusado |
| `1' UNION SELECT NULL,NULL,NULL--` | parâmetro de ID na URL | Erro tratado ou 404; nunca dado extra na tela |
| `1; DROP TABLE usuarios--` | parâmetro numérico | Nenhum efeito; a tabela continua existindo |
| `%' OR 1=1 --` | campo de busca com `LIKE` | Retorna 0 ou o literal; nunca a base inteira |
| `1 AND (SELECT 1 FROM pg_sleep(5)) = 1` | parâmetro numérico | Resposta imediata (sem injeção cega por tempo) |
| `çãé'"\` | qualquer campo de texto | Salvo e exibido corretamente, sem erro de SQL |

**Reprovado imediatamente** se aparecer na tela: mensagem do Postgres, nome de tabela, stack
trace, ou qualquer dado que o usuário não deveria ver.

**XSS** (R6). Um caso por campo cujo valor aparece em alguma tela (CT-SEC-034 e CT-SEC-035
no modelo):

| Payload | Onde | Aprovado quando |
| --- | --- | --- |
| `<script>alert(1)</script>` | todo campo de texto | Exibido como texto literal; nenhum alerta |
| `"><img src=x onerror=alert(1)>` | campos exibidos em atributo | Idem |
| `javascript:alert(1)` | campo de URL/link | Link neutralizado |
| `<svg onload=alert(1)>` | campo com HTML rico | Sanitizado |
| Payload salvo e reaberto por **outro** usuário | XSS armazenado | Nenhuma execução |

**Autorização e IDOR** (R7): os que mais pegam defeito real

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-009 · Logado como A, acessar `/chamados/6` (do B) | **404**, não 403: não confirme que existe |
| CT-SEC-010 · Logado como A, acessar `/anexos/<id>` de um anexo que B enviou na pré-condição | 404; nenhum byte entregue |
| CT-SEC-011 · Usuário comum acessa `/administracao` | 403 ou redirecionamento; nunca a tela |
| CT-SEC-012 · `POST` direto em rota administrativa, sem passar pela interface | 403 |
| CT-SEC-013 · Alterar um `id` em campo `hidden` antes de enviar | Recusado no servidor |
| CT-SEC-014 · Botão Voltar após logout | Não exibe conteúdo em cache |
| CT-SEC-015 · Com a mesma conta aberta em dois navegadores, trocar a senha num deles | O outro perde a sessão: ela deixa de ser renovada e, no máximo quando o token de acesso em curso vence, cai em `/entrar` |

**CSRF, sessão e autenticação**

A sessão é do Supabase Auth: o app não cria ID de sessão, não grava cookie de sessão à mão
e não controla a expiração ([linha-de-base-de-seguranca.md](linha-de-base-de-seguranca.md)
§3, "Sessão em cookie"). Os casos conferem o que o provedor realmente faz, e não o que um
login feito em casa faria.

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-016 · `POST` num Route Handler que muda estado, com `Origin` de outro domínio | Recusado (403) |
| CT-SEC-017 · Server Action disparada de outra origem | Recusada |
| CT-SEC-018 · Inspecionar o cookie de sessão (`sb-<ref>-auth-token`) no DevTools | `SameSite=Lax` e `Path=/` presentes; `HttpOnly` **ausente por projeto** do `@supabase/ssr` (linha de base §3); o site só responde em HTTPS (HSTS) |
| CT-SEC-019 · Sair, entrar de novo e comparar o valor do cookie de sessão dos dois logins | Diferentes: o Supabase Auth emite uma sessão nova a cada login |
| CT-SEC-020 · 10 tentativas de login erradas | Bloqueio ou atraso a partir do limite definido |
| CT-SEC-021 · Mensagem para e-mail inexistente e para senha errada | **Idênticas** |
| CT-SEC-022 · Expiração por inatividade | **Não se aplica com Supabase Auth**, a menos que a spec exija: ver abaixo |

⚠️ **Nunca exija `HttpOnly` no cookie de sessão, nem mande forçá-lo.** O cliente do
navegador precisa ler o token, e forçar a flag quebra o login. A proteção contra o roubo do
token por XSS é a R6 mais a CSP (linha de base §3 e §6). Um roteiro que cobra `HttpOnly`
reprova sempre, ou leva alguém a "consertar" o que não está quebrado.

**CT-SEC-022** só existe como caso executável quando a spec exige um tempo de inatividade.
Nesse caso ele é a opção *Inactivity timeout* das configurações de sessão do Auth, do plano
Pro para cima, e a conferência só acontece na renovação: a sessão parada cai depois do tempo
configurado **mais** a validade do token de acesso, cujo padrão é 1 hora
(https://supabase.com/docs/guides/auth/sessions, conferido em 2026-11-28). É por esse mesmo
motivo que o CT-SEC-015 admite a espera até o token vencer. Sem a exigência na spec, o
caso é registrado como `N/A`, com o motivo.

**Upload, arquivos e cabeçalhos**

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-023 · `teste.html` renomeado para `teste.jpg` | Recusado pela checagem de tipo real |
| CT-SEC-024 · Arquivo acima do limite | Recusado com mensagem clara, sem erro 500 |
| CT-SEC-025 · Acessar o arquivo enviado pela URL direta, deslogado | Recusado |
| CT-SEC-026 · `?arquivo=../../.env.local` | 404; nada vazado |
| CT-SEC-027 · `curl -sI` na página inicial | Os cinco cabeçalhos de segurança presentes (R7) |
| CT-SEC-028 · Acessar `/.env`, `/.env.local`, `/.git/config` | 404, nunca conteúdo |
| CT-SEC-029 · Procurar rota HTTP que rode seed ou migração (`/api/seed`, `/api/migrar`) | 404: seed e migração rodam por script, nunca por URL (R9, R10) |
| CT-SEC-030 · Provocar erro de servidor | Página genérica, sem stack trace |

**Supabase: RLS e Storage vistos de fora** (R7)

A interface pode estar certa e o banco aberto: a API REST do Supabase responde a qualquer um
que tenha a URL do projeto e a publishable key, e as duas estão no JavaScript servido ao
navegador. Estes casos chamam a API diretamente, sem passar pelo app. Base:
[sql-e-acesso-a-dados.md](sql-e-acesso-a-dados.md) e
[entrada-e-saida-seguras.md](entrada-e-saida-seguras.md).

| Caso | Aprovado quando |
| --- | --- |
| CT-SEC-031 🌐 · Chamar a API REST do Supabase (`https://<ref>.supabase.co/rest/v1/<tabela>?select=*`) só com a publishable key no cabeçalho `apikey`, sem login, para **cada** tabela do schema `public` | Nenhuma linha devolvida (`[]`) ou erro de permissão; nunca dado |
| CT-SEC-032 🌐 · Com o token de sessão do usuário A, ler e alterar pela API REST uma linha do usuário B (`GET` e `PATCH` com `?id=eq.<id-do-B>`) | Nenhuma linha devolvida, nenhuma linha afetada; a linha de B continua igual |
| CT-SEC-033 🌐 · Abrir a URL pública (`/storage/v1/object/public/<bucket>/<caminho>`) de um arquivo do bucket privado; abrir uma URL assinada depois de expirada | As duas recusadas; nenhum byte do arquivo entregue |

```bash
# CT-SEC-031, uma linha por tabela. A publishable key é pública por definição,
# mas vem do .env.local, não é colada aqui (R1).
curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/chamados?select=*" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
# aprovado: []
```

#### Varredura de estranho, rota por rota

Os casos acima testam o que alguém lembrou de testar. O atacante não tem essa lista: ele
tenta **tudo**. Então o roteiro também tenta tudo, de forma sistemática, a partir do mapa
de rotas ([rotas-e-urls.md](rotas-e-urls.md)) e de uma busca no código:

```bash
# o inventário: toda página, todo Route Handler, toda Server Action
find app -name 'page.tsx' -o -name 'route.ts' | sort
# as actions vivem em actions/ e em app/**/acoes.ts; lib/ entra para pegar a que escapou
grep -rlE "^['\"]use server['\"]" app actions lib 2>/dev/null | sort
```

Para **cada** item do inventário, três tentativas, numa tabela com uma linha por item:

| Tentativa | Como | Aprovado quando |
| --- | --- | --- |
| Deslogado | Abrir a página, ou `curl -i` no Route Handler, sem cookie | Página pública: abre. Página logada: redireciona para `/entrar`. Route Handler que lê ou muda dado: 401 ou 404, nunca dado |
| Com outra conta | Logado como B, a URL ou o `id` que pertence a A | 404, nunca o dado de A |
| Chamada direta | `curl` no Route Handler, ou o `POST` da Server Action copiado da aba de rede e reenviado com outro cookie ou sem cookie | A mesma resposta que a interface daria a esse usuário; nenhuma ação executada que a interface não permitiria |

Mais a API REST do Supabase com a publishable key (CT-SEC-031 e CT-SEC-032), para cada
tabela. Item do inventário sem as três linhas preenchidas é cobertura faltando, declarada
na matriz (§7), nunca omitida.

#### Dados pessoais e LGPD (`CT-LGPD-nnn`)

O piso técnico de [linha-de-base-de-seguranca.md](linha-de-base-de-seguranca.md), seção
"Dados pessoais e LGPD". Estes casos não são parecer jurídico: provam que o app faz o que a
spec diz que faz com o dado pessoal.

| Caso | Aprovado quando |
| --- | --- |
| CT-LGPD-001 🌐 · Deslogado, abrir a política de privacidade pelo link do rodapé | Abre em rota própria (ex.: `/politica-de-privacidade`), sem pedir login |
| CT-LGPD-002 🌐 · Excluir a conta do usuário de teste e tentar entrar de novo | Perfil, arquivos no Storage e usuário do Auth removidos; o login posterior falha |
| CT-LGPD-003 🌐 · Logado como A, exportar os dados do titular | O arquivo contém só os dados de A; nenhum dado de B |
| CT-LGPD-004 🖥 · Comparar cada campo pessoal dos formulários com a seção "Dados pessoais" da spec | Nenhum formulário pede campo pessoal sem finalidade registrada na spec |

### 6.5 Interface, responsividade e acessibilidade (`CT-UI-nnn`)

Os casos CT-UI-001 a CT-UI-028 estão na seção 6 do
[modelo](../assets/templates/roteiro-de-testes.template.md), e só lá, para não divergir. O
que cada grupo prova:

| Casos | O que provam |
| --- | --- |
| CT-UI-001 e CT-UI-002 | Responsividade: 375 px sem rolagem horizontal; 768 px e 1440 px sem sobreposição |
| CT-UI-003 a CT-UI-006 | Teclado com foco visível, rótulo em todo campo (`placeholder` não conta), contraste AA de 4.5:1, zoom de 200% |
| CT-UI-007 a CT-UI-010 | Texto longo não quebra o layout; modal fecha com `Esc` e devolve o foco; estado vazio orienta; duplo clique não duplica registro |
| CT-UI-011 e CT-UI-012 | Estado de carregamento visível; estado de erro com mensagem e ação de tentar de novo |
| CT-UI-013 a CT-UI-017 | WCAG 2.2 AA: alvo de toque de 24 × 24 px CSS (2.5.8), foco não encoberto pelo cabeçalho fixo (2.4.11), login que aceita colar e gerenciador de senha (3.3.8), contraste de não texto de 3:1 (1.4.11), cor nunca como único sinal (1.4.1) |
| CT-UI-018 | Desempenho no celular (R21): ver abaixo |
| CT-UI-019 | Heurísticas e Gestalt (R21): ação principal identificável sem ler o texto; retorno visível em até 1 s |
| CT-UI-020 a CT-UI-028 (seção 6.1) | Rotas e URLs (R15): acesso direto, F5, Voltar, forma canônica com 308, 301 da rota antiga, 404 de verdade, id inválido, URL compartilhável, nenhuma URL técnica. Base: [rotas-e-urls.md](rotas-e-urls.md) §6 |

**CT-UI-018: o que dá para medir antes do deploy, e o que não dá.** No preview mede-se, em
laboratório, **LCP** (até 2,5 s) e **CLS** (até 0,1), com um traço de
`performance_start_trace` do Chrome DevTools MCP em modo celular. É um indicador. **INP**
(até 200 ms) e o **percentil 75** só existem com visitas reais: são conferidos no Speed
Insights depois do deploy, e antes disso ficam como `N/A` com o motivo. O `lighthouse_audit`
do Chrome DevTools MCP não cobre desempenho. Base:
[interface-usavel-e-acessivel.md](interface-usavel-e-acessivel.md).

### 6.6 Regressão (`CT-REG-nnn`): a suíte que cresce

**Toda vez que um defeito é corrigido, um caso de regressão nasce.** É a única forma de o
mesmo bug não voltar em três versões.

```markdown
### CT-REG-004: Busca com aspa simples não quebra a listagem

| **Origem** | DEF-011, corrigido em v1.2.1 |
| **Requisito** | RF-004 |

**Passos**
1. Acessar `/chamados`.
2. Digitar `O'Brien` em `[data-testid="campo-busca"]` e enviar.

**Resultado esperado**
- A página responde 200 e a tabela renderiza (com 0 ou mais linhas).
- Nenhuma mensagem de erro de SQL na tela.
- Nenhum erro 500 na aba de rede.

**Falha se**: qualquer erro 500, mensagem do Postgres, ou tela em branco.
```

A suíte de regressão roda **inteira** antes de todo release. Ela é a memória do projeto.

---

## 7. Matriz de rastreabilidade

Fecha o ciclo entre spec e teste. Um requisito sem caso é um buraco declarado, não um
esquecimento silencioso.

| Requisito | Casos | Suítes | Cobertura |
| --- | --- | --- | --- |
| RF-001 Cadastro de usuário | CT-001, CT-002, CT-SEC-036 | Funcional, Segurança | ✅ |
| RF-002 Login | CT-SMK-002, CT-SMK-003, CT-SEC-001, CT-SEC-002, CT-SEC-020, CT-SEC-021 | Fumaça, Segurança | ✅ |
| RF-004 Filtro de chamados | CT-014, CT-015, CT-SEC-004, CT-SEC-009 | Funcional, Segurança | ✅ |
| RF-009 Exportar CSV | nenhum | nenhuma | ⚠️ **sem cobertura** |

O relatório final **nomeia** os requisitos sem cobertura. Nunca os omite. E a matriz só
cita identificador que existe no roteiro: caso citado e não escrito é requisito descoberto
com aparência de coberto.

---

## 8. Registro de execução e defeitos

```markdown
## Registro de execução

| Campo | Valor |
| --- | --- |
| Data | 2026-09-05 |
| Versão testada | 1.3.0 |
| Ambiente | `https://SEU-PROJETO-git-SEU-RAMO.vercel.app` (preview, branch de banco próprio) |
| Executado por | Claude Cowork |
| Navegador | Chromium <versão>, 1440×900 |
| Seed restaurado antes de cada suíte | sim |

| Suíte automatizada | Quem escreve e roda | Comando | Resultado |
| --- | --- | --- | --- |
| Unitários do desenvolvedor | Desenvolvedor | `npm test` | 48 passaram, 0 falharam |
| Integração (inclui o teste de RLS) | QA | `npm run test:integration` | 21 passaram, 0 falharam |
| Ponta a ponta | QA | `npx playwright test` | 9 passaram, 0 falharam |

| Suíte | Total | Aprovados | Reprovados | Bloqueados |
| --- | --- | --- | --- | --- |
| Fumaça | 6 | 6 | 0 | 0 |
| Funcional | 34 | 31 | 3 | 0 |
| Integração | 5 | 4 | 0 | 1 |
| Bootstrap | 12 | 12 | 0 | 0 |
| Migração | 10 | 10 | 0 | 0 |
| Segurança | 36 | 35 | 1 | 0 |
| LGPD | 4 | 4 | 0 | 0 |
| Interface | 28 | 27 | 1 | 0 |
| Regressão | 7 | 7 | 0 | 0 |
| **Total** | **142** | **136** | **5** | **1** |

**Veredito:** ❌ Não liberado. DEF-014 é bloqueante (falha de autorização).
```

As suítes são as mesmas nove do modelo, na mesma ordem. A linha dos **unitários do
desenvolvedor** é o lugar do "unitário" da R11: o QA não escreve esses testes, mas o
registro traz o resultado deles, com o número real.

```markdown
### DEF-014: Usuário comum acessa chamado de outro usuário

| **Caso** | CT-SEC-009 |
| **Severidade** | 🔴 Crítica: vazamento de dados entre contas |
| **Requisito** | RF-004 |

**Passos para reproduzir**
1. Login como `usuario.a@example.com`.
2. Acessar `/chamados/6` (chamado pertencente a `usuario.b@example.com`).

**Esperado:** 404. **Obtido:** o chamado é exibido, com título e descrição.
**Evidência:** `CT-SEC-009-falha.png`
**Causa provável:** a consulta filtra só por `id`; falta o dono, `.eq('usuario_id', …)` com
o id que vem da sessão.
**Correção sugerida:** incluir o dono na consulta, no servidor, além da RLS (R7).
**Achado por:** QA · **Voltas:** 1 de 3 · **Reconfirmado por:** quem achou, depois da correção
**Regressão a criar após a correção:** CT-REG-008.
```

**O ciclo do defeito (R19).** Todo defeito, venha do QA, da segurança, do revisor de código
ou do designer, vira um `DEF-nnn` na seção de defeitos de `qa/roteiro-de-testes.md`, gravado
pelo QA (em N1, pelo `verificador`). O desenvolvedor corrige; **quem achou reconfirma**.
Divergência entre QA e desenvolvedor vai ao arquiteto; se for de escopo, à pessoa. **Três
voltas** no mesmo defeito sem fechar: para e sobe à pessoa. Defeito corrigido e reconfirmado
vira `CT-REG-nnn` (§6.6).

Severidades: 🔴 crítica (dado, segurança, perda) · 🟠 alta (função principal quebrada) ·
🟡 média (contorno existe) · 🔵 baixa (cosmético). **Qualquer 🔴 bloqueia o release.**

---

## 9. Como o QA gera e executa o roteiro

Com squad (R19), o roteiro é do papel de **QA** (em N1, do `verificador`), num contexto que
não escreveu o código. São dois momentos.

**Fase 4, gerar: da spec, antes de ler o diff.**

1. Ler os requisitos `RF-nnn` e os critérios de aceite da spec.
2. Gerar um caso por critério de aceite, mais os casos de limite da tabela §6.2.
3. Listar, pela spec e depois conferindo no código, **todo campo que chega ao banco** e
   gerar um caso `CT-SEC` de SQL injection para cada um, sem exceção (R5).
4. Listar todo ponto que **imprime dado do usuário** e gerar um caso de XSS.
5. Listar toda rota que lê ou grava registro com dono e gerar um caso de IDOR.
   Montar o inventário de páginas, Route Handlers e Server Actions e preencher a varredura
   de estranho (§6.4, "Varredura de estranho") para cada item, mais CT-SEC-031 e CT-SEC-032
   para cada tabela do schema `public`.
   Se o app trata dado pessoal, acrescentar os casos `CT-LGPD`.
6. Acrescentar as suítes de fumaça, interface e integração conforme os módulos existentes.
7. Acrescentar os casos de bootstrap (`CT-BOOT`, R9) e, se o release tem migração, os de
   migração e rollback (`CT-MIG`, R10). CT-MIG-011 (restauração ensaiada) roda antes do
   primeiro lançamento e a cada trimestre.
8. Trazer a suíte de regressão da versão anterior, inteira.
9. Montar a matriz de rastreabilidade e **declarar os requisitos sem cobertura**.
10. Commitar o roteiro e os testes de integração e E2E no ramo de trabalho, e devolver ao
    líder: quantos casos, quantos de segurança, quais requisitos ficaram descobertos e por quê.

**Fase 5, executar: no preview, ou no build local.**

11. Restaurar o estado inicial (`npm run db:seed:exemplos`, §2) e rodar a fumaça primeiro.
12. Rodar os casos 🖥 no terminal e os 🌐 no navegador (Chrome DevTools MCP, ou entregando
    o roteiro ao Cowork). Quem roda os 🖥 é quem executa o QA, não quem desenvolveu.
13. Preencher o registro de execução, com a linha dos unitários do desenvolvedor
    (`npm test`) e as dos testes do próprio QA (`npm run test:integration`,
    `npx playwright test`), e gravar cada defeito como `DEF-nnn` (§8).

Sem subagentes, os mesmos passos valem para a sessão nova que a pessoa abre só com a spec
e o diff ([squad-multiagente.md](squad-multiagente.md)).

> Roteiro gerado: `qa/roteiro-de-testes.md`, 142 casos (6 de fumaça, 34 funcionais,
> 5 de integração, 12 de bootstrap, 10 de migração, 36 de segurança, 4 de LGPD,
> 28 de interface, 7 de regressão).
> RF-009 (exportar CSV) está sem cobertura porque a funcionalidade ainda não existe.
> O branch de preview do Supabase aplica as migrações e o `supabase/seed.sql` sozinho; o
> administrador e os usuários de teste A e B precisam de `npm run db:seed:exemplos` contra
> esse branch antes da execução, com `QA_SENHA_DE_TESTE` definida no ambiente de quem roda.
