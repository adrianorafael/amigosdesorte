# 0006. Mural como feed e escolha dos avisos

| | |
| --- | --- |
| **Status** | Aprovada em 18/12/2026 |
| **Data** | 18/12/2026 |
| **Versão alvo** | 0.7.0, em fatias (seção 10) |
| **Depende de** | `specs/0001-amigos-de-sorte.md` (mural, RF-032 e RF-033; avisos, 2.8), `specs/0005-perfil-e-avatar.md` (avatar) |
| **Nível de segurança** | N3, sem mudança. Texto livre de terceiros exibido a outros: entrada validada, saída sem HTML |
| **Serviços pagos** | Nenhum. Emojis são os do sistema; sem biblioteca de editor |

Pedido do dono (18/12/2026): "o mural deveria ser como um feed, onde as pessoas conseguem dar @ e
marcar amigos do grupo, possam escrever e fazer formatação básica de texto e usar emojis, além de
poder dar like e comentar posts no mural." "Posts no mural deveriam gerar notificações. E o
organizador pode fixar 1 post (apenas 1, mas qualquer um) que ficará no topo (serve para avisos)."
Nas perguntas: entram @, negrito, itálico, emoji, curtir e comentar; todo post vira aviso, e a pessoa
escolhe, com uma caixa para cada tipo, o que quer receber.

Numeração: RF-257, RN-255, CT-241, CT-SEC-216, CT-INT-020 e CT-MIG-015 em diante (depois da 0005).

## 1. Vocabulário

Na tela, **post** é o que se publica no mural (antes "recado"); **comentário** fica embaixo do post;
**curtir** é o coração. No banco, `mural_recados` continua com o nome (expandir, sem renomear).

## 2. Requisitos funcionais

### Feed

| ID | Requisito |
| --- | --- |
| RF-257 | O mural mostra os posts do mais novo para o mais antigo, 20 por vez, com "Ver posts anteriores" no fim (ação no servidor com cursor, sem query string). Cada post: avatar, apelido (leva ao perfil da 0005), há quanto tempo, texto, curtidas e comentários. |
| RF-258 | Escrever um post: campo de até 1.000 caracteres com contador, barra com **B** (negrito), *I* (itálico) e o botão de emoji, e "Publicar". |
| RF-259 | Negrito e itálico: os botões envolvem o trecho selecionado com `**` e `_`. Quem digita as marcas à mão tem o mesmo resultado. Quebra de linha é mantida. Nada mais vira formatação: sem link clicável, sem imagem, sem HTML. |
| RF-260 | Emoji: o teclado do celular já traz; no computador, o botão abre uma grade com 64 emojis do Natal, da festa e de reação, e insere no cursor. |
| RF-261 | Marcar com @: ao digitar `@`, abre a lista dos membros do grupo filtrada pelo que vem depois; Enter, Tab ou toque escolhe. O post mostra "@Apelido" em destaque, que leva ao perfil. Só se marca quem está no grupo. |
| RF-262 | Curtir: um coração por pessoa por post, que liga e desliga. Mostra o total; tocar no total abre quem curtiu. |
| RF-263 | Comentar: campo embaixo do post, até 500 caracteres, com negrito, itálico, emoji e @. Um nível só. O post mostra os 2 últimos comentários e "Ver os N comentários". |
| RF-264 | Apagar: cada pessoa apaga o próprio post e o próprio comentário; quem organiza apaga qualquer um (RF-033 continua). Apagar o post apaga os comentários e as curtidas dele. |
| RF-265 | Denunciar post e comentário, como o recado já é denunciado hoje. |

### Post fixado

| ID | Requisito |
| --- | --- |
| RF-266 | Quem organiza fixa qualquer post, de qualquer pessoa, pelo ⋮ do post: "Fixar no topo". Só um por grupo: fixar outro desafixa o anterior. "Desafixar" tira. |
| RF-267 | O post fixado fica acima do feed com o selo "Fixado por quem organiza" e não se repete na lista. |

### Avisos

| ID | Requisito |
| --- | --- |
| RF-268 | Todo post novo avisa os outros membros do grupo (`mural_post`). |
| RF-269 | Quem é marcado com @ num post ou comentário recebe `mural_mencao`, e não recebe `mural_post` repetido pelo mesmo post. |
| RF-270 | Quem escreveu o post recebe `mural_comentario` a cada comentário de outra pessoa, e `mural_curtida` a cada curtida de outra pessoa. |
| RF-271 | Fixar um post avisa todo o grupo (`mural_fixado`). |
| RF-272 | Em `/minha-conta/avisos`, "O que avisar", uma linha por tipo, com duas caixas independentes: **No site** (o aviso no sino) e **No navegador** (a notificação no celular ou no computador). Cada caixa liga e desliga sozinha e salva na hora. |

