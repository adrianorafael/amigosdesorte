# 0005. Perfil na turma e avatar

| | |
| --- | --- |
| **Status** | Aprovada em 18/12/2026 |
| **Data** | 18/12/2026 |
| **Versão alvo** | 0.6.0, em fatias (seção 9) |
| **Depende de** | `specs/0001-amigos-de-sorte.md`, `specs/0002-amigos-kids.md`, `specs/0004-entrar-pelo-celular.md` |
| **Nível de segurança** | N3, sem mudança. Nada novo sai do grupo; o par do sorteio continua só em `lib/dados/segredo.ts` |
| **Serviços pagos** | Nenhum. Os avatares são desenhos do próprio site, em SVG, sem upload |

Pedido do dono (18/12/2026): "se eu tirar um amigo, como vejo a lista de desejos dele? deveria ter
uma página de profile para eu ver os dados públicos da turma (se for criança de quem é filho(a)), o
nome, e a lista de desejos. Avatar também seria legal (default são as letras iniciais do nome)."
Nas perguntas: a lista continua só para quem tirou; avatar são as iniciais ou uma imagem escolhida
entre desenhos do site, só de objetos, sem upload.

Hoje a lista de quem você tirou aparece em "Quem tirei", depois de abrir a porta (RF-047). O perfil
não muda essa regra: ele junta num lugar só o que a turma já pode ver de cada pessoa.

Numeração: RF-247, RN-249, CT-235, CT-SEC-213, CT-INT-019 e CT-MIG-014 em diante.

## 1. Decisões do dono

| Tema | Decisão |
| --- | --- |
| Lista de desejos no perfil | Só a própria pessoa e quem a tirou, depois de abrir a porta (RF-031 intacta). Os outros veem "Lista pronta" ou "Ainda sem lista" |
| Foto | Sem upload. Iniciais por padrão, ou um avatar escolhido entre os desenhos do site |
| Desenhos | Só objetos (nada de rosto, bicho ou personagem), no traço e nas cores do tema |

## 2. Requisitos funcionais

| ID | Requisito |
| --- | --- |
| RF-247 | Cada membro tem um perfil dentro do grupo, em `/grupos/[id]/participantes/[pessoa]`: avatar, apelido, nome completo, "organiza" quando for o caso, e a situação da lista ("Lista pronta, com N desejos" ou "Ainda sem lista"). Só membros do grupo abrem; para os outros, 404. |
| RF-248 | Quem tirou a pessoa e já abriu a porta vê, no perfil dela, a lista de desejos inteira, igual à da porta. Na porta, o nome de quem você tirou leva ao perfil. |
| RF-249 | No próprio perfil, a pessoa vê a própria lista e o botão "Editar a minha lista". |
| RF-250 | O perfil tem "Mandar mensagem" (mensagens privadas que já existem) e "Denunciar apelido", fora do próprio perfil. |
| RF-251 | Em Participantes, cada nome leva ao perfil. |
| RF-252 | Criança do Amigos Kids tem perfil em `/grupos/[id]/amigos-kids/[criancaId]` para todo o grupo: avatar, primeiro nome, idade e "Filho(a) de Ana e Bruno" (os responsáveis aceitos). Para os responsáveis, a mesma página continua com os botões da ficha (editar, convidar responsável). A lista da criança segue a spec 0002: só os responsáveis e quem tirou, quando as fatias do Kids chegarem. |
| RF-253 | Avatar padrão: as iniciais. Uma letra para quem tem um nome só ("A" de Adriano), duas para quem tem dois ou mais ("AR" de Adriano Rafael), sempre a primeira letra do primeiro e do segundo nome. |
| RF-254 | Em Minha conta, "Avatar": a grade com as iniciais e os desenhos do site. Um toque escolhe e salva. "Usar as iniciais" volta ao padrão. |
| RF-255 | O responsável escolhe o avatar da criança na ficha dela, com a mesma grade. |
| RF-256 | O avatar aparece em Participantes, no perfil, no menu da conta, nas conversas privadas, no mural e na lista de crianças. A mensagem anônima continua com o selo anônimo, nunca o avatar de ninguém. |

## 3. Regras de negócio

- **RN-249.** As iniciais saem de `nome_completo`; sem ele, do apelido. Ignoram "da", "de", "do",
  "das", "dos" e "e" ("Maria da Silva" vira "MS"). Letras com acento ficam como estão ("Ícaro" vira
  "Í"). Sem letra nenhuma, "?".
- **RN-250.** O fundo das iniciais é uma de 6 cores do tema, escolhida pelo id da pessoa (sempre a
  mesma para ela). Contraste AA garantido em cada par fundo e letra.
- **RN-251.** O avatar escolhido é guardado como uma chave da lista fechada do site (`gorro`,
  `presente`, ...). O banco recusa chave fora da lista. Nenhuma imagem é enviada por ninguém.
- **RN-252.** A conta de convidado (spec 0004) também escolhe o avatar: é só uma chave da lista,
  sem texto livre, e não muda nome nem foto. Exceção registrada à RN que trava os dados dela.
- **RN-253.** O perfil nunca diz quem tirou a pessoa nem quem a pessoa tirou. Para quem não tirou,
  a página tem exatamente a mesma forma, com ou sem sorteio, para não dar pista pelo tamanho.
- **RN-254.** Quem saiu do grupo perde o perfil nele (404). Quem foi removido também.

## 4. Os avatares do site

32 desenhos em SVG em linha, um traço só, nas cores do tema (verde, dourado, vermelho, menta, rosa), sem
texto, sem rosto e sem marca. Chaves e nomes acessíveis:

