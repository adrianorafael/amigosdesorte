# Release e deploy: versão, documentação e caminho de volta

> Regra **R13**: versão, documentação e schema andam juntos, no mesmo commit. Com squad,
> "no mesmo commit" significa "no mesmo ramo, antes do portão do push".
> Regra **R14**: nenhum deploy sem alvo nomeado, sem backup e sem caminho de volta. Na
> Vercel: preview → ⛔ → produção, com a migração aplicada à mão antes da promoção e o
> `vercel rollback` como caminho de volta.

---

## 1. Versionamento semântico, em termos de app

`MAJOR.MINOR.PATCH`, e o significado é **para quem usa o app**, não para quem o escreve.

| Nível | Quando | Exemplos |
| --- | --- | --- |
| **MAJOR** | Quebra algo para quem já usa | Migração que apaga coluna; mudança de URL de rota existente; requisito novo de ambiente (Node 22 → 24, variável obrigatória nova); mudança que exige reconfiguração manual |
| **MINOR** | Funcionalidade nova, compatível | Módulo novo; campo novo opcional; painel novo; migração aditiva |
| **PATCH** | Correção sem mudança de comportamento esperado | Bug, ajuste de texto, correção de segurança sem quebra, melhoria de desempenho |

Duas decisões que quase todo mundo erra:

- **Correção de segurança que muda comportamento é MAJOR ou MINOR, não PATCH.** Se o
  usuário precisa refazer a senha ou reconectar, não é patch.
- **Migração que remove ou renomeia coluna é MAJOR**, mesmo que o diff tenha três linhas:
  ela encolhe a janela de rollback seguro para uma versão só. Por isso, na sequência de três
  releases do §6, o expand e o migrate são MINOR e o contract é o MAJOR (R10).

### Onde a versão vive

| O quê | Fonte da verdade |
| --- | --- |
| App | `package.json` → `version` |
| Banco | tabela `supabase_migrations.schema_migrations`, mantida pelo Supabase CLI: a última migração registrada diz até onde o schema está |

O `package.json` é a fonte da verdade, não uma tag do Git. A tag é opcional; a versão
exibida no rodapé e no painel administrativo sai do arquivo:

```ts
// lib/versao.ts: a versão não é segredo, pode aparecer no rodapé
import pacote from '../package.json';
export const VERSAO_DO_APP = pacote.version;
```

Importar JSON assim exige `"resolveJsonModule": true` no `tsconfig.json`. O próprio
`next build` grava esse valor quando o `tsconfig.json` não o tem (`next@16.4.0`,
`dist/lib/typescript/writeConfigurationDefaults.js`); confira no seu.

**Exiba a versão na aplicação**: rodapé, ou tela "Sobre" do painel. Sem isso, ninguém sabe
qual deploy está em produção depois de um rollback.

---

## 2. O que muda junto com a versão

> A matriz completa de mudança → documento está em
> [documentacao-do-projeto.md](documentacao-do-projeto.md). A tabela abaixo é o recorte
> que interessa no momento do release.

| A mudança… | Exige atualizar |
| --- | --- |
| Comportamento visível ao usuário | CHANGELOG, README (seção de uso), roteiro de QA |
| Requisito de ambiente (versão do Node, serviço do Marketplace) | README (pré-requisitos), `engines` no `package.json` |
| Passo de instalação ou configuração | README (instalação), `.env.example`, `scripts/seed.ts` (R9) |
| Schema do banco | Migração em `supabase/migrations/<timestamp>_<nome>.sql` (criada com `supabase migration new`), registrada em `supabase_migrations.schema_migrations`, CHANGELOG dizendo se é aditiva (R10) |
| Variável de ambiente nova | `lib/env.ts`, `.env.example`, README, painel da Vercel **nos três ambientes** (R9) |
| Nova superfície de ataque | Spec (seção de segurança), roteiro de QA (casos `CT-SEC`) |
| Correção de defeito | CHANGELOG, caso `CT-REG-nnn` no roteiro |