## 3. Regras de negócio

- **RN-255.** O texto é guardado como a pessoa escreveu, com as marcas `**` e `_`, e a marcação de
  quem foi marcado como `@[id]`. Na tela, um analisador próprio transforma isso em elementos React:
  negrito, itálico, quebra de linha e o @ com o apelido atual. Qualquer outra coisa é texto puro.
  Nunca `dangerouslySetInnerHTML`.
- **RN-256.** No servidor, cada `@[id]` é conferido: id que não é membro do grupo vira texto comum e
  não avisa ninguém. Máximo de 10 marcações por post ou comentário.
- **RN-257.** Quem não é mais do grupo aparece como "@Usuário desconhecido", sem link. *Acréscimo de 18/12/2026: autor de post e comentário e "Quem curtiu" seguem a mesma regra (spec 0001, RN-17a).*
- **RN-258.** Limites por pessoa e por grupo: 20 posts por hora, 60 comentários por hora, 300
  curtidas por hora. Passou, a mesma mensagem de limite que o site já usa.
- **RN-259.** Grupo encerrado: o mural fica só de leitura, como hoje.
- **RN-260.** Um post só tem um aviso por pessoa: se ela foi marcada, recebe a marcação; senão, o
  post novo. Curtir, descurtir e curtir de novo não avisa duas vezes (chave única por post e pessoa).
- **RN-261.** O texto das notificações no navegador segue a regra atual: genérico, sem nome e sem o
  texto do post ("Novidade no mural de {grupo}.", "Marcaram você no mural de {grupo}."). O aviso no
  sino pode trazer o apelido de quem postou, como "membro_entrou" já traz.

### Tipos de aviso e as caixas

| Linha em "O que avisar" | Tipos | Padrão no site | Padrão no navegador |
| --- | --- | --- | --- |
| Posts novos no mural | `mural_post` | Ligado | Ligado |
| Quando me marcam | `mural_mencao` | Ligado | Ligado |
| Comentários nos meus posts | `mural_comentario` | Ligado | Ligado |
| Curtidas nos meus posts | `mural_curtida` | Ligado | Desligado |
| Post fixado | `mural_fixado` | Ligado | Ligado |
| Mensagens privadas | `mensagem_privada` | Ligado | Ligado |
| Mensagens anônimas | `mensagem_anonima` | Ligado | Ligado |
| Sorteio | `sorteio_feito`, `sorteio_refeito`, `sorteio_desfeito` | Ligado | Ligado |
| Lembretes | `lembrete_lista`, `lembrete_porta`, `lembrete_troca`, `lembrete_sortear` | Ligado | Ligado |
| Quem entrou no meu grupo (quem organiza) | `membro_entrou`, `grupo_cheio`, `todos_entraram` | Ligado | Ligado |
| Amigos Kids | `kids_ligado`, `kids_desligado` | Ligado | Ligado |

Sempre ligados, sem caixa, porque mudam o que a pessoa pode fazer: `removido`, `grupo_excluido`,
`grupo_reaberto`, `organizacao_transferida`, `conta_restrita`, `atendimento_respondido` e
`alerta_administracao`. A tela diz isso numa linha embaixo da lista.

- **RN-262.** "No site" desligado: o aviso nem é gravado. "No navegador" desligado: o aviso é
  gravado, mas não sai notificação. As duas desligadas: nada. A escolha vale para todos os grupos.
- **RN-263.** Desligar "No site" das mensagens não esconde a conversa nem o contador do chat; só o
  aviso no sino.

## 4. Telas

| Rota | O que muda | Estados |
| --- | --- | --- |
| `/grupos/[id]/mural` | Feed (RF-257), escrever com barra e @ (RF-258 a RF-261), curtir, comentar, fixado no topo | Esqueleto de 3 posts; vazio "Ninguém postou ainda. Combine o lugar e a hora por aqui."; erro no campo com o motivo; limite; só leitura no grupo encerrado |
| `/minha-conta/avisos` | "O que avisar": a tabela de caixas (RF-272) | Salvando a caixa, salvo, erro (a caixa volta como estava) |

Acessibilidade: a lista do @ é um `listbox` ligado ao campo por `aria-controls` e
`aria-activedescendant`; o coração é botão com `aria-pressed` e nome "Curtir o post de {apelido}";
as caixas são `checkbox` com rótulo "{linha}: no site" e "{linha}: no navegador".

## 5. Modelo de dados (migração de expandir)

- `mural_recados`: `texto` passa a aceitar até 1.000; ganha `fixado_em timestamptz null` e índice
  único parcial `(grupo_id) where fixado_em is not null` (um fixado por grupo), mais
  `total_curtidas int` e `total_comentarios int` mantidos por gatilho.
