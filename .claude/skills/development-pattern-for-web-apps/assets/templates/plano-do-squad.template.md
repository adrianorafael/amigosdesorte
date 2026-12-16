# Squad: <Nome do App>

> Modelo de `docs/squad.md` para um aplicativo construído sob o
> **[Development Pattern for Web Apps](https://github.com/adrianorafael/development-pattern-for-web-apps)**.
> Regra **R19**. Registra quem faz o quê, para que a próxima sessão herde a divisão em vez
> de improvisar outra.
>
> **Quando NÃO criar:** projeto N1, em que o squad é o líder e o `verificador`. Basta uma
> linha no `AGENTS.md` dizendo isso e de que jeito o `verificador` é chamado. Mudança
> trivial também não pede squad nem este arquivo.

**Nível de segurança (R7):** `<N1 / N2 / N3 / N4>` · **Revisor humano (N3, N4):** `<nome, ou "não se aplica">` ·
**Execução:** `<subagentes / agent team in-process / sessões sequenciais>` ·
**Nome dos agentes:** `<development-pattern-for-web-apps:<papel> (plugin) / <papel> (cópia em .claude/agents/)>` ·
**Revisado em:** `<AAAA-MM-DD>`

O nível vem da resposta 3 do bootstrap e é confirmado na spec. O campo "Revisor humano" é
preenchido pela pessoa, nunca pelo agente. Use **um** jeito de nomear os agentes: o do
plugin e a cópia local são agentes distintos.

---

## 1. Papéis ativos

| Papel | Ativo? | Quem faz | Definição |
| --- | --- | --- | --- |
| Líder técnico | sim | sessão principal | não é arquivo |
| Verificador (só N1) | `<sim / não>` | `<agente próprio>` | `verificador.md` |
| Arquiteto | `<sim / não>` | `<agente próprio / o líder>` | `arquiteto.md` |
| Desenvolvedor | `<sim / não>` | `<agente próprio / o líder>` | `desenvolvedor.md` |
| Designer de UX | `<sim / não>` | `<agente próprio / passada do QA>` | `designer-ux.md` |
| QA | `<sim / não>` | `<agente próprio>` | `qa.md` |
| Segurança | `<sim / não>` | `<agente próprio>` | `seguranca.md` |
| Revisor de código | `<sim / não>` | `<agente próprio / passada da segurança>` | `revisor-de-codigo.md` |
| Documentador | `<sim / não>` | `<agente próprio / o líder>` | `documentador.md` |
| Release | `<sim / não>` | `<agente próprio / o líder>` | `release.md` |

Mínimo por nível: N1, líder e `verificador`. N2, líder, desenvolvedor, QA e segurança. N3 e
N4, os oito papéis e o revisor humano.

Regra que nenhuma combinação quebra: **o papel que verifica nunca é o que escreveu.**

## 2. Ajustes deste projeto aos papéis

`<O que mudou em relação às definições da skill, e por quê. Ex.: "o QA também roda o teste
de carga do relatório mensal, porque RF-012 tem limite de tempo".>`

## 3. Skills do ecossistema em uso

O registro é um só e não se repete aqui: o commit de cada skill está em
`skills-lock.json`, e a data da última conferência está no `AGENTS.md`, na seção de
ferramentas do agente.

**Última conferência de skills e plugins:** `<AAAA-MM-DD, igual à do AGENTS.md>`

## 4. Histórico de defeitos por papel

O registro completo de cada defeito (passos, esperado, obtido, evidência) fica na seção de
defeitos de `qa/roteiro-de-testes.md`. Aqui fica só o resumo, para mostrar que papel pega o
quê.

| Defeito | Achado por | Corrigido por | Reconfirmado por | Voltas | Caso de regressão |
| --- | --- | --- | --- | --- | --- |
| `<DEF-001: resumo>` | `<qa>` | `<desenvolvedor>` | `<qa, quem achou>` | `<1 a 3>` | `<CT-REG-001>` |

Três voltas no mesmo defeito: o líder para e sobe à pessoa.
