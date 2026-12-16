# Relatório de segurança: <Nome do App> <versão>

> Modelo do relatório de segurança de um release, para um aplicativo construído sob o
> **[Development Pattern for Web Apps](https://github.com/adrianorafael/development-pattern-for-web-apps)**.
> Regras **R7**, **R12** e **R19**. Conteúdo devolvido pelo papel de segurança (em N1, pelo
> `verificador`), que não escreveu o código, conferido pelo líder e gravado pelo
> documentador, sem mudar a conclusão. Destino único:
> `docs/seguranca/<AAAA-MM-DD>-<versao>.md`. Nada aqui contém segredo, token ou dado real.

**Nível (R7):** `<N1 / N2 / N3 / N4>` · **Commit revisado:** `<sha>` · **Data:** `<AAAA-MM-DD>` ·
**Revisor humano (N3, N4):** `<nome, preenchido pela pessoa, ou "não se aplica">`

---

## 1. Conclusão

`<Liberado / Liberado com ressalvas / Bloqueado>`: `<duas frases: o principal risco e por
que a conclusão é esta>`.

A conclusão informa a decisão; quem abre o portão é a pessoa.

## 2. O que rodou

| Verificação | Resultado | Evidência |
| --- | --- | --- |
| `bash scripts/scan/scan-secrets.sh` (árvore) | `<limpo / N achados>` | `<saída resumida>` |
| `git diff main...HEAD \| bash scripts/scan/scan-secrets.sh --stdin` (o ramo) | `<limpo / N achados>` | `<saída resumida>` |
| `bash scripts/scan/scan-sql-injection.sh` | `<limpo / N achados>` | `<saída resumida>` |
| `npm audit --omit=dev` | `<0 altos e críticos>` | `<saída resumida>` |
| Checklist de revisão contra `git diff main...HEAD` | `<itens que falharam>` | `references/checklist-de-revisao.md` |
| Teste de RLS com a publishable key (escrito e rodado pelo QA, lido pela segurança) | `<CT-SEC-nnn passaram>` | `<saída de npm run test:integration>` |
| Cookie de sessão | `<SameSite=Lax e Path=/ presentes; HttpOnly ausente por projeto do @supabase/ssr; o site só responde em HTTPS (HSTS)>` | `<cabeçalho Set-Cookie, sem o valor>` |
| `security-audit` (Cloudflare), modo | `<orientação / auditoria completa / não instalada (só N1 e N2)>` | `<pasta de saída fora do repositório, quando auditoria completa>` |
| Skills e plugins instalados ou atualizados neste ciclo | `<nenhum / lista, com o veredito APPROVE ou CAUTION de cada um>` | `<commit varrido e resumo da saída do skillspector>` |
| Cabeçalhos de segurança no preview | `<conferidos>` | `<URL de preview, sem token>` |

Em N3 e N4, `security-audit` "não instalada" ou SkillSpector ausente **não fecha este
relatório**: ele sai com o título "Relatório parcial" e o portão não abre
(`references/skills-do-ecossistema.md` §5, na skill). Seguir sem eles
é decisão da pessoa, registrada aqui com o nome dela.

Skill com veredito de rejeição não aparece aqui: ela não foi instalada. O
`skills-lock.json` diz o que está instalado, não o que foi aprovado: a evidência do
veredito é a saída da varredura.

## 3. Achados confirmados

Todo achado confirmado é um defeito do registro único, a seção de defeitos de
`qa/roteiro-de-testes.md`. Aqui ele aparece com o mesmo identificador.

| ID | Severidade | Local | Quem ataca, o quê alcança | Correção | Estado |
| --- | --- | --- | --- | --- | --- |
| `<DEF-001>` | `<alta>` | `<arquivo:linha>` | `<usuário logado lê pedido de outro>` | `<filtro por dono + política>` | `<corrigido em sha e reconfirmado pela segurança / aberto>` |

## 4. Precisa de validação

| O fato que falta | Quem valida | Caso de teste |
| --- | --- | --- |
| `<comportamento do Storage com URL assinada expirada>` | QA | `<CT-SEC-nnn>` |

## 5. Endurecimento sugerido (não é vulnerabilidade)

- `<camada de defesa extra que não muda a conclusão>`

## 6. Fora do escopo desta revisão

`<O que não foi olhado e por quê: ex. "infraestrutura da Vercel e do Supabase", "código de
terceiros em node_modules além do npm audit">`
