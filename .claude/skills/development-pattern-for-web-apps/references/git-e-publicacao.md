# Git e publicação: privado por padrão

> Regra **R2**. Todo projeto nasce privado. Tornar público é uma decisão consciente,
> tomada projeto a projeto, e só depois de varrer **o histórico inteiro**, não apenas o
> estado atual dos arquivos.

---

## 1. Criando o repositório

```bash
gh repo create meu-projeto --private --source=. --remote=origin
```

Sem `gh` disponível, crie pelo site com a opção **Private** marcada antes do primeiro push.

**Sempre confirme depois de criar**, não confie na intenção:

```bash
gh repo view --json name,visibility,isPrivate
# isPrivate deve ser true
```

Se o agente criou o repositório e não consegue confirmar a visibilidade, ele **diz isso**
antes de dar push, em vez de assumir.

### Ordem que evita o acidente clássico

O erro mais comum não é escolher "público": é dar o primeiro `git add .` antes de existir
`.gitignore`. Faça nesta ordem, sempre:

```bash
SKILL="<caminho-da-skill>"                                           # definido logo abaixo
git init
cp "$SKILL/assets/templates/gitignore.nextjs.template" .gitignore   # 1. ignorar ANTES de adicionar
cp "$SKILL/assets/templates/env.example.template" .env.example      # 2. o par de configuração
mkdir -p scripts/scan
cp "$SKILL"/assets/scripts/*.sh scripts/scan/                        # 3. os scanners passam a morar no app
bash scripts/scan/scan-secrets.sh                                    # 4. varrer o que existe em disco
git add -A && git status --short                                     # 5. LER a lista antes de commitar
git commit -m "chore: estrutura inicial do projeto"
gh repo create meu-projeto --private --source=. --remote=origin --push
```

`<caminho-da-skill>` é a pasta onde a skill está instalada:
`.claude/skills/development-pattern-for-web-apps`,
`.agents/skills/development-pattern-for-web-apps`, ou a pasta do plugin. Depois do passo 3,
todo comando de varredura do app usa `bash scripts/scan/<scanner>.sh`, e os quatro scanners
ficam versionados no repositório do app.

---

## 2. De privado para público: a lista curta

Antes de mudar a visibilidade de qualquer repositório:

1. **Varra o histórico completo, não o working tree:**

   ```bash
   git log --all --full-history --patch | \
     bash scripts/scan/scan-secrets.sh --stdin
   ```

2. **Procure arquivos que já existiram e foram removidos:**

   ```bash
   git log --all --diff-filter=D --name-only --pretty=format: | sort -u | \
     grep -Ei '\.env|config\.local|\.sql$|\.pem$|backup'
   ```

   Um `.env` deletado há dez commits continua no histórico e continua legível.

3. **Se houver qualquer achado: rotacione a credencial primeiro**, depois decida entre
   limpar o histórico ou começar um repositório novo (`git checkout --orphan`).
4. **Reveja README, issues e capturas de tela**: nome de cliente, domínio interno,
   e-mail real, URL com token.
5. **Confirme com o usuário, explicitamente**, que ele quer aquele repositório específico
   público. Nunca por inferência.
6. Depois de público: ligue *Secret scanning* e *Push protection* nas configurações de
   segurança do repositório (o nome do menu muda; em 2026-10 era *Settings → Code security*).
   Os dois são gratuitos em repositório público.

Não espere o repositório virar público para ter push protection. Em repositório privado,
a push protection do repositório "requires GitHub Secret Protection to be enabled"
(docs.github.com/en/code-security/secret-scanning/introduction/about-push-protection,
conferido em 2026-10-10): se o plano da conta ou da organização tiver, ligue desde o
primeiro push. Ela bloqueia o push que contém um segredo reconhecido; quem tem permissão
de escrita pode contornar o bloqueio informando um motivo, e cada contorno gera um alerta.
É uma camada a mais, não substitui o `scripts/scan/scan-secrets.sh` no hook.