- `mural_comentarios`: `id`, `recado_id` (FK cascade), `grupo_id`, `autor_id` (FK `set null`),
  `texto` (1 a 500), `criado_em`. RLS: membro lê; apagar o próprio, ou qualquer um quem organiza.
  Inserção pela via 2.
- `mural_curtidas`: `recado_id` (FK cascade), `usuario_id`, `grupo_id`, `criado_em`, chave
  `(recado_id, usuario_id)`. RLS: membro lê; inserir e apagar a própria pela via 2.
- `mural_mencoes`: `recado_id` ou `comentario_id`, `usuario_id`. Só para avisar e para o teste;
  ninguém lê pela API.
- `preferencias_avisos`: `usuario_id`, `categoria` (lista fechada), `no_site bool`, `no_navegador
  bool`, chave `(usuario_id, categoria)`. Sem linha vale o padrão da tabela da seção 3. RLS: cada um
  lê e muda só as próprias.
- `notificacoes.tipo` ganha `mural_post`, `mural_mencao`, `mural_comentario`, `mural_curtida`,
  `mural_fixado`. `denuncias.tipo` ganha `comentario`.
- Cada tabela nova com RLS, grants mínimos e casos em `tests/rls/`.

## 6. Como os avisos saem

`criarAvisos` passa a ler as preferências de quem vai receber: tira quem desligou "No site" e marca
quem desligou "No navegador" para não entrar no push. O post novo num grupo de 200 grava até 199
avisos numa só inserção (`insert ... select`), na transação do post; o push vai depois da resposta,
como hoje (`after()`).

## 7. Segurança e privacidade

- O mural continua só para membros (RLS atual). Comentários, curtidas e marcações herdam isso.
- Texto livre: limites de tamanho no servidor e no banco, analisador que só conhece 3 marcas, nada
  de HTML, nada de link clicável (golpe por link é o risco maior num grupo de família).
- Marcar alguém não revela nada que o grupo já não veja (o apelido de um membro).
- O aviso nunca leva o texto do post para o push (RN-261).
- Mensagem anônima não muda: não entra no mural e não tem @.

## 8. Casos de teste

| ID | Caso |
| --- | --- |
| CT-241 | Publicar com negrito, itálico, emoji e quebra de linha: aparece formatado; `<b>` digitado aparece como texto |
| CT-242 | Marcar com @: a lista filtra, escolhe, o post mostra "@Apelido" com link, e a pessoa recebe um aviso de marcação e não o de post novo |
| CT-243 | Post novo avisa os outros membros, não quem postou |
| CT-244 | Curtir, descurtir e curtir de novo: total certo e um aviso só para quem postou |
| CT-245 | Comentar: aparece embaixo, avisa quem postou; "Ver os N comentários" abre todos |
| CT-246 | Quem organiza fixa um post de outra pessoa; fixar outro troca; desafixar tira; o grupo é avisado |
| CT-247 | Participante não vê "Fixar no topo" e a ação recusa se chamada direto |
| CT-248 | "O que avisar": desligar "No site" de posts novos faz o próximo post não aparecer no sino; desligar só "No navegador" mantém no sino e não manda push |
| CT-249 | Apagar post apaga comentários e curtidas; quem organiza apaga comentário de outro |
| CT-250 | "Ver posts anteriores" traz os 20 seguintes sem repetir |
| CT-SEC-216 | `@[id]` de quem não é do grupo vira texto e não avisa ninguém |
| CT-SEC-217 | Quem não é do grupo não lê posts, comentários, curtidas nem marcações (RLS) |
| CT-SEC-218 | Ninguém lê nem muda as preferências de outra pessoa |
| CT-SEC-219 | Limites de RN-258 recusam o excesso |
| CT-INT-020 | Analisador: `**a**`, `_a_`, marcas sem par, marcas aninhadas, `@[id]` válido, inválido e de quem saiu, HTML e `javascript:` como texto |
| CT-MIG-015 | A migração sobe com o código anterior no ar, e o mural antigo segue funcionando |

## 9. Fora desta versão

Editar post, responder comentário, foto no post, reação além do coração, link clicável, busca no
mural.

## 10. Plano em fatias

1. Escolha dos avisos (`preferencias_avisos`, `/minha-conta/avisos`, `criarAvisos` filtrando).
2. Feed com formatação e emoji, paginação, post fixado e aviso de post novo e de fixado.
3. Curtir e comentar, com os avisos.
4. Marcar com @ e o aviso de marcação.

## Aprovação

Aprovada pelo dono em 18/12/2026, com as decisões da seção 1 e das perguntas registradas no topo.
