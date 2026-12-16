# Fluxo guiado por especificação: decida antes de digitar

> Regra **R3**. Trabalho não trivial recebe uma especificação escrita e um portão de
> aprovação explícito.

Vibecoding falha de um jeito específico e previsível: o agente começa a escrever antes de a
forma da coisa estar decidida, o usuário corrige os sintomas visíveis um a um, e depois de
seis rodadas o app é uma pilha de remendos sem projeto. Uma spec custa dez minutos e
substitui essas seis rodadas por uma.

Neste padrão a spec tem uma segunda função, tão importante quanto: **ela é a fonte dos casos
de teste**. O roteiro de QA (R11) não é inventado no fim; ele é derivado dos requisitos
numerados que a spec definiu antes de existir código.

Cada fase tem um **dono** no squad (R19): pesquisa e spec são do arquiteto, com o designer
de UX e a segurança; o build é do desenvolvedor; a validação é de QA, segurança, revisor e
designer em paralelo; o release é do documentador e do release. Os papéis, o tamanho do
squad por nível e o formato do pedido a cada um estão em
[squad-multiagente.md](squad-multiagente.md).

---

## Rígido nas pontas, livre no meio

O texto completo que o `SKILL.md` resume em "Como esta skill é usada".

**Ela carrega no primeiro prompt sobre o app e permanece carregada até a entrega.**

> "Faz um sistema de controle de chamados em Next.js pra eu publicar na Vercel."

Essa frase inicia o pipeline inteiro. Não espere pedirem a especificação, a revisão de
segurança, os testes ou o roteiro de QA. Todos são parte do trabalho desde a primeira
mensagem.

O formato é **rígido nas pontas, livre no meio**:

| | O que acontece | Quem conduz |
| --- | --- | --- |
| **Início** | Seis perguntas de bootstrap → nível e squad definidos, scanners copiados, plugins e skills que o nível pede conferidos → documentação oficial lida **ao vivo** → `specs/<nnnn>-<slug>.md` com requisitos, telas e casos de teste → ⛔ aprovação | **A skill**: o líder no bootstrap, depois o arquiteto, com o designer de UX e a segurança. Nenhuma linha de implementação existe ainda. |
| **Meio** | Construir. Iterar, mudar de ideia, jogar trabalho fora. | **O desenvolvedor, com a pessoa.** É aqui que o vibecoding acontece, e a skill sai da frente: ela só segura as invariantes: SQL parametrizado, nenhum segredo em arquivo versionado, nenhuma API inventada. |
| **Fim** | QA, segurança, revisor e designer verificam **em paralelo** o código que existe, cada um num contexto que não o escreveu; documentador e release fecham → ⛔ aprovação → push → ⛔ aprovação → produção | **A skill.** Item por item, contra o código real. |

Duas consequências disso, fáceis de errar:

- **Não policie cada tecla no meio.** Interromper cada edição para recitar uma regra destrói
  exatamente o que torna o vibecoding útil. Segure as invariantes; deixe o resto correr.
- **Não pule o fechamento porque o meio correu bem.** "Parece certo" é precisamente o estado
  em que uma query concatenada, uma senha em texto plano ou uma credencial versionada
  sobrevivem até a produção.

---

## Precisa de spec?

| Precisa | Pode pular |
| --- | --- |
| App novo, módulo novo, tela nova | Ajuste de texto, troca de rótulo |
| Nova tabela, nova coluna, nova migração | Correção de espaçamento ou cor |
| Rota nova, ou renomear uma existente | Ajuste de texto de um link |
| Qualquer coisa que grave no banco | Renomear variável local |
| Login, permissão, recuperação de senha | Adicionar um estado de carregamento óbvio |
| Upload de arquivo, integração com API externa | Atualização de patch de dependência |
| Variável de ambiente nova, seed, migração destrutiva | Corrigir um typo em comentário |
| Qualquer coisa que trate dado pessoal ou pagamento | |

**Na dúvida, escreva a spec.** Sai mais barato que o retrabalho.

O trabalho da coluna "pode pular" é a **mudança trivial**: dispensa a spec (R3) e o squad
(R19), e só isso. Continua sujeito a R1, R4, R5, R6, R7 e R12, à matriz de documentação
(R13), à linguagem (R17), ao commit sem atribuição (R18) e, se mexeu em lógica, ao teste
unitário (R20). A verificação é dos scanners e da leitura do diff pela pessoa, no portão do
push, que continua valendo. Se a mudança encostar em qualquer item da coluna "precisa",
ela deixou de ser trivial.

