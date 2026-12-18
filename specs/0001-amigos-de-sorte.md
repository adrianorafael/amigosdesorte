# 0001. Amigos de Sorte: versão 0.1.0

> Spec aprovada pelo dono do produto em 16/12/2026, na forma "aprovada sem revisão item a item", com as 21 propostas da seção 2.16 e os desvios da seção 1.5 do documento de origem (`docs/especificacao-prompt.md`). Revisão humana de N3: pelo próprio autor, registrada como risco aceito. Repositório mantido público por decisão do dono (desvio da R2, histórico varrido sem segredos em 16/12/2026). Execução sem subagentes, em sequência, por decisão do dono (desvio da R19). Os quatro arquivos previstos na seção 2.1 foram reunidos neste único arquivo para manter a numeração em um só lugar.


## 2.1 Cabeçalho

Grave em quatro arquivos, mantendo a numeração de RF, RN e CT deste documento. Cada arquivo repete o cabeçalho e as seções comuns que usa.

| Arquivo | Cobre |
| --- | --- |
| `specs/0001-conta-e-acesso.md` | RF-001 a RF-008, RF-071 |
| `specs/0002-grupos-e-convites.md` | RF-010 a RF-028 |
| `specs/0003-conteudo-sorteio-e-mensagens.md` | RF-030 a RF-051 |
| `specs/0004-avisos-ciclo-de-vida-e-administracao.md` | RF-060 a RF-070 |

| | |
| --- | --- |
| **Status** | aprovada |
| **Versão alvo** | 0.1.0 |
| **Stack** | Next.js (App Router) + React + TypeScript + Tailwind CSS + Supabase (Postgres com RLS, Auth, Storage privado), na Vercel. Versões exatas conferidas com `npm view` na Fase 1. |
| **Nível de segurança** | N3 (seção 1.4) |
| **Squad (R19)** | Os oito papéis, em sessões sequenciais, e o revisor humano |
| **Serviços pagos (P17)** | Nenhum serviço pago. Vercel e Supabase em plano gratuito, sem API paga. |

## 2.2 Objetivo

Quem organiza um amigo secreto cria um grupo, manda um link no WhatsApp e faz o sorteio pelo celular, e cada participante descobre só o nome que tirou, sem que ninguém, nem o organizador, veja os pares.

## 2.3 Fora de escopo

- Qualquer cobrança: pagamento, plano pago, assinatura, "premium", "Compra de Amigo", checkout, limite que se libera pagando. **Todas as funcionalidades são grátis para todos, para sempre.**
- Anúncios, vitrine de produtos, links de afiliado, remarketing.
- Escolher quem a pessoa vai presentear.
- Busca, listagem, diretório ou sugestão de grupos.
- Aprovação manual de quem entra.
- Sorteio automático na data: quem sorteia é sempre o organizador.
- Login por senha, por link de e-mail ou por outros provedores.
- E-mail transacional, notificação push e envio pela API do WhatsApp. Os avisos ficam dentro do site, e o organizador avisa a turma pelo WhatsApp com texto pronto.
- Convite por e-mail e link de uso único.
- Foto na lista de desejos, imagem no mural.
- Aplicativo de celular.
- Outros idiomas.
- Apelido diferente por grupo.
- Foto de perfil.

## 2.4 Requisitos

### Requisitos funcionais

**A. Conta e acesso**

| # | Requisito |
| --- | --- |
| RF-001 | O visitante entra ou cria conta com Google, Facebook ou Microsoft, sem senha nova. *Nota de dezembro de 2026: Facebook e Microsoft estão ocultos por ora, até serem ligados no Supabase de produção; a lista dos ligados fica em `lib/provedores.ts`.* |
| RF-002 | A mesma pessoa que entra por provedores diferentes com o mesmo e-mail verificado cai na mesma conta. |
| RF-003 | No primeiro acesso, a pessoa conclui o cadastro informando nome completo, como é chamada e aceitando os Termos e a Política de privacidade. Sem isso, nenhuma tela da área logada abre. |
| RF-004 | A pessoa altera o nome completo e o apelido em Minha conta. |
| RF-005 | A pessoa sai do site e a sessão deixa de valer naquele navegador. |
| RF-006 | Em navegador embutido de aplicativo que bloqueia login social, a pessoa vê a instrução de abrir o link no navegador do celular e um botão para copiar o link. |
| RF-007 | A pessoa baixa os próprios dados em um arquivo JSON. |
| RF-008 | A pessoa exclui a própria conta e os dados dela somem do site. |

**B. Grupos e convites**

| # | Requisito |
| --- | --- |
| RF-010 | A pessoa cria um grupo com nome, descrição, capa, limite de pessoas, dia da troca (opcional), valor do presente (opcional), local da troca (opcional) e regras, e passa a ser a organizadora. |
| RF-011 | A capa é uma de cinco artes prontas ou uma foto enviada pela organizadora. |
| RF-012 | A organizadora define o limite de pessoas do grupo, de 3 a 200, e o grupo nunca passa desse limite. |
| RF-013 | A organizadora edita os dados do grupo. O limite não fica abaixo do número de pessoas que já entraram. |
| RF-014 | Todo grupo tem um código de convite de 8 caracteres, aleatório e não sequencial. Quem participa vê o código e o link, copia e envia pelo WhatsApp. |
| RF-015 | A organizadora gera um código novo. O código e o link antigos deixam de funcionar e quem já entrou continua no grupo. |
| RF-016 | Quem tem o link ou o código vê uma página pública com o nome do grupo, a capa, a descrição e o número de participantes, e nada mais. |
| RF-017 | A pessoa digita um código de convite na página inicial ou em Meus grupos e chega à página do convite. |
| RF-018 | Não existe forma de pesquisar ou listar grupos. Sem o link ou o código, um grupo não é encontrado. |
| RF-019 | Quem pede para entrar pelo convite, faz login e conclui o cadastro entra no grupo automaticamente, sem aprovação e sem abrir o convite de novo. |
| RF-020 | A entrada é idempotente e respeita o limite: repetir o pedido não duplica a pessoa, e a última vaga é de uma pessoa só. |
| RF-021 | A pessoa participa de vários grupos e vê todos em Meus grupos. |
| RF-022 | Só quem participa do grupo vê a lista de participantes, com apelido, nome completo, quem organiza e se a lista de desejos está pronta. Ninguém vê o e-mail de ninguém. |
| RF-023 | A pessoa sai de um grupo antes do sorteio ou depois de o grupo ser encerrado. |
| RF-024 | A organizadora remove uma pessoa do grupo. A pessoa removida não volta pelo mesmo convite até a organizadora liberar. |
| RF-025 | A organizadora transfere a organização para outra pessoa do grupo. |
| RF-026 | A organizadora escolhe se participa do sorteio ou só organiza. |
| RF-027 | A organizadora exclui o grupo e tudo o que ele contém. |
| RF-028 | Qualquer pessoa denuncia um grupo pela página do convite. |

**C. Lista de desejos e mural**

| # | Requisito |
| --- | --- |
| RF-030 | Quem participa do sorteio mantém uma lista de desejos por grupo, com até 20 itens: título, observação, preço e link opcionais. |
| RF-031 | A lista de desejos de uma pessoa é vista só por ela e, depois do sorteio, por quem a tirou. Os outros veem apenas se a lista está pronta. |
| RF-032 | Quem participa do grupo publica recados no mural, com o próprio apelido, para todo o grupo. |
| RF-033 | A pessoa apaga o próprio recado, e a organizadora apaga qualquer recado. |

**D. Sorteio, revelação e mensagens**

| # | Requisito |
| --- | --- |
| RF-040 | A organizadora marca pares de pessoas que não podem se tirar ("casais que não se tiram"). Todo o grupo vê essa lista. |
| RF-041 | A organizadora faz o sorteio quando quiser, com pelo menos 3 participantes. Ninguém tira o próprio nome nem alguém com quem tem exclusão. |
| RF-042 | Quando as regras tornam o sorteio impossível, a organizadora recebe uma explicação e nada é gravado. |
| RF-043 | Ninguém vê quem tirou quem: nem a organizadora, nem o administrador do site. Cada pessoa vê só o nome que ela tirou. |
| RF-044 | Depois do sorteio, o convite deixa de aceitar entradas. |
| RF-045 | A organizadora desfaz o sorteio ou sorteia de novo. As conversas anônimas do sorteio anterior são apagadas e todo o grupo é avisado de que o nome anterior não vale mais. |
| RF-046 | A pessoa descobre quem tirou tocando na própria porta. O nome não aparece antes do toque, e a porta fecha de novo. |
| RF-047 | Depois de abrir a porta, a pessoa vê a lista de desejos de quem tirou. |
| RF-048 | A pessoa manda mensagens para quem tirou sem que o nome dela apareça. |
| RF-049 | A pessoa lê e responde as mensagens de quem a tirou sem descobrir quem é. |
| RF-050 | Quem recebe mensagens anônimas silencia a conversa e denuncia uma mensagem. |
| RF-051 | Em grupo copiado, a organizadora pede que ninguém repita o par do ano anterior. A regra só entra com 6 pessoas ou mais e quando cada um ainda tem 3 opções com ela; fora disso, ou se ela tornar o sorteio impossível, o sorteio sai sem ela, sem aviso (o aviso revelaria pares do ano anterior). |

**E. Avisos e ciclo de vida**

| # | Requisito |
| --- | --- |
| RF-060 | A pessoa vê os avisos dela dentro do site, com contador de não lidos. |
| RF-061 | O site cria lembretes sozinho: para a organizadora sortear, para quem não escreveu a lista, para quem não abriu a porta e para todos três dias antes da troca. |
| RF-062 | A organizadora envia ao grupo do WhatsApp um lembrete com texto pronto e manda um lembrete dentro do site para quem está sem lista de desejos. |
| RF-063 | O grupo é encerrado sozinho depois da troca, ou pela organizadora. Grupo encerrado fica só para leitura. |
| RF-064 | A pessoa vê os grupos encerrados dela e, em cada um, quem ela tirou. |
| RF-065 | A organizadora copia um grupo encerrado: o grupo novo nasce com os mesmos dados, código novo e só ela dentro, e as pessoas do grupo antigo são avisadas para entrar. |
| RF-066 | Dados antigos são apagados nos prazos da seção 2.11. |
| RF-067 | Quem quiser liga, por aparelho, avisos no navegador para avisos e mensagens novas, sem que o texto da notificação revele mensagem, autor anônimo ou par (seção 2.8). |

**F. Administração e páginas institucionais**

| # | Requisito |
| --- | --- |
| RF-070 | O administrador do site vê as denúncias e, em cada uma, remove a capa do grupo, exclui o grupo ou arquiva a denúncia. Ele nunca vê pares de sorteio nem conversas. Ampliado pela spec 0003 (administração). |
| RF-071 | O site tem páginas públicas de como funciona, ajuda, amigo oculto, termos de uso e política de privacidade, e só elas são indexáveis. |

### Requisitos não funcionais

- **Celular primeiro.** Layout base para 375 px; layout de computador a partir de 900 px, como no protótipo. Chrome, Safari e Firefox atuais.
- **Acessibilidade (R21):** WCAG 2.2 nível AA em todas as telas. Texto de no mínimo 16 px, contraste de 4,5:1, alvos de toque de 44 px, foco visível, rótulo acima de cada campo, erro ligado ao campo e anunciado, navegação completa por teclado. A porta é um `<button>` com nome acessível e o resultado é anunciado por `aria-live`. Toda animação respeita `prefers-reduced-motion`.
- **Desempenho (R21):** LCP até 2,5 s, CLS até 0,1 e INP até 200 ms no celular. LCP e CLS medidos em laboratório no preview; INP e percentil 75 no Speed Insights depois do deploy. A página do convite carrega menos de 100 KB de JavaScript comprimido. Sem biblioteca de animação.
- **Volume:** grupos de até 200 pessoas; nenhuma listagem com consulta por linha; listas paginadas (mural em páginas de 30).
- **Fuso:** datas gravadas em `timestamptz`. "Hoje", a contagem de dias e a tarefa diária usam `America/Sao_Paulo`.
- **Idioma:** só pt-BR, `<html lang="pt-BR">`. Sem infraestrutura de tradução.
- **SEO:** páginas institucionais com `title`, `description` e um `h1` próprios, usando "amigo secreto" e "amigo oculto". Todo o resto com `noindex`.

## 2.5 Modelo de dados

### Convenções

- Schema conforme `references/sql-e-acesso-a-dados.md` §9: `bigint generated always as identity` como chave, `text` com `check` no lugar de enum, `timestamptz`, chave estrangeira declarada, índice em toda coluna de `where`, `join`, `order by` e de política.
- Exceções de chave: `perfis.id` é o `uuid` de `auth.users`, e `grupos.id` é `uuid default gen_random_uuid()`, porque aparece na URL e não pode ser adivinhável.
- Toda tabela tem `criado_em timestamptz not null default now()`.
- O e-mail da pessoa fica só em `auth.users`. Nenhuma tabela de `public` guarda e-mail.
- Nenhuma tabela, coluna ou valor ligado a pagamento ou plano.

### Tabelas

**perfis** (criada por gatilho em `auth.users`)

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `uuid` PK, FK `auth.users (id) on delete cascade` |
| `nome_completo` | `text`, 3 a 80 caracteres |
| `apelido` | `text`, 2 a 24 caracteres |
| `termos_versao`, `termos_aceitos_em` | `text`, `timestamptz`, nulos até o cadastro |
| `cadastro_completo_em` | `timestamptz` nulo |
| `atualizado_em` | `timestamptz`, por gatilho |

**grupos**

| Coluna | Tipo e regra | Público? |
| --- | --- | --- |
| `id` | `uuid` PK | não |
| `nome` | `text`, 3 a 60 | **sim** |
| `descricao` | `text`, 0 a 300 | **sim** |
| `capa_tipo` | `text` em (`arte`, `foto`) | **sim** |
| `capa_arte` | `text` em (`laco`, `pinheiros`, `estrelas`, `bolas`, `neve`), padrão `laco` | **sim** |
| `capa_caminho` | `text` nulo, único. Caminho no bucket `capas`: `<grupo_id>/<uuid>.webp` | a imagem, sim |
| `limite` | `integer`, `check (limite between 3 and 200)` | **sim** |
| `total_membros` | `integer`, padrão 0, `check (total_membros between 0 and limite)` | **sim** |
| `data_troca` | `date` nula | não |
| `valor_centavos` | `integer` nulo, entre 100 e 1000000 | não |
| `local_troca` | `text` nulo, até 120 | não |
| `organizador_participa` | `boolean`, padrão true | não |
| `evitar_par_anterior` | `boolean`, padrão false | não |
| `grupo_origem_id` | `uuid` nulo, FK `grupos (id) on delete set null` | não |
| `status` | `text` em (`aberto`, `sorteado`, `encerrado`), padrão `aberto` | só o efeito (aceita entrada ou não) |
| `encerrado_em`, `atualizado_em` | `timestamptz` | não |

**membros**

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `bigint` PK |
| `grupo_id` | FK `grupos on delete cascade` |
| `usuario_id` | FK `perfis on delete cascade` |
| `papel` | `text` em (`organizador`, `participante`) |
| `participa_sorteio` | `boolean`, padrão true |
| `total_desejos` | `integer`, padrão 0, mantido por gatilho de `desejos` |
| `entrou_em` | `timestamptz` |
| `mural_visto_em` | `timestamptz` nulo |

Restrições: `unique (grupo_id, usuario_id)`; índice único parcial em `(grupo_id) where papel = 'organizador'`; índice em `(usuario_id)`.

