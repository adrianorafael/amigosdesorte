# Manutenção e evolução: <Nome do App>

> Modelo de `docs/manutencao.md` para um aplicativo construído sob o
> **[Development Pattern for Web Apps](https://github.com/adrianorafael/development-pattern-for-web-apps)**.
> Regra **R13**. É o documento de quem vai **mexer** no sistema daqui a seis meses: o
> README diz o que o app é e como subir; este diz onde mudar cada coisa e como não quebrar.
>
> **Quando NÃO criar:** app de uma tela sem banco. Todo app com banco e deploy tem ao menos
> as seções 1, 2 e 5.

**Versão atual:** `<0.1.0>` · **Última migração:** `<AAAAMMDDHHMMSS_nome>` · **Revisado em:** `<AAAA-MM-DD>`

---

## 1. Mapa: onde mudar cada coisa

| Para mudar… | Mexa em | E atualize também |
| --- | --- | --- |
| Uma regra de negócio | `lib/servicos/<arquivo>.ts` | Teste unitário, spec, CHANGELOG |
| Uma tela | `app/<rota>/page.tsx`, `components/<componente>.tsx` | Roteiro de QA (`CT-UI`), README se a rota mudou |
| Uma consulta ou tabela | `lib/db.ts`, nova migração em `supabase/migrations/` (`npx supabase migration new <nome>`, aplicada com `npm run db:migrate`) | `docs/banco-de-dados.md`, política de RLS, teste de integração |
| Uma variável de ambiente | `lib/env.ts`, `.env.example`, painel da Vercel | README (tabela de variáveis) |
| O estado inicial do QA (usuários A e B, chamados de exemplo) | `scripts/seed.ts` (`npm run db:seed:exemplos`) | Tabela "Estado inicial" de `qa/roteiro-de-testes.md` |
| Autenticação ou permissão | `actions/`, `proxy.ts`, políticas de RLS | `docs/seguranca.md`, revisão humana se N3/N4 |
| Uma rota | Pasta em `app/`, redirect 301 em `next.config.ts` | Roteiro de QA, links internos |

## 2. Rotina

| Tarefa | Frequência | Como | Responsável |
| --- | --- | --- | --- |
| Atualizar dependências | Quando o Dependabot abrir | Ler o CHANGELOG do pacote, `npm ci`, testes, preview | `<nome>` |
| Atualizar skills e plugins do agente | No início de cada ciclo de release; nunca entre a revisão e o push | Nesta ordem: `npx skills check`; clonar o commit novo numa pasta temporária e anotar o commit; `skillspector scan <pasta>`; só então `npx skills update`; conferir que o `commit` gravado no `skills-lock.json` é o varrido (se não for, remover e repetir). Plugin: clonar o repositório dele e varrer do mesmo jeito | `<nome>` |
| Backup do banco de produção | `<diário pelo plano Pro, conferido no painel / semanal no plano Free>` e antes de toda migração de produção | Painel do Supabase (Database > Backups), ou os três dumps: `npx supabase db dump --remote=SEU-PROJECT-REF-DE-PRODUCAO -f <arquivo>` para o schema, o mesmo com `--data-only --use-copy` para os dados e com `--role-only` para os papéis, guardados fora do repositório. Sem `--remote`, o dump copia o banco local | `<nome>` |
| Ensaiar restauração do backup | `<trimestral em N3/N4, semestral abaixo>` | Restaurar o backup ou os três dumps num projeto descartável e rodar a fumaça (CT-MIG-011); anotar a data e o tempo | `<nome>` |
| Trocar segredos | `<anual, ou ao sair alguém>` | `docs/seguranca.md` §segredos | `<nome>` |
| Rodar o roteiro de regressão | Antes de todo release | `qa/roteiro-de-testes.md`, suíte `CT-REG` | QA |

## 3. Como diagnosticar

| Sintoma | Onde olhar primeiro | Causa mais comum |
| --- | --- | --- |
| Build quebrou na Vercel | Log de build (`vercel inspect <url> --logs`), `vercel pull --environment=preview && vercel build` local | Variável ausente num ambiente, tipo quebrado |
| Usuário não vê o próprio dado | Política de RLS da tabela, `auth.uid()` | Política faltando para o comando (`select`, `update`) |
| Página lenta | Speed Insights, `EXPLAIN ANALYZE` da consulta | Busca em cascata, índice faltando |
| `<sintoma deste app>` | `<onde>` | `<causa>` |

## 4. Decisões que limitam a evolução

`<Liste as decisões de docs/decisoes/ que alguém precisa conhecer antes de mudar a
arquitetura, com o link de cada ADR.>`

## 5. Dívida técnica registrada

| Item | Por que existe | Risco de deixar | Plano |
| --- | --- | --- | --- |
| `<item>` | `<motivo>` | `<baixo / médio / alto>` | `<quando e como sai>` |

Nada aqui é `TODO` solto: cada item tem motivo e plano, como a R13 exige dos comentários.
