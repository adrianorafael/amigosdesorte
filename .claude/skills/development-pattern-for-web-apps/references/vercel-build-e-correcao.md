# Vercel: diagnosticar build quebrado e fechar o ciclo até o verde

> Regra **R16**. Build quebrado se conserta com **o log na mão** e a correção **provada
> localmente** antes do push. Nunca às cegas, nunca com `ignoreBuildErrors`, nunca em ciclo
> sem teto.

O modo de falha que esta regra existe para matar é o *empurra e reza*: o build falha, o
agente altera algo plausível, dá push, espera três minutos, falha de novo, altera outra
coisa. Cinco commits depois o histórico está poluído, ninguém sabe qual mudança resolveu o
quê, e metade delas era desnecessária.

O ciclo correto é: **ler o log → reproduzir localmente → corrigir → provar localmente →
um push → confirmar o deploy.** Uma volta, não cinco.

**Quem é dono do ciclo (R19).** O papel de **release** conduz: obtém o log, classifica,
reproduz e prova. A correção de código é de quem escreve (o desenvolvedor, ou o líder em
N1) e o **QA** (em N1, o `verificador`) reverifica o preview verde antes de o ciclo ser
dado por fechado. Sem squad, é a mesma ordem numa sessão só, com a reverificação num
contexto que não escreveu a correção.

---

## 1. Conectar à conta da Vercel

Três caminhos, nesta ordem de preferência. **Detecte antes de perguntar.**

### a) Servidor MCP da Vercel: preferido quando disponível

Se a sessão tiver um servidor MCP da Vercel conectado, use-o: a autenticação já está
resolvida e as ferramentas são tipadas. Detecte listando as ferramentas disponíveis antes de
propor qualquer outro caminho.

### b) Vercel CLI com token: o caminho padrão

```bash
npm i -g vercel            # ou use npx vercel, sem instalar
vercel link                # associa esta pasta a um projeto da conta
```

O token vai por variável de ambiente, **nunca em arquivo versionado** (R1) e **nunca em
`--token` na linha de comando**, onde ele aparece na lista de processos da máquina. Ele
vive em **`.env`**, não em `.env.local`: o `vercel env pull` sobrescreve o `.env.local`. A
linha `.env*` do `.gitignore` ignora os dois.

```bash
# .env: ignorado pelo Git. Crie o token em Vercel → Settings → Tokens.
VERCEL_TOKEN="SEU-TOKEN-DA-VERCEL"
VERCEL_ORG_ID="SEU-ORG-ID"          # aparece em .vercel/project.json após o link
VERCEL_PROJECT_ID="SEU-PROJECT-ID"
```

```bash
# ❌ o token fica visível na lista de processos, para qualquer programa da máquina
vercel ls --token "SEU-TOKEN-DA-VERCEL"

# ✅ carrega sem ecoar: o valor não aparece no terminal, no log nem na conversa com o
# agente. O CLI lê VERCEL_TOKEN do ambiente. Nunca `cat .env`, `echo "$VERCEL_TOKEN"` nem
# `set -x` aqui (R1, "Segredo não passa pela conversa" em segredos-e-configuracao.md).
export VERCEL_TOKEN="$(grep -m1 '^VERCEL_TOKEN=' .env | cut -d= -f2- | tr -d '"')"
vercel ls
```

`.vercel/` entra no `.gitignore`, ele guarda o vínculo com o projeto e, dependendo da
versão, credenciais em cache.

**Escopo mínimo:** crie o token com acesso apenas ao projeto (ou ao time) em questão, nunca
um token de conta inteira para diagnosticar um build. Revogue quando terminar, se foi criado
só para isso.

### c) API REST: quando o CLI não está disponível

A Vercel tem uma API REST com os mesmos dados (lista de deploys, eventos de build). Esta
referência **não traz exemplo dela**: os caminhos e os números de versão dos endpoints não
foram conferidos (**não conferido**). Se for o único caminho, leia a página do endpoint em
`vercel.com/docs/rest-api` na sessão, anote a URL e a data no registro de evidências (R4), e
mande o token no cabeçalho `Authorization`, lido do ambiente, nunca escrito no comando.