**convites** (código atual e histórico de regeneração)

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `bigint` PK |
| `grupo_id` | FK `grupos on delete cascade` |
| `codigo` | `text`, `check (codigo ~ '^[A-HJ-NP-Z2-9]{8}$')`, `unique`. Nunca reutilizado, nem depois de revogado. |
| `criado_por` | FK `perfis on delete set null` |
| `revogado_em` | `timestamptz` nulo |

Restrição: índice único parcial em `(grupo_id) where revogado_em is null`.

**grupo_bloqueios**: `grupo_id` (FK cascade), `usuario_id` (FK cascade), PK composta.

**exclusoes**: `id`, `grupo_id` (FK cascade), `usuario_a_id`, `usuario_b_id` (FKs `perfis` cascade), `check (usuario_a_id < usuario_b_id)`, `unique (grupo_id, usuario_a_id, usuario_b_id)`. O par vale nos dois sentidos e é gravado uma vez.

**sorteios**

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `bigint` PK |
| `grupo_id` | FK `grupos on delete cascade` |
| `numero` | `integer`: 1 no primeiro sorteio do grupo, 2 no segundo |
| `status` | `text` em (`ativo`, `cancelado`) |
| `feito_por` | FK `perfis on delete set null` |
| `cancelado_em` | `timestamptz` nulo |
| `motivo_cancelamento` | `text` nulo em (`refeito`, `desfeito`, `membro_removido`, `conta_excluida`) |
| `regra_par_anterior_aplicada` | `boolean` |

Restrições: índice único parcial em `(grupo_id) where status = 'ativo'`; `unique (grupo_id, numero)`.

**atribuicoes** (o segredo do sorteio)

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `bigint` PK |
| `sorteio_id` | FK `sorteios on delete cascade` |
| `grupo_id` | FK `grupos on delete cascade` |
| `quem_tira_id` | FK `perfis on delete cascade` |
| `quem_recebe_id` | FK `perfis on delete cascade` |
| `revelado_em` | `timestamptz` nulo |
| `silenciada_em` | `timestamptz` nulo: quem foi tirado silenciou a conversa |

Restrições: `unique (sorteio_id, quem_tira_id)`, `unique (sorteio_id, quem_recebe_id)`, `check (quem_tira_id <> quem_recebe_id)`; índices em `(quem_tira_id)` e em `(grupo_id)`.

**desejos**: `id`, `grupo_id` (FK cascade), `usuario_id` (FK `perfis` cascade, padrão `auth.uid()`), `titulo` (1 a 80), `observacao` (até 200, nula), `preco_centavos` (nulo, 0 a 10000000), `link` (nulo, até 500, `check (link ~ '^https://')`), `ordem` (`integer`). Índice `(grupo_id, usuario_id, ordem)`. Gatilho `before insert`: recusa o 21º item da pessoa no grupo e recusa escrita em grupo encerrado. Gatilho `after insert or delete`: mantém `membros.total_desejos`.

**mural_recados**: `id`, `grupo_id` (FK cascade), `autor_id` (FK `perfis on delete set null`), `texto` (1 a 500). Índice `(grupo_id, criado_em desc)`.

**mensagens_anonimas**

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `bigint` PK |
| `grupo_id` | FK `grupos on delete cascade` |
| `sorteio_id` | FK `sorteios on delete cascade` |
| `presenteado_id` | FK `perfis on delete cascade`. É a pessoa que foi tirada. Identifica a conversa: em um sorteio, cada pessoa é tirada por exatamente uma. |
| `sentido` | `text` em (`de_quem_tirou`, `de_quem_recebe`) |
| `texto_cifrado` | `text`: o texto, cifrado no servidor (RN-34) |
| `lida_em` | `timestamptz` nulo |

**A tabela não tem coluna de autor nem referência à atribuição.** Nenhuma linha aponta para quem tirou. Índice `(sorteio_id, presenteado_id, criado_em)`.

**notificacoes**: `id`, `usuario_id` (FK cascade), `grupo_id` (`uuid` nulo, FK `set null`), `tipo` (`text` com `check`, valores da seção 2.8), `dados` (`jsonb`: guarda o nome do grupo, para o aviso sobreviver à exclusão dele; nunca guarda nome de quem tirou ou foi tirado), `chave_unica` (`text unique`), `lida_em`. Índice `(usuario_id, criado_em desc)`.

**denuncias**: `id`, `tipo` em (`grupo`, `mensagem_anonima`, `recado`), `grupo_id` (`uuid` nulo, FK `set null`), `alvo_texto` (cópia do texto denunciado, até 500, nula), `motivo` (até 500), `denunciante_id` (FK `set null`, nula), `status` em (`aberta`, `arquivada`, `resolvida`), `resolvida_por`, `resolvida_em`.

**auditoria**: `id`, `usuario_id` (FK `set null`), `acao` (`text`), `alvo` (`text`), `ip_hash` (`text` nulo), `criado_em`. Nunca grava par de sorteio, texto de mensagem, código de convite nem e-mail.

**eventos_limite**: `id`, `chave`, `criado_em`, índice `(chave, criado_em)`. Conforme `references/linha-de-base-de-seguranca.md` §7.

### Como o app acessa os dados

Três vias, todas só no servidor, conforme `references/sql-e-acesso-a-dados.md` §2.

| Via | Use para | Quem autoriza |
| --- | --- | --- |
| **1. Cliente do Supabase do usuário** (`criarClienteServidor()`) | Toda leitura em nome da pessoa logada. Escrita **só** quando a regra inteira cabe na política e nas restrições da tabela (ver a coluna "Escrita pela API" abaixo). | A RLS e o filtro por dono no código, os dois. |
| **2. SQL direto** (`lib/db.ts`, driver `postgres`, `sql.begin`) | Escrita que depende de limite de taxa, do estado de outro registro ou de mais de uma tabela: criar grupo, entrar, sair, remover, transferir, gerar código, editar grupo, exclusões, sortear, desfazer, recado no mural, mensagem anônima, silenciar, denúncia, avisos, tarefa diária. Também a leitura da página pública do convite, que não tem usuário. | Só a consulta: o `usuarioId` vem de `exigirSessao()` e entra no `WHERE` de toda consulta. Nunca de formulário nem de URL. |
| **Cliente admin** (`criarClienteAdmin()`) | Seed, exclusão de conta (Storage e Auth) e a URL assinada da capa na página pública, depois de conferir o código. | Ninguém: chame só depois da conferência. |

O papel `anon` não recebe grant nem política em nenhuma tabela. Não crie função chamável por `.rpc()`: toda operação com regra passa pela Server Action, que valida, limita e grava pela via 2. Isso deixa a API REST do Supabase só com leitura filtrada e com as poucas escritas da tabela abaixo.

### Funções de apoio das políticas

Crie no schema `privado`, que não é exposto pela API. São `security definer` porque uma política de `membros` que consulta `membros` entra em recursão, e porque `desejos` e `mensagens_anonimas` precisam conferir `atribuicoes` sem que a pessoa possa ler a linha. Cumpra as três obrigações da skill: `set search_path = ''` com nomes qualificados, `auth.uid()` conferido dentro da função, `revoke execute ... from public, anon` e `grant execute ... to authenticated`.

```sql
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

-- A pessoa logada participa do grupo?
create or replace function privado.eh_membro(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid()));
$$;

-- A pessoa logada organiza o grupo?
create or replace function privado.eh_organizador(p_grupo uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                  where m.grupo_id = p_grupo and m.usuario_id = (select auth.uid())
                    and m.papel = 'organizador');
$$;

-- A pessoa logada divide algum grupo com p_usuario?
create or replace function privado.compartilha_grupo(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros eu
                   join public.membros outro on outro.grupo_id = eu.grupo_id
                  where eu.usuario_id = (select auth.uid()) and outro.usuario_id = p_usuario);
$$;

-- A pessoa logada tirou p_presenteado no sorteio p_sorteio?
create or replace function privado.tirei(p_sorteio bigint, p_presenteado uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.atribuicoes a
                  where a.sorteio_id = p_sorteio and a.quem_recebe_id = p_presenteado
                    and a.quem_tira_id = (select auth.uid()));
$$;

-- A pessoa logada tirou p_usuario no sorteio ativo ou encerrado do grupo?
create or replace function privado.tirei_no_grupo(p_grupo uuid, p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.atribuicoes a
                   join public.sorteios s on s.id = a.sorteio_id
                  where a.grupo_id = p_grupo and a.quem_recebe_id = p_usuario
                    and a.quem_tira_id = (select auth.uid()) and s.status = 'ativo');
$$;
```

Todas devolvem só `boolean`. Nenhuma devolve linha, id ou nome. Confira na Fase 1 se a forma de expor o schema e os grants está de acordo com a documentação atual do Supabase.

### Grants e políticas, tabela por tabela

Em toda tabela: `enable row level security` na migração que a cria; `revoke all ... from anon, authenticated`; depois só os grants abaixo; toda política `to authenticated`; `drop policy if exists` antes de cada `create policy`. Onde a coluna não está na lista do grant, a API não a lê.

| Tabela | Leitura pela API (`select`) | Escrita pela API | Demais escritas |
| --- | --- | --- | --- |
| `perfis` | Colunas `id, nome_completo, apelido, cadastro_completo_em`. A própria linha ou a de quem divide um grupo comigo. | `update (nome_completo, apelido)` na própria linha. | Gatilho de `auth.users`; conclusão do cadastro pela via 2. |
| `grupos` | Quem é membro. | Nenhuma. | Via 2. |
| `membros` | Quem é membro do mesmo grupo. | `update (mural_visto_em)` na própria linha. | Via 2. |
| `convites` | Colunas `grupo_id, codigo, criado_em`. Só o código ativo, só para membros. | Nenhuma. | Via 2. |
| `grupo_bloqueios` | Só quem organiza o grupo. | Nenhuma. | Via 2. |
| `exclusoes` | Quem é membro. | Nenhuma. | Via 2. |
| `sorteios` | Colunas `id, grupo_id, numero, status, criado_em`. Quem é membro. | Nenhuma. | Via 2. |
| `atribuicoes` | Colunas `id, sorteio_id, grupo_id, quem_tira_id, quem_recebe_id, revelado_em`. **Só a linha em que eu sou quem tira.** | `update (revelado_em)` na linha em que eu sou quem tira. | Via 2. |
| `desejos` | Os meus, ou os de quem eu tirei no grupo. | `insert`, `update`, `delete` dos meus, sendo membro. | Gatilhos. |
| `mural_recados` | Quem é membro. | `delete` do meu recado, ou de qualquer um se eu organizo. | `insert` pela via 2 (limite de taxa). |
| `mensagens_anonimas` | Colunas `id, grupo_id, sorteio_id, presenteado_id, sentido, texto_cifrado, criado_em`. A conversa em que eu sou o presenteado, ou a de quem eu tirei. | Nenhuma. | Via 2 (cifra, limite, silêncio, estado do grupo). |
| `notificacoes` | As minhas. | `update (lida_em)` nas minhas. | Via 2. |
| `denuncias` | Só o administrador. | Nenhuma. | Via 2. |
| `auditoria` | Só o administrador. | Nenhuma. | Via 2. |
| `eventos_limite` | Nenhuma: RLS ligada, sem política e sem grant. | Nenhuma. | Via 2. |

```sql
-- perfis
create policy perfis_select on public.perfis for select to authenticated
  using (id = (select auth.uid()) or privado.compartilha_grupo(id));
create policy perfis_update_dono on public.perfis for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- grupos, membros, convites, bloqueios, exclusoes, sorteios
create policy grupos_select_membro on public.grupos for select to authenticated
  using (privado.eh_membro(id));
create policy membros_select_membro on public.membros for select to authenticated
  using (privado.eh_membro(grupo_id));
create policy membros_update_proprio on public.membros for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy convites_select_membro on public.convites for select to authenticated
  using (revogado_em is null and privado.eh_membro(grupo_id));
create policy bloqueios_select_organizador on public.grupo_bloqueios for select to authenticated
  using (privado.eh_organizador(grupo_id));
create policy exclusoes_select_membro on public.exclusoes for select to authenticated
  using (privado.eh_membro(grupo_id));
create policy sorteios_select_membro on public.sorteios for select to authenticated
  using (privado.eh_membro(grupo_id));

-- atribuicoes: NÃO existe política para organizador, para administrador nem para quem recebe.
create policy atribuicoes_select_quem_tira on public.atribuicoes for select to authenticated
  using (quem_tira_id = (select auth.uid()));
create policy atribuicoes_update_quem_tira on public.atribuicoes for update to authenticated
  using (quem_tira_id = (select auth.uid())) with check (quem_tira_id = (select auth.uid()));

-- desejos
create policy desejos_select on public.desejos for select to authenticated
  using (usuario_id = (select auth.uid()) or privado.tirei_no_grupo(grupo_id, usuario_id));
create policy desejos_insert_dono on public.desejos for insert to authenticated
  with check (usuario_id = (select auth.uid()) and privado.eh_membro(grupo_id));
create policy desejos_update_dono on public.desejos for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and privado.eh_membro(grupo_id));
create policy desejos_delete_dono on public.desejos for delete to authenticated
  using (usuario_id = (select auth.uid()));

-- mural
create policy mural_select_membro on public.mural_recados for select to authenticated
  using (privado.eh_membro(grupo_id));
create policy mural_delete on public.mural_recados for delete to authenticated
  using (autor_id = (select auth.uid()) or privado.eh_organizador(grupo_id));

-- mensagens anônimas: quem foi tirado lê a própria conversa; quem tirou lê a de quem tirou.
create policy mensagens_select on public.mensagens_anonimas for select to authenticated
  using (presenteado_id = (select auth.uid()) or privado.tirei(sorteio_id, presenteado_id));

-- notificacoes
create policy notificacoes_select_dono on public.notificacoes for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy notificacoes_update_dono on public.notificacoes for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- denuncias e auditoria: só o administrador, com o papel lido de app_metadata.
create policy denuncias_select_admin on public.denuncias for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'papel') = 'admin');
create policy auditoria_select_admin on public.auditoria for select to authenticated
  using (((select auth.jwt()) -> 'app_metadata' ->> 'papel') = 'admin');
```

O que essas políticas garantem, e que o QA prova com a publishable key e o token de cada usuário:

1. **Só membros veem membros.** Quem não está no grupo recebe lista vazia de `grupos`, `membros`, `convites`, `exclusoes`, `sorteios` e `mural_recados`.
2. **Ninguém lê a atribuição de outra pessoa.** A única política de leitura de `atribuicoes` exige `quem_tira_id = auth.uid()`. A organizadora e o administrador não têm política. Quem foi tirado não lê a linha em que é `quem_recebe_id`, então não descobre quem o tirou.
3. **Mensagem anônima não expõe remetente.** A tabela não tem coluna de autor. Quem foi tirado lê linhas em que `presenteado_id` é ele mesmo; nenhuma coluna legível aponta para quem escreveu. `lida_em` não está no grant, para um lado não acompanhar a atividade do outro.
4. **Lista de desejos só para quem tirou.** Os outros membros leem só `membros.total_desejos`.

### Storage