| Chave | Nome | Chave | Nome |
| --- | --- | --- | --- |
| `gorro` | Gorro de Natal | `presente` | Pacote de presente |
| `bola-futebol` | Bola de futebol | `bola-basquete` | Bola de basquete |
| `raquete` | Raquete de tênis | `carro-corrida` | Carro de corrida |
| `violao` | Violão | `fone` | Fone de ouvido |
| `controle` | Controle de videogame | `skate` | Skate |
| `bicicleta` | Bicicleta | `prancha` | Prancha de surfe |
| `pipa` | Pipa | `camera` | Câmera fotográfica |
| `livro` | Livro | `xicara` | Xícara de café |
| `sino` | Sino de Natal | `estrela` | Estrela |
| `bengala` | Bengala doce | `meia` | Meia de Natal |
| `pinheiro` | Pinheirinho | `foguete` | Foguete |
| `pizza` | Fatia de pizza | `oculos-sol` | Óculos de sol |
| `batom` | Batom | `bolsa` | Bolsa |
| `salto` | Sapato de salto | `laco` | Laço de fita |
| `coroa` | Coroa | `flor` | Flor |
| `esmalte` | Vidro de esmalte | `espelho` | Espelho de mão |

Os 8 da última parte entraram em 18/12/2026, a pedido do dono ("faltaram coisas femininas"),
com um tom rosa a mais (migração `20261218000055_mais_avatares`).

A lista vive em `lib/avatares.ts` (chave, nome, componente) e no `check` do banco. Desenho novo é
migração de expandir mais o SVG.

## 5. Telas

| Rota | O que mostra | Estados |
| --- | --- | --- |
| `/grupos/[id]/participantes/[pessoa]` | Avatar grande, apelido, nome completo, "organiza", situação da lista, ações (RF-250), e a lista quando cabe (RF-248, RF-249) | Carregando (esqueleto), sem lista, com lista, pessoa saiu (404) |
| `/grupos/[id]/amigos-kids/[criancaId]` | Para o grupo: avatar, nome, idade, "Filho(a) de ...". Para responsáveis: o mesmo e a ficha | Carregando, criança apagada (404) |
| `/minha-conta` | Ganha "Avatar", com a grade (RF-254) | Salvando, salvo, erro |

A grade: botões de 64 px em grade que se ajusta à largura, cada um com o nome acessível do desenho e
`aria-pressed` no escolhido. Teclado: Tab entre os itens, Enter ou Espaço escolhe.

## 6. Modelo de dados (migração de expandir)

- `perfis.avatar text null check (avatar in (...32 chaves...))`. Nulo é "iniciais". A política de
  update do dono ganha a coluna; a conta de convidado pode mudar só esta coluna (RN-252), por um
  gatilho que recusa mudança em `apelido`, `nome_completo` e nos termos.
- `kids_criancas.avatar`, mesma regra, só o responsável aceito muda (via 2, como a ficha).
- Sem tabela nova. Testes de RLS: só o dono troca o próprio avatar; ninguém troca o de outro; chave
  fora da lista é recusada; convidado troca o avatar e continua sem trocar o nome.

## 7. Segurança e privacidade

- A lista no perfil sai da mesma função que a porta usa (`lib/dados/segredo.ts` mais a RLS de
  `desejos`). Nenhuma consulta nova lê `atribuicoes`.
- `[pessoa]` na URL é só o alvo; o acesso vem de `exigirMembro(grupoId)` e de a pessoa ser membro do
  mesmo grupo. Id de quem não é do grupo, ou id inventado, dá o mesmo 404.
- O avatar é uma chave validada contra a lista no servidor e no banco: nada de URL, nada de HTML.

## 8. Casos de teste

| ID | Caso |
| --- | --- |
| CT-235 | Membro abre o perfil de outro: avatar, apelido, nome, situação da lista; sem a lista |
| CT-236 | Quem tirou e abriu a porta vê a lista no perfil; antes de abrir a porta, não vê |
| CT-237 | Próprio perfil mostra a própria lista e "Editar a minha lista" |
| CT-238 | Perfil da criança para quem não é responsável: nome, idade, "Filho(a) de", sem a ficha |
| CT-239 | Escolher avatar em Minha conta: aparece em Participantes, no perfil, no menu e no chat; "Usar as iniciais" volta |
| CT-240 | Conta de convidado escolhe avatar e continua sem trocar o nome |
| CT-SEC-213 | Quem não é do grupo recebe 404 no perfil, inclusive com id válido de outro grupo |
| CT-SEC-214 | O HTML do perfil de quem eu não tirei é igual com e sem sorteio (RN-253) |
| CT-SEC-215 | Gravar avatar fora da lista pela API é recusado |
| CT-INT-019 | Iniciais: "Adriano" A, "Adriano Rafael" AR, "Maria da Silva" MS, "Ícaro" Í, "123" ? |
| CT-MIG-014 | A migração sobe com o código anterior no ar e o código anterior segue funcionando |

## 9. Plano em fatias

1. Iniciais (RN-249, RN-250) num componente `Avatar` usado em todos os lugares de RF-256.
2. Perfil do adulto (RF-247 a RF-251) e o link na porta.
3. Desenhos, migração e a grade em Minha conta (RF-254, RF-256).
4. Perfil da criança e avatar dela (RF-252, RF-255).

## Aprovação

Aprovada pelo dono em 18/12/2026, com as decisões da seção 1 e das perguntas registradas no topo.