Os subcomandos e opções do CLI citados nesta referência (`link`, `ls`, `pull --environment`,
`build`, `build --prod`, `inspect --logs`, `logs --deployment`, `promote`, `rollback`,
`redeploy`, `env pull`) foram conferidos com `--help` em `vercel` 68.0.0, 2026-11-28. O CLI
muda rápido: na sua sessão, `vercel --version` e `vercel <comando> --help` antes de afirmar.

---

## 2. O comando que mais importa: `vercel build`

Antes de qualquer teoria sobre a falha, saiba disto: **`vercel build` reproduz o build da
Vercel na sua máquina.** Ele não é o mesmo que `npm run build`: aplica a configuração do
projeto e as variáveis do ambiente escolhido, na sequência que o servidor usa.

```bash
vercel pull --environment=preview && vercel build   # configuração e variáveis de Preview,
                                                    #   e o build com elas

# falha só em produção? o mesmo, com o ambiente de produção
vercel pull --environment=production && vercel build --prod
```

Sem `--environment`, o `vercel pull` traz o ambiente **development**, e o `vercel build`
constrói para **preview** por padrão: por isso o ambiente vai escrito no `pull` (conferido
com `--help` em `vercel` 68.0.0, 2026-11-28).

`vercel pull` é o que resolve a categoria de falha mais comum: **a variável de ambiente que
existe na sua máquina e não existe no ambiente da Vercel**, ou o contrário.

⚠️ **O que o `vercel build` local não reproduz: a caixa dos nomes de arquivo.** O build da
Vercel roda em Linux, com sistema de arquivos que diferencia maiúsculas de minúsculas; macOS
e Windows, por padrão, não diferenciam. Um `import './Botao'` para o arquivo `botao.tsx`
passa no `vercel build` dessas máquinas e falha no deploy com `Module not found`. Para essa
classe de falha a prova é a leitura do log e a comparação do import com o nome real
(`git ls-files | grep -i botao`), ou o build numa máquina Linux.

Se `vercel build` passa e o deploy falha, a diferença está no ambiente (variável, versão do
Node, sistema de arquivos), não na lógica do código: vá para a seção 5.

---

## 3. O ciclo de correção

```
1 OBTER      identificar o deploy que falhou e baixar o LOG COMPLETO
2 LER        classificar a falha pela taxonomia (§4), nunca adivinhar pelo título
3 REPRODUZIR vercel pull --environment=preview && vercel build
             → a MESMA mensagem tem que aparecer
4 CORRIGIR   a menor mudança que resolve a causa raiz
5 PROVAR     vercel build limpo + tsc + lint + testes + os scanners
6 EMPURRAR   UM push, no ramo de trabalho → deploy de preview
7 CONFIRMAR  o preview ficou verde? Se não, volte ao passo 1 com o NOVO log
             verde: o QA reverifica o que a correção tocou
8 PORTÃO     ⛔ merge em main (produção) só com aprovação. R14
```

**O passo 3 não é opcional.** Uma falha que você não conseguiu reproduzir localmente é uma
falha que você não entendeu, e a correção é um chute. Se não reproduzir, diga isso e
investigue a diferença de ambiente antes de tocar no código. A exceção conhecida é a caixa
dos nomes de arquivo em macOS e Windows (seção 2): ali a reprodução local não acontece, e a
prova passa a ser o trecho do log mais o nome real do arquivo, dito no relatório.

### Os pushes do ciclo e os portões

Os três portões da skill continuam valendo: a spec, o push e a produção. O que autoriza os
pushes deste ciclo é o **pedido da pessoa para diagnosticar e corrigir o build**: ele cobre
os pushes da correção no ramo de trabalho, **no máximo três**, um por volta, cada um com a
prova local antes. Não cobre push em `main`, não cobre mudança fora da causa raiz e não
cobre a promoção para produção, que é outro portão. Se o build quebrou num ramo que ainda
não passou pelo portão do push, corrija e prove localmente; o push espera o portão.

### Teto de tentativas

**Três voltas.** Se depois de três pushes validados o build ainda falha, **pare e escale**:

> Três tentativas no build do preview `<url>`, ainda falhando.
> O log agora aponta `<mensagem>`, diferente das anteriores.
> Minha leitura é `<hipótese>`, mas não consigo reproduzir localmente, `vercel build`
> passa limpo aqui. Isso sugere diferença de ambiente, não de código.
> O que eu preciso de você: confirmar se `SUPABASE_SECRET_KEY` existe no ambiente **Preview**
> (ela existe no Production), em Vercel → Settings → Environment Variables.

Continuar além disso é queimar minutos de CI e poluir o histórico. Um agente que não sabe
parar é pior que um que não sabe começar.

---

## 4. Taxonomia de falhas de build

O log da Vercel é longo; a linha que importa quase sempre está **no fim, antes do
`Error: Command "npm run build" exited with 1`**. Leia de baixo para cima.

### Falhas de código

| No log | Causa raiz | Correção |
| --- | --- | --- |
| `Type error: ...` | `next dev` não faz checagem de tipos do projeto inteiro; o build faz | `npx tsc --noEmit` local e corrigir. **Nunca** `ignoreBuildErrors` |
| `Module not found: Can't resolve './Botao'` | Sistema de arquivos: macOS e Windows são *case-insensitive*, o build da Vercel roda em Linux e não é | Acertar a caixa do import para bater com o nome real do arquivo. O `vercel build` em macOS ou Windows **não reproduz** esta falha (seção 2) |
| `Cannot find module 'X'` | Dependência em `devDependencies` mas necessária no build, ou ausente do `package.json` | Mover para `dependencies`, ou instalar e **commitar o lockfile** |
| `npm ci` falha / `lockfile does not match` | Lockfile desatualizado ou não versionado | `npm install`, commitar `package-lock.json` |
| Dois lockfiles no repositório | `package-lock.json` **e** `pnpm-lock.yaml` juntos | Apagar o que não se usa; o gerenciador é detectado pelo lockfile |
| Erros de ESLint derrubando o build | No Next 16 o `next build` não roda lint; se o lint derruba o build, é porque o script `build` (ou o CI) chama `eslint .` antes | Corrigir os erros. **Nunca** desligar a regra ou tirar o lint do script para passar |
| `The "middleware" file convention is deprecated. Please use "proxy" instead.` | Aviso do Next 16: o projeto ainda tem `middleware.ts` | Não derruba o build, mas é dívida: `npx @next/codemod@canary middleware-to-proxy .` (mensagem e codemod em `next@16.4.0`, `dist/build/index.js`) |
| `` `eslint` configuration in next.config.ts is no longer supported `` | Aviso do Next 16 para a chave de Next 15 (`eslint.ignoreDuringBuilds`), que **não existe** no tipo `NextConfig` do 16 (`next@16.4.0`, `dist/server/config.js`) | Apagar a chave. Lint é o script `"lint": "eslint ."` |
| `Error occurred prerendering page "/x"` | Server Component acessando banco, `fetch` ou variável de ambiente em tempo de build | Marcar a rota como dinâmica, ou mover o acesso para dentro do request |
| `useSearchParams() should be wrapped in a suspense boundary` | Hook de cliente lido durante a pré-renderização | Envolver o componente em `<Suspense>` |
| `Dynamic server usage: couldn't be rendered statically` | `cookies()`/`headers()` numa rota que o Next tentou tornar estática | `export const dynamic = 'force-dynamic'` na rota, se for mesmo dinâmica |
| `The Edge Function "..." size exceeded` | API do Node ou dependência pesada num runtime edge | Mover para runtime Node, ou enxugar a dependência |
| Build excedeu memória ou tempo | Geração estática grande demais, ou import em cascata | Reduzir `generateStaticParams`, revisar imports do topo da árvore |

### Falhas de ambiente: o agente **não** conserta sozinho

| No log | Causa raiz | O que fazer |
| --- | --- | --- |
| `Environment variable "X" is not defined` | A variável existe em Production e **não em Preview**: são ambientes separados | **Nomear a variável e o ambiente e parar.** É segredo; quem cria é o dono da conta (R1) |
| Erro de conexão com o banco no build | Provedor bloqueando o IP do build, ou `sslmode` ausente | Diagnosticar e reportar; a correção costuma ser no painel do provedor |
| `Node.js version "18.x" is deprecated` | Versão fixada no projeto ou em `engines` | Propor a subida de versão: é mudança de ambiente, vai com aviso |
| Domínio, integração ou billing | Nada a ver com o código | Reportar com o texto exato do log |