- Bucket `capas`, **privado**, `fileSizeLimit` de 2 MB, `allowedMimeTypes` só `image/webp`. Criado por migração ou pelo seed, de forma idempotente.
- Caminho gerado no servidor: `<grupo_id>/<uuid>.webp`.
- Políticas em `storage.objects` para o bucket `capas`, pela primeira pasta do caminho: `select` para quem é membro do grupo; `insert`, `update` e `delete` para quem organiza. Converta a pasta para `uuid` com conversão segura (pasta inválida nega, sem erro).
- Entrega para membros: URL assinada de 60 segundos gerada pela via 1.
- Entrega na página pública: Route Handler `GET /convite/[codigo]/capa`, que valida o formato do código, aplica o limite de taxa, busca o convite ativo pela via 2 e só então gera a URL assinada de 60 segundos com o cliente admin e redireciona. Código inválido ou revogado: 404.

### Migrações (R10)

Crie com `npx supabase migration new <nome>`, uma por assunto, todas aditivas neste primeiro release:

`cria_perfis`, `cria_grupos_e_membros`, `cria_convites_e_bloqueios`, `cria_exclusoes`, `cria_sorteios_e_atribuicoes`, `cria_desejos`, `cria_mural`, `cria_mensagens_anonimas`, `cria_notificacoes`, `cria_denuncias_e_auditoria`, `cria_eventos_limite`, `cria_funcoes_privadas`, `cria_bucket_capas`.

Cada tabela nasce com RLS, grants e políticas no mesmo arquivo. A partir do segundo release, toda mudança que quebraria o código anterior é dividida em expand, migrate e contract, e apertar uma política ou revogar um grant recebe o mesmo cuidado de um `DROP`. Preview nunca usa o banco de produção.

## 2.6 Telas e rotas

URLs conforme a R15. O helper `rota()` gera todas. Nenhuma navegação depende de query string.

| Rota ou ação | O que faz | Acesso | Protótipo |
| --- | --- | --- | --- |
| `/` | Página inicial, com o campo de código | Público, indexável | 01 |
| `/como-funciona`, `/ajuda`, `/amigo-oculto`, `/termos-de-uso`, `/politica-de-privacidade` | Páginas institucionais | Público, indexável | sem protótipo |
| `/entrar` | Três botões de login social; mostra o grupo do convite pendente | Público | 02 |
| `/autenticacao/retorno` | Route Handler `GET`: recebe o retorno do provedor, troca o código pela sessão e redireciona | Público | não se aplica |
| `/concluir-cadastro` | Nome completo, apelido e aceite | Logado sem cadastro | 03 |
| `/convite/[codigo]` | Página pública do grupo | Público, `noindex` | 04 |
| `/convite/[codigo]/capa` | Route Handler `GET`: entrega a capa | Público | não se aplica |
| `/entrar-no-grupo` | Tela de passagem: dispara a entrada pelo convite pendente | Logado | sem protótipo |
| `/grupos` | Meus grupos, porta aberta do dia, campo de código, natais passados | Logado | 05 |
| `/criar-grupo` | Formulário de criação, com prévia pública | Logado | 06 |
| `/grupos/[id]` | Página do grupo | Membro | 07 |
| `/grupos/[id]/editar` | Mesmo formulário da criação | Organizador | 06 |
| `/grupos/[id]/participantes` | Lista completa, remover, liberar, transferir | Membro; ações só do organizador | sem protótipo |
| `/grupos/[id]/casais` | Pares que não se tiram | Membro; edição só do organizador | sem protótipo |
| `/grupos/[id]/lista-de-desejos` | Editar a própria lista | Participante do sorteio | sem protótipo |
| `/grupos/[id]/minha-porta` | Revelação | Participante do sorteio | 08 |
| `/grupos/[id]/mensagens` | As duas conversas | Participante do sorteio | 09 |
| `/grupos/[id]/mensagens/para-quem-tirei` | Conversa com quem eu tirei | Participante do sorteio | 09 |
| `/grupos/[id]/mensagens/de-quem-me-tirou` | Conversa com quem me tirou | Participante do sorteio | 09 |
| `/avisos` | Avisos da pessoa | Logado | sem protótipo |
| `/minha-conta` | Dados, exportar, excluir conta, sair | Logado | sem protótipo |
| `/minha-conta/exportar-dados` | Route Handler `GET`: JSON dos dados da pessoa | Logado | não se aplica |
| `/conta-excluida` | Confirmação depois da exclusão | Público | sem protótipo |
| `/administracao/denuncias` | Denúncias | Administrador (404 para os demais) | sem protótipo |
| `/entrar-de-teste` | Login por e-mail e senha de usuários sintéticos. **Responde 404 em produção** (`VERCEL_ENV === 'production'`) e quando `LOGIN_DE_TESTE` não está ligado. | Só preview e local | não se aplica |
| `/api/tarefas/diaria` | Route Handler `GET` chamado pelo cron da Vercel | `Authorization: Bearer <CRON_SECRET>` | não se aplica |

Quem não é membro recebe **404** em toda rota de `/grupos/[id]`, nunca 403. O `[id]` é validado como `uuid` antes de qualquer consulta; valor inválido também dá 404.

**Server Actions** (em `actions/`, cada uma começa por `exigirSessao()` ou `exigirPapel()` e por validação Zod, e devolve `{ ok: true }` ou `{ erro: <texto em português> }`):

`abrirCodigo`, `guardarConvite`, `entrarNoGrupo`, `concluirCadastro`, `salvarConta`, `sair`, `criarGrupo`, `editarGrupo`, `enviarCapa`, `copiarGrupo`, `excluirGrupo`, `encerrarGrupo`, `gerarCodigoNovo`, `sairDoGrupo`, `removerParticipante`, `liberarParticipante`, `transferirOrganizacao`, `salvarCasal`, `apagarCasal`, `fazerSorteio`, `desfazerSorteio`, `sortearDeNovo`, `abrirPorta`, `salvarDesejo`, `apagarDesejo`, `reordenarDesejos`, `publicarRecado`, `apagarRecado`, `enviarMensagemAnonima`, `silenciarConversa`, `denunciar`, `mandarLembrete`, `marcarAvisosComoLidos`, `excluirMinhaConta`, `resolverDenuncia`.

**Camadas (R20):** tela chama ação; ação orquestra o serviço puro (`lib/servicos/`: `sorteio.ts`, `codigo-convite.ts`, `cifra.ts`, `datas.ts`, sem `next/*` nem `@supabase/*`) e o acesso a dados (`lib/dados/`).

**Quem desenha e quem revisa as telas (R21):** o designer de UX desenha na Fase 2 as telas sem protótipo, com os quatro estados e a ação principal, usando o vocabulário visual do protótipo. Na Fase 4 ele revisa todas as telas renderizadas em `npm run dev`.

**Estados de cada tela:**

| Tela | Carregando | Vazio | Erro | Sucesso |
| --- | --- | --- | --- | --- |
| Início (campo de código) | Botão desabilitado com "Abrindo" | não se aplica | "Não achamos esse convite. Confira o código ou peça um novo a quem organiza." | Vai para o convite |
| Entrar | Botão do provedor desabilitado | não se aplica | "Não conseguimos concluir a entrada com o Google. Tente de novo ou use outra conta." | Segue para o cadastro ou para o grupo |
| Concluir cadastro | Botão desabilitado | Campos preenchidos com o nome do provedor | Erro por campo | Entra no grupo do convite ou vai para Meus grupos |
| Convite | Esqueleto da porta e do nome | não se aplica | 404 do site com a frase do convite | Um dos estados de RN-10 |
| Entrar no grupo | "Entrando no grupo" | Sem convite pendente: vai para Meus grupos | Motivo da recusa e botão para Meus grupos | Vai para o grupo |
| Meus grupos | Esqueleto de três linhas | "Você ainda não está em nenhum grupo." com "Criar um grupo novo" e o campo de código | Mensagem e "Tentar de novo" | A lista |
| Criar ou editar grupo | Botão desabilitado; barra de envio da capa | Formulário com padrões (limite 30, arte laço) | Erro por campo; erro de capa com o motivo | Vai para o grupo, com "Convidar" em destaque |
| Grupo | Esqueleto por bloco | Blocos com estado vazio próprio (mural, lista, participantes) | `error.tsx` genérico com código de suporte | Blocos de RN-40 |
| Turma | Esqueleto de lista | "Só você por enquanto." e o botão "Convidar" para quem organiza | Mensagem e "Tentar de novo" | A lista |
| Casais | Esqueleto de lista | "Nenhum casal marcado. Todo mundo pode tirar todo mundo." | Mensagem do motivo | A lista |
| Lista de desejos | Esqueleto de lista | "Sua lista está vazia. Quem te tirar vai agradecer uma dica." com "Adicionar um desejo" | Erro por campo | O item aparece na lista |
| Quem tirei | Porta fechada | Sem sorteio: cadeado e "Abre depois do sorteio." | "Não conseguimos abrir a porta. Tente de novo." | Porta aberta com o nome e a lista |
| Mensagens | Esqueleto de conversa | "Nenhuma mensagem ainda. Pergunte o tamanho, a cor, o que a pessoa já tem." | A mensagem fica no campo, com o motivo | A mensagem entra na conversa |
| Mural | Esqueleto de três recados | "Ninguém escreveu ainda. Combine o lugar e a hora por aqui." | O texto fica no campo, com o motivo | O recado aparece no topo |
| Avisos | Esqueleto de lista | "Nenhum aviso por aqui." | Mensagem e "Tentar de novo" | A lista |
| Minha conta | Botão desabilitado | não se aplica | Erro por campo | "Dados salvos." |
| Denúncias (administração) | Esqueleto de lista | "Nenhuma denúncia aberta." | Mensagem e "Tentar de novo" | A lista |

## 2.7 Regras de negócio

### Conta e acesso

- **RN-01.** Login só pelo Supabase Auth, com `google`, `facebook` e `azure` (Microsoft, tenant `common`, contas pessoais e de trabalho). Escopos mínimos: identidade e e-mail. Nunca publique nada nas redes da pessoa. O app não guarda senha, não guarda token de provedor e não guarda foto de perfil. *Nota: por ora só o Google está ligado; Facebook e Microsoft ficam ocultos no site e recusados pela ação até entrarem em `PROVEDORES_ATIVOS` (`lib/provedores.ts`).*
- **RN-02.** O vínculo de identidades do mesmo e-mail verificado é do Supabase Auth. Não escreva vínculo próprio. Confira na Fase 1 como ele trata e-mail não verificado de cada provedor e registre.
- **RN-03.** Facebook sem e-mail (conta criada por telefone) é aceito, se o Supabase Auth permitir usuário sem e-mail para o provedor. O app não envia e-mail, então nada depende dele.
- **RN-04.** O servidor identifica a pessoa com `getClaims()`, nunca com `getSession()`. O papel de administrador vem de `app_metadata.papel`.
- **RN-05.** Sem `cadastro_completo_em`, o layout da área logada e cada Server Action mandam para `/concluir-cadastro`.
- **RN-06.** Em navegador embutido (identificado pelo user agent), `/entrar` troca os botões pela instrução de abrir no navegador do celular.
- **RN-07.** No Supabase de produção, o provedor de e-mail e senha fica **desligado**. Ele só existe no Supabase local e no projeto de preview, para os usuários sintéticos de `/entrar-de-teste`.

### Grupos

- **RN-08.** Estados do grupo:

| Status | Significado | Aceita entrada | Mural e desejos | Mensagens anônimas |
| --- | --- | --- | --- | --- |
| `aberto` | Sem sorteio ativo | Sim, se houver vaga | Sim | Não |
| `sorteado` | Há um sorteio ativo | **Não** | Sim | Sim |
| `encerrado` | A troca já passou | Não | Só leitura | Só leitura |

  Transições: `aberto` para `sorteado` quando a organizadora sorteia; `sorteado` para `aberto` quando o sorteio é desfeito; `sorteado` para `encerrado` 7 dias depois de `data_troca` (sem data, 90 dias depois do sorteio) ou por ação da organizadora; `aberto` para `encerrado` quando `data_troca` venceu há mais de 30 dias. `encerrado` não reabre: copia-se o grupo.
- **RN-09.** Criar grupo, em uma transação pela via 2: grupo `aberto`, membro organizador, código gerado, `total_membros = 1`. Limites: 10 grupos não encerrados organizados por pessoa; 5 grupos criados por dia por pessoa. `data_troca`, se informada, fica entre hoje e 18 meses à frente.
- **RN-10.** Página do convite. Normalize o código (maiúsculas, sem hífen, sem espaço). Formato inválido responde 404 sem consultar o banco. Código inexistente e código revogado respondem **o mesmo 404, com a mesma página e a mesma frase**. A consulta pública seleciona só `nome`, `descricao`, capa, `total_membros`, `limite` e `status`. Estados:

| Situação | O que a página mostra |
| --- | --- |
| Aberto com vaga | Botão "Entrar no grupo" |
| Cheio | "Este grupo está cheio. Fale com quem organiza." Sem botão |
| Sorteado | "O sorteio deste grupo já foi feito. Não dá mais para entrar." Sem botão |
| Encerrado | "Este amigo secreto já aconteceu." Sem botão |
| Pessoa logada e bloqueada no grupo | A mesma mensagem de grupo cheio. Não revele o bloqueio |
| Pessoa logada que já é membro | Redireciona para `/grupos/[id]` |

  A porta da capa não mostra o dia da troca. A página tem o link "Denunciar este grupo".
- **RN-11.** Preservar o convite no login. "Entrar no grupo" é um formulário (`guardarConvite`, POST). A ação grava o cookie `convite_pendente` com o código (`HttpOnly`, `Secure`, `SameSite=Lax`, 2 horas). Logada e com cadastro completo, a pessoa entra na hora. Senão vai para `/entrar`. O retorno do provedor leva a `/concluir-cadastro` (cadastro incompleto) ou a `/entrar-no-grupo` (cadastro completo). Em `/concluir-cadastro`, a mesma ação que grava o cadastro chama a entrada. Em `/entrar-no-grupo`, um componente cliente dispara `entrarNoGrupo` ao carregar, e há um botão "Entrar no grupo" para quem está sem JavaScript. O código nunca viaja em parâmetro de URL para o provedor. Sem cookie, o login termina em `/grupos`. O `redirectTo` do login é sempre um caminho interno fixo.
- **RN-12.** `entrarNoGrupo`, em uma transação pela via 2: trava a linha do grupo com `FOR UPDATE`; se a pessoa já é membro, devolve sucesso sem mudar nada; recusa, nesta ordem, convite inexistente ou revogado, pessoa bloqueada, `status <> 'aberto'`, `total_membros >= limite`, pessoa já em 30 grupos não encerrados; insere com `ON CONFLICT (grupo_id, usuario_id) DO NOTHING` e soma 1 em `total_membros` só se inseriu; cria o aviso `membro_entrou` para a organizadora e `grupo_cheio` se encheu. Apaga o cookie em qualquer desfecho.
- **RN-13.** Editar grupo: só a organizadora. `limite` entre `max(3, total_membros)` e 200. Com o grupo `sorteado`, ficam travados exclusões, "Eu também participo" e "Ninguém repete o par". Com `encerrado`, nada é editável.
- **RN-14.** Capa por foto. O navegador reduz a imagem para no máximo 1600 px antes de enviar. O servidor aceita JPEG, PNG ou WebP de até 2 MB, confere o tipo pelos primeiros bytes, reprocessa com `sharp` (gira pelo EXIF, recorta 960 por 960, converte para WebP, **remove todos os metadados**, porque foto de celular carrega GPS) e grava pela via 1. Ajuste `serverActions.bodySizeLimit` só até caber. Se a linha do grupo não puder ser atualizada, apague o objeto que acabou de subir. Ao trocar a capa e ao excluir o grupo, apague o arquivo antigo. Limite: 10 envios por pessoa por hora. SVG e GIF são recusados.
- **RN-15.** "Convidar" (rota `chamar-a-turma`): todo membro vê o código em portinhas (`XXXX-XXXX`), o link com "Copiar link", "Enviar no WhatsApp" (abre `https://wa.me/?text=` com o nome do grupo e o link) e "Copiar convite com o código". Com o grupo `sorteado` ou `encerrado`, o bloco vira "O sorteio já foi feito, então o convite está fechado."
- **RN-16.** Gerar código novo: só a organizadora; revoga o atual e cria outro na mesma transação. Limite: 5 por grupo por dia.
- **RN-17.** Sair, remover e transferir:

| Ação | `aberto` | `sorteado` | `encerrado` |
| --- | --- | --- | --- |
| Participante sai | Livre | **Bloqueado**: "O sorteio já foi feito. Fale com quem organiza para sair." | Livre |
| Organizadora remove alguém | Livre | Com confirmação que nomeia a perda: "Remover a Juliana desfaz o sorteio. Você vai precisar sortear de novo." Desfaz e remove na mesma transação | Não permitido |
| Organizadora sai | Só depois de transferir a organização ou excluir o grupo | Igual | Igual |

  Ao sair ou ser removida: apaga o membro, os desejos e as exclusões dela no grupo, subtrai de `total_membros`. Os recados ficam. Remoção grava em `grupo_bloqueios` e avisa a pessoa; a organizadora pode liberar depois. A confirmação sugere gerar um código novo.
- **RN-17a.** *Acréscimo de 18/12/2026, a pedido do dono.* O que fica de quem não é mais do grupo (saiu, foi removido ou excluiu a conta):
  - **A conta continua.** Remover tira a pessoa só daquele grupo: perfil, celular, outros grupos e o login não mudam.
  - **Crianças.** Valem as saídas da RN-56 (spec 0002): a criança cuja única responsável aceita era a pessoa sai do Amigos Kids; a criança que tem outra responsável aceita que continua no grupo fica com ela, com a ficha e a lista de desejos.
  - **Chat.** A pessoa some das conversas com nome daquele grupo, para os dois lados: caixa de mensagens, "Nova mensagem", contadores e a página da conversa (404). Só aparecem mensagens trocadas depois que os dois entraram no grupo pela última vez. Nada é apagado: as mensagens ficam guardadas, sem aparecer (e somem com o grupo, como hoje). As conversas anônimas não mudam e continuam sem autor.
  - **Mural.** Posts, comentários, curtidas e marcações da pessoa continuam, mas aparecem como "Usuário desconhecido": sem apelido, sem avatar (o círculo neutro com "?"), sem link para o perfil, e a consulta não devolve nem o id. "Quem curtiu" mostra "Usuário desconhecido"; o @ dela no texto vira "@Usuário desconhecido".
  - **Avisos e exportação.** Os avisos que trazem o apelido de quem fez a ação (entrou no grupo, mensagem com nome, post, marcação, comentário, curtida, convite para cuidar de criança) mostram "Usuário desconhecido" para quem continua no grupo; o aviso de mensagem leva à central do chat. Na exportação dos dados, quem recebeu uma mensagem com nome e não é mais do grupo sai como "Usuário desconhecido".
  - **Resolvido na leitura.** Nada é reescrito nem apagado; sem migração. O nome aparece só se a participação **atual** da pessoa no grupo começou antes do que ela fez (`membros.entrou_em` menor ou igual à data do post, comentário, curtida, mensagem ou aviso). Por isso, se quem organiza liberar a pessoa e ela voltar pelo convite, ela entra como pessoa nova: o que fez antes continua como "Usuário desconhecido" e as conversas com nome começam do zero. As marcações seguem quem está no grupo agora: o @ de quem voltou mostra o apelido de novo.
  - **Confirmação.** O diálogo de remoção na Turma diz, numa frase, que a conta continua no site e que, naquele grupo, a pessoa some do chat e o que postou, comentou e curtiu fica como "Usuário desconhecido".
- **RN-18.** Transferir organização: a organizadora escolhe um membro e confirma. Os papéis trocam na mesma transação. Com o grupo `aberto`, quem deixa de organizar passa a participar do sorteio. Com `sorteado`, ninguém muda de participação.
- **RN-19.** "Eu também participo" desligado: a organizadora é membro, conta no limite e na contagem pública, vê mural e participantes, mas não tem porta, lista de desejos nem mensagens. Em nenhum caso ela vê pares.
- **RN-20.** Excluir grupo: só a organizadora, digitando o nome do grupo. A confirmação nomeia o que se perde (participantes, listas, mural, sorteio e mensagens). Apaga a capa no Storage e depois o grupo, que leva o resto por cascata. Os membros recebem o aviso `grupo_excluido`.

### Código do convite

- **RN-21.** 8 caracteres do alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (32 símbolos, sem `0`, `O`, `1` e `I`). Gerado com `crypto.randomBytes(8)`, cada byte com `& 31` como índice: com 32 símbolos não há viés. **Entropia: 32 elevado a 8, igual a 2 elevado a 40, cerca de 1,1 trilhão de códigos (40 bits).** Nunca derive de id, data, contador ou nome. Em colisão no índice único, gere outro, até 5 vezes. Recuse códigos que contenham palavra de uma lista curta de termos ofensivos.
- **RN-22.** Conta de segurança, para `docs/seguranca.md`: com 100 mil grupos ativos, cada tentativa acerta com probabilidade de 9 em 100 milhões. Com o teto de 50 erros por IP por dia, um atacante com mil IPs faz 50 mil tentativas por dia e acha um grupo a cada 220 dias, em média. Achar um grupo mostra só os quatro dados públicos; entrar exige conta social, avisa a organizadora e aparece na lista de participantes.

### Lista de desejos e mural

- **RN-23.** Lista de desejos: até 20 itens por pessoa por grupo. Link só `https://`, exibido com `rel="noopener noreferrer nofollow"` e `target="_blank"`, nunca reescrito. Editável enquanto o grupo não estiver encerrado. Lista "pronta" é ter pelo menos um item.
- **RN-24.** Mural: texto puro de 1 a 500 caracteres, exibido pelo JSX, sem HTML nem Markdown. 30 recados por página, do mais novo para o mais antigo. 10 recados por minuto por pessoa. Contador de recados novos por `mural_visto_em`. Recado de quem não é mais do grupo aparece como "Usuário desconhecido" (RN-17a).

### Sorteio

- **RN-25.** Exclusões: só a organizadora, com o grupo `aberto`, até 100 pares por grupo. Visíveis a todo o grupo, para ninguém usar a regra escondido.
- **RN-26.** Participam do sorteio os membros com `participa_sorteio = true`. Mínimo de **3**. Para cada pessoa é proibido tirar: ela mesma; alguém com quem tem exclusão; e, com `evitar_par_anterior` ligado, quem ela tirou no último sorteio ativo do `grupo_origem_id`.
- **RN-27.** Algoritmo, em `lib/servicos/sorteio.ts`, função pura que recebe participantes, pares proibidos e a fonte de aleatoriedade, e devolve os pares ou um erro tipado:
  1. Aleatoriedade criptográfica: a ação injeta `crypto.randomInt`. Nunca `Math.random`.
  2. **Regra das duas opções:** se alguém tem menos de 2 pessoas possíveis para tirar, erro `opcoes_insuficientes` com o apelido. Isso impede a organizadora de forçar, e portanto descobrir, um par pelas regras.
  3. **Viabilidade:** monte o grafo bipartido "quem tira" para "quem pode receber" e procure um emparelhamento perfeito (algoritmo de Kuhn). Sem emparelhamento, erro `inviavel`.
  4. **Par do ano anterior é regra flexível e silenciosa:** só entra com 6 pessoas ou mais e quando, com ela, cada pessoa tem pelo menos 3 opções; fora disso é ignorada antes de tentar. Se mesmo assim o passo 3 falhar com ela, refaça sem ela. O resultado não diz se ela valeu e nada avisa a organizadora: em grupo pequeno, o aviso revelaria quem tirou quem no ano anterior. A coluna `regra_par_anterior_aplicada` deixa de ser gravada (fica no padrão).
  5. **Sorteio uniforme por rejeição:** embaralhe com Fisher-Yates e aceite a permutação sem par proibido. Até 2.000 tentativas. Todo resultado válido tem a mesma chance.
  6. **Reserva:** esgotadas as tentativas, use o emparelhamento do passo 3 com as ordens de visita embaralhadas.
  7. Confira antes de devolver: é permutação, sem ponto fixo, sem par proibido. Falhou, lance erro e não grave.

  Ciclos de qualquer tamanho valem, inclusive duas pessoas que se tiram.
- **RN-28.** `fazerSorteio`, só da organizadora, em uma transação pela via 2: trava o grupo com `FOR UPDATE` e exige `status = 'aberto'`; carrega participantes e exclusões; roda o algoritmo; insere `sorteios` (`numero` = último + 1) e todas as `atribuicoes`; muda o grupo para `sorteado`; insere os avisos; grava `auditoria` (ação e grupo, nunca os pares). Qualquer falha desfaz tudo. **A resposta da ação nunca contém os pares**, e nenhum log os registra.
- **RN-29.** Antes de sortear, a organizadora vê quantas pessoas, quantos pares de exclusão e quantas pessoas sem lista, e confirma. Lista vazia não impede.
- **RN-30.** Desfazer e sortear de novo. `desfazerSorteio` volta o grupo para `aberto` e o convite reabre. `sortearDeNovo` desfaz e sorteia na mesma transação. Ao cancelar um sorteio: marca `cancelado` com o motivo, **apaga as `atribuicoes` e as `mensagens_anonimas` dele** e cria o aviso para todos com o número do sorteio. Limite: **5 sorteios por grupo a cada 24 horas**. Como todos são avisados, a organizadora não refaz em silêncio até tirar quem quer.
- **RN-31.** Depois do sorteio ninguém entra. Para incluir alguém, a organizadora desfaz, a pessoa entra e ela sorteia de novo. Toda saída depois do sorteio (remoção ou exclusão de conta) desfaz o sorteio e avisa o grupo. Não remende pares.

### Revelação e mensagens

- **RN-32.** Revelação. A página chega com a porta fechada. **O nome não vem no HTML inicial nem em dado pré-carregado.** O toque chama `abrirPorta`, que lê pela via 1 a linha de `atribuicoes` em que a pessoa é quem tira, o perfil e a lista de desejos de quem foi tirado, e grava `revelado_em` na primeira vez. "Fechar a porta" esconde de novo, e toda visita começa fechada. A resposta vai com `Cache-Control: no-store`. Com `prefers-reduced-motion`, a porta troca a animação por uma mudança de opacidade.
- **RN-33.** Mensagens anônimas. Duas conversas por pessoa por grupo. As rotas não levam id de conversa nem de pessoa: o servidor resolve pela sessão. Em "para quem tirei", a conversa é `(sorteio ativo, presenteado = quem eu tirei)`; em "de quem me tirou", é `(sorteio ativo, presenteado = eu)`. A resposta para o lado "de quem me tirou" sai de uma função única (`lib/dados/mensagens-anonimas.ts`) que devolve só texto, data e `minha: true ou false`. **Nunca** inclua id, nome, apelido ou iniciais do outro lado, nem confirmação de leitura. Na tela, o outro lado é "Seu amigo secreto". O aviso de mensagem nova diz "Seu amigo secreto te escreveu" ou "<apelido> respondeu" (este só para quem tira, que já sabe o nome). A organizadora e o administrador não têm acesso a conversa nenhuma. Limites: texto de 1 a 500 caracteres; 30 mensagens por dia por conversa e por lado. Com o grupo `encerrado`, só leitura.
- **RN-34.** Cifra do texto. `lib/servicos/cifra.ts` cifra com AES-256-GCM (`node:crypto`), IV aleatório de 12 bytes por mensagem, e grava `versão.iv.tag.texto` em base64. A chave vem de `CHAVE_CIFRA_MENSAGENS` (32 bytes em base64, validada em `lib/env.ts`, diferente em cada ambiente). Nunca registre o texto em log.
- **RN-35.** Silenciar e denunciar. Quem foi tirado silencia a conversa (`atribuicoes.silenciada_em`, gravado pela via 2 a partir da sessão); novas mensagens do amigo secreto são recusadas com "Esta conversa foi silenciada." Denunciar copia o texto da mensagem para `denuncias.alvo_texto`. A identidade nunca é revelada ao denunciante, à organizadora nem ao administrador.

### Ciclo de vida

- **RN-36.** Copiar grupo: só quem organizou o grupo encerrado. Abre o formulário de criação preenchido (nome com o ano trocado, descrição, capa, limite, valor, local, opções; data vazia). Ao salvar: grupo novo com `grupo_origem_id`, código novo e só a organizadora. As exclusões são copiadas e valem quando as duas pessoas entrarem; até lá aparecem como "esperando entrar". **Ninguém é colocado no grupo novo.** As pessoas do grupo antigo recebem o aviso `grupo_reaberto` com o caminho do convite.
- **RN-37.** Natais passados: grupos encerrados da pessoa, cada um com quem ela tirou (só o próprio par).
- **RN-38.** Excluir conta, com confirmação por digitação. Antes de confirmar, a tela lista os grupos que a pessoa organiza e deixa escolher quem assume ou excluir o grupo; sem escolha, assume o membro mais antigo, e grupo em que ela está sozinha é excluído. Ordem: (1) pela via 2, em transação, transfere ou exclui os grupos organizados e desfaz o sorteio dos grupos `sorteado` em que ela participa (motivo `conta_excluida`), com aviso aos membros; (2) apaga no Storage as capas dos grupos excluídos; (3) apaga o usuário no Auth com o cliente admin, e o resto sai por cascata; (4) encerra a sessão e vai para `/conta-excluida`. A ação é segura de repetir. A tela diz o que fica em backup e por quanto tempo.
- **RN-39.** Exportar dados: JSON com cadastro, grupos, listas de desejos, recados, mensagens que a pessoa escreveu (decifradas) e o nome de quem ela tirou em cada grupo. Nunca quem a tirou. A consulta filtra pelo `usuarioId` da sessão.

- **RN-40.** Blocos da página do grupo, conforme o estado:

| Bloco | `aberto` | `sorteado` | `encerrado` |
| --- | --- | --- | --- |
| Contagem de dias, nome, descrição, valor, local | Sim | Sim | Sim, sem contagem |
| "Hora do sorteio" (só a organizadora) | "Fazer o sorteio agora" | "Desfazer o sorteio" e "Sortear de novo" | Não |
| "Sua porta" (participantes do sorteio) | Não | Sim, em destaque | Sim |
| "Convidar" | Sim | Aviso de convite fechado | Não |
| "Minha lista de desejos" | Sim | Sim | Só leitura |
| "Turma" | Sim | Sim | Sim |
| Lembrete de quem está sem lista (só a organizadora) | Sim | Sim | Não |
| Mural | Sim | Sim | Só leitura |

### Limites de taxa (P15)

Todos na tabela `eventos_limite`, por `lib/limite.ts`. O IP entra na chave como hash com sal (`SAL_DO_IP`); o IP cru nunca é gravado. Estourou: resposta 429 nas rotas e, nas ações, "Muitas tentativas. Espere alguns minutos e tente de novo."

