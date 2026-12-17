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
| `app/(acesso)` | Entrar, concluir cadastro, entrar no grupo, login de teste, conta suspensa |
| `app/(logado)/administracao` | Área de administração (spec 0003); o layout chama `exigirAdmin()` |
| `app/sessao-encerrada` | Saída forçada pela administração (só encerra quando o marco vale) |
| `app/(logado)` | Área logada; o layout chama `exigirSessao()` |
| `app/convite/[codigo]` | Página pública do convite e a capa pública |
| `app/api/tarefas/diaria` | Tarefa diária chamada pelo agendamento da Vercel |
| `actions/` | Server Actions. Cada arquivo exporta **só** ações |
| `components/` | Componentes React; `'use client'` só nas folhas com estado |
| `components/telas-do-grupo/` | As telas do grupo (Início, Turma, Mural, Organizar, Casais, Convidar, celulares, organização do Amigos Kids), que recebem a `VisaoDoGrupo` (`lib/visao-do-grupo.ts`): as páginas do grupo passam a do membro; "Ver como organizador" (`/administracao/grupos/[id]/ver-como-organizador`) passa a do administrador, só para leitura, dentro de `SomenteLeitura` (`components/somente-leitura.tsx`), que desabilita botões e troca os links pelos espelhados (`rotaDeLeitura` em `lib/rotas.ts`) |
| `lib/acesso.ts` | `lerSessao`, `exigirSessao` (com medida ativa e saída forçada), `exigirMembro`, `exigirOrganizador`, `exigirAdmin`, `exigirDono`, `exigirPapel` |
| `lib/admin/` | Auditoria com motivo (`auditarAdmin`) e limites da administração |
| `lib/dados/admin/` | Leituras e medidas da administração. Nunca leem par, desejo nem mensagem anônima (scanner `scan-admin-sigilo.sh`) |
| `lib/acesso-kids.ts` | Amigos Kids: `lerRodaKids`, `exigirKidsAtivo` (desligado dá 404), `exigirResponsavel` |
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

## Entrar pelo celular (spec 0004)

Opcional por grupo (`grupos.entrar_pelo_celular`). Quem organiza cuida da lista em
`/grupos/{id}/organizacao/celulares` (`actions/celulares.ts`, `lib/dados/celulares.ts`).
Só Brasil: o número é guardado com 11 dígitos, validado em `lib/celular.ts` e de novo no
`check` do banco.

1. Sem login, no convite de um grupo com a opção ligada, "Entrar com número de telefone" leva a
   `/convite/{codigo}/celular`. Sem a opção, a rota dá 404; a página inicial e `/entrar`
   nunca oferecem o celular.
2. `informarCelular` (`actions/entrar-pelo-celular.ts`) confere o formato, o limite por IP
   (30 por hora, somando número e PIN) e a situação do número na lista do grupo
   (`situacaoDoNumero`): fora da lista ou já usado por outra pessoa dão a mesma frase;
   número de conta completa pede o Google; senão o número vai para o cookie
   `celular_pendente` (15 minutos, `HttpOnly`) e a pessoa segue para `primeiro-acesso` ou
   `pin`. O cookie só carrega o número: cada ação confere tudo de novo.
3. Primeiro acesso: o servidor cria o usuário no Supabase Auth pela API de administração,
   com o e-mail interno `<uuid>@celular.invalid` e `app_metadata.conta_de_convidado`, grava
   o perfil (apelido, aceite, `conta_de_convidado`) e o celular com o PIN em bcrypt
   (`extensions.crypt`, custo 10) numa transação. Se o número ganhou dono nesse meio tempo,
   o usuário é apagado.
4. A sessão abre em `lib/sessao-pelo-celular.ts`: `auth.admin.generateLink({ type:
   'magiclink' })` gera o `hashed_token`, que o cliente de servidor confere com
   `auth.verifyOtp({ token_hash, type: 'magiclink' })`, e o `@supabase/ssr` grava os cookies.
   O link nunca é enviado e vale uma vez. Funciona com o provedor de e-mail desligado (como
   em produção): provado no Supabase local.
5. Acessos seguintes: o PIN é conferido no banco com a linha travada (`conferirPin`): 5
   erros seguidos bloqueiam o número por 15 minutos; a frase de erro é sempre a mesma.
6. Com a sessão aberta, a pessoa entra no grupo pela mesma `entrarPeloCodigo` do convite
   (RN-12) e a lista marca quem entrou com o número.