---

## 3. Mensagens de commit

[Conventional Commits](https://www.conventionalcommits.org/), em português, no imperativo:

```
feat(chamados): permitir anexar arquivo ao chamado
fix(login): rejeitar sessão expirada antes de renderizar o painel
fix(sql): parametrizar filtro de busca da listagem de pedidos
chore(deps): atualizar dependências com vulnerabilidade reportada
docs: descrever como subir o app do zero com vercel env pull
refactor(db): concentrar o acesso ao Postgres em lib/db.ts
test(qa): adicionar casos de regressão CT-REG-004 a CT-REG-007
```

O corpo responde **por quê**, não *o quê*: o diff já mostra o quê:

```
fix(sql): parametrizar filtro de busca da listagem de pedidos

O filtro concatenava searchParams.q direto no WHERE, numa consulta com
sql.unsafe(). Com aspa simples no termo, a query quebrava; com ' OR '1'='1,
retornava a base inteira, inclusive pedidos de outros usuários.

Reescrito com a template tag sql`...` e escape dos curingas de LIKE.
Casos CT-SEC-011 e CT-SEC-012 cobrem o cenário no roteiro de QA.
```

**Um commit, um assunto.** "várias correções" é um commit que ninguém consegue reverter.

### Passos pequenos, um commit a cada passo verde

Com um agente escrevendo código, o risco não é só o commit grande: é a sessão longa em que
quarenta arquivos mudam antes de alguém olhar. Quando algo quebra no meio, não existe ponto
de volta, e o diff é grande demais para ser lido de verdade (R12).

- **Fatie a tarefa antes de começar.** Cada fatia cabe num commit que se descreve numa
  linha: a migração, depois a Server Action, depois a tela.
- **Cada fatia leva o próprio teste unitário.** A lógica que a fatia acrescenta entra no
  mesmo commit que o teste dela (R20): não existe uma fatia "os testes" deixada para o fim.
- **Commite a cada passo verde.** Passo verde é `npm run build` e `npm test` passando, com o
  teste da fatia incluído. Esse commit é o ponto de volta: se o próximo passo der errado,
  `git restore .` (descarta o que não foi commitado) ou `git revert <hash>` (desfaz um
  commit já feito) devolvem o projeto a um estado que funcionava.
- **Não acumule.** Se o diff não commitado passou de algumas centenas de linhas ou de um
  punhado de arquivos, pare, verifique e commite o que está verde antes de seguir.
- **Ramo de trabalho, não `main`.** Os commits pequenos vivem em `feat/<slug>` e chegam a
  `main` pelo merge, depois da validação (§4).
- **Cada papel commita o que é dele, no mesmo ramo** ([squad-multiagente.md](squad-multiagente.md)).
  O desenvolvedor commita o código com o teste unitário. O commit `test(qa)` é do **papel de
  QA**: os testes de integração e de ponta a ponta e o `qa/roteiro-de-testes.md`. O
  documentador commita a documentação antes de o release tocar versão e data do CHANGELOG.
  Com squad, o "no mesmo commit" da R13 lê-se "no mesmo ramo, antes do portão do push".

```
❌ Uma sessão inteira, um commit no fim:
   feat: anexos, ajustes no login, refatoração do db e correções diversas

✅ Fatias, cada uma verde e reversível sozinha:
   feat(db): criar tabela anexos com RLS por dono                       desenvolvedor
   feat(anexos): validar tipo e tamanho do arquivo, com teste unitário  desenvolvedor
   feat(anexos): Server Action que envia ao Storage                     desenvolvedor
   feat(anexos): lista de anexos na tela do chamado                     desenvolvedor
   test(qa): casos CT-SEC-033 e CT-REG-012 para anexos                  QA
   docs: anexos no README e no CHANGELOG                                documentador
```

A coluna da direita diz quem commita; ela não entra na mensagem. Num projeto sem squad, a
mesma pessoa (ou a mesma sessão, trocando de papel) faz os commits na mesma ordem.

### Atribuição de IA: nenhuma

> Regra **R18**. O histórico do projeto não menciona a ferramenta que ajudou a escrever,
> do mesmo jeito que não menciona o editor de texto.

Nada disto entra em commit, pull request, README, página, `CHANGELOG` ou comentário de código:

```
Co-Authored-By: Claude <noreply@anthropic.com>     ❌
🤖 Generated with Claude Code                       ❌
Claude-Session: https://claude.ai/code/...          ❌
Assisted-By: Copilot                                ❌
// gerado automaticamente por IA                    ❌
```

O projeto é de quem o assina. Creditar a ferramenta no histórico é ruído que não ajuda
ninguém a entender a mudança, aparece em toda listagem de commits e, num repositório que um
dia vira público, vira a primeira coisa que alguém repara.

**Não basta o agente lembrar.** Alguns ambientes acrescentam o trailer **automaticamente**,
depois que a mensagem foi escrita. Por isso a defesa é mecânica, e são duas camadas:

1. **Desligue na configuração do seu ambiente.** No Claude Code é o bloco `attribution` em
   `settings.json`, com três campos independentes. String vazia esconde o texto; `sessionUrl`
   controla o link de sessão que sessões web e de Remote Control acrescentam por conta
   própria:

   ```json
   {
     "attribution": {
       "commit": "",
       "pr": "",
       "sessionUrl": false
     }
   }
   ```

   Os três precisam estar lá. Zerar só `commit` deixa o corpo do pull request assinado, e
   zerar os dois primeiros ainda deixa passar o trailer `Claude-Session:` quando o commit
   nasce numa sessão web. Existe também `includeCoAuthoredBy: false`, mais antigo e marcado
   como obsoleto no schema: ele cobre commit e pull request de uma vez, mas não o link de
   sessão. Prefira o bloco acima.

   O arquivo vai em `~/.claude/settings.json` para valer em todos os seus projetos, ou em
   `.claude/settings.json` dentro do repositório para valer só nele. Confirme os nomes contra
   o schema da sua versão antes de confiar (R4): esta lista foi conferida em 2026-09-07.

2. **Instale o hook**, que pega o que passar da configuração:

   ```bash
   cp "<caminho-da-skill>/assets/templates/commit-msg.template" .git/hooks/commit-msg
   chmod +x .git/hooks/commit-msg
   ```

   `<caminho-da-skill>` é o mesmo do §1.

O hook roda depois de a mensagem estar pronta, que é exatamente onde o trailer automático
aparece. Ele recusa o commit e mostra a linha ofensora.

### Auditar o que já foi commitado

Um padrão só, usado na auditoria e na limpeza, para as duas nunca divergirem. Ele não
diferencia maiúsculas de minúsculas e só casa linha que **nomeia uma ferramenta de IA**: o
`Co-authored-by:` de uma pessoa não casa e não é apagado.

```bash
IA='claude|anthropic|copilot|cursor|gpt|gemini'
PADRAO="^(co-authored-by|assisted-by):.*($IA)|generated with .*($IA)|^claude-session:|claude\.ai/code"

# as linhas ofensoras, em todos os ramos e tags locais
git log --branches --tags --format='%B' | grep -inE "$PADRAO"
# os commits que as contêm
git log --branches --tags -i -E --grep="$PADRAO" --format='%h %s'
```

As duas saídas vazias: nada a limpar. Os nomes de ferramenta são os mesmos do hook
`commit-msg`, sem a alternativa solta `AI` que ele traz (ela casaria nome de pessoa); se
você acrescentar um nome lá, acrescente aqui.

Encontrou em histórico já publicado? Limpar exige reescrever o histórico, o que muda todos
os hashes. A ferramenta recomendada é `git filter-repo`, que quase nunca vem instalada
(`pip install git-filter-repo`). O `git filter-branch`, que vem junto com o Git, resolve num
repositório pequeno:

```bash
# 0. Cópia de segurança de TUDO, fora do repositório, antes de qualquer reescrita.
git bundle create ../antes-da-limpeza.bundle --all

# 1. Reescreve as mensagens dos ramos e das tags locais: sai só a linha que casa com o padrão.
#    git stripspace remove as linhas em branco que sobram no fim da mensagem.
git filter-branch -f --msg-filter "grep -viE '$PADRAO' | git stripspace" \
  --tag-name-filter cat -- --branches --tags

# 2. Confira: os dois comandos de auditoria acima agora saem vazios.

# 3. Publique ramo por ramo, só depois do sim da pessoa.
git push --force-with-lease origin <ramo>
```

Receita executada em 2026-11-28 com `git` 2.43.0, num repositório de teste com quatro
commits: saíram `Co-Authored-By: Claude`, `CO-AUTHORED-BY: GitHub Copilot`, `🤖 Generated
with [Claude Code]`, `Claude-Session:` e `Assisted-By: Copilot`; ficou a linha
`co-authored-by:` de uma pessoa. Dois detalhes vistos no teste: o `filter-branch` guarda os
commits antigos em `refs/original/`, por isso a auditoria usa `--branches --tags` e não
`--all` (com `--all` ela continuaria achando as linhas antigas); e as tags reescritas
precisam ser enviadas de novo, uma a uma, com `git push --force origin <tag>`.

**Esta é a única exceção ao "`git push --force` em `main`: nunca" do §4.** Reescrever um ramo
já publicado, `main` inclusive, é decisão da pessoa, nunca do agente, tomada caso a caso e
com o bundle de backup feito antes. Num repositório pessoal sem forks e sem release publicado
o custo é baixo. Ainda assim, o force-push apaga o histórico antigo para qualquer clone que
já exista, então vale mais impedir daqui para a frente do que reescrever o passado.

---

## 4. Ramos

Projeto pessoal não precisa de GitFlow. Precisa de uma linha estável.

```
main            sempre implantável, o que está (ou pode estar) em produção
feat/<slug>     uma funcionalidade, aberta a partir de main
fix/<slug>      uma correção
```

- Nunca faça commit direto em `main` de algo que não passou pela Fase 4 (validação).
- Só faça merge com o `scripts/scan/scan-secrets.sh` limpo e o roteiro de QA verde para os
  casos que cobrem a mudança.
- `git push --force` em `main`: nunca. Em ramo de trabalho seu: use `--force-with-lease`. A
  única exceção é a limpeza de histórico do §3, decidida pela pessoa e com backup antes.
- **Uma worktree por escritor em paralelo.** Dois contextos escrevendo ao mesmo tempo na
  mesma pasta se atropelam: um sobrescreve o arquivo do outro e o `git status` de um mostra
  o trabalho pela metade do outro. Cada desenvolvedor em paralelo trabalha no próprio ramo e
  na própria pasta (`git worktree add ../meu-projeto-anexos -b feat/anexos`). No Claude Code,
  o líder passa `isolation: worktree` na chamada de cada desenvolvedor em paralelo, e é o
  líder quem junta os ramos no ramo de trabalho, antes da validação
  ([squad-multiagente.md](squad-multiagente.md)). Quem só lê (QA, segurança, revisor) não
  precisa de worktree.

---

## 5. O que nunca é versionado

```
.env* (menos .env.example)                              credenciais, inclusive o VERCEL_TOKEN em .env
*.sql, *.sql.gz, dumps/, backups/                       dados reais de usuários (duas exceções, abaixo)
node_modules/                                           reprodutível pelo lockfile
.next/, out/, dist/, build/, .vercel/                   artefato de build e vínculo local
uploads/, public/uploads/                               conteúdo enviado por usuários
*.log                                                   pode conter dado sensível
.DS_Store, Thumbs.db                                    lixo de sistema
```

**As duas exceções ao `*.sql`** são versionadas de propósito, e o
[`gitignore.nextjs.template`](../assets/templates/gitignore.nextjs.template) já as libera
com `!supabase/migrations/*.sql` e `!supabase/seed.sql`: as migrações (R10) e o seed de dados
iniciais, que não contêm dado real nem senha. Todo outro `.sql` (dump, backup, exportação)
fica fora do repositório. O template ignora `.env*` inteiro e libera só o `.env.example`.

**Versione o lockfile** (`package-lock.json`, ou o do gerenciador que o projeto usa): eles são o que torna a
instalação reproduzível e o que permite auditar dependências.

### O lockfile é contrato

O `package.json` diz "qualquer `^16.4.0`"; o `package-lock.json` diz "exatamente esta
versão, com este hash de integridade". Sem ele, cada instalação pode trazer uma versão
diferente, inclusive uma publicada ontem por quem tomou a conta de um mantenedor.

- **`package-lock.json` sempre versionado**, no mesmo commit que mudou o `package.json`.
- **`npm ci` em CI, em scripts e em clone limpo.** Ele instala exatamente o que está no
  lockfile e falha se o lockfile e o `package.json` não baterem (`npm help ci`). `npm
  install` fica para quando você **quer** mudar dependência.
- **Nunca apague o lockfile para "resolver" um conflito.** Apagar e reinstalar troca
  silenciosamente dezenas de versões transitivas que ninguém revisou.

```bash
# ❌ conflito no lockfile resolvido apagando
rm package-lock.json && npm install

# ✅ resolva o package.json, depois deixe o npm regenerar a partir dele e do lockfile de main
git checkout --theirs package-lock.json   # ou --ours: o lado cujo package.json venceu
npm install                               # reconcilia com o package.json resolvido
git diff --stat package-lock.json         # leia o que mudou antes de commitar
npm ci && npm run build                   # prova que o lockfile resultante instala e compila
```

**Upload não vai para o disco.** Na Vercel o sistema de arquivos da função é efêmero: o
arquivo enviado some no próximo deploy ou na próxima instância. Use o Supabase Storage, em
bucket privado ([entrada-e-saida-seguras.md](entrada-e-saida-seguras.md)). `uploads/` no
`.gitignore` é só proteção contra o teste local que gravou em disco.

---

## 6. Checklist antes de todo push

- [ ] `git status --short` lido, linha por linha: nada inesperado no staging
- [ ] Diff **lido**, não só rodado, por quem abre o portão: o líder (a sessão principal) e a
      pessoa. No pré-commit, `git diff --cached`; num ramo já commitado, `git diff main...HEAD`
- [ ] `git diff --cached | bash scripts/scan/scan-secrets.sh --stdin` limpo no pré-commit; num
      ramo já commitado, `git diff main...HEAD | bash scripts/scan/scan-secrets.sh --stdin`
- [ ] `bash scripts/scan/scan-sql-injection.sh` e `bash scripts/scan/scan-linguagem.sh` limpos
- [ ] `bash scripts/scan/scan-doc-sync.sh` lido (`--head` num ramo já commitado)
- [ ] `package-lock.json` no mesmo commit que mudou o `package.json`; nunca apagado e
      regenerado do zero
- [ ] Commits pequenos, um assunto cada, cada um com o build verde e o teste unitário da fatia
- [ ] Nenhuma atribuição de IA: os dois comandos de auditoria do §3 saem vazios
- [ ] Checklist de revisão (R12) executado
- [ ] Versão subida no `package.json`, CHANGELOG e README atualizados no mesmo ramo, antes
      deste portão (R13); sem squad, no mesmo commit
- [ ] Visibilidade do repositório confirmada como privada (ou público consciente)
- [ ] ⛔ Aprovação do usuário obtida, com a versão nomeada