| O quê | Limite |
| --- | --- |
| Abrir `/convite/[codigo]`, a capa pública ou enviar o campo de código | 20 por minuto por IP |
| Códigos **inexistentes** | 10 a cada 10 minutos por IP e 50 por dia por IP; 10 por hora por pessoa logada |
| `entrarNoGrupo` | 10 por hora por pessoa |
| Login e retorno do provedor | Limites nativos do Supabase Auth, revistos no painel |
| `/entrar-de-teste` | 5 a cada 15 minutos por e-mail |
| Criar grupo | 5 por dia por pessoa |
| Sortear | 5 a cada 24 horas por grupo |
| Recado no mural | 10 por minuto por pessoa |
| Mensagem anônima | 30 por dia por conversa e por lado |
| Envio de capa | 10 por hora por pessoa |
| Lembrete dentro do site | 1 a cada 24 horas por grupo |
| Denúncia | 5 por hora por IP |
| Exportar dados | 5 por dia por pessoa |

Registre em log, sem dado pessoal, quando os códigos inexistentes do site passarem de 2.000 por hora. A tarefa diária apaga as linhas antigas de `eventos_limite`.

### Limites e validações, com números exatos

| Item | Valor |
| --- | --- |
| Pessoas por grupo (a organizadora conta) | 3 a 200 |
| Mínimo de participantes para sortear | 3 |
| Opções mínimas de cada pessoa no sorteio | 2 |
| Nome do grupo | 3 a 60 caracteres |
| Descrição | até 300 caracteres |
| Local da troca | até 120 caracteres |
| Valor do presente | R$ 1 a R$ 10.000, opcional |
| Data da troca | opcional, de hoje a 18 meses à frente |
| Foto de capa | JPEG, PNG ou WebP, até 2 MB; saída WebP 960 por 960 |
| Código do convite | 8 caracteres, alfabeto de 32 |
| Nome completo | 3 a 80 caracteres |
| Apelido | 2 a 24 caracteres |
| Grupos não encerrados por pessoa | 30 participando, 10 organizando |
| Exclusões por grupo | 100 pares |
| Desejos por pessoa por grupo | 20 |
| Título, observação e link do desejo | 80, 200 e 500 caracteres |
| Recado no mural e mensagem anônima | 1 a 500 caracteres |
| Motivo da denúncia | até 500 caracteres |
| Cookie do convite pendente | 2 horas |

Cada limite vale no servidor (Zod na ação e `check` ou gatilho no banco). Validação no navegador é só conforto.

## 2.8 Avisos e tarefa diária

Não há e-mail. Todo aviso é uma linha em `notificacoes`, gravada na mesma transação do evento, com `chave_unica` para não duplicar. O cabeçalho da área logada mostra o sino com o contador.

**Avisos no navegador (Web Push, opcional, adicionado em 17/12/2026).** Quem quiser liga, por aparelho, um aviso do navegador que chega mesmo com o site fechado (RF-067). Regras:

- A permissão do navegador só é pedida no clique em "Ligar avisos no navegador". O convite ("Ligar avisos no navegador" e "Agora não") aparece no topo, logo abaixo do cabeçalho, toda vez que a pessoa abre o site, até ela responder por um dos dois botões. A resposta fica lembrada no aparelho e o convite não volta. Em Minha conta, a seção "Avisos no navegador" tem o interruptor do aparelho e o estado: ligado, desligado, bloqueado no navegador (com o caminho para liberar) ou não suportado. No iPhone e no iPad, o aviso só funciona com o site instalado na tela de início, e a tela explica isso.
- Sai a cada aviso gravado (inclusive os lembretes da tarefa diária) e a cada mensagem nova, anônima ou com nome. Conversa silenciada ou bloqueada não grava mensagem, então não avisa. Até 30 por pessoa por hora; avisos do mesmo grupo e mensagens da mesma conversa substituem o anterior em vez de empilhar.
- O texto aparece na tela bloqueada, então é sempre genérico: "Novidade no grupo {grupo}." para avisos; "Mensagem nova do seu amigo secreto no grupo {grupo}." e "Resposta nova de quem você tirou no grupo {grupo}." para as anônimas; "Mensagem nova de {apelido} no grupo {grupo}." só para a conversa com nome. Nunca o texto da mensagem, nunca quem escreveu uma anônima, nunca o nome de quem a pessoa tirou. O conteúdo enviado não leva id de pessoa, só o caminho relativo da tela.
- Sem as chaves VAPID no ambiente, o recurso fica desligado e a interface não oferece.

| Tipo | Quando | Quem recebe |
| --- | --- | --- |
| `membro_entrou` | Alguém entra | Organizadora |
| `grupo_cheio` | O grupo atinge o limite | Organizadora |
| `sorteio_feito` | Sorteio número 1 | Participantes do sorteio |
| `sorteio_refeito` | Sorteio número 2 em diante | Participantes do sorteio |
| `sorteio_desfeito` | Sorteio cancelado sem novo sorteio | Todos os membros |
| `mensagem_anonima` | Mensagem nova | O outro lado da conversa (no máximo um aviso não lido por conversa) |
| `removido` | A organizadora removeu a pessoa | A pessoa |
| `organizacao_transferida` | Troca de organizadora | Quem assumiu |
| `grupo_excluido` | Grupo excluído | Membros |
| `grupo_reaberto` | Grupo copiado | Quem participou do grupo de origem |
| `lembrete_lista` | Lembrete da organizadora ou tarefa diária | Quem está sem lista |
| `lembrete_sortear` | Tarefa diária | Organizadora |
| `lembrete_porta` | Tarefa diária | Quem não abriu a porta |
| `lembrete_troca` | Tarefa diária | Todos os membros |

**Avisar pelo WhatsApp.** Como o aviso do site só chega a quem abre o site, a organizadora recebe botões com texto pronto para o grupo do WhatsApp: depois de sortear ("O sorteio do <grupo> saiu. Abra a sua porta: <link do site>"), depois de sortear de novo, e nos lembretes. O texto nunca traz nome sorteado nem o código do convite depois do sorteio.

**Tarefa diária.** Um cron em `vercel.json`, uma vez por dia, às 12h UTC (9h em Brasília), chama `/api/tarefas/diaria`. Todas as tarefas são idempotentes pela `chave_unica` e rodam em lotes, dentro do tempo máximo da função.

| Tarefa | Condição |
| --- | --- |
| `lembrete_sortear` | Grupo `aberto` com 3 ou mais participantes, faltando 7 dias e de novo faltando 2 dias para `data_troca` |
| `lembrete_lista` | Faltando 7 dias para `data_troca`, para quem está sem desejo |
| `lembrete_porta` | 2 dias depois do sorteio, para quem tem `revelado_em` nulo. Uma vez por sorteio |
| `lembrete_troca` | Faltando 3 dias para `data_troca`, grupo `sorteado`. A organizadora recebe junto o botão de avisar no WhatsApp |
| Encerrar grupos | RN-08 |
| Retenção | Seção 2.11 |
| Limpeza | Linhas antigas de `eventos_limite`; capas sem grupo no bucket |

A frase do protótipo "A gente lembra a turma três dias antes da troca" promete mais do que o aviso dentro do site entrega. Troque por um texto que diga a verdade, por exemplo: "Três dias antes da troca, o site avisa a turma e te entrega o lembrete pronto para o WhatsApp."

## 2.9 Linguagem (R17)

| | |
| --- | --- |
| **Quem lê** | A organizadora (em geral uma mulher de 30 a 55 anos que "sempre organiza") e participantes da avó de 78 ao sobrinho de 14, que chegam por um link no WhatsApp |
| **Domínio** | Amigo secreto, ou amigo oculto, de família, escritório e turma |
| **Tom** | Próximo e brincalhão, de alguém da família que é bom de organizar. "Você", frases curtas, humor leve. Sem exclamação em erro e sem emoji |
| **Vocabulário canônico** | amigo secreto e amigo oculto (os dois, nas páginas institucionais); grupo; quem organiza; participante; convite, link e código; sorteio, sortear, sortear de novo; "tirar" alguém ("quem eu tirei", "quem me tirou"); porta, abrir a porta; lista de desejos; mural e recado (público, com nome); mensagem anônima (privada, sem nome); casais que não se tiram; troca de presentes |
| **Pares que não são sinônimos** | recado (mural, todos veem, com nome) e mensagem (anônima, entre duas pessoas); sair do grupo e ser removido; desfazer o sorteio e sortear de novo; encerrar e excluir o grupo |
| **O que nunca se diz** | "plataforma", "solução", "algoritmo", "IA", "premium", "plano", "grátis por tempo limitado", "site oficial", o nome "Amigo Secreto" como marca; qualquer frase que sugira que a organizadora vê os pares |
| **O que sempre se diz** | Quem vê o quê: em toda tela com dado de outra pessoa, uma linha dizendo quem enxerga aquilo ("Só quem entrou no grupo vê esta lista", "Nem o organizador vê quem tirou quem") |
| **Estado emocional de quem lê** | Organizadora: com pressa, no sofá, sem querer cobrar ninguém. Participante: distraído, no meio de outras mensagens. Na revelação: curioso e animado. Em erro ou sorteio refeito: desconfiado; a mensagem precisa ser clara e sem graça fora de hora |
| **Fontes consultadas** | `docs/estudo-amigosecreto-com-br.md` (lido em 16/12/2026). Na Fase 1, abra mais dois ou três produtos reais do domínio, leia as telas equivalentes e registre aqui o que observou e a data. Se não conseguir, escreva isso em vez de preencher de memória |

Regras de escrita:

- Nenhum travessão nem meia-risca em texto visível.
- Botão com verbo no infinitivo dizendo o que acontece: "Enviar recado", "Enviar mensagem", "Abrir convite", "Fazer o sorteio agora", "Excluir grupo". Nunca "OK", "Enviar" ou "Confirmar" sozinhos. Onde o protótipo usa um botão vago, ajuste.
- Erro em três partes: o que aconteceu, por quê, o que fazer. Sem detalhe técnico. Em erro inesperado, um código para o suporte.
- Confirmação destrutiva nomeia o que será perdido.
- Rótulo acima do campo.
- Parágrafo corrido justificado com `hyphens: auto` e `text-wrap: pretty`, medida de 45 a 75 caracteres. Títulos, rótulos, botões, listas curtas e colunas com menos de 40 caracteres ficam à esquerda. Em 375 px, se o justificado abrir buracos, alinhe à esquerda.
- Rode `bash scripts/scan/scan-linguagem.sh` antes de todo commit.

Mensagens do sorteio para a organizadora:

- Menos de 3: "Precisa de pelo menos 3 pessoas para sortear. Chame mais gente e tente de novo."
- `opcoes_insuficientes`: "Com essas regras, a Juliana só teria uma pessoa para tirar. Tire algum casal da lista ou chame mais gente."
- `inviavel`: "Com essas regras não dá para fechar o sorteio. Tire algum casal da lista ou chame mais gente."
- Regra do ano anterior: sem aviso por sorteio. A página de organização mostra sempre a mesma frase, "Quando dá, o sorteio evita repetir os pares do ano passado."

## 2.10 Segurança

| Item | Decisão |
| --- | --- |
| **Nível** | N3 (seção 1.4) |
| **Superfície de ataque** | Página pública do convite e resolução de código; login social e retorno do provedor; cookie do convite pendente; upload de capa; entrega pública da capa; API REST do Supabase aberta a qualquer pessoa com a publishable key; Server Actions; tarefa diária; `/entrar-de-teste` no preview; texto livre de usuários (nome do grupo, descrição, recados, mensagens, desejos, links) |
| **Autorização** | Duas camadas: RLS (seção 2.5) e conferência no servidor em toda página, ação e handler, com `exigirSessao()`, `exigirMembro(grupoId)`, `exigirOrganizador(grupoId)` e `exigirPapel('admin')` em `lib/sessao.ts` e `lib/acesso.ts`. `proxy.ts` só renova a sessão e canonicaliza a URL |
| **Sigilo do sorteio** | Política de `atribuicoes` só para quem tira; nenhuma tela, ação, log, aviso ou exportação entrega par alheio; leitura concentrada em `lib/dados/segredo.ts` |
| **Anonimato** | Tabela sem autor; rotas sem id; resposta por função única; texto cifrado |
| **Sem busca** | Nenhuma rota, ação ou consulta recebe nome de grupo. Nenhuma listagem pública |
| **Indexação** | `/convite/*` e toda a área logada com `<meta name="robots" content="noindex, nofollow">` e cabeçalho `X-Robots-Tag`. **Não** bloqueie `/convite/` no `robots.txt`: sem ler a página, o robô não vê o `noindex` e pode indexar a URL solta. O `robots.txt` bloqueia só `/api/`. O `sitemap.xml` lista só as páginas institucionais |
| **Open Graph do convite** | Título "Você foi chamado para <nome do grupo>", descrição fixa do site e a capa. Nunca nome de pessoa, data, valor ou local |
| **Cabeçalhos** | Os cinco do modelo `next.config.ts.template`, com CSP começando em modo relatório e depois obrigatória; `poweredByHeader: false`. `/convite/*` com `Referrer-Policy: no-referrer` e `Cache-Control: private, no-store` |
| **CSRF** | Server Actions com a conferência de origem intacta. Os Route Handlers são todos `GET` sem efeito, menos o retorno do provedor (protegido pelo fluxo PKCE do Supabase Auth) e a tarefa diária (protegida pelo segredo do cron) |
| **CORS e URLs do Auth** | Nenhum `Access-Control-Allow-Origin`. Site URL do Auth é o domínio de produção; Redirect URLs com o caminho exato `/autenticacao/retorno` em produção e o padrão com o slug do time na Vercel para preview. Nunca `*.vercel.app` |
| **Redirecionamento** | Destino depois do login sempre interno e fixo. Nunca um parâmetro livre |
| **Upload** | RN-14: autorização antes, bucket privado, limite no bucket e no servidor, tipo pelos bytes, reprocessamento, caminho gerado, política por pasta |
| **Entrada e saída** | Zod em toda fronteira. Texto de usuário só pelo JSX. Nenhum `dangerouslySetInnerHTML`. Link de desejo validado como `https://` |
| **Logs** | Nunca: código de convite, par de sorteio, texto de mensagem, e-mail, IP cru. `app/error.tsx` genérico com código de suporte |
| **Métricas** | Só as da Vercel, sem cookie. Antes de enviar, troque `/convite/<codigo>` e `/grupos/<id>` pelos nomes das rotas |
| **Depuração** | `productionBrowserSourceMaps: false`. `/entrar-de-teste` é a única rota de teste, existe só fora de produção e depende de `LOGIN_DE_TESTE` |
| **Novos segredos** | `SUPABASE_SECRET_KEY`, `POSTGRES_URL`, `CRON_SECRET`, `SAL_DO_IP`, `CHAVE_CIFRA_MENSAGENS`. Os segredos dos provedores sociais ficam no painel do Supabase, não no app |
| **Teto de gasto (P17)** | Nenhum serviço pago. Se o dono mudar de plano, configure teto e alerta antes |
| **Backup (P14)** | O plano Free não tem backup automático: `supabase db dump --remote=<ref>` feito pelo dono antes de toda migração e toda semana de novembro a janeiro, com restauração ensaiada antes do primeiro release e a cada trimestre |
| **Revisor humano** | o próprio dono do produto (revisão pelo próprio autor, risco aceito), data a preencher no portão do push: leu todo o código de autenticação, de RLS, do sorteio, das mensagens anônimas e da exclusão de conta. Preenchido pelo dono. Você nunca preenche |

**OWASP Top 10:2025**