A conta de convidado (`perfis.conta_de_convidado`) participa como qualquer pessoa, mas o
servidor recusa criar grupo (`criarGrupo`), organizar (`exigirOrganizador` dá 404), receber
a organização (`transferirOrganizacao` e a exclusão de conta pulam convidados) e mudar o
nome (`salvarConta` e a política `perfis_update_dono`). A interface também esconde esses
caminhos.

Completar a conta (RF-241): `completarContaComGoogle` (`actions/conta.ts`) chama
`auth.linkIdentity({ provider: 'google' })` no cliente de servidor (exige "manual linking"
ligado no Supabase), marca o cookie `completando_conta` (10 minutos, `HttpOnly`) e manda a
pessoa ao Google. A volta é a mesma de todo login (`/autenticacao/retorno`): troca o código
pela sessão e, se a conta é de convidado e já tem a identidade do Google,
`completarContaDeConvidado` tira a marca de convidado, apaga o PIN e preenche o nome completo
vazio, numa transação; depois o e-mail interno é trocado pelo do Google, quando ele não é de
outra conta, e a sessão é renovada. O id da conta não muda, então grupos, listas, porta,
pares e mensagens ficam onde estavam. Recusa do Google com a marca no cookie leva a
`/minha-conta/nao-deu-certo`.

Celular na conta completa (RF-242 a RF-246): `exigirSessao` leva toda conta completa sem
celular para `/meu-celular` (RN-243), menos com `celular: false` (a própria tela) ou
`cadastro: false` (concluir o cadastro, excluir a conta); a área logada inteira passa por
ali. `informarMeuCelular` (`actions/meu-celular.ts`) classifica o número
(`donoDoNumero`, `lib/dados/meu-celular.ts`): livre, grava; de outra conta completa, recusa;
de conta de convidado, devolve a pergunta "Este número ainda é seu?". No "Sim",
`juntarComContaDoCelular` confere o PIN pela mesma `conferirPin` do convite (com o bloqueio
de 5 erros) e chama `privado.juntar_contas(origem, destino)`, que move tudo numa transação e
devolve o nome do grupo quando as duas contas estão nele (RN-246); depois o servidor apaga
o usuário de convidado no Auth. O "Não" só volta para o número no navegador (RN-247).

## Fluxo do sorteio

`lib/servicos/sorteio.ts` monta um ciclo aleatório com `crypto.randomInt`, respeitando
casais e, se pedido, os pares do ano anterior. `lib/dados/sorteio.ts` grava tudo numa
transação com o grupo travado. A resposta da ação traz só o número do sorteio. A porta
(`actions/porta.ts`) lê o par pela via 1, então só quem tirou consegue ler.

## Perfil na turma e avatar (spec 0005)

`/grupos/[id]/participantes/[pessoa]` mostra o que Turma já mostra de uma pessoa (avatar,
apelido, nome completo, "organiza", quantos desejos a lista tem) e as ações "Mandar mensagem"
e "Denunciar apelido". O acesso vem de `exigirMembro`; `[pessoa]` é só o alvo e passa por
`lerParticipante`, que devolve null para quem não é membro do mesmo grupo (404 igual para
todos os casos). A lista de desejos aparece para a própria pessoa e, pela
`listaDeQuemEuTirei` de `lib/dados/segredo.ts`, para quem a tirou e já abriu a porta, lida
pela API com a RLS de `desejos` como segunda camada. Para todos os outros, o HTML é o mesmo
com ou sem sorteio (RN-253, `tests/e2e/perfil-e-avatar.spec.ts`). Sem `loading.tsx`, pelo
mesmo motivo do layout do grupo: o 404 precisa sair como 404.

O avatar (`components/avatar.tsx`) mostra as iniciais de `lib/iniciais.ts` sobre uma de 6
cores do tema escolhida pelo id, ou o desenho escolhido. Os 32 desenhos são SVG do próprio
site (`components/avatares/desenhos.tsx`), com a lista de chaves em `lib/avatares.ts`; o banco
guarda só a chave, com a mesma lista no `check` (nada de URL nem imagem enviada). A grade de
escolha é `components/grade-de-avatares.tsx`, um formulário de botões que funciona sem
JavaScript. A pessoa grava o próprio avatar pela ação `escolherAvatar` (via 2, só a coluna); a
conta de convidado também, e o gatilho `perfis_convidado_trava` segura o nome. A conversa
anônima nunca usa o componente: o selo dela (`components/chat/selo-da-conversa.tsx`) continua
o mesmo, e `lib/dados/chat.ts` devolve `pessoa: null` em toda conversa anônima.