---

## Fase 0: Bootstrap

Dono: o **líder técnico**, a sessão principal (R19).

Não comece a codar sem estas respostas. Pergunte **em um único lote**, nunca uma por vez.
São seis.

1. **Repositório**: "Existe repositório? URL, ou crio um novo?"
   → Novo nasce **privado** (R2). Guarde a resposta: todo momento de "posso dar push?"
   depois se refere a ela.
2. **Projeto e banco**: nome do projeto na Vercel (existe ou crio?), domínio, projeto do
   Supabase (existe ou crio pelo Marketplace da Vercel?), plano do Supabase, e se o preview
   terá Supabase Branching ou um projeto separado.
   → Nada disso entra em arquivo versionado (R1). O plano define o backup: o Free não tem
   backup automático, e a R10 passa a exigir `supabase db dump` agendado. A resposta sobre
   o preview define a estratégia da R10.
3. **Dados e usuários**. Há login? Há dado pessoal (LGPD)? Há pagamento? Há upload de
   arquivo? Há API paga (IA, e-mail, SMS, mapas)? Quantos usuários simultâneos, na ordem
   de grandeza?
   → Isso define o **nível de segurança** (R7: N1 sem login nem dado pessoal, N2 com login,
   N3 dados de terceiros ou LGPD sensível, N4 pagamento; a spec confirma, e o nível só
   sobe), o **tamanho do squad** (R19),
   quais campos pessoais a spec justifica, o teto de gasto a configurar e se haverá revisão
   humana no portão de release.
4. **Identidade do app**: nome de exibição, slug do repositório, versão inicial
   (`0.1.0` para projeto novo).
5. **Testes**: "Quem executa o QA no preview: o papel de QA do squad, o Claude Cowork, você,
   ou uma combinação?"
   → O roteiro é gerado de qualquer forma (R11) e os testes de integração são escritos pelo
   QA de qualquer forma (R19); a resposta define o nível de detalhe de navegação e as
   credenciais de teste necessárias.
6. **Acesso à Vercel**: "Posso me conectar à sua conta para
   diagnosticar build quebrado? Há servidor MCP da Vercel, ou uso o CLI com token?"
   → **Detecte primeiro, pergunte depois.** Sem isso, a R16 só funciona com o log que
   você colar manualmente. O token vive em `.env` (ignorado pelo git, e fora do
   `.env.local`, que o `vercel env pull` reescreve), nunca versionado e nunca colado no
   chat (R1).

Ainda na mesma fase, **antes do primeiro commit**:

- Confirmar que o agente trabalha numa pasta isolada do projeto, nunca na pasta pessoal
  inteira (R12, [agentes-e-ferramentas-de-ia.md](agentes-e-ferramentas-de-ia.md)).
- **Definir o nível e dimensionar o squad** ([squad-multiagente.md](squad-multiagente.md)
  §2): N1, o líder e o `verificador`; N2, mais desenvolvedor, QA e segurança; N3 e N4, os
  oito papéis e um revisor humano. Oferecer a cópia dos papéis de
  [`assets/agents/`](../assets/agents/) para `.claude/agents/` do projeto, ou usar os que o
  plugin já traz, nunca os dois.
- **Copiar os quatro scanners** da skill para `scripts/scan/` do projeto, versionados: é
  dali que os hooks, o CI e todos os comandos desta skill os chamam.

  ```bash
  mkdir -p scripts/scan
  cp <caminho-da-skill>/assets/scripts/scan-*.sh scripts/scan/
  ```

  `<caminho-da-skill>` é a pasta onde a skill está instalada:
  `.claude/skills/development-pattern-for-web-apps`,
  `.agents/skills/development-pattern-for-web-apps`, ou a pasta do plugin.