| Categoria | Risco aqui | Requisito ou caso que cobre |
| --- | --- | --- |
| A01 Broken Access Control | Ler grupo, participante, par ou conversa alheia; entrar em grupo cheio ou fechado | RLS da seção 2.5, RN-12, RN-32, RN-33; CT-SEC-101 a 112 |
| A02 Security Misconfiguration | RLS esquecida, bucket aberto, provedor de senha ligado em produção, CSP ausente | P13, RN-07, cabeçalhos; CT-SEC-031, 033, 113, 114 |
| A03 Supply Chain | Dependência nova (`sharp`, `postgres`, `zod`, `@supabase/*`) | Conferência antes de instalar, `npm audit`, Dependabot |
| A04 Cryptographic Failures | Texto de mensagem em claro; código previsível | RN-34, RN-21; CT-SEC-115, CT-004 |
| A05 Injection | SQL, HTML em recado, link `javascript:` | R5, R6, RN-23, RN-24; CT-SEC-116 a 118 |
| A06 Insecure Design | Organizadora forçar ou deduzir par; refazer em silêncio | RN-25, RN-27, RN-30; CT-041, CT-045 |
| A07 Authentication Failures | Sessão forjada; papel em `user_metadata`; vínculo de conta por e-mail não verificado | RN-02, RN-04; CT-SEC-119, 120 |
| A08 Integrity Failures | Migração fora de ordem, sorteio pela metade | R10, RN-28; CT-INT-003, CT-MIG-010 |
| A09 Logging and Alerting | Ação sensível sem registro; segredo em log | `auditoria`, regra de logs; CT-SEC-121 |
| A10 Exceptional Conditions | Corrida na última vaga, dois sorteios ao mesmo tempo, erro do banco na tela | RN-12, RN-28; CT-INT-001, CT-INT-002, CT-SEC-122 |

## 2.11 Dados pessoais

Campo sem finalidade escrita aqui não entra em formulário nem em tabela. A política em `/politica-de-privacidade` cita estes campos no mesmo commit. Isto não é parecer jurídico: os textos de Termos e de Privacidade saem como rascunho claro, marcados como pendentes de revisão jurídica.

| Campo | Finalidade | Retenção |
| --- | --- | --- |
| E-mail da conta (só em `auth.users`) | Identificar a conta no login social e juntar provedores da mesma pessoa. Nunca exibido a outra pessoa nem usado para envio | Até a exclusão da conta |
| Identificador do provedor social | Login | Até a exclusão da conta |
| Nome completo | Quem tirou a pessoa saber quem ela é; lista de participantes | Até a exclusão da conta |
| Apelido | Nome exibido no grupo, na porta e no mural | Até a exclusão da conta |
| Aceite dos termos (versão e data) | Provar o consentimento | Até a exclusão da conta |
| Participação em grupos | Funcionamento do grupo | Até sair, ser removida, o grupo ser excluído ou a conta ser excluída |
| Lista de desejos | Orientar o presente | Apagada ao sair do grupo ou com a conta |
| Recados do mural | Combinar a troca | Ficam no grupo; sem autor depois da exclusão da conta |
| Par do sorteio | A pessoa saber quem tirou; regra de não repetir o par | Apagado 24 meses depois do encerramento do grupo, ou quando o sorteio é desfeito |
| Mensagens anônimas (cifradas) | Tirar dúvidas sobre o presente | Apagadas 90 dias depois do encerramento, ou quando o sorteio é desfeito |
| Foto de capa (pode mostrar pessoas) | Identificar o grupo no convite | Até trocar a capa ou excluir o grupo; metadados removidos no envio |
| Avisos | Informar a pessoa | 90 dias |
| Inscrição de avisos no navegador (endereço do serviço de push, chaves públicas, navegador resumido) | Mandar o aviso ao aparelho | Até desligar, sair da conta no aparelho, excluir a conta ou o navegador cancelar a inscrição |
| Denúncias | Tratar abuso | 12 meses |
| Auditoria | Segurança e prestação de contas | 12 meses |
| Hash do IP nos limites de taxa | Conter abuso | 2 dias |

Não se coleta: CPF, telefone, endereço, data de nascimento, sexo, foto de perfil, contatos, localização.

Sem cookie de publicidade ou de rastreio: só cookies essenciais (sessão e convite pendente), explicado na política. Sem banner de cookies.

Exclusão de conta alcança: capas dos grupos excluídos no Storage, o usuário no Auth e, por cascata, perfil, participações, desejos, pares, avisos e conversas em que a pessoa é a presenteada. O que fica em backup e por quanto tempo: os dumps do dono, pelo prazo que ele definir, escrito na política e na tela de exclusão.

Menores: os termos dizem que menores de 13 anos só usam com um responsável. Pendente de revisão jurídica.

## 2.12 Critérios de aceite

```
RF-001  DADO um visitante sem conta
        QUANDO ele toca em "Continuar com Google" e autoriza
        ENTÃO volta ao site logado e vai para /concluir-cadastro, sem ter criado senha

RF-002  DADO uma conta criada com Google e e-mail verificado
        QUANDO a mesma pessoa entra com outro provedor que confirma o mesmo e-mail
        ENTÃO ela cai na mesma conta, com os mesmos grupos

RF-003  DADO uma pessoa logada sem cadastro concluído
        QUANDO ela abre /grupos
        ENTÃO é levada a /concluir-cadastro, e só sai de lá com nome, apelido e aceite válidos

RF-004  DADO a Marina em /minha-conta
        QUANDO ela troca o apelido para "Má" e salva
        ENTÃO a lista de participantes dos grupos dela passa a mostrar "Má"

RF-005  DADO uma pessoa logada
        QUANDO ela toca em "Sair da conta"
        ENTÃO /grupos passa a levar para /entrar naquele navegador

RF-006  DADO o link aberto no navegador embutido de um aplicativo que bloqueia login social
        QUANDO a pessoa chega a /entrar
        ENTÃO vê a instrução de abrir no navegador e o botão "Copiar link", sem os três botões

RF-007  DADO a Marina com 2 grupos e 3 desejos
        QUANDO ela toca em "Baixar meus dados"
        ENTÃO recebe um JSON com o cadastro, os 2 grupos, os 3 desejos e quem ela tirou,
          e o arquivo não diz quem a tirou

RF-008  DADO a Marina, organizadora de um grupo com mais 4 pessoas
        QUANDO ela exclui a conta e confirma
        ENTÃO a conta some, o grupo continua com 4 pessoas e uma delas é a organizadora

RF-010  DADO uma pessoa com cadastro concluído
        QUANDO ela preenche "Turma da faculdade", limite 30 e toca em "Criar grupo e pegar o link"
        ENTÃO o grupo existe, ela é a organizadora, a contagem é "1 de 30" e o link está na tela

RF-011  DADO a organizadora no formulário
        QUANDO ela envia uma foto JPEG de 1,5 MB
        ENTÃO a capa aparece no convite, e o arquivo guardado não tem metadados

RF-012  DADO um grupo com limite 3 e 3 pessoas
        QUANDO uma quarta pessoa pede para entrar
        ENTÃO ela não entra e vê "Este grupo está cheio."

RF-013  DADO um grupo com 18 pessoas
        QUANDO a organizadora tenta baixar o limite para 10
        ENTÃO o formulário recusa e diz que o mínimo é 18

RF-014  DADO um grupo recém-criado
        QUANDO a organizadora abre "Convidar"
        ENTÃO vê um código de 8 caracteres do alfabeto sem 0, O, 1 e I, o link e o botão do WhatsApp

RF-015  DADO um grupo com o código K7QM4XZP e 5 pessoas
        QUANDO a organizadora gera um código novo
        ENTÃO /convite/K7QM4XZP responde 404, o código novo abre o convite e as 5 pessoas continuam

RF-016  DADO um visitante sem login com o link de um grupo
        QUANDO ele abre o link
        ENTÃO vê nome, capa, descrição e "18 de 30 participantes", e a resposta do servidor não
          contém nome de pessoa, data, valor nem local

RF-017  DADO a página inicial
        QUANDO a pessoa digita "k7qm-4xzp" e toca em "Abrir convite"
        ENTÃO chega a /convite/K7QM4XZP

RF-018  DADO o site inteiro
        QUANDO se procura um grupo pelo nome em qualquer tela ou endereço
        ENTÃO não existe campo, rota nem resposta que o encontre

RF-019  DADO um visitante sem conta na página de um convite
        QUANDO ele toca em "Entrar no grupo", faz login e conclui o cadastro
        ENTÃO cai em /grupos/{id} já como participante, sem abrir o convite de novo

RF-020  DADO um grupo com 1 vaga
        QUANDO duas pessoas pedem para entrar ao mesmo tempo, e uma delas pede duas vezes
        ENTÃO uma só entra, a contagem sobe 1, e não há participante duplicado

RF-021  DADO a Marina em 3 grupos
        QUANDO ela abre /grupos
        ENTÃO vê os 3

RF-022  DADO o Bruno, que não está no grupo da Marina
        QUANDO ele abre /grupos/{id do grupo dela}, logado
        ENTÃO recebe 404, e a API do Supabase com o token dele não devolve nenhum participante

RF-023  DADO a Camila em um grupo aberto
        QUANDO ela toca em "Sair do grupo" e confirma
        ENTÃO deixa de aparecer na lista e a contagem cai 1

RF-024  DADO a organizadora e o Diego em um grupo aberto
        QUANDO ela remove o Diego
        ENTÃO ele sai da lista, é avisado, e ao abrir o mesmo convite não consegue entrar

RF-025  DADO a Marina organizadora e a Juliana participante
        QUANDO a Marina transfere a organização para a Juliana
        ENTÃO a Juliana vê "Hora do sorteio" e a Marina não vê mais

RF-026  DADO um grupo criado sem "Eu também participo", com mais 3 pessoas
        QUANDO a organizadora sorteia
        ENTÃO o sorteio tem 3 pessoas e ela não tem porta

RF-027  DADO a organizadora de "Turma da faculdade"
        QUANDO ela digita o nome do grupo e toca em "Excluir grupo"
        ENTÃO o grupo some para todos, o convite responde 404 e os membros são avisados

RF-028  DADO um visitante na página de um convite
        QUANDO ele denuncia o grupo com um motivo
        ENTÃO a denúncia aparece para o administrador

RF-030  DADO a Juliana com 20 desejos em um grupo
        QUANDO ela tenta adicionar o 21º
        ENTÃO o item é recusado com uma mensagem que diz o limite

RF-031  DADO a lista de desejos da Juliana e o Rafael no mesmo grupo, sem tê-la tirado
        QUANDO o Rafael abre o grupo, ou consulta a API do Supabase com o token dele
        ENTÃO vê só "lista pronta", e nenhum desejo dela

RF-032  DADO o Rafael em um grupo
        QUANDO ele publica "Alguém sabe se o bar abre sábado?"
        ENTÃO o recado aparece no topo do mural para todos, com o apelido dele

RF-033  DADO um recado da Camila
        QUANDO a organizadora o apaga
        ENTÃO ele some do mural; e o Rafael não vê o botão de apagar nesse recado

RF-040  DADO um grupo aberto
        QUANDO a organizadora marca Marina e Rafael como casal
        ENTÃO todos os participantes veem o par em /grupos/{id}/casais

RF-041  DADO um grupo com 4 pessoas e um casal marcado
        QUANDO a organizadora sorteia
        ENTÃO cada pessoa tira exatamente uma, é tirada por exatamente uma, ninguém tira a si
          mesma e o casal não se tira

RF-042  DADO um grupo com 3 pessoas e um casal marcado
        QUANDO a organizadora sorteia
        ENTÃO vê a explicação, o grupo continua aberto e nenhum par foi gravado

RF-043  DADO um grupo sorteado
        QUANDO a organizadora navega por todas as telas, e consulta a API do Supabase com o token dela
        ENTÃO só encontra o nome que ela mesma tirou

RF-044  DADO um grupo sorteado com vaga
        QUANDO um visitante abre o convite
        ENTÃO vê "O sorteio deste grupo já foi feito." e nenhum botão de entrar

RF-045  DADO um grupo sorteado com uma conversa anônima em andamento
        QUANDO a organizadora toca em "Sortear de novo" e confirma
        ENTÃO há um sorteio número 2, a conversa antiga não existe mais e todos têm o aviso
          dizendo que o nome anterior não vale

RF-046  DADO a Marina em /grupos/{id}/minha-porta
        QUANDO a página carrega
        ENTÃO o HTML recebido não contém o nome de quem ela tirou;
        QUANDO ela toca na porta
        ENTÃO o nome aparece; e depois de "Fechar a porta" ele some

RF-047  DADO a porta aberta
        QUANDO a Marina olha abaixo do nome
        ENTÃO vê a lista de desejos de quem tirou

RF-048  DADO a Marina, que tirou a Juliana
        QUANDO a Marina envia "Você usa moedor manual?"
        ENTÃO a Juliana vê a mensagem assinada por "Seu amigo secreto"

RF-049  DADO a Juliana com uma mensagem de quem a tirou
        QUANDO ela responde, e inspeciona tudo o que o servidor e a API do Supabase devolvem a ela
        ENTÃO a resposta chega à Marina, e nada do que a Juliana recebeu identifica a Marina

RF-050  DADO a Juliana na conversa com quem a tirou
        QUANDO ela silencia a conversa
        ENTÃO a próxima mensagem da Marina é recusada com "Esta conversa foi silenciada."

RF-051  DADO um grupo copiado com 3 pessoas, com ou sem par do ano anterior entre elas
        QUANDO a organizadora sorteia
        ENTÃO o sorteio acontece e a resposta é a mesma nos dois casos, sem aviso sobre a regra

RF-060  DADO um sorteio recém-feito
        QUANDO a Juliana abre o site
        ENTÃO o sino mostra 1 e o aviso leva à porta dela

RF-061  DADO um grupo sorteado com troca daqui a 3 dias
        QUANDO a tarefa diária roda duas vezes no mesmo dia
        ENTÃO cada membro tem exatamente um aviso de lembrete da troca

RF-062  DADO a organizadora com 2 pessoas sem lista
        QUANDO ela toca em "Mandar lembrete"
        ENTÃO as 2 recebem o aviso; e um segundo toque no mesmo dia é recusado com o motivo

RF-063  DADO um grupo sorteado com troca há 8 dias
        QUANDO a tarefa diária roda
        ENTÃO o grupo está encerrado, e mural, lista e mensagens não aceitam escrita

RF-064  DADO a Marina com um grupo encerrado
        QUANDO ela abre /grupos
        ENTÃO vê o grupo em "Natais passados" com quem ela tirou

RF-065  DADO a organizadora de um grupo encerrado com 22 pessoas
        QUANDO ela copia o grupo e salva
        ENTÃO existe um grupo novo com código novo e só ela, e as outras 21 têm o aviso para entrar

RF-066  DADO um grupo encerrado há 91 dias
        QUANDO a tarefa diária roda
        ENTÃO as mensagens anônimas dele não existem mais

RF-070  DADO uma denúncia aberta sobre a capa de um grupo
        QUANDO o administrador toca em "Remover capa"
        ENTÃO o grupo volta para a arte padrão, a denúncia fica resolvida e a ação está na auditoria;
          e nenhuma tela do administrador mostra participante, par ou conversa

RF-071  DADO um robô de busca
        QUANDO ele lê o sitemap e as páginas
        ENTÃO só encontra as páginas institucionais, e /convite/* responde com noindex
```

## 2.13 Casos de teste

Alimentam `qa/roteiro-de-testes.md` (R11). Os identificadores fixos do modelo de roteiro (CT-SMK, CT-BOOT, CT-MIG-010 e 011, CT-SEC-009, 028, 031, 032 e 033, CT-LGPD-001 a 004, CT-UI-020 a 028) continuam valendo e entram no roteiro como estão. Os casos abaixo são os desta spec.