## Mensagens

Dois canais, separados de propósito:

- **Anônimo** (`lib/dados/mensagens-anonimas.ts`, `actions/mensagens.ts`): as duas conversas
  do sorteio, resolvidas pela sessão, sem autor na tabela.
- **Com nome** (`lib/dados/mensagens-privadas.ts`, `actions/mensagens-privadas.ts`): entre
  duas pessoas do mesmo grupo, com bloqueio (`bloqueios_mensagens`) e denúncia. Este canal
  não lê `atribuicoes` em nenhuma consulta.

O chat não tem tela própria: os dois canais vivem na janela do balão
(`components/chat/painel-de-mensagens.tsx`, no layout da área logada), com a lista, a nova
mensagem (de todos os grupos ou de um só), a conversa, bloquear, silenciar e denunciar. Os
dados saem de `lib/dados/chat.ts` pelas ações de `actions/chat.ts`. Na nova mensagem, só quem
tirou alguém e já abriu a porta vê a opção anônima com o nome da pessoa; a lista das pessoas
com nome é igual e na mesma ordem para todo mundo.

Os endereços antigos (`/mensagens`, `/mensagens/nova`, `/grupos/[id]/mensagens`,
`/grupos/[id]/mensagens/com/[membroId]`, `.../para-quem-tirei`, `.../de-quem-me-tirou`) são
rotas (`route.ts`) que só redirecionam: para o início do grupo, ou para Meus grupos. Elas
gravam a intenção (lista, nova mensagem, conversa) num cookie `abrir-chat` de 60 segundos,
legível pelo navegador, com a página de destino; só a janela dessa página lê o cookie, apaga
e abre na conversa certa (`lib/abrir-chat.ts`, `tomarIntencaoDoCookie` em
`components/chat/sinais.ts`). Cookie e não sessionStorage porque o redirecionamento sai do
servidor; nada de query string (R15). O cookie leva só o que já estava no endereço, e o
servidor confere de novo, ao abrir, se a conversa é da pessoa. Pré-carregamento não grava o
cookie. Com JS, o `Link` do site (`components/link.tsx`) reconhece esses endereços
(`intencaoDoCaminho` em `lib/chat.ts`) e abre a janela sem navegar; avisos, notificações do
navegador e quem navega sem JS seguem o endereço.

## Avisos no navegador (Web Push)

Opcional: liga quando `VAPID_PUBLIC_KEY` (ou `NEXT_PUBLIC_VAPID_PUBLIC_KEY`),
`VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` estão no ambiente (`lib/env.ts`). Sem elas,
`chavePublicaDoPush()` devolve `null` e nem o convite nem a seção de Minha conta aparecem.

- **Navegador**: `public/sw.js` (service worker sem cache e sem `fetch`) mostra a
  notificação e, no clique, foca ou abre o caminho relativo que veio no conteúdo (qualquer
  outra coisa cai em `/avisos`). `app/manifest.ts` e os ícones em `public/` permitem
  instalar o site; no iPhone e no iPad, o push só funciona com o site na tela de início.
- **Pedido de permissão**: `components/avisos-no-navegador/convite.tsx` (no layout logado)
  mostra o convite no topo, abaixo do cabeçalho, a cada abertura do site, até a pessoa
  responder ("Ligar avisos no navegador" ou "Agora não"; a resposta fica em localStorage).
  `Notification.requestPermission()`
  só roda no clique em "Ligar avisos no navegador". "Agora não" fica em `localStorage`.
  Minha conta tem o interruptor por aparelho (`secao-da-conta.tsx`).
- **Inscrição**: `actions/avisos-no-navegador.ts` valida o endereço (só serviços de push
  conhecidos, em https, contra SSRF) e as chaves, e grava pela via 2
  (`lib/dados/inscricoes-push.ts`): até 10 aparelhos por pessoa, o mais antigo sai. Um
  cookie `HttpOnly` guarda o id da inscrição do aparelho; `sair()` apaga essa linha.
