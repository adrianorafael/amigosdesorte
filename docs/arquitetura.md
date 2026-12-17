# Arquitetura

## Visão geral

```
Navegador ──> Vercel (Next.js 16, região gru1)
                 ├─ proxy.ts          renova a sessão, canonicaliza a URL, manda para /entrar
                 ├─ app/              páginas (Server Components) e Route Handlers
                 ├─ actions/          Server Actions: toda escrita passa por aqui
                 └─ lib/              regras, acesso a dados, validação
                        │
                        ├─ via 1: cliente Supabase com a sessão da pessoa (RLS vale)
                        ├─ via 2: SQL direto (lib/db.ts), transação com FOR UPDATE
                        └─ admin: chave secreta, só depois de autorizar
                        ▼
                 Supabase (Postgres com RLS, Auth, Storage privado `capas`)
```

## Pastas

| Pasta | O que tem |
| --- | --- |
| `app/(publico)` | Início e páginas institucionais, indexáveis |
| `app/(acesso)` | Entrar, concluir cadastro, entrar no grupo, login de teste |
| `app/(logado)` | Área logada; o layout chama `exigirSessao()` |
| `app/convite/[codigo]` | Página pública do convite e a capa pública |
| `app/api/tarefas/diaria` | Tarefa diária chamada pelo agendamento da Vercel |
| `actions/` | Server Actions. Cada arquivo exporta **só** ações |
| `components/` | Componentes React; `'use client'` só nas folhas com estado |
| `lib/acesso.ts` | `lerSessao`, `exigirSessao`, `exigirMembro`, `exigirOrganizador`, `exigirPapel` |
| `lib/dados/` | Acesso a dados por assunto (grupos, sorteio, segredo, mensagens, conta) |
| `lib/servicos/` | Regras puras, testadas sem banco: sorteio, código do convite, cifra, datas |
| `lib/esquemas/` | Validação com Zod |
| `supabase/migrations/` | Schema, RLS, grants e bucket |
| `tests/` | `unit`, `rls` e `e2e` |

## As três vias até o banco

1. **Via 1, cliente da pessoa.** Usada onde a RLS basta: ler a lista de desejos, abrir a
   porta, enviar a capa. A política decide o que volta.
2. **Via 2, SQL direto** (`lib/db.ts`, papel `postgres`, ignora a RLS). Usada em toda escrita
   que depende de limite, de estado de outro registro ou de mais de uma tabela: criar
   grupo, entrar, sortear, mensagens, tarefa diária. **Regra:** o `usuarioId` vem sempre
   da sessão e entra no `WHERE` de toda consulta; nunca de formulário nem de URL.
3. **Admin** (`criarClienteAdmin`). Só para apagar arquivo do Storage, ler a capa na página
   pública do convite e excluir o usuário do Auth, sempre depois de conferir quem pede.

Por que existe a via 2: o sorteio, a entrada no grupo e a exclusão de conta precisam de
transação com trava (`FOR UPDATE`) para não estourar o limite do grupo nem gravar dois
sorteios ao mesmo tempo. A decisão está em [`decisoes/0001-via-2-para-escritas.md`](decisoes/0001-via-2-para-escritas.md).

## Fluxo do convite

1. A pessoa abre `/convite/ABCD2345`. Código em formato inválido dá 404 sem consultar o banco;
   inexistente e revogado dão o mesmo 404.
2. "Entrar no grupo" grava o cookie `convite_pendente` (2 horas, `HttpOnly`) e manda para
   `/entrar`. O código nunca vai para o provedor de login.
3. Depois do login, `/autenticacao/retorno` troca o código pela sessão (PKCE) e manda para
   `/concluir-cadastro` ou `/entrar-no-grupo`, que lê o cookie e faz a entrada.

## Fluxo do sorteio

`lib/servicos/sorteio.ts` monta um ciclo aleatório com `crypto.randomInt`, respeitando
casais e, se pedido, os pares do ano anterior. `lib/dados/sorteio.ts` grava tudo numa
transação com o grupo travado. A resposta da ação traz só o número do sorteio. A porta
(`actions/porta.ts`) lê o par pela via 1, então só quem tirou consegue ler.

## Mensagens

Dois canais, separados de propósito:

- **Anônimo** (`lib/dados/mensagens-anonimas.ts`, `actions/mensagens.ts`): as duas conversas
  do sorteio, resolvidas pela sessão, sem autor na tabela.
- **Com nome** (`lib/dados/mensagens-privadas.ts`, `actions/mensagens-privadas.ts`): entre
  duas pessoas do mesmo grupo, em `/grupos/[id]/mensagens/com/[membroId]`, com bloqueio
  (`bloqueios_mensagens`) e denúncia. Este canal não lê `atribuicoes` em nenhuma consulta.

A central `/grupos/[id]/mensagens` junta os dois. Só a página consulta o par
(`lib/dados/segredo.ts`), e só para mudar a linha de quem a pessoa tirou depois de abrir a
porta: a linha passa a levar ao canal anônimo, com "Mandar com meu nome" ao lado. Para
qualquer outra pessoa, a lista é igual e na mesma ordem. A gaveta mostra "Mensagens" para
todo membro, com o número de mensagens com nome não lidas.

## Interface

O visual é o do protótipo `prototipo/` (direção "Calendário do Advento"): fundo verde,
portinhas numeradas, folha branca que sobe. As classes do protótipo estão em
`app/globals.css`. Fontes Alfa Slab One e Albert Sans servidas pelo próprio site.

Navegação:

- **Cabeçalho** (`components/cabecalho.tsx`): logo, Meus grupos e Ajuda (desktop), o sino
  de Avisos e o menu da conta (`components/menu-da-conta.tsx`, `<details>` com JS mínimo
  para fechar ao navegar, com Escape e ao tocar fora). No celular, o menu também leva a
  Meus grupos e Ajuda. Denúncias aparece só para admin. O item atual sai da rota.
- **Página do grupo**: o hero, um cartão "Seu próximo passo" com uma única ação principal
  (conforme o estado do grupo e o papel) e a lista "Neste grupo". O resto mora em
  subpáginas: `lista-de-desejos`, `participantes`, `mural`, `chamar-a-turma`, `mensagens`,
  `minha-porta` e `organizacao` (só quem organiza: sorteio, dados do grupo, encerrar e
  excluir).
- Telas de primeiro nível têm "Voltar para Meus grupos"; subpáginas do grupo, "Voltar para
  {nome}".
- **Transições** (`components/transicao-de-pagina.tsx`, no layout raiz): `<ViewTransition>`
  do React com chave pela rota. Avançar desliza da direita (padrão), links de voltar levam
  `transitionTypes={['nav-back']}` e os itens do topo e do menu, `nav-fade`. O cabeçalho tem
  `viewTransitionName: 'site-header'` e fica parado. Todo link usa `components/link.tsx`,
  que mostra uma barra fina no topo enquanto a próxima página chega (`useLinkStatus`). Não
  há `loading.tsx` na área logada: ele faria a página de grupo alheio responder 200 em vez
  de 404. O CSS fica no fim de
  `app/globals.css` e respeita `prefers-reduced-motion`.