**Unitários, do desenvolvedor (`npm test`)**

| Arquivo | Cobre |
| --- | --- |
| `tests/unit/sorteio.test.ts` | RF-041: para n de 3 a 200 sem exclusões, o resultado é permutação sem ponto fixo |
| | RF-041: com exclusões aleatórias viáveis (teste de propriedade), nenhum par proibido aparece |
| | RF-041: com n = 4 e 20 mil sorteios, os 9 resultados possíveis aparecem dentro da margem (qui-quadrado) |
| | RF-041: dois casais e mais ninguém (n = 4) dá sorteio válido |
| | RF-042: n = 3 com um casal devolve erro; pessoa com uma opção devolve `opcoes_insuficientes` com o apelido certo; grafo sem emparelhamento perfeito, com todos tendo 2 opções, devolve `inviavel` |
| | RF-051: com menos de 6 pessoas ou menos de 3 opções, a regra do ano anterior é ignorada e o resultado não muda; com 6 ou mais, os pares do ano anterior são evitados |
| | RF-041: com muitas exclusões, o caminho de reserva devolve resultado válido |
| `tests/unit/codigo-convite.test.ts` | RF-014: alfabeto, tamanho, normalização de "k7qm-4xzp", distribuição sem viés em 1 milhão de amostras, recusa de termo ofensivo |
| `tests/unit/cifra.test.ts` | RN-34: cifra e decifra; texto alterado falha; IV diferente a cada chamada |
| `tests/unit/datas.test.ts` | Dias até a troca no fuso de São Paulo, na virada do dia |
| `tests/unit/validacoes.test.ts` | Todos os limites da seção 2.7, na fronteira e um além |
| `tests/unit/mensagens-dto.test.ts` | RF-049: a resposta do lado "de quem me tirou" não tem nenhuma chave além de texto, data e `minha` |

**Integração, do QA (`npm run test:integration`, Supabase local)**

| Caso | Cobre |
| --- | --- |
| CT-INT-001 | RF-020: 20 chamadas paralelas de entrada para 1 vaga resultam em 1 membro novo; repetição não duplica |
| CT-INT-002 | RN-28: duas chamadas paralelas de sorteio resultam em um sorteio ativo |
| CT-INT-003 | RN-28: falha no meio do sorteio não grava sorteio nem atribuição |
| CT-INT-004 | RF-045: sortear de novo apaga atribuições e mensagens antigas; o sexto sorteio em 24 horas é recusado |
| CT-INT-005 | RF-024, RN-31: remover membro com grupo sorteado desfaz o sorteio |
| CT-INT-006 | RF-008: excluir conta de organizadora transfere ou exclui os grupos; conta de participante em grupo sorteado desfaz o sorteio |
| CT-INT-007 | RF-061: tarefa diária rodada duas vezes não duplica aviso |
| CT-INT-008 | RF-063, RF-066: encerramento e retenção nos prazos |
| CT-INT-009 | RF-030: gatilho recusa o 21º desejo também pela API |
| `tests/integration/rls.test.ts` | Com a publishable key e os tokens de A (membro), B (de fora), O (organizadora) e sem login, tabela por tabela, as leituras e escritas da seção 2.5. A segurança lê o resultado |
| `tests/integration/autorizacao.test.ts` | Matriz: cada Server Action e cada rota chamada como visitante, pessoa de fora, participante, organizadora e administrador. Nenhuma ação fica fora da matriz |

**Funcionais e de interface, do QA (roteiro e Playwright, em 375 px e 1280 px)**

| Caso | Cobre |
| --- | --- |
| CT-001 | RF-001, RF-003, RF-019: visitante abre convite, entra, conclui cadastro e cai no grupo |
| CT-002 | RF-010, RF-011, RF-014: criar grupo com foto e copiar o link |
| CT-003 | RF-012: quarta pessoa em grupo de 3 vê grupo cheio |
| CT-004 | RF-014: o código mostrado tem 8 caracteres do alfabeto, e dois grupos seguidos têm códigos sem relação |
| CT-005 | RF-015: código novo, antigo dá 404 |
| CT-006 | RF-016: conteúdo da página pública, em rede, HTML e Open Graph |
| CT-007 | RF-017: código digitado com hífen e minúsculas |
| CT-008 | RF-013: limite abaixo dos membros é recusado |
| CT-009 | RF-021: três grupos em Meus grupos |
| CT-010 | RF-023, RF-024, RF-025: sair, remover com bloqueio, transferir |
| CT-011 | RF-026: organizadora que não participa |
| CT-012 | RF-027: excluir grupo com confirmação por nome |
| CT-013 | RF-006: aviso de navegador embutido com user agent simulado |
| CT-020 | RF-030, RF-031: lista de desejos e estado "lista pronta" |
| CT-021 | RF-032, RF-033: recado e remoção |
| CT-040 | RF-040, RF-041: casal marcado, sorteio, quatro portas com nomes válidos |
| CT-041 | RF-042: sorteio impossível explica e não grava |
| CT-042 | RF-044: convite fechado depois do sorteio |
| CT-043 | RF-046, RF-047: porta fechada no HTML, abre no toque, fecha de novo; movimento reduzido |
| CT-044 | RF-048, RF-049, RF-050: mensagem vai e volta, silenciar |
| CT-045 | RF-045: sortear de novo, conversa some, aviso com o número do sorteio |
| CT-060 | RF-060, RF-062: sino, lembrete, botão do WhatsApp com texto sem nome sorteado |
| CT-061 | RF-064, RF-065: natais passados e copiar grupo |
| CT-062 | RF-007, RF-008: exportar e excluir conta |
| CT-070 | RF-070: administrador resolve denúncia |
| CT-071 | RF-071: sitemap, robots e `noindex` |
| CT-UI-101 | As nove telas comparadas com as imagens de `prototipo/telas/` em 375 px e 1280 px |
| CT-UI-102 | Axe nas telas, sem violação séria; navegação só por teclado em criar grupo, porta e mensagens |
| CT-UI-103 | Todo botão lido em sequência diz o que acontece; nenhum travessão; todo erro com as três partes; todo estado vazio orienta |
| CT-UI-104 | LCP e CLS em modo celular na página inicial, no convite e no grupo |

**Segurança, do QA (a segurança lê e tenta derrubar)**

| Caso | Cobre |
| --- | --- |
| CT-SEC-101 | RF-022: pessoa de fora em cada rota de `/grupos/{id}` recebe 404, nunca 403 |
| CT-SEC-102 | RF-022: API REST com o token da pessoa de fora devolve vazio em `grupos`, `membros`, `convites`, `exclusoes`, `sorteios`, `mural_recados` |
| CT-SEC-103 | RF-043: API REST com o token da organizadora em `atribuicoes` devolve só a linha dela |
| CT-SEC-104 | RF-043: nenhuma resposta de ação ou página da organizadora contém par alheio (inspeção de rede no sorteio e no sortear de novo) |
| CT-SEC-105 | RF-049: API REST com o token de quem foi tirado em `atribuicoes` não devolve a linha em que ele é `quem_recebe_id` |
| CT-SEC-106 | RF-049: `mensagens_anonimas` pela API não tem coluna de autor nem `lida_em`; quem não é da conversa recebe vazio |
| CT-SEC-107 | RF-031: `desejos` de outra pessoa pela API devolve vazio, salvo para quem a tirou |
| CT-SEC-108 | RF-022: `perfis` pela API não tem e-mail; pessoa sem grupo em comum não é lida |
| CT-SEC-109 | Escrita direta pela API em `grupos`, `membros`, `convites`, `sorteios`, `atribuicoes` (menos `revelado_em`), `mensagens_anonimas`, `notificacoes` (menos `lida_em`) é recusada |
| CT-SEC-110 | RF-016: código inexistente e código revogado dão respostas idênticas (status, corpo e tempo na mesma ordem de grandeza) |
| CT-SEC-111 | Limites de taxa: a 11ª tentativa de código inexistente em 10 minutos recebe 429 |
| CT-SEC-112 | RF-018: nenhuma rota, ação ou consulta aceita nome de grupo; varredura das rotas |
| CT-SEC-113 | RN-07: cadastro por e-mail e senha pela API do Auth de produção é recusado; `/entrar-de-teste` responde 404 em produção |
| CT-SEC-114 | Cabeçalhos com `curl -sI` no preview e em produção; `/convite/*` com `noindex`, `no-referrer` e `no-store` |
| CT-SEC-115 | RN-34: a linha de `mensagens_anonimas` lida direto no banco não contém o texto em claro |
| CT-SEC-116 | Recado, descrição e nome de grupo com `<script>` e com aspa simples aparecem como texto; nada quebra |
| CT-SEC-117 | Desejo com link `javascript:` ou `http://` é recusado |
| CT-SEC-118 | RN-14: arquivo HTML renomeado para `.jpg` e SVG são recusados; foto com GPS sai sem metadados |
| CT-SEC-119 | RN-04: usuário com `user_metadata.papel = 'admin'` não abre `/administracao` nem lê `denuncias` |
| CT-SEC-120 | RN-11: o destino depois do login não aceita endereço externo |
| CT-SEC-121 | Logs de uma sessão completa não contêm código de convite, par, texto de mensagem nem e-mail; ações sensíveis estão na auditoria |
| CT-SEC-122 | Erro forçado do banco mostra a tela genérica com código, sem mensagem do Postgres |
| CT-SEC-123 | RF-046: o HTML e os dados iniciais de `/grupos/{id}/minha-porta` não contêm o nome sorteado |
| CT-SEC-124 | Storage: URL pública de capa não abre; pessoa de fora não gera URL assinada; `/convite/{código revogado}/capa` dá 404 |
| CT-SEC-125 | `/api/tarefas/diaria` sem o segredo responde 401 e não executa nada |
| CT-SEC-126 | RF-070: nenhuma tela ou resposta do administrador traz participante, par ou conversa |

## 2.14 Impacto na documentação e no release

- [ ] Versão **0.1.0** (primeiro release)
- [ ] `README.md`: o que é, como subir do zero com os três comandos, variáveis, configuração dos três provedores no painel do Supabase, premissas pendentes
- [ ] `CHANGELOG.md`, `AGENTS.md` (aponta para a skill), `.env.example`
- [ ] `docs/arquitetura.md`, `docs/banco-de-dados.md` (tabelas, matriz de acesso da seção 2.5, migrações), `docs/api.md` (ações e handlers), `docs/seguranca.md` (conta do código, desvios da seção 1.5, backup), `docs/manutencao.md` (onde mudar cada limite, rotina de backup e de restauração, tarefa diária), `docs/squad.md`, `docs/decisoes/` (via 2 para escritas, mensagens sem autor, sem e-mail, código no caminho)
- [ ] `docs/seguranca/<data>-0.1.0.md`: relatório de segurança, com a auditoria completa do `security-audit`
- [ ] `qa/roteiro-de-testes.md` com as suítes de fumaça, funcional, integração, segurança, interface e regressão
- [ ] TSDoc em toda exportação de `lib/` e das ações; comentário de segurança onde a ordem das conferências importa
- [ ] `/politica-de-privacidade` e `/termos-de-uso` citando os campos da seção 2.11
- [ ] Migrações aplicadas pelo dono antes da promoção, com backup conferido (R10)

**Variáveis de ambiente** (todas em `lib/env.ts` e no `.env.example`, nenhuma secreta com `NEXT_PUBLIC_`):

| Variável | Para quê |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Cliente do Supabase. Criadas pela integração da Vercel |
| `SUPABASE_SECRET_KEY` | Cliente admin. Secreta |
| `POSTGRES_URL` | Via 2, pelo pooler em modo transação. Secreta |
| `NEXT_PUBLIC_URL_DO_SITE` | Endereço público, para o link do convite e o Open Graph |
| `CRON_SECRET` | Protege a tarefa diária. Secreta |
| `SAL_DO_IP` | Sal do hash de IP nos limites. Secreta |
| `CHAVE_CIFRA_MENSAGENS` | Chave AES de 32 bytes em base64. Secreta, diferente por ambiente |
| `ADMIN_EMAIL` | Conta social que o seed promove a administrador |
| `EMAIL_DE_CONTATO` | Canal do titular, citado na política de privacidade |
| `LOGIN_DE_TESTE`, `SENHA_DE_TESTE` | Só local e preview: ligam `/entrar-de-teste` e dão a senha dos usuários sintéticos do seed. Nunca em Production |

Os segredos de Google, Facebook e Microsoft são cadastrados no painel do Supabase (e em `supabase/config.toml` por referência a variável, no ambiente local), com o retorno apontando para o endereço de callback do projeto Supabase.

**Seed (`scripts/seed.ts`, idempotente):** garante o bucket `capas`; promove a conta de `ADMIN_EMAIL` a administrador, se ela já existir no Auth, e avisa no terminal se ainda não existir; com `--com-exemplos`, só fora de produção, cria os usuários sintéticos (`marina@example.com` organizadora, `juliana@`, `rafael@`, `bruno@`, `camila@`, `diego@`, com a senha de `SENHA_DE_TESTE`, mínimo de 12 caracteres, nunca fixa) e os grupos de exemplo de `PRODUCT.md` ("Natal da família Souza", "Amigo secreto da firma", "Turma da faculdade"), um aberto, um sorteado e um encerrado.

**Design, para o build:** porte os tokens de `prototipo/estilo.css` para o tema do Tailwind, mantendo os valores em OKLCH (verde de fundo, verde da porta, linhas, dourado, vermelho, papel, menta, tintas) e nenhuma cor fora do tema no JSX. Fontes **Alfa Slab One** (títulos e números das portas) e **Albert Sans** (texto), servidas pelo próprio site, sem outras famílias. Preserve o vocabulário: fundo verde profundo, portinhas numeradas (a vermelha é "hoje", a branca grande é a troca), botões dourados, a folha branca que sobe, linhas finas, a caixa de lembrete menta, o código em portinhas. Componentes de `components/ui/` (`Botao`, `Campo`, `Folha`, `Lembrete`, `LinhaDeLista`) e de domínio (`Porta`, `Calendario`, `CodigoEmPortas`, `Conversa`). Ícones em SVG em linha, nunca emoji. `'use client'` só nas folhas: porta, formulários com estado, copiar link, disparo da entrada.

## 2.15 Evidências

Nada abaixo foi verificado para este documento. São as afirmações que o arquiteto precisa conferir na Fase 1, na documentação oficial e nos `.d.ts` das versões instaladas, e trocar por linhas com fonte e data. Onde a fonte contradisser a spec, corrija a spec antes do portão.