- **Envio**: `lib/push.ts` (biblioteca `web-push` 4.0.0, tipos em `types/web-push.d.ts`)
  usa `after()` de `next/server`, então a ação não espera o serviço de push. Dispara em todo
  aviso gravado por `criarAvisos` (relê os avisos pelo id depois da resposta: transação
  desfeita não notifica), nos lembretes da tarefa diária, no alerta da administração e a
  cada mensagem nova, anônima ou com nome (mensagem silenciada ou bloqueada nem é gravada,
  então não notifica). Limite de 30 notificações por pessoa por hora; etiqueta por grupo ou
  por conversa (`tag` e cabeçalho `Topic`), para não empilhar. Resposta 404 ou 410 apaga a
  inscrição.
- **Texto**: `lib/textos-do-push.ts`, puro e testado em `tests/unit/push.test.ts`. A
  notificação aparece na tela bloqueada: só "Novidade no grupo {nome}", "Mensagem nova do
  seu amigo secreto", "Resposta nova de quem você tirou" ou "Mensagem nova de {apelido}"
  (só na conversa com nome). Nunca o texto de mensagem, nunca quem escreveu uma anônima,
  nunca quem a pessoa tirou, e o conteúdo não leva id de pessoa.

## Amigos Kids

O amigo secreto das crianças dentro do grupo (spec 0002), publicado em fatias. A fatia 1
liga e desliga (`actions/kids.ts`, seção em "Organizar o grupo"), cadastra, edita e tira
crianças. Tudo é gravado pela via 2 (`lib/dados/kids.ts`), com a roda travada
(`FOR UPDATE`) no cadastro para não estourar os limites. A regra pura (idade, aceite)
fica em `lib/servicos/kids.ts` e a validação em `lib/esquemas/kids.ts`. O Início do grupo mostra
a linha "Amigos Kids" só com ele ligado. Rotas: `/grupos/[id]/amigos-kids`, `.../cadastrar-crianca`,
`.../[criancaId]` e `.../[criancaId]/editar`. `.../[criancaId]` é o perfil da criança para todo
o grupo (spec 0005, RF-252), lido por `lerCrianca` depois de `exigirKidsAtivo` (criança de outro
grupo dá 404); a ficha e a grade do avatar aparecem só para os responsáveis aceitos. Em
`.../editar` e nas ações da ficha (`editarCrianca`, `escolherAvatarDaCrianca`), `[criancaId]` é
sempre uma criança da própria pessoa, conferida por `exigirResponsavel`.