**Esta separação é o coração da regra.** Um agente que "corrige" uma variável de ambiente
ausente inventando um valor padrão no código transformou uma falha visível numa falha
silenciosa em produção.

---

## 5. Obter o log, na prática

```bash
# VERCEL_TOKEN já está no ambiente (seção 1): nenhum comando leva --token.

# 1. Qual foi o último deploy, e qual falhou?
vercel ls

# 2. Detalhes e log de BUILD de um deploy específico
vercel inspect <url-do-deploy> --logs

# 3. Log de RUNTIME daquele deploy (só em projeto de time)
vercel logs --deployment <id-ou-url-do-deploy>
```

> ⚠️ Ponto que confunde: **`vercel logs` mostra log de runtime, não de build**, e só
> funciona em projeto de time ("Team-owned projects only"; a fonte padrão é `runtime`). O
> log de build sai por `vercel inspect <url> --logs` ("Prints the build logs instead of the
> deployment summary") ou pelo painel (conferido com `--help` em `vercel` 68.0.0,
> 2026-11-28). A forma e as flags do `vercel logs` já mudaram de modo incompatível entre
> versões do CLI: rode `vercel logs --help` antes de reaproveitar um comando antigo, e
> confirme com `vercel inspect --help` antes de concluir que "não há log".

Guarde o log num arquivo e **cite no relatório o trecho exato** que fundamentou o
diagnóstico, não parafraseie:

```bash
vercel inspect <url> --logs > /tmp/build.log 2>&1
tail -60 /tmp/build.log
```

O log de build pode conter valores de variáveis, nomes internos e caminhos. **Não cole o log
inteiro em lugar nenhum**: nem em commit, nem em issue, nem em README (R1). Cite as linhas
relevantes, sanitizadas.

---

## 6. O que nunca fazer: a "amputação"

Ficar verde apagando o que reclama não é corrigir; é esconder.

```ts
// ❌ next.config.ts: proibido por esta regra
const config: NextConfig = {
  typescript: { ignoreBuildErrors: true },      // o erro de tipo continua lá, agora invisível
};
```

```ts
// ✅ next.config.ts: o erro de tipo derruba o build, como deve
const config: NextConfig = {
  typedRoutes: true,                            // e ainda pega href para rota inexistente
};
```

`typescript.ignoreBuildErrors` existe no Next 16 (`next@16.4.0`,
`dist/server/config-shared.d.ts`, interface `TypeScriptConfig`) e continua proibida.
`eslint.ignoreDuringBuilds` era chave do Next 15; no 16 a chave `eslint` **nem existe** no
tipo `NextConfig`, e o equivalente proibido é tirar `eslint .` do script ou do CI para o
deploy passar.

Também proibidos:

- Apagar ou pular o teste que falha, em vez de entender por que ele falha.
- `// @ts-ignore` / `@ts-expect-error` para calar um erro real de tipo.
- `any` para atravessar uma incompatibilidade que a tipagem estava certa em apontar.
- Fixar uma dependência numa versão antiga só para o build passar, sem registrar o porquê.
- Commit vazio ou re-deploy para "tentar de novo" sem mudança nenhuma.
- Inventar valor padrão para variável de ambiente ausente.

Se a única saída viável for uma dessas, isso é uma **decisão do dono do projeto**, não do
agente: apresente o trade-off, proponha a alternativa correta, e espere.

---

## 7. Preview, produção e volta atrás

| Ambiente | Origem | Papel no ciclo |
| --- | --- | --- |
| **Preview** | cada push num ramo de trabalho | Onde o ciclo de correção acontece: até três pushes, dentro do que o pedido de diagnóstico autorizou (seção 3) |
| **Production** | merge em `main` | ⛔ Portão: só depois do preview verde e da aprovação (R14) |