| Afirmação a verificar | Onde conferir |
| --- | --- |
| `signInWithOAuth` aceita os provedores `google`, `facebook` e `azure`, com `redirectTo`; o retorno usa `exchangeCodeForSession` | `@supabase/auth-js`, documentação de login social do Supabase |
| O Supabase Auth junta identidades do mesmo e-mail verificado e como trata e-mail não verificado em cada provedor, em especial Microsoft | Documentação de identity linking |
| É possível aceitar usuário do Facebook sem e-mail | Painel e documentação do provedor no Supabase |
| O provedor de e-mail e senha pode ficar desligado em produção e ligado no local e no preview | Documentação do Auth e `supabase/config.toml` |
| Política de RLS pode chamar função `security definer` de um schema não exposto, com os grants descritos | Documentação de RLS e de funções do Supabase |
| Grant de coluna (`grant select (colunas)`, `grant update (colunas)`) funciona com a API REST do jeito descrito | Documentação de segurança da API do Supabase; teste no Supabase local |
| `createSignedUrl`, políticas em `storage.objects` por pasta, limites do bucket | `@supabase/storage-js`, documentação de Storage |
| Limite do corpo de Server Action e a chave de configuração para ajustá-lo | `next` instalado, `config-shared.d.ts` |
| `sharp` roda em função da Vercel com o runtime Node | Documentação da Vercel e do `sharp` |
| Cron da Vercel no plano gratuito roda uma vez por dia e envia `Authorization: Bearer <CRON_SECRET>` | Documentação de Cron Jobs da Vercel |
| De onde ler o IP do visitante em função da Vercel | Documentação de cabeçalhos da Vercel |
| Limites do plano Free do Supabase: número de projetos, pausa por inatividade, ausência de backup automático, tamanho do banco e do Storage | Página de planos do Supabase |
| `sql.begin` do driver `postgres` com o pooler em modo transação e `prepare: false` | README do `postgres`, documentação de conexão do Supabase |
| Navegadores embutidos em que o Google recusa login, e como identificá-los | Documentação do Google Identity |
| Requisitos do app do Facebook para sair do modo de desenvolvimento (política de privacidade, instruções de exclusão de dados) | Documentação do Facebook Login |
| Requisitos da Microsoft para contas de trabalho consentirem em app de vários locatários (verificação de publicador) | Documentação do Entra ID |

## 2.16 Questões em aberto e premissas (decisões que só o dono toma)

No portão da spec, apresente estas decisões. As propostas já estão aplicadas neste documento.

1. **"Meta" é o Facebook Login**, e não Instagram nem WhatsApp. *(proposta: sim)*
2. **Cadastro mínimo:** nome completo, apelido e aceite dos termos, sem CPF, telefone nem endereço. *(proposta: sim)*
3. **Domínio** `amigosdesorte.com.br`. *(proposta: sim)*
4. **Nível N3 e revisor humano.** Quem assina a revisão? Se for o próprio dono, a spec registra "revisão pelo próprio autor" como risco aceito.
5. **Desvios da seção 1.5:** código do convite no caminho da URL; administrador sem senha; verificação na mesma sessão.
6. **Sem e-mail.** Os avisos ficam no site e a organizadora avisa pelo WhatsApp. Enviar e-mail a grupos de até 200 pessoas pede um serviço de envio, que tem limite diário baixo no plano gratuito. *(proposta: sem e-mail na versão 0.1.0, e trocar a frase da página inicial sobre o lembrete)*
7. **O convite fecha depois do sorteio**, e qualquer saída depois do sorteio desfaz o sorteio. *(proposta: sim)*
8. **A lista de desejos é vista só pelo dono e por quem o tirou**, e não pelo grupo inteiro. *(proposta: sim)*
9. **A lista de casais é visível para todo o grupo**, e ninguém fica com menos de 2 opções no sorteio. *(proposta: sim)*
10. **A porta da página pública não mostra o dia da troca**, embora a tela 04 do protótipo mostre "23": a data não está entre os dados públicos. *(proposta: sem o dia)*
11. **Rotas em português** (`/convite/CODIGO` no lugar de `/g/CODIGO`) e botões reescritos pela R17. *(proposta: sim)*
12. **O limite de 3 a 200 conta a organizadora**, mesmo quando ela não participa do sorteio. *(proposta: sim)*
13. **Copiar o grupo não recoloca as pessoas:** elas são avisadas e entram de novo. *(proposta: sim)*
14. **Quem é removido fica bloqueado** naquele grupo até a organizadora liberar. *(proposta: sim)*
15. **Código de 8 caracteres** (40 bits) com limite de taxa. Com 10 caracteres seriam 50 bits, sem mudar o resto. *(proposta: 8, como no protótipo)*
16. **Prazos de retenção** da seção 2.11 e encerramento 7 dias depois da troca. *(proposta: como escrito)*
17. **Planos gratuitos da Vercel e do Supabase:** dois projetos Supabase, sem backup automático (o dono faz o dump), projeto pausado se ficar uma semana sem uso (a tarefa diária evita). Quem faz o backup, e com que frequência?
18. **Tela de consentimento do Google** mostra o endereço do projeto Supabase, porque o domínio próprio no Auth é recurso pago. *(proposta: aceitar)*
19. **Contas de trabalho da Microsoft** podem exigir a verificação de publicador do app; sem ela, algumas empresas bloqueiam o login. *(proposta: publicar sem a verificação e avisar na ajuda)*
20. **Menores de idade e textos legais:** Termos e Política saem como rascunho e precisam de revisão jurídica.
21. **Administração mínima** (`/administracao/denuncias`) para tratar capas e grupos abusivos. *(proposta: sim, porque a capa é pública)*

## Aprovação

| | |
| --- | --- |
| **Aprovada em** | 16/12/2026 |
| **Por** | dono do produto |
| **Forma** | aprovada sem revisão item a item ("Aprovar tudo") |
| **Alterações pedidas** | nenhuma. Regra reforçada pelo dono: tudo é gratuito. |

## Adendo 1. Mensagens privadas (17/12/2026)

Pedido do dono: "deveria permitir eu mandar mensagens privadas para participantes, e se for meu amigo secreto as mensagens por default são anônimas (remetente recebe o nome Meu amigo secreto)." Decisões tomadas pelo dono em 17/12/2026, já aplicadas abaixo: (1) só entre pessoas do **mesmo grupo**, dentro do grupo, apagadas 90 dias depois do encerramento, como as anônimas; (2) para quem eu tirei, a conversa abre **anônima** (o canal da RN-33), e "Mandar com meu nome" abre a conversa com nome, com o alerta "Isso não revela que você tirou essa pessoa, mas o que você escrever pode."; (3) quem recebe **bloqueia** o remetente naquele grupo e **denuncia** a mensagem. Este adendo acrescenta e, onde diz, substitui linhas das seções anteriores. As regras inegociáveis 2 e 3 do `AGENTS.md` continuam valendo sem exceção.

### A1.1 Requisitos funcionais

| # | Requisito |
| --- | --- |
| RF-052 | Quem é do grupo manda mensagem com o próprio nome para outra pessoa do mesmo grupo, antes ou depois do sorteio. Só as duas pessoas leem a conversa; nem quem organiza nem o administrador. |
| RF-053 | Em Mensagens, a linha de quem eu tirei (depois de abrir a porta) leva por padrão à conversa anônima; "Mandar com meu nome" leva à conversa com nome, com o alerta da decisão 2. A linha e a conversa com nome não mostram nenhum sinal do sorteio a ninguém além de quem tirou. |
| RF-054 | Quem recebe bloqueia o remetente naquele grupo e desbloqueia quando quiser. Quem foi bloqueado não é avisado: o envio dele falha com "Não deu para enviar." |
| RF-055 | Quem recebe denuncia uma mensagem com nome. A denúncia copia só o texto, como na mensagem anônima. |

### A1.2 Regras de negócio

- **RN-41.** Conversa com nome. A conversa é o par (grupo, eu, a outra pessoa), na rota `/grupos/[id]/mensagens/com/[membroId]`. O `membroId` é validado no servidor: `uuid`, diferente de quem está logado e membro do mesmo grupo; qualquer outro caso dá **404**. Quem escreve vem da sessão (`exigirMembro`), nunca do formulário. Vale para qualquer membro, inclusive quem só organiza. Texto de 1 a 500 caracteres, cifrado como na RN-34 (mesma chave). Com o grupo `encerrado`, só leitura. Ao abrir a conversa, as mensagens recebidas ficam lidas e o aviso dela também.
- **RN-42.** Nenhum sinal do sorteio no canal com nome. A tabela `mensagens_privadas` não tem coluna, marca ou referência a sorteio ou atribuição. A lista de pessoas em Mensagens tem a mesma ordem para todos (apelido em ordem alfabética, depois a data de entrada). A linha de quem eu tirei só muda **para mim** e **só depois de eu abrir a porta** (antes disso, mudar a linha revelaria o nome). Para quem recebe, a conversa com nome de quem a tirou é igual a qualquer outra.
- **RN-43.** Bloqueio. `bloqueios_mensagens (grupo_id, quem_bloqueou, bloqueado)`, gravado pela via 2 a partir da sessão. Com o bloqueio, nenhum dos dois manda mensagem com nome ao outro naquele grupo; quem bloqueou vê "Você bloqueou <apelido> neste grupo." e o botão "Desbloquear <apelido>"; se tentar escrever por outro caminho, recebe "Você bloqueou esta pessoa neste grupo. Para escrever, tire o bloqueio primeiro." Quem foi bloqueado recebe só "Não deu para enviar.", a mesma frase de qualquer recusa sem motivo a mostrar. Um gatilho no banco recusa a mensagem quando há bloqueio ou quando uma das pessoas não é do grupo, mesmo que a conferência do servidor falhe. O bloqueio não mexe na conversa anônima (que tem o silenciar da RN-35).
- **RN-44.** Denúncia de mensagem com nome: só uma mensagem **recebida** pela pessoa, no grupo; copia o texto em `denuncias.alvo_texto` com `tipo = 'mensagem_privada'`. O administrador vê o texto e o grupo, nunca quem escreveu nem quem recebeu. *Emenda de 17/12/2026 (spec 0003, questão 1 aprovada): o administrador pode abrir a ficha de **quem escreveu** um recado ou uma mensagem com nome denunciada, só pelo botão "Abrir a ficha de quem escreveu", com motivo obrigatório e auditoria; quem recebeu e quem denunciou nunca aparecem, e mensagem anônima continua sem autor.*
- **RN-45.** Limite: **30 mensagens com nome por hora por pessoa**, somando todas as conversas. Estourou: "Você mandou muitas mensagens na última hora. Espere um pouco e tente de novo."

### A1.3 Modelo de dados

**mensagens_privadas**: `id`, `grupo_id` (FK `grupos` cascade), `remetente_id` e `destinatario_id` (FK `perfis` cascade, `check` diferentes), `texto_cifrado` (até 2000), `lida_em` (nulo), `criado_em`. Índices `(grupo_id, remetente_id, destinatario_id, criado_em)`, `(destinatario_id)` e parcial `(destinatario_id, grupo_id) where lida_em is null`. Gatilho `before insert` (`privado.conferir_mensagem_privada`): recusa se uma das pessoas não é membro do grupo ou se há bloqueio entre as duas no grupo.

**bloqueios_mensagens**: `grupo_id` (FK cascade), `quem_bloqueou`, `bloqueado` (FK `perfis` cascade, `check` diferentes), `criado_em`. PK `(grupo_id, quem_bloqueou, bloqueado)`, índice `(bloqueado)`.

`notificacoes.tipo` ganha `mensagem_privada`; `denuncias.tipo` ganha `mensagem_privada` (o `check` só cresce, compatível com o código anterior).

| Tabela | SELECT pela API | Escrita pela API | Escrita pelo servidor |
| --- | --- | --- | --- |
| `mensagens_privadas` | Colunas `id, grupo_id, remetente_id, destinatario_id, texto_cifrado, criado_em` (sem `lida_em`), só se eu sou remetente ou destinatário **e** ainda sou do grupo | Nenhuma | Via 2 (cifra, limite, bloqueio, estado do grupo) |
| `bloqueios_mensagens` | Só as linhas em que eu bloqueei; quem foi bloqueado não lê | Nenhuma | Via 2 |

`anon` não tem grant em nenhuma das duas.

### A1.4 Telas e rotas

| Rota | O que faz | Acesso |
| --- | --- | --- |
| `/grupos/[id]/mensagens` | **Substitui a linha da seção 2.6.** Central de mensagens: as duas conversas anônimas (quando há sorteio e a pessoa participa) e "Mensagens privadas", a lista das outras pessoas do grupo com o número de mensagens novas | Membro |
| `/grupos/[id]/mensagens/com/[membroId]` | Conversa com nome | Membro, com `membroId` do mesmo grupo |

Ações novas em `actions/mensagens-privadas.ts`: `enviarMensagemPrivada`, `bloquearNasMensagens`, `desbloquearNasMensagens`; em `actions/denuncias.ts`: `denunciarMensagemPrivada`. Na gaveta, "Mensagens" aparece para todo membro do grupo em foco, em qualquer estado, com o número de mensagens com nome não lidas.

Estados da conversa com nome: vazio "Nenhuma mensagem ainda. Combine o que quiser, só vocês dois leem."; erro: o texto fica no campo com o motivo; sucesso: a mensagem entra na conversa.

Aviso `mensagem_privada`: "<apelido> te mandou mensagem em <grupo>.", no máximo um não lido por remetente e grupo, com link para a conversa. Na tarefa diária, a retenção apaga `mensagens_privadas` e `bloqueios_mensagens` de grupos encerrados há mais de 90 dias. A exportação de dados (RN-39) inclui as mensagens com nome que a pessoa escreveu, com o apelido de quem recebeu. A exclusão da conta apaga, por cascata, as conversas com nome em que a pessoa está.

### A1.5 Critérios de aceite

```
RF-052  DADO a Carla e o Bruno no mesmo grupo, antes do sorteio
        QUANDO a Carla abre Mensagens, toca em Bruno e envia "Vai ter amigo secreto de chocolate?"
        ENTÃO o Bruno vê a mensagem com o apelido "Carla" e um aviso; a Ana, organizadora, não lê a conversa

RF-053  DADO o Bruno, que tirou a Carla e já abriu a porta
        QUANDO ele abre Mensagens
        ENTÃO a linha da Carla leva à conversa anônima e mostra "Mandar com meu nome";
          a Carla e as outras pessoas veem a lista na mesma ordem e sem marca nenhuma

RF-054  DADO o Bruno, que recebeu mensagem com nome da Carla
        QUANDO ele bloqueia a Carla e ela tenta enviar outra mensagem
        ENTÃO o envio falha com "Não deu para enviar." e nada é gravado

RF-055  DADO o Bruno com uma mensagem recebida da Carla
        QUANDO ele toca em "Denunciar"
        ENTÃO a denúncia guarda só o texto, e a tela do administrador não mostra Carla nem Bruno
```

### A1.6 Casos de teste

A numeração continua a do roteiro de QA, que já usa CT-072 a CT-080 para a versão 0.2.0.

| Caso | Cobre |
| --- | --- |
| CT-081 | RF-052: mensagem com nome chega com o apelido e gera um aviso só, mesmo com várias mensagens |
| CT-082 | RF-053: depois do sorteio e da porta aberta, a linha de quem tirei leva ao anônimo e tem "Mandar com meu nome"; antes da porta, a linha é igual às outras |
| CT-083 | RF-054: bloqueio, envio recusado com "Não deu para enviar.", desbloqueio |
| CT-084 | RF-055: denúncia de mensagem com nome copia só o texto |
| CT-085 | RN-41: `membroId` de fora do grupo, inválido ou o próprio id dá 404 |
| CT-SEC-127 | `mensagens_privadas` pela API: quem é de fora e terceiro membro recebem vazio; não há `lida_em` nem coluna de sorteio |
| CT-SEC-128 | Gatilho recusa mensagem com bloqueio ou com pessoa de fora do grupo, mesmo pela via 2 |
| CT-SEC-129 | `bloqueios_mensagens` pela API: quem foi bloqueado não lê; `anon` não lê nada; escrita pela API é recusada |
| CT-SEC-130 | A linha de `mensagens_privadas` lida direto no banco não contém o texto em claro |

### Aprovação do adendo

| | |
| --- | --- |
| **Aprovado em** | 17/12/2026 |
| **Por** | dono do produto, pelas três decisões acima |