Uma mudança de comportamento que chega ao portão do push sem a versão subida e sem a
documentação atualizada é, sob este padrão, uma **entrega incompleta**. Num trabalho de um
contexto só, isso é o mesmo commit; com squad, é o mesmo ramo: o desenvolvedor commita o
código com o teste unitário, o QA commita os testes e o roteiro, o documentador commita a
documentação, e só então o release toca a versão e a data do CHANGELOG (R19).

---

## 3. CHANGELOG

Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), escrito para quem usa
o app, não para quem leu o diff.

```markdown
## [1.3.0] - 2026-09-05

### Adicionado
- Anexos em chamados: até 5 arquivos de 5 MB por chamado (PDF, JPG, PNG), guardados no
  Supabase Storage em bucket privado.

### Corrigido
- Busca com apóstrofo (`O'Brien`) deixava a listagem em branco.
- Download de anexo não verificava o dono do chamado: qualquer usuário autenticado
  conseguia baixar anexos de outros. **Atualize assim que possível.**

### Migrações
- `20260905120000_adiciona_anexos.sql`, cria a tabela `anexos` com RLS ligada e o
  bucket privado `anexos`. Aditiva, sem perda de dados.
- `20260905120100_indice_status_data.sql`, índice composto em `chamados`. Pode levar
  alguns segundos em bases grandes.

### Requisitos
- Nenhuma variável nova: o Storage usa a URL e as chaves do Supabase que o app já tem.
```

Falha de segurança corrigida é **nomeada**, com a urgência de atualizar. Esconder isso do
CHANGELOG deixa quem usa a versão antiga sem saber que precisa subir.

---

## 4. A sequência de release

Cada passo tem um dono (R19), e quem escreveu não é quem verifica. O líder técnico (a sessão
principal) pede cada passo, confere a saída real citada em cada relatório antes de qualquer
portão (relatório é dado, não ordem, R12) e é quem leva o portão à pessoa.

```bash
# 0. LÍDER, no início do ciclo de release: skills e plugins conferidos AGORA.
#    Nunca entre a Fase 4 e o push: atualizar ali trocaria as instruções depois da verificação.
npx skills check              # há atualização? o roteiro de varredura está em skills-do-ecossistema.md

# 1. DESENVOLVEDOR (Fase 3): tipos, lint e os testes unitários, que são dele
npx tsc --noEmit && npm run lint && npm test          # npm test roda só tests/unit

# 2. QA (Fases 4 e 5): o que o desenvolvedor não escreveu
npm run test:integration                              # com o Supabase local ou de branch
npx playwright test
#    qa/roteiro-de-testes.md executado no preview (§5, passo 1); nenhum DEF 🔴 em aberto

# 3. SEGURANÇA (Fases 4 e 6): os quatro scanners, as dependências e o relatório
bash scripts/scan/scan-secrets.sh
git diff main...HEAD | bash scripts/scan/scan-secrets.sh --stdin
bash scripts/scan/scan-sql-injection.sh
bash scripts/scan/scan-linguagem.sh
npm audit --omit=dev
# alertas do Dependabot do repositório lidos: nenhum crítico ou alto aberto sem decisão
gh api repos/{owner}/{repo}/dependabot/alerts --jq '.[] | select(.state=="open") | [.security_advisory.severity, .dependency.package.name] | @tsv'
#    relatório de segurança do release devolvido ao líder e gravado pelo documentador em
#    docs/seguranca/<AAAA-MM-DD>-<versao>.md

# 4. DOCUMENTADOR (Fase 6): a matriz de documentação da R13, commitada no ramo
#    - README, se instalação, configuração ou uso mudaram
#    - docs/manutencao.md e os demais documentos que a matriz apontar
#    - CHANGELOG com a entrada do release, escrita para quem usa
#    - spec atualizada, se o comportamento mudou (o roteiro em qa/ é do QA)
bash scripts/scan/scan-doc-sync.sh --head             # depois do commit da documentação

