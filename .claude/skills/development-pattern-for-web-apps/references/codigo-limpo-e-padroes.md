# Código limpo e padrões de projeto: escrito para o próximo que vai mexer

> Regra **R20**: o código é legível por quem nunca o viu, organizado em camadas com a
> dependência apontando para um lado só, usa um padrão de projeto quando ele resolve um
> problema que o código tem (nunca por enfeite), e chega com teste unitário escrito pelo
> desenvolvedor. Desempenho é parte da qualidade: nada de cascata de requisições, nada de
> JavaScript no navegador sem motivo.

Num projeto feito com IA, o código cresce mais rápido do que alguém consegue ler. Se ele não
for legível, a próxima mudança é feita às cegas, pelo agente ou pela pessoa, e o defeito
entra no lugar onde ninguém entendia o que estava acontecendo. Esta referência define o que
o **desenvolvedor** escreve e o que o **revisor de código** confere (R19).

| Falha | Como acontece | O custo |
| --- | --- | --- |
| Componente-deus | Uma página de 600 linhas busca dado, valida, formata, decide permissão e desenha | Toda mudança mexe em tudo; ninguém consegue testar uma parte |
| Abstração prematura | Uma "fábrica genérica de repositórios" para duas tabelas | Três camadas para ler um registro; a IA inventa a quarta |
| Cascata de requisições | `await` em série de três buscas independentes | A página espera a soma dos tempos em vez do maior deles |
| Teste que não testa | O teste repete a implementação, ou só confere que "não lançou erro" | Suíte verde com o comportamento errado |

---

## 1. Camadas, e a dependência aponta para um lado só

A direção é **tela → ação → (serviço puro | acesso a dados)**. O serviço e o acesso a dados
ficam lado a lado, abaixo da ação: nenhum dos dois importa o outro.

```
app/                 telas: rotas, páginas, layouts; compõem componentes e chamam ações
components/          interface: recebe dados por props, não sabe de onde vieram
actions/             Server Actions: autorização → validação Zod → acesso a dados e
                     serviço → revalidação. É a ação que orquestra
lib/servicos/        regra de negócio pura: sem Next, sem Supabase, testável sozinha
lib/db.ts            acesso a dados: o único lugar que consulta o banco (R5)
lib/env.ts           configuração validada (R9)
```

- `components/` nunca importa `lib/db.ts`. Quem busca dado é a página (Server Component) ou
  a ação; o componente recebe pronto.
- `lib/servicos/` não importa nada de `next/*` nem de `@supabase/*`, e portanto não chama
  `lib/db.ts`. A **ação** busca o dado no acesso a dados, entrega ao serviço como
  argumento, recebe a decisão e grava. É por isso que a regra de negócio é a parte mais
  fácil de testar: entra valor, sai valor.
- Uma importação que sobe a escada (serviço importando componente, `db.ts` importando ação)
  ou que cruza de lado (serviço importando `db.ts`) é um defeito de desenho, não de estilo.

```ts
// ❌ o serviço busca o próprio dado: deixa de ser puro e só testa com banco
export async function calcularPrazoDoChamado(id: string) {
  const chamado = await buscarChamado(id); // importa lib/db.ts
  /* ... */
}

// ✅ a ação busca e orquestra; o serviço recebe o valor e decide
const chamado = await buscarChamado(id);                       // acesso a dados
const prazo = calcularPrazoDoChamado(chamado.abertoEm, {      // serviço puro
  prioridade: chamado.prioridade,
});
```

Para projeto N1 de duas telas, `lib/servicos/` pode não existir: a regra é a direção da
dependência, não o número de pastas.

---

## 2. Os padrões de projeto que este stack usa, e onde

Um padrão entra quando o código já tem o problema que ele resolve. Cada um abaixo aparece
em algum template ou referência desta skill:

| Padrão | Problema que resolve | Onde, neste stack |
| --- | --- | --- |
| **Repositório** (camada de acesso a dados) | SQL espalhado pelas telas, impossível de revisar pela R5 | `lib/db.ts` ([`db.ts.template`](../assets/templates/db.ts.template)) |
| **Fábrica** | Criar o cliente certo do Supabase para cada contexto | `criarClienteServidor()`, `criarClienteNavegador()` e `criarClienteAdmin()` em `lib/supabase/` |
| **Comando** | Mutação com autorização, validação e efeito numa unidade | Cada Server Action: um verbo, um arquivo |
| **Estratégia por mapa** | `if/else` crescendo por tipo; identificador vindo do usuário | O objeto `COLUNAS`/`ORDENS` da allowlist (R5); `const FORMATADORES = { pdf, csv }` |
| **Adaptador** | API externa vazando o formato dela pelo app | `lib/integracoes/<servico>.ts` traduz para os tipos do domínio |
| **Componente composto** | Componente com dez props booleanas para variar | `<Tabela>`, `<Tabela.Cabecalho>`, `<Tabela.Linha>`; ver `vercel-composition-patterns` |
| **Variantes** | Classes do Tailwind condicionais espalhadas | `cva` com variantes nomeadas ([stack-nextjs-vercel.md](stack-nextjs-vercel.md) §5) |

Herança de classe para reaproveitar comportamento de interface não entra: em React, a
resposta é composição.

Singleton ou variável de módulo guardando **dado de requisição** também não, e o motivo é
o contrário do que parece: o estado **existe** e é **compartilhado**. Uma instância de
função é reaproveitada entre invocações e atende requisições concorrentes; o escopo de
módulo no servidor é memória do processo inteiro, não da requisição. A regra
`server-no-shared-module-state` da skill de React da Vercel (arquivo
`rules/server-no-shared-module-state.md`, lido em 2026-11-28 no commit `5a37a63` de
`vercel-labs/agent-skills`) descreve o custo: condição de corrida e o dado de um usuário
aparecendo na resposta de outro.

```ts
// ❌ variável de módulo com dado da requisição: vaza entre usuários concorrentes
let usuarioAtual: Usuario | null = null;
export async function carregar() { usuarioAtual = await obterUsuario(); }

// ✅ o dado da requisição viaja por argumento (ou é lido de novo em cada função)
export async function carregar() {
  const usuario = await obterUsuario();
  return montarPainel(usuario);
}
```

Em escopo de módulo só cabe o que é igual para todo mundo: constante, configuração
validada, cliente sem sessão.

---

## 3. Legibilidade: o que o revisor confere

- **Nomes que dizem o quê**, no idioma do domínio do projeto: `calcularPrazoDoChamado`,
  não `calc`, `handle2`, `data`. Booleano lê como pergunta: `estaAtrasado`, `podeEditar`.
- **Uma função, uma tarefa.** Se a descrição precisa de "e", são duas. Uma função que passa
  de uma tela de altura merece a pergunta "isto são duas?", sem número mágico de linhas.
- **Sem número mágico**: `const PRAZO_PADRAO_EM_DIAS = 5`, não `5` no meio da conta.
- **Retorno antecipado** em vez de `if` aninhado: autorização e validação saem primeiro.
- **TypeScript estrito.** `strict: true`; nenhum `any` sem comentário dizendo por quê;
  `unknown` + Zod na fronteira; tipos do banco gerados pelo Supabase CLI, não reescritos.
- **Erro tratado onde se sabe o que fazer com ele.** `catch` vazio é proibido; `catch` que
  só registra e relança não ajuda. Para o usuário, mensagem genérica (R7); no log, o detalhe.
- **Sem código comentado, sem duplicação deliberada.** O histórico do git guarda o código
  antigo. A segunda cópia de uma regra de negócio é o lugar onde as duas vão divergir.
- **Comentário explica o porquê**, e TSDoc em toda exportação pública
  ([documentacao-do-projeto.md](documentacao-do-projeto.md) §4 e §5).

---

## 4. Desempenho é parte da qualidade

As regras da skill de boas práticas de React da Vercel (`react-best-practices` no plugin,
`vercel-react-best-practices` avulsa) são ordenadas por impacto; as duas primeiras
categorias são cascatas e tamanho de bundle. Neste stack, isso significa:

```ts
// ❌ três buscas independentes em série: a página espera a soma
const usuario = await buscarUsuario(id);
const chamados = await listarChamados(id);
const avisos = await listarAvisos();

// ✅ em paralelo, pelo cliente do Supabase (via 1): a página espera a mais lenta
const [usuario, chamados, avisos] = await Promise.all([
  buscarUsuario(id),
  listarChamados(id),
  listarAvisos(),
]);
```