O ciclo dos passos 1 a 7 roda no preview, dentro do que o pedido de diagnóstico autorizou
(seção 3): até três pushes de correção no ramo de trabalho. Os três portões da skill
continuam de pé. A promoção para produção é um deles, sempre com um "sim" próprio, que
nomeia a versão e o alvo: é o que separa "consertar" de "publicar".

```bash
vercel promote <url-do-deploy>    # promove um deploy existente a produção
vercel rollback <url-do-deploy>   # volta produção para um deploy anterior
```

**O rollback do código não desfaz a migração do banco.** O Instant Rollback volta o código
para um deploy anterior; o schema continua onde a última migração o deixou. É por isso que
toda migração é compatível com a versão anterior do código (R10): assim o `rollback` é
sempre seguro. Se mesmo assim uma migração destrutiva passou, o caminho de volta é o backup
ou os dumps feitos antes de migrar (o backup do Supabase, ou os três arquivos de
`supabase db dump --remote=<ref de produção>`), não o `rollback`.
→ [migracoes-e-rollback.md](migracoes-e-rollback.md) · [release-e-deploy.md](release-e-deploy.md)

---

## 8. Relatar o resultado

Cada volta do ciclo é registrada: use
[`../assets/templates/correcao-de-build.template.md`](../assets/templates/correcao-de-build.template.md).
O relatório ao usuário nomeia o que foi lido, não o que foi suposto:

> **Build do preview `SEU-PROJETO-git-fix-tipo-da-sessao.vercel.app`, corrigido na primeira volta.**
>
> **O log dizia:** `Type error: Property 'usuarioId' does not exist on type 'Sessao'`
> em `actions/chamados.ts:24`.
>
> **Causa:** `exigirSessao()` passou a devolver `{ usuario: { id } }` no commit `a1b2c3d`,
> e esta action não acompanhou. `next dev` não pega porque não checa tipos do projeto todo.
>
> **Reproduzido localmente:** `vercel build` falhou com a mesma mensagem. ✅
>
> **Correção:** dois usos de `sessao.usuarioId` → `sessao.usuario.id`. Nada além disso.
>
> **Provado:** `tsc --noEmit` limpo · `npm run lint` limpo · `npm test` verde ·
> `vercel build` verde · os quatro scanners de `scripts/scan/` limpos.
>
> **Empurrado:** commit `e4f5a6b` no ramo `fix/tipo-da-sessao` (primeiro dos três pushes
> que o seu pedido de correção cobre). Preview reconstruindo; o QA reverifica quando ficar
> verde.
>
> ⛔ Produção depende de você: você aprova o merge em `main`?

Nunca "corrigi o build". Diga qual linha do log, qual causa, e o que provou a correção.

---

## 9. Checklist

- [ ] `VERCEL_TOKEN` fora do repositório, em `.env` (não em `.env.local`), com escopo mínimo;
      lido do ambiente, nunca passado em `--token` (R1)
- [ ] `.vercel/` no `.gitignore`
- [ ] O pedido da pessoa para corrigir o build existe: é ele que autoriza os pushes do ciclo
- [ ] Log de build **completo obtido e lido**, não o título da falha
- [ ] Falha classificada como **de código** ou **de ambiente**
- [ ] Falha de ambiente: variável e ambiente nomeados, e o agente **parou** ali
- [ ] Falha reproduzida com `vercel pull --environment=preview && vercel build` antes de
      qualquer correção (ou a exceção da caixa de arquivo declarada no relatório)
- [ ] Correção é a menor que resolve a causa raiz: nada de escopo carona
- [ ] Nenhum `ignoreBuildErrors`, lint tirado do script, `@ts-ignore` ou teste apagado
- [ ] `tsc --noEmit`, lint, testes e os quatro scanners de `scripts/scan/` limpos antes do push
- [ ] **Um** push por volta do ciclo
- [ ] Teto de três voltas respeitado; escalonamento com hipótese e pedido concreto
- [ ] Trechos do log citados sanitizados, nunca colados inteiros (R1)
- [ ] Preview verde reverificado pelo QA (em N1, pelo `verificador`), não por quem corrigiu
- [ ] Produção só após o preview verde e a aprovação (R14)
- [ ] Registro da correção em `qa/correcoes-de-build/` e caso `CT-REG-nnn` se cabível (R11)