# 5. RELEASE (Fase 6): versão, build e plano
#    - version no package.json, nível SemVer justificado; data na entrada do CHANGELOG
vercel pull --environment=preview && vercel build
#    - plano de deploy e de volta: alvo nomeado, migrações pendentes, dumps, deploy anterior
#    - o commit da versão fecha o ramo: é o último antes do portão
git commit -m "chore(release): versão 1.3.0

Fecha RF-012 (anexos em chamados). Migração 20260905120000_adiciona_anexos.sql,
aditiva. Inclui a correção da verificação de dono no download de anexos
(CT-SEC-009 / DEF-014)."

# 6. LÍDER: revisão (R12) contra o diff real do ramo, não contra os relatórios,
#    e a varredura de segredos de novo, agora com o ramo fechado
git diff main...HEAD
git diff main...HEAD | bash scripts/scan/scan-secrets.sh --stdin

# 7. ⛔ APROVAÇÃO DO PUSH: nomeando a versão e o que muda.
#    Em N3 e N4, o portão cita o revisor humano pelo nome; sem o nome, não abre.

git push -u origin feat/anexos-em-chamados
```

Em N1 a sequência é a mesma com dois contextos: o líder faz os passos de quem escreve e o
`verificador` faz os de QA, segurança e revisão. Em N2 não há documentador nem release: os
passos 4 e 5 são do líder. Os scanners moram em `scripts/scan/`, copiados da skill na Fase 0.
O `scan-linguagem.sh` também serve ao designer de UX; o `scan-doc-sync.sh` é do documentador
e roda depois do commit da documentação; os outros três são da segurança. Papel que não
grava (segurança, revisor, designer) devolve o relatório ao líder.

**Revisor humano (N3 e N4).** Todo código de autenticação, dado sensível, pagamento e
webhook é lido por uma segunda pessoa antes do push. Se o projeto é de uma pessoa só, ela
mesma assina depois de ler o diff marcado, e a spec registra "revisão pelo próprio autor"
como risco aceito. O agente nunca preenche o nome.

`vercel build` constrói para preview por padrão, com o que o `vercel pull` trouxe
(conferido com `--help` em `vercel` 68.0.0, 2026-11-28). Detalhes e limites da reprodução
local: [vercel-build-e-correcao.md](vercel-build-e-correcao.md) §2.

---

## 5. Deploy na Vercel: preview → ⛔ → produção

⛔ **Portão.** "É só um push" ainda é uma publicação. Nomeie o alvo e espere o sim:

> Pronto para publicar **Controle de Chamados v1.3.0** em **`https://seu-dominio.com.br`**
> (projeto Vercel `controle-de-chamados`, ambiente Production). Uma migração pendente:
> `20260905120000_adiciona_anexos.sql`, aditiva e compatível com a v1.2.0. Antes de
> aplicá-la, gero os três dumps do banco de produção (schema, dados e papéis). Confirma?

| Ambiente | Origem | Banco | Uso |
| --- | --- | --- | --- |
| Development | sua máquina (`vercel env pull .env.local`) | projeto Supabase de Development (o vinculado à pasta), ou o Supabase local (`npx supabase start`) | Escrever e testar |
| Preview | `vercel deploy` a pedido do líder; depois do push, cada push num ramo / PR | **branch de preview do Supabase** (Branching), ou projeto separado; nunca o de produção | **Onde o roteiro de QA (R11) é executado** |
| Production | merge em `main`, ou `vercel promote` | produção | Só depois do QA verde no preview e da aprovação |

O papel de **release** monta o plano e nomeia o alvo; quem executa comando com efeito é o
líder, com o sim da pessoa, e as confirmações que o CLI do Supabase pede no terminal são
respondidas por ela. A pasta fica vinculada ao projeto Supabase de **Development** o tempo
todo: o vínculo **nunca** é refeito para produção.

Sequência:

1. **Preview para o QA (Fase 5).** O release publica um preview com `vercel deploy` (alvo
   preview por padrão, sem push), a pedido do líder e com o sim da pessoa, por ser comando
   com efeito. Se ela preferir, o roteiro roda contra o build local (`npm run build && npm
   start`, com o Supabase local). Depois do portão do push (§4, passo 7), cada push no ramo
   também gera um deploy de preview com URL própria.
2. **Migração no banco de preview**: com o Branching ligado, o branch do PR aplica as
   migrações novas e o seed sozinho, o que só acontece depois do push que abre o PR (leitura
   da documentação de Branching, não testada nesta skill); com
   projeto separado de Preview, `npx supabase db push --remote=SEU-PROJECT-REF-DE-PREVIEW`,
   que pede confirmação. O preview publicado antes do push deve usar as variáveis do ambiente
   Preview (inferência a partir do alvo padrão do `vercel deploy`, não testada): confira no
   próprio deploy para qual banco elas apontam (CT-MIG-008). Depois, o roteiro de QA
   contra a URL de preview.
3. Nenhum defeito 🔴 aberto → ⛔ portão do push (§4) → push → ⛔ **aprovação da produção**,
   com versão e alvo nomeados.
4. **Ponto de restauração do banco de produção**: três dumps feitos agora, com o nome da
   versão, guardados fora do repositório (o `gitignore.nextjs.template` ignora `backups/`). O backup diário
   do painel do Supabase (Database > Backups, planos pagos) soma, não substitui: ele pode
   ter até 24 horas.

   ```bash
   REF=SEU-PROJECT-REF-DE-PRODUCAO
   npx supabase db dump --remote=$REF -f backups/antes-<versao>-schema.sql
   npx supabase db dump --remote=$REF -f backups/antes-<versao>-dados.sql --data-only --use-copy
   npx supabase db dump --remote=$REF -f backups/antes-<versao>-papeis.sql --role-only
   ```

   `db dump` **sem** `--remote` copia o banco local: nunca é backup. Sem `--data-only` ele
   grava só o schema, por isso os dados são um arquivo à parte (conferido com `--help` em
   `supabase` 3.4.0, 2026-11-28).
5. **Migração em produção, antes da promoção**, no mesmo terminal, com o mesmo `$REF`:

   ```bash
   npx supabase db push --remote=$REF --dry-run     # o que vai ser aplicado
   npx supabase db push --remote=$REF               # pede confirmação: leia e responda
   ```

   Ela é compatível com o código que está no ar (R10), então o app atual continua
   funcionando enquanto o novo não sobe. Nenhum desses comandos leva `--yes`: a confirmação
   é desejada. O terminal de um agente não é interativo, e ali o CLI recusa a mudança: o agente entrega o comando pronto, com o alvo nomeado, e **a pessoa o roda no terminal dela**, lendo o que o CLI lista antes de responder. Nunca `--yes`, nunca `SUPABASE_YES` exportado.
6. **Promoção:** merge em `main` (o deploy de produção acontece sozinho) ou, para promover
   exatamente o deploy de preview que passou no QA, `vercel promote <url-do-preview>`.
7. **Conferir** no painel, ou com `vercel inspect <url>`, que o deploy de produção terminou.
8. **Fumaça em produção:** a home carrega; o login entra; a tela do módulo alterado
   funciona; a versão exibida no rodapé é a nova; `curl -I https://seu-dominio.com.br`
   mostra os cabeçalhos de segurança.

> Projeto preso ao CLI 2.x do Supabase: lá o alvo padrão era o projeto vinculado, e a flag
> era `--linked`. Na 3.x o padrão é o banco local, e `--linked` e `--local` estão
> depreciadas: não use nenhuma das duas.

Cuidados específicos:

- **A Vercel não roda a sua migração, e o build também não.** O deploy sobe o código; o
  schema só muda quando uma pessoa roda `supabase db push --remote=<ref>`. Migração dentro
  do build rodaria sem portão, sem backup e em cada Preview: não existe nesta skill, nem
  para migração aditiva. Por isso o passo 5 vem **antes** do 6, e por isso a migração
  precisa aceitar o código antigo e o novo ao mesmo tempo.
  → [migracoes-e-rollback.md](migracoes-e-rollback.md)