**A ressalva.** O `Promise.all` vale para o cliente do Supabase (a via 1 de
[sql-e-acesso-a-dados.md](sql-e-acesso-a-dados.md)), em que cada busca é uma requisição
HTTP independente. Na **conexão direta** com o driver `postgres` (a via 2), não dispare
consultas em paralelo: elas vão em série ou, melhor, viram uma consulta só.

- **Server Component por padrão**, `'use client'` só na folha que precisa de estado ou
  evento (R8): todo componente cliente é JavaScript que o celular do usuário baixa.
- **Componente pesado e raro** (editor, gráfico, mapa) com `next/dynamic`, carregado quando
  aparece.
- **`select` com as colunas usadas**, nunca `select('*')` numa tabela que vai crescer;
  paginação com limite; índice para todo filtro frequente
  (`supabase-postgres-best-practices`, categorias de consulta e de schema).
- **Política de RLS que não chama a função a cada linha**: escreva `(select auth.uid())` em
  vez de `auth.uid()` direto. Solta na política, a função é chamada uma vez por linha;
  envolvida numa subconsulta, é avaliada uma vez por consulta e o resultado é
  reaproveitado. É o que manda a referência `security-rls-performance` da skill
  `supabase-postgres-best-practices` (1.1.1, lida em 2026-11-28).
- **Imagem com `next/image`** e tamanho declarado; fonte com `next/font`.

Antes de otimizar o que não foi medido, meça: o orçamento de desempenho e as métricas estão
em [interface-usavel-e-acessivel.md](interface-usavel-e-acessivel.md) §5, e a otimização
guiada por métricas reais do projeto publicado é o `vercel-optimize`, depois do deploy.

---

## 5. O teste unitário é do desenvolvedor

O desenvolvedor entrega a mudança **com** os testes unitários dela: cada commit pequeno
leva o teste do que mudou. O teste de integração e o E2E são do QA (R19), justamente para
não serem escritos com a mesma premissa do código.

```ts
// tests/unit/prazo.test.ts (Vitest)
import { describe, expect, test } from 'vitest';
import { calcularPrazoDoChamado } from '@/lib/servicos/prazo';

describe('calcularPrazoDoChamado', () => {
  test('chamado aberto na sexta vence na sexta seguinte, contando só dias úteis (RF-007)', () => {
    // Preparar
    const abertura = new Date('2026-11-27T10:00:00-03:00');
    // Agir
    const prazo = calcularPrazoDoChamado(abertura, { prioridade: 'normal' });
    // Conferir
    expect(prazo.toISOString()).toBe('2026-12-04T13:00:00.000Z');
  });
});
```

- **Um comportamento por teste**, com o requisito no nome (`RF-007`): a rastreabilidade
  que o roteiro de QA usa (R11).
- **Determinístico**: data fixa, nada de `Date.now()` ou `Math.random()` sem controlar.
- **Testa a regra, não a implementação.** Trocar o algoritmo sem mudar o comportamento não
  pode quebrar o teste.
- **O caso de borda e o caso de erro** entram junto com o caminho feliz: entrada vazia,
  limite exato, valor inválido rejeitado pelo Zod.
- **Sem banco, sem rede.** O que precisa do Supabase é teste de integração, do QA.

```bash
npx tsc --noEmit && npm run lint && npm test   # npm test roda só tests/unit
npm run test:integration                       # do QA: tests/integration, com o Supabase local
```

---

## 6. Checklist do revisor de código

- [ ] Camadas na direção tela → ação → (serviço puro | acesso a dados); componente não importa `lib/db.ts`, serviço não importa `next/*`, `@supabase/*` nem `lib/db.ts`
- [ ] Nenhum dado de requisição em variável de módulo
- [ ] Todo padrão de projeto usado resolve um problema que o código tem
- [ ] Nomes no idioma do domínio, funções com uma tarefa, sem número mágico
- [ ] Nenhum `any` sem motivo escrito; tipos do banco gerados
- [ ] Nenhum `catch` vazio; erro genérico para o usuário, detalhe no log
- [ ] Buscas independentes pelo cliente do Supabase em `Promise.all` (na conexão direta, em série ou numa consulta só); `'use client'` só nas folhas
- [ ] `select` com colunas explícitas, paginação e índice nos filtros frequentes
- [ ] Teste unitário do desenvolvedor junto da mudança, determinístico, com o RF no nome
- [ ] TSDoc nas exportações públicas que mudaram
- [ ] Achados reportados como `arquivo:linha`, com o porquê e a forma correta; o revisor não reescreve