A fatia 2 divide o cuidado (`actions/kids-cuidado.ts`, `lib/dados/kids-cuidado.ts`): convite a
outro membro em `.../editar`, resposta no próprio aviso em `/avisos` (ou em "Convites para
você", no início do Amigos Kids) e "Deixar de cuidar". `listarAvisos` lê o nome da criança na
hora de mostrar, a partir do `crianca_id` do aviso, e diz se o convite ainda está pendente.
A fatia 4 é a lista de desejos da criança (`actions/kids-desejos.ts`, `lib/dados/kids-desejos.ts`,
rota `.../[criancaId]/lista-de-desejos`), com os mesmos componentes da lista dos adultos.
Para quem tirou a criança, `listaDaCriancaSorteada` lê pela via 1 e deixa a RLS decidir.
Sorteio, porta, conversas e mural chegam nas outras fatias.

## Interface

O visual é o do protótipo `prototipo/` (direção "Calendário do Advento"): fundo verde,
portinhas numeradas, folha branca que sobe. As classes do protótipo estão em
`app/globals.css`. Fontes Alfa Slab One e Albert Sans servidas pelo próprio site.

Navegação:

- **Cabeçalho** (`components/cabecalho.tsx`): logo, Meus grupos e Ajuda (desktop), o sino
  de Avisos e o menu da conta (`components/menu-da-conta.tsx`, `<details>` com JS mínimo
  para fechar ao navegar, com Escape e ao tocar fora). No celular, o menu também leva a
  Meus grupos e Ajuda. Denúncias aparece só para admin. O item atual sai da rota.
- **Menu** (`components/gaveta-de-navegacao.tsx`): só o que troca de contexto (Meus
  grupos e os grupos, Criar grupo, Entrar com código, Ajuda, Fale conosco). Em qualquer
  largura é a mesma gaveta retrátil (`<dialog>`), aberta pelo botão de menu. Recebe de cada
  grupo só id, nome e status (`lib/dados-do-cabecalho.ts`).
- **Chat**: no computador, painel no canto inferior direito, recolhível; no celular, botão
  redondo flutuante no mesmo canto, que abre o chat na tela toda com um X para fechar.
- **Grupo** (`app/(logado)/grupos/[id]/layout.tsx`): o layout confere o membro com
  `exigirMembro` antes de ler o grupo (404 para quem não é do grupo, sem `loading.tsx` nem
  Suspense) e monta o cabeçalho do grupo com as abas (`components/abas-do-grupo.tsx`, client,
  `aria-current` pela rota): Início (`/grupos/{id}`), Minha lista (`lista-de-desejos`),
  Quem tirei (`quem-tirei`, trancada antes do sorteio; `minha-porta` redireciona para cá), Mural e Turma (`participantes`).
  Minha lista e Quem tirei só para quem participa do sorteio. Das portas, as abas só sabem
  se a própria pessoa já abriu a dela (regra 2). Layout não renderiza de novo ao trocar de
  aba; a contagem do mural some no cliente depois de passar por ele. Subpáginas (`organizacao`,
  `editar`, `copiar`, `casais`, `chamar-a-turma`, `amigos-kids`, o perfil em
  `participantes/[pessoa]`) não mostram as abas e têm o próprio topo com Voltar
  (`components/voltar-ao-grupo.tsx`; o perfil volta para Turma).
- **Início do grupo**: contagem e dados da troca, um cartão "Seu próximo passo" com uma
  única ação principal (para quem organiza, o passo da organização vem antes e o pessoal
  vira linha clicável) e o resumo do grupo.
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

## Administração e Fale conosco

Spec [0003](../specs/0003-administracao.md). Toda página em `/administracao` passa pelo
layout com `exigirAdmin()`, que confere `app_metadata.papel` no Supabase Auth com `getUser()`
(não só a claim do token); `exigirDono()` lê `app_metadata.dono` na mesma resposta. Cada
ação (`actions/admin-*.ts`) faz: guarda, validação, limite (`lib/admin/limites.ts`) e efeito
com `auditarAdmin()` na mesma transação.

As medidas chegam ao resto do site por três pontos: `lerPerfil()` lê a medida ativa e o
marco de saída forçada na mesma consulta do perfil; `exigirSessao()` manda a conta bloqueada
(`suspensao`) ou banida para `/conta-bloqueada` e a sessão encerrada para `/sessao-encerrada`;
e `recusaDeEscrita()` / `recusaDeEscritaDaSessao()` (`lib/dados/medidas.ts`) recusam toda ação
de escrita de quem está suspenso (`restricao`), menos Fale conosco, avisos, denúncias, sair e
excluir a conta. No banco, `privado.conta_liberada` corta a leitura pela API e
`privado.conta_pode_escrever` corta a escrita direta (spec 0003, seção 15).

Grupo bloqueado ou suspenso (spec 0003, seção 16): `lerSituacaoDoGrupo()` (`lib/acesso.ts`,
com `cache`) lê `bloqueado_em` e `suspenso_em`. `exigirMembro()` e `exigirOrganizador()`
(e as guardas do Amigos Kids, que repassam as opções) levam a `/aviso-do-grupo/[id]` quando o
grupo está bloqueado, ou quando está suspenso e a ação passa `{ escrita: true }`. As páginas
usam `grupo.soLeitura` (encerrado, bloqueado ou suspenso) para esconder os botões, e o layout
do grupo mostra a faixa do suspenso. No banco, políticas restritivas e o gatilho
`zz_grupo_parado` repetem a regra. A auditoria do grupo é escrita por gatilhos
(`privado.eventos_do_grupo`); quando quem faz não vem da API, o servidor marca
`app.ator` na transação com `marcarQuemFaz()` (`lib/auditoria-do-grupo.ts`). A leitura fica
em `lib/dados/admin/grupos.ts` e as frases em `lib/servicos/admin-grupos.ts`.

O Fale conosco (`/fale-conosco`) grava em `atendimentos` pela via 2; a tela Atendimentos
junta esses pedidos e as denúncias. O botão de denunciar (`components/botao-denunciar.tsx`)
chama `denunciarItem`, que copia só o texto do alvo e nunca guarda par: denúncia de desejo
lê o texto por `textoDoDesejoParaDenuncia` (`lib/dados/segredo.ts`) e grava sem quem
denunciou.