- **Variável de ambiente nova precisa existir no painel antes do deploy** que a usa,
  incluindo o ambiente de Preview. Se faltar, `lib/env.ts` derruba o build com o nome dela
  (R9), em vez de o app quebrar em produção.
- **Build falhou?** Não empurre outra tentativa às cegas: o ciclo é log → reprodução com
  `vercel build` → correção da causa raiz → prova local → um push, com teto de três voltas.
  → [vercel-build-e-correcao.md](vercel-build-e-correcao.md)

### Caminho de volta

Escreva isso **antes** de precisar dele, no README:

```
1. Código: vercel rollback <url-do-deploy-anterior>
   (ou o Instant Rollback, pelo painel da Vercel).
2. Fumaça: a versão no rodapé voltou à anterior? O fluxo que quebrou voltou a funcionar?
3. Banco: NÃO volta junto. Como a migração era compatível com a versão anterior (R10),
   nada a fazer. Se não era, restaurar os dumps do passo 4 (com `psql`, como no ensaio de
   migracoes-e-rollback.md, seção 4) ou o backup do painel do Supabase (Database > Backups;
   o projeto fica indisponível durante a restauração).
4. Conferir supabase_migrations.schema_migrations: a última linha é a que a versão
   restaurada espera?
5. Registrar o incidente no CHANGELOG e abrir CT-REG para o defeito.
```

`vercel rollback` e `vercel promote` recebem a URL ou o id do deploy ("Roll back to a
previous deployment" e "Promote an existing Deployment to current"; conferido com `--help`
em `vercel` 68.0.0, 2026-11-28). Confira com `vercel rollback --help` na sua versão.

---

## 6. Migrações: expand → migrate → contract

Remover uma coluna sem derrubar o app leva **três releases**, não uma. É o que mantém o
Instant Rollback seguro em todo momento:

```
v1.4.0  expand    Adiciona a coluna nova. O código escreve nas duas e lê a nova, com
                  retorno para a antiga.
v1.5.0  migrate   Copia os dados. O código passa a ler e escrever só a nova. A antiga
                  continua existindo, sem uso.
v2.0.0  contract  Apaga a coluna antiga.   ← só aqui, com ponto de restauração
```

Em qualquer um desses releases, voltar o código uma versão funciona, porque o schema ainda
tem o que a versão anterior lê e escreve. O contract é **MAJOR** (§1): depois dele, voltar
duas versões (para a v1.4.0, que ainda escreve na coluna antiga) quebra, e o CHANGELOG diz
qual é o último release para o qual o rollback é seguro. É mais lento e é a diferença entre
um rollback entediante e uma noite perdida restaurando dump.

Detalhe completo, formato dos arquivos e o registro em `supabase_migrations.schema_migrations`:
→ [migracoes-e-rollback.md](migracoes-e-rollback.md)

---

## 7. A versão do schema

`supabase_migrations.schema_migrations` é o registro da versão do banco: uma linha por
migração aplicada, na ordem. Ela responde à pergunta que o rollback faz: "este banco está
onde o código espera?"

```bash
npm run db:status                    # supabase migration list --remote: arquivos locais x
                                     #   histórico do projeto vinculado (Development)
npx supabase migration list --remote=SEU-PROJECT-REF-DE-PRODUCAO    # o mesmo, em produção
psql "$POSTGRES_URL" -c "SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 3;"
```

---

## 8. Backup: existe antes de precisar, e a restauração já foi ensaiada

O backup de antes da migração (§5, passo 4) cobre o release. O dia a dia precisa de outro,
independente de migração, porque o dado também se perde por erro de operação, bug ou conta
comprometida. O que o Supabase oferece por plano (supabase.com/docs/guides/platform/backups,
conferido em 2026-10-10):