- **Plugins do stack e skills do ecossistema, na medida do nível.** Os quatro plugins
  ([vercel/vercel-plugin](https://github.com/vercel/vercel-plugin),
  [supabase-community/supabase-plugin](https://github.com/supabase-community/supabase-plugin),
  [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp),
  [pbakaus/impeccable](https://github.com/pbakaus/impeccable)) e as skills de
  [NVIDIA/SkillSpector](https://github.com/NVIDIA/SkillSpector),
  [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill),
  [supabase/agent-skills](https://github.com/supabase/agent-skills) e
  [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) vêm sempre do
  repositório original, varridos antes de instalar, com o commit conferido no
  `skills-lock.json`. Em N1 nenhuma skill externa é obrigatória; o catálogo mínimo de cada
  nível, os comandos e a precedência estão em
  [skills-do-ecossistema.md](skills-do-ecossistema.md). Atenção à Vercel: no Claude Code, o
  `npx plugins add vercel/vercel-plugin` do README dela instala do marketplace oficial da
  Anthropic; para puxar do repositório original, use
  `claude plugin marketplace add vercel/vercel-plugin` e
  `claude plugin install vercel-plugin@vercel` (conferido em 2026-10-10, Claude Code
  2.1.296; os subcomandos `marketplace add` e `install` continuam na ajuda do 2.1.332,
  2026-11-27).
- Armar o `.gitignore` e criar o par `.env.local` / `.env.example`, com `lib/env.ts` validando (R9).
- Rodar a primeira varredura: `bash scripts/scan/scan-secrets.sh`.
- Oferecer a instalação dos hooks `pre-commit` e `commit-msg` em `.git/hooks/` (R1, R18) e
  instalar com o sim do usuário: é comando que muda a máquina dele. O mesmo vale para
  plugins, skills e o `skillspector`: o agente propõe os comandos e espera o sim. O
  `pre-commit` chama os scanners em `scripts/scan/` e falha se não os encontrar.
- Ligar o Dependabot e os alertas de segurança do GitHub no repositório (R12).
- Confirmar que o repositório remoto é privado.

- Vincular e trazer o ambiente (a pessoa roda `npm run db:migrate` no terminal dela: o CLI
  do Supabase pede confirmação para mudar projeto hospedado e recusa em terminal não
  interativo): `vercel link`, `vercel env pull .env.local` e
  `npx supabase link --project-ref SEU-PROJECT-REF` (o projeto de **Development**; a pasta
  nunca é vinculada ao de produção). Detalhes:
  [bootstrap-do-ambiente.md](bootstrap-do-ambiente.md).
- Se há API paga (modelo de linguagem, e-mail, SMS, mapas): teto e alerta de gasto no
  painel do provedor antes do primeiro deploy, e a rota entra no rate limiting
  ([linha-de-base-de-seguranca.md](linha-de-base-de-seguranca.md)).

A Fase 0 acontece **uma vez por projeto**. Numa sessão nova de um projeto que já passou por
ela, o líder lê o `AGENTS.md` e segue. A conferência de atualização de skills e plugins é
feita no bootstrap e no início de cada ciclo de release, nunca entre a Fase 4 e o push.

→ [segredos-e-configuracao.md](segredos-e-configuracao.md) ·
[git-e-publicacao.md](git-e-publicacao.md)

---

## Fase 1: Pesquisa

Dono: o **arquiteto**.

Leia a documentação oficial do que você vai usar, **nesta sessão**, e siga os links da
página. Nunca responda só de memória.

| Assunto | Fonte primária |
| --- | --- |
| App Router, Server Actions, cache, rotas | https://nextjs.org/docs |
| Classes, tokens, tema, diferenças v3/v4 | https://tailwindcss.com/docs |
| Postgres: tipos, índices, `ON CONFLICT`, `EXPLAIN` | https://www.postgresql.org/docs/current/ |
| Auth, RLS, Storage, CLI, Branching, chaves de API | https://supabase.com/docs |
| Variáveis de ambiente, funções, limites, rollback | https://vercel.com/docs |
| Riscos e defesas por categoria | https://owasp.org/Top10/2025/ e as OWASP Cheat Sheets (https://cheatsheetseries.owasp.org/) |
| O que já está instalado neste projeto | `npm ls`, `npm view <pacote> version`, `node -v` |

**Nível N2 ou acima (R7): leia as categorias do OWASP Top 10 que se aplicam.** A edição
vigente é a de 2025 (https://owasp.org/Top10/2025/, conferido em 2026-10-10). A tabela que
liga cada categoria a uma regra e a uma referência desta skill está em
[linha-de-base-de-seguranca.md](linha-de-base-de-seguranca.md). Para cada categoria que a
funcionalidade toca (login toca A07, Authentication Failures; listagem por dono toca A01,
Broken Access Control; dependência nova toca A03, Software Supply Chain Failures), anote na
seção **Segurança** da spec qual é o risco e qual requisito o cobre. Categoria que não se
aplica recebe uma linha dizendo por quê.

Saída da fase: um **registro de evidências** no formato afirmação → fonte → verificado. Ele vai
inteiro para a spec.

Não comece a spec com uma pergunta estrutural em aberto. "Eu decido o modelo de dados
enquanto codo" é como o schema vira um remendo.

---

## Fase 2: Spec ⛔ PORTÃO

Dono: o **arquiteto**, com o designer de UX (telas) e a segurança (superfície de ataque).

Escreva `specs/<nnnn>-<slug>.md` a partir de
[`../assets/templates/spec.template.md`](../assets/templates/spec.template.md).
É curta: uma a três páginas. Suas seções:

| Seção | A pergunta que ela responde |
| --- | --- |
| **Objetivo** | O que o usuário passa a conseguir fazer que não conseguia? Uma frase. |
| **Fora de escopo** | O que explicitamente não entra? Impede o escopo de crescer sozinho. |
| **Requisitos funcionais** | `RF-001`, `RF-002`… Cada um verificável, na voz do usuário. |
| **Requisitos não funcionais** | Desempenho, acessibilidade, navegador alvo, volume esperado. |
| **Modelo de dados** | Tabelas, colunas, tipos, índices, chaves estrangeiras, migração necessária. |
| **Telas e rotas** | As URLs exatas (R15), os componentes, e os estados (carregando/vazio/erro/sucesso) de cada tela. |
| **Regras de negócio** | O que é válido, o que é proibido, o que acontece no limite. |
| **Linguagem** | Quem lê e em que estado, o domínio, o tom, o vocabulário canônico, o que nunca e o que sempre dizer, e as fontes consultadas (R17). |
| **Segurança** | Quem pode ver e fazer o quê. Superfície de ataque nova. Nível exigido (R7). Categorias do OWASP Top 10 aplicáveis (N2 ou acima). Revisor humano (N3 ou acima). |
| **Dados pessoais** | Cada campo pessoal, a finalidade e o prazo de retenção. Campo sem finalidade não entra. |
| **Critérios de aceite** | Um por RF, em formato observável: dado / quando / então. |
| **Casos de teste** | `CT-001`… derivados dos critérios. Alimentam o roteiro de QA (R11). |
| **Impacto na documentação e no release** | Que documentos a matriz da R13 manda atualizar, o nível SemVer, a migração e se ela é aditiva. |
| **Evidências** | Afirmação → fonte → verificado. (R4) |
| **Questões em aberto** | O que você precisa do usuário para seguir. |

Um requisito bem escrito parece com isto:

```
RF-004. O usuário autenticado pode filtrar seus chamados por status e por período.
  Critério de aceite:
    DADO um usuário com 3 chamados abertos e 2 fechados
    QUANDO ele seleciona status = "fechado" e aplica o filtro
    ENTÃO a lista exibe exatamente 2 chamados, todos com status "fechado",
      e a contagem no topo mostra "2 chamados"
  Casos: CT-014 (filtro simples), CT-015 (filtro combinado com período),
         CT-016 (filtro sem resultado exibe estado vazio),
         CT-SEC-009 (filtro não retorna chamados de outro usuário)
```

Depois: **pare e apresente**. Não escreva código de implementação antes da resposta.

> Aqui está a spec de `<funcionalidade>`. Três decisões que preciso de você:
> `<A>`, `<B>` e `<C>`. São 11 requisitos e 23 casos de teste. Aprova e eu construo?

Se o usuário disser "pode fazer", isso é uma resposta válida: registre na spec como
*aprovado sem revisão* e siga. O portão é sobre consentimento, não cerimônia.

---

## Fase 3: Build

Dono: o **desenvolvedor**, em commits pequenos no ramo de trabalho.

Implemente a spec, e nada além dela. Descobertas que mudam o desenho voltam para a spec com
uma linha de nota; não são absorvidas silenciosamente pelo código.

Toda linha respeita as invariantes: SQL parametrizado (R5), entrada validada e saída
escapada (R6), nenhum segredo em arquivo versionado (R1), nenhuma API inventada (R4),
ambiente validado e migrações compatíveis com a versão anterior do código (R9, R10).

Estrutura: [stack-nextjs-vercel.md](stack-nextjs-vercel.md) ·
[bootstrap-do-ambiente.md](bootstrap-do-ambiente.md) ·
[migracoes-e-rollback.md](migracoes-e-rollback.md) ·
[codigo-limpo-e-padroes.md](codigo-limpo-e-padroes.md) ·
[interface-usavel-e-acessivel.md](interface-usavel-e-acessivel.md).

O desenvolvedor entrega cada mudança com os **testes unitários** dela
([codigo-limpo-e-padroes.md](codigo-limpo-e-padroes.md) §5). O teste de
integração não é dele: é do QA, na Fase 4.

---

## Fase 4: Validação

Nada aqui é opcional. Os baratos primeiro: quem escreveu reexecuta o que é dele, e só então
os verificadores entram, **em paralelo**, cada um num contexto que não escreveu o código.

**Desenvolvedor: o que é dele, de novo, antes de entregar**

```bash
npx tsc --noEmit
npm run lint           # eslint . (o Next 16 não tem mais `next lint`)
npm test               # unitários (Vitest), sem banco
npm run build          # tem que construir de verdade, e falha se faltar variável (R9)
```

**QA: integração e E2E**, contra o Supabase local ou um branch de preview, nunca o banco
de produção

```bash
npx supabase start         # Postgres, Auth e Storage locais, em contêiner
npm run db:reset:local     # reaplica as migrações e o supabase/seed.sql no banco LOCAL
npm run db:seed:exemplos   # administrador, usuários A e B de teste e dados de exemplo
npm run test:integration   # Server Actions, dados e RLS com a publishable key
npx playwright test        # fluxos de interface
```

**Segurança: scanners e checklist**, sobre o diff do ramo

```bash
bash scripts/scan/scan-secrets.sh
git diff main...HEAD | bash scripts/scan/scan-secrets.sh --stdin
bash scripts/scan/scan-sql-injection.sh
npm audit --omit=dev
```

Mais o [checklist de revisão](checklist-de-revisao.md) (R12), lido contra
`git diff main...HEAD`, e a skill `security-audit` da Cloudflare em modo de orientação
sobre o diff ([skills-do-ecossistema.md](skills-do-ecossistema.md) §5).

**Revisor de código** (R20) e **designer de UX** (R21, R17): cada um com o seu checklist; o
designer olha a tela em `npm run dev`, roda a `web-design-guidelines` nos arquivos de
interface e `bash scripts/scan/scan-linguagem.sh`.

**Defeito.** Todo achado que pede mudança de código vira `DEF-nnn` na seção de defeitos de
`qa/roteiro-de-testes.md`, gravado pelo QA. Volta ao desenvolvedor; quem achou reconfirma.
Divergência entre QA e desenvolvedor vai ao arquiteto e, se for de escopo, à pessoa. Três
voltas no mesmo defeito: o líder para e leva à pessoa.

Em N1, tudo isto é do `verificador`, sozinho. Reporte com honestidade: se o lint tem 3
avisos, diga "3 avisos, são estes", nunca "passou tudo".

---

## Fase 5: QA no preview

Dono: o **QA**. O roteiro `qa/roteiro-de-testes.md` já foi escrito na Fase 4, a partir da
spec; aqui ele é **executado**, pelo QA, pelo Claude Cowork ou pela pessoa.

O preview vem de `vercel deploy` (alvo preview por padrão, sem push), publicado pelo papel
de release a pedido do líder e com o sim da pessoa, porque é comando com efeito. Se ela
preferir não publicar ainda, o roteiro roda contra o build local (`npm run build &&
npm start`, com o Supabase local).

Saídas: resultado por caso, evidências, LCP e CLS medidos em modo celular, defeitos
registrados como `DEF-nnn`, e os corrigidos promovidos a `CT-REG-nnn` na suíte de
regressão.

Detalhes: [roteiro-de-testes-cowork.md](roteiro-de-testes-cowork.md).

---

## Fase 6: Release ⛔ PORTÃO

Donos: o **documentador** (documentação), a **segurança** (relatório) e o **release**
(versão e build), nessa ordem. Versão e documentação são **parte da mudança**, não trabalho
posterior (R13):

1. Documentador: a matriz da R13 aplicada ao diff, `bash scripts/scan/scan-doc-sync.sh
   --head`, README (como subir do zero, variáveis, o que mudou), `docs/manutencao.md`, e a
   entrada do `CHANGELOG.md`, escrita para quem usa o app.
2. Segurança: o relatório de segurança do release, gravado pelo documentador em
   `docs/seguranca/<AAAA-MM-DD>-<versao>.md`. Em N3 e N4, a auditoria completa do
   `security-audit` antes do primeiro release e a cada mudança de autenticação, dado
   sensível, pagamento ou webhook. Sem ela, o relatório não fecha (auditoria avulsa e
   bloqueio em [skills-do-ecossistema.md](skills-do-ecossistema.md) §5).
3. Release: subir a versão no `package.json`, justificar o nível SemVer, datar o CHANGELOG,
   rodar `vercel pull --environment=preview && vercel build`, conferir a migração contra a
   versão anterior do código (R10).
4. Líder: conferir a saída real que cada papel citou, rodar
   `git diff main...HEAD | bash scripts/scan/scan-secrets.sh --stdin` (R1) e mostrar à
   pessoa o diff de sanitização, o resumo por arquivo e **a versão**.
5. Com o sim: um commit de release (versão e data do CHANGELOG) sobre os commits pequenos do
   ramo, e o push para o repositório combinado na Fase 0.

**Nível N3 ou N4 (R7): o ⛔ cita o revisor humano.** Todo código de pagamento, webhook,
autenticação e dado sensível foi lido por uma pessoa, e o nome dela está na seção
**Segurança** da spec. Sem esse nome, o portão não abre:

> Pronto para fechar **v1.3.0**. A mudança toca o webhook de pagamento, então é N4: a
> revisão humana foi feita por `<NOME-DO-REVISOR>` em `<DATA>`, registrada na spec 0012.
> Arquivos: `<lista>`. Aprova o commit?

O agente não preenche o nome por conta própria nem aceita "eu reviso depois". Se o projeto
é de uma pessoa só, ela mesma assina como revisora depois de ler o diff marcado, e a spec
registra "revisão pelo próprio autor" como risco aceito
([linha-de-base-de-seguranca.md](linha-de-base-de-seguranca.md) §2).

---

## Fase 7: Deploy ⛔ PORTÃO

Dono: o **release**. Nunca por iniciativa própria, sempre nomeando o alvo:

> Pronto para publicar **Controle de Chamados v1.2.0** em
> **`https://seu-dominio.com.br`** (Vercel, projeto `controle-de-chamados`, Production).
> Há 1 migração pendente (`20261010120000_adiciona_anexos.sql`), que só acrescenta uma
> coluna anulável à tabela `chamados`, então a versão atual continua funcionando com ela
> (R10). Gero o backup com `supabase db dump --remote=<ref de produção>`, aplico a migração
> com `supabase db push --remote=<ref de produção>` e só depois promovo o deploy.
> Se algo der errado, `vercel rollback` volta o código. Confirma?

A pasta continua vinculada ao projeto de Development: produção é sempre nomeada no próprio
comando. O terminal de um agente não é interativo, e ali o CLI recusa a mudança: o agente entrega o comando pronto, com o alvo nomeado, e **a pessoa o roda no terminal dela**, lendo o que o CLI lista antes de responder. Nunca `--yes`, nunca `SUPABASE_YES` exportado. O mesmo vale para o `npm run db:migrate` do bootstrap, que muda o
projeto de Development. Depois do deploy, o Speed Insights dá o INP e o percentil 75 reais, e a
`vercel-optimize` investiga as rotas que as métricas apontam.

Detalhes e rollback: [release-e-deploy.md](release-e-deploy.md).

---

## Mantendo contexto entre sessões

A próxima sessão começa sem nada disso na memória. Estes arquivos resolvem, e valem o minuto
que custam:

- **`AGENTS.md`** na raiz: regras específicas do projeto: qual projeto Vercel, qual banco, quais
  convenções, quais armadilhas você já encontrou. Aponte-o para esta skill.
  → [`../assets/templates/AGENTS.template.md`](../assets/templates/AGENTS.template.md)
- **`specs/`**: o registro do projeto. Quando o comportamento muda, a spec muda no mesmo
  commit do código. Uma spec que divergiu do código é pior que nenhuma spec.
- **`qa/roteiro-de-testes.md`**: a memória do que já quebrou uma vez.
- **`docs/squad.md`** e **`docs/manutencao.md`**: quem faz o quê neste projeto e onde mexer
  para cada tipo de mudança, para a próxima sessão não improvisar outra divisão.
- **`skills-lock.json`**: o commit de cada skill do ecossistema, para a próxima sessão
  conferir se há atualização em vez de supor.