| Plano | Backup automático | O que fazer |
| --- | --- | --- |
| Free | Nenhum descrito na documentação, que recomenda exportar regularmente com `supabase db dump` | Dump agendado (os três comandos do §5, passo 4, sempre com `--remote=<ref>`), guardado **fora** do Supabase e fora do repositório |
| Pro | Diário, últimos 7 dias | Conferir que existe; restauração pelo painel em Database > Backups |
| Team | Diário, últimos 14 dias | Idem |
| PITR | Add-on pago (Pro ou acima), exige compute Small ou maior | Só se o nível do app pedir (N3/N4) |

Backup que nunca foi restaurado é hipótese. **Ensaie** a restauração num projeto
descartável, antes do primeiro lançamento e a cada trimestre, e rode a fumaça contra ele:
é o caso CT-MIG-011 do roteiro de testes. Anote quanto tempo levou: durante uma restauração
real o projeto fica indisponível, e esse número é o tempo que o app fica fora do ar.
Detalhes: [migracoes-e-rollback.md](migracoes-e-rollback.md).

A versão do app (`package.json`) e a última migração registrada aparecem juntas no
CHANGELOG de cada release, para que qualquer pessoa saiba qual par está em produção.

---

## 9. Checklist de release

- [ ] `npx skills check` rodado no início do ciclo de release, nunca entre a Fase 4 e o push
- [ ] Desenvolvedor: `npx tsc --noEmit`, `npm run lint` e `npm test` (unitários) limpos
- [ ] QA: `npm run test:integration` e `npx playwright test` verdes; Fase 5 executada no
      preview; nenhum defeito 🔴 em aberto; todo `DEF-nnn` corrigido virou `CT-REG-nnn`
- [ ] Os quatro scanners de `scripts/scan/` limpos (segurança; `scan-doc-sync.sh` pelo
      documentador); `npm audit --omit=dev` sem
      crítico; relatório em `docs/seguranca/<AAAA-MM-DD>-<versao>.md`
- [ ] Alertas do Dependabot lidos: nenhum crítico ou alto aberto sem decisão registrada;
      `.github/dependabot.yml` presente (template `dependabot.yml.template`)
- [ ] Documentador: matriz de documentação aplicada; README atualizado se instalação,
      configuração ou uso mudaram; `docs/manutencao.md` em dia; CHANGELOG com a entrada do
      release, escrita para o usuário
- [ ] Roteiro de QA e spec atualizados no mesmo ramo, antes do portão do push
- [ ] Release: `version` subida no `package.json`, nível SemVer justificado; entrada do
      CHANGELOG datada; `vercel pull --environment=preview && vercel build` verde; plano de
      deploy e de volta escrito
- [ ] Líder: a saída real citada em cada relatório foi conferida; `git diff main...HEAD` lido
- [ ] N3 e N4: revisor humano nomeado pela pessoa (nunca pelo agente) e a leitura dele feita
      antes do push; em projeto de uma pessoa só, "revisão pelo próprio autor" registrada na
      spec como risco aceito
- [ ] Migrações em `supabase/migrations/`, registradas em `supabase_migrations.schema_migrations`, testadas em base limpa **e** em base com dados
- [ ] Toda migração compatível com o código da versão anterior; destrutiva só no contract,
      em versão MAJOR (R10)
- [ ] Ponto de restauração criado antes de migrar produção: os três dumps com
      `--remote=<ref de produção>` (schema; dados com `--data-only --use-copy`; papéis)
- [ ] Migração aplicada em produção **antes** da promoção, com `--remote=<ref de produção>`,
      à mão e nunca no build; a pasta continua vinculada a Development
- [ ] Restauração ensaiada nos últimos três meses (CT-MIG-011), com o tempo anotado
- [ ] Variáveis novas existem no painel nos três ambientes: Production, Preview e Development
- [ ] Caminho de volta (`vercel rollback`) documentado no README
- [ ] ⛔ Aprovação para o push, com a versão nomeada
- [ ] ⛔ Aprovação para a promoção a produção, com a versão e o alvo nomeados
- [ ] Fumaça em produção depois de publicar, e o resultado relatado
