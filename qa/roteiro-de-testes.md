# Roteiro de testes: Amigos de Sorte 0.2.0

Procedimento para outro agente (Claude Cowork) executar navegando pelo site, sem perguntar
nada. Cada caso vem da spec (`specs/0001-amigos-de-sorte.md`, seção de casos de teste).

- **Onde:** build local (`npm run build && npm start`) com o Supabase local no ar, ou a URL
  de preview que a pessoa informar. Nunca em produção: lá não existe `/entrar-de-teste`.
- **Tela:** celular (390 px de largura), salvo quando o caso pede computador.
- **Dados:** `qa/dados-de-teste.md`. Comece sempre com o banco recém-criado.
- **Resultado:** para cada caso, anote PASSOU ou FALHOU, com uma captura em
  `qa/evidencias/<caso>.png`. Falha vira um `DEF-nnn` no fim deste arquivo.
- **Regra de ouro:** se qualquer tela mostrar quem tirou quem para alguém que não seja a
  própria pessoa, pare e registre como DEF de severidade crítica.

Automatizados que cobrem parte disto: `npm test` (35 unitários), `npm run test:rls`
(29 de RLS no banco local) e `npm run test:e2e` (6 de ponta a ponta).

---

## Grupo e convite

### CT-002 · Criar grupo e pegar o link
1. Entre como `ana@example.com`.
2. Em Meus grupos, toque em "Criar grupo".
3. Nome: `Natal da Família`. Limite: `4`. Escolha a capa "Foto", envie um JPEG qualquer.
4. Toque em "Criar grupo e pegar o link".
5. **Confira:** a página do grupo abre; a capa mostra a foto; em "Convidar"
   (próximo passo do Início) aparece o código em 8 portinhas no formato `XXXX-XXXX`.
6. Toque no ícone de copiar ao lado do link ("Copiar link"). **Confira:** aparece "Link copiado.".

### CT-004 · Código seguro
1. Anote o código do CT-002. Crie outro grupo qualquer e anote o código.
2. **Confira:** os dois têm 8 caracteres, só letras maiúsculas e números de 2 a 9, sem
   `0`, `1`, `I`, `L` ou `O`, e não têm parte em comum na mesma posição de forma óbvia.

### CT-006 · Página pública do convite
1. Numa janela anônima, abra `/convite/<código do CT-002>`.
2. **Confira:** aparecem só o nome do grupo, a capa, a descrição e "1 de 4" pessoas.
   Não aparece nome de nenhuma pessoa, nem "Ana".
3. Veja o código-fonte da página. **Confira:** nenhum nome de pessoa nem e-mail no HTML.

### CT-007 · Código digitado de qualquer jeito
1. Abra `/convite/` seguido do código em minúsculas e com hífen no meio (ex.: `abcd-ef23`).
2. **Confira:** o endereço vira o código em maiúsculas, sem hífen, e a página do convite
   abre normalmente.

### CT-001 · Entrar pelo convite sem conta
1. Na janela anônima do CT-006, toque em "Entrar com email" (botão dourado, com envelope).
   **Confira:** o topo do convite não tem "Entrar", só "Como funciona" e "Ajuda".
2. **Confira:** vai para `/entrar`, só com o botão Google (Facebook e Microsoft estão ocultos por ora).
3. Abra `/entrar-de-teste` e entre como `novo@example.com`.
4. **Confira:** cai em "Concluir cadastro". Preencha nome `Nina Souza`, apelido `Nina`,
   marque o aceite e toque em "Concluir e entrar no grupo".
5. **Confira:** a página do grupo abre e mostra "2 de 4".

### CT-003 · Grupo cheio
1. Entre como `bruno@example.com` e depois `carla@example.com`, cada um pelo convite.
   **Confira:** o grupo fica "4 de 4".
2. Entre como `davi@example.com` e abra o convite.
3. **Confira:** a página diz que o grupo está cheio e não há botão de entrar.

### CT-008 · Limite abaixo de quem já entrou
1. Como Ana, abra "Editar o grupo" e ponha limite `3`. Salve.
2. **Confira:** o formulário recusa e diz que o limite não pode ficar abaixo de quem já entrou.
3. Ponha `6` e salve. **Confira:** volta para o grupo com "4 de 6".

### CT-005 · Código novo
1. Como Ana, em "Convidar", toque no ícone de setas ao lado do código ("Gerar código novo")
   e confirme.
2. Abra o código antigo numa janela anônima. **Confira:** página "Página não encontrada", com
   a frase sobre convite trocado. É exatamente a mesma página de `/convite/ABCD2345`.

### CT-013 · Navegador de aplicativo
1. Com o user agent de um navegador do Instagram (ex.: contendo `Instagram`), abra `/entrar`.
2. **Confira:** no lugar dos três botões, aparece a instrução de abrir no navegador do
   celular e o botão "Copiar o link".

## Participantes

### CT-020 · Lista de desejos
1. Como Bruno, na página do grupo, toque em "Criar minha lista de desejos" (o próximo passo).
   **Confira:** a lista vazia diz "Sua lista está vazia. Quem tirar você vai usar ela como
   dica." e mostra "Adicionar o primeiro desejo". Toque nele. **Confira:** abre a folha
   "Novo desejo" (no celular, sobe do rodapé), com o cursor em "O que você quer ganhar" e os
   campos "Detalhes", "Preço aproximado" e "Link da loja", com "(opcional)" ao lado do título dos três últimos, à vista, um embaixo do outro,
   alinhados. Digite `Livro de receitas`, preço `80` e link `https://example.com/livro`.
   Toque em "Salvar".
2. **Confira:** a folha fecha, aparece "Desejo adicionado.", o contador mostra "1 de 20" e o
   item tem à direita um lápis ("Editar Livro de receitas") e uma lixeira ("Excluir Livro de
   receitas"). O botão redondo "+" ("Adicionar desejo") aparece ao lado do título. Na página
   do grupo, "Minha lista de desejos" mostra "1 desejo".
   Toque no lápis, troque o preço para `90` e salve. **Confira:** a folha "Editar desejo"
   abre preenchida, fecha ao salvar, mostra "Desejo salvo." e o foco volta ao lápis. Esc e
   um toque fora da folha também fecham sem salvar.
   Inclua outro desejo pelo "+" e toque na lixeira dele. **Confira:** pergunta "Excluir
   "<título>"?" com "Excluir" em vermelho e "Cancelar"; Cancelar mantém o item, Excluir tira
   e mostra "Desejo excluído.".
3. Como Carla, tente abrir a lista de Bruno pela página de participantes. **Confira:** ela
   vê só o número de itens, nunca os títulos.

### CT-021 · Mural
1. Como Carla, toque na aba "Mural" e publique `Troca no sábado?`.
   **Confira:** aparece com "Carla". Como Bruno, a aba Mural mostra a bolinha com "1" até
   ele abrir o mural.
2. Como Ana (organizadora), toque na lixeira do recado e confirme. **Confira:** some para todos.

### CT-010 · Sair, remover, transferir
1. Como Nina, na página do grupo, toque em ⋮ ("Opções do grupo"), ao lado do nome do grupo,
   escolha "Sair do grupo" e confirme. **Confira:** volta para Meus grupos.
2. Como Ana, abra a aba Turma, remova Carla e confirme. **Confira:** Carla some da lista e
   aparece em "Bloqueados". Como Carla, abra o convite: **confira** que ela não consegue entrar.
3. Como Ana, libere Carla. Como Carla, entre de novo pelo convite.
4. Como Ana, transfira a organização para Bruno. **Confira:** Bruno passa a ver os botões
   de organizar e recebe o aviso "Agora você organiza".
5. Transfira de volta para Ana (como Bruno).

### CT-012 · Excluir grupo
1. Como Ana, crie um grupo `Descartável`, toque na engrenagem "Organizar" e toque em "Excluir o grupo".
2. Digite um nome diferente. **Confira:** o botão fica desabilitado.
3. Digite `Descartável` e confirme. **Confira:** volta para Meus grupos sem o grupo.

## Sorteio e "Quem tirei"

Antes: grupo do CT-002 com Ana, Bruno, Carla e Davi (aumente o limite se precisar).

### CT-040 · Casal e sorteio
1. Como Ana, toque na engrenagem "Organizar", depois "Casais que não se tiram", e marque Bruno e
   Carla.
2. Volte a "Organizar", toque em "Fazer o sorteio agora" e confirme.
3. **Confira:** aparece "Sorteio número 1 feito" e o botão de avisar no WhatsApp.
4. Entre como cada um dos quatro e toque em "Ver quem eu tirei".
5. **Confira:** ninguém tirou a si mesmo; Bruno não tirou Carla e Carla não tirou Bruno;
   os quatro nomes tirados são diferentes.

### CT-043 · "Quem tirei" guarda o segredo
1. Como Davi, abra a aba "Quem tirei" e, antes de tocar, veja o código-fonte.
2. **Confira:** o nome tirado não está no HTML.
3. Toque em "Revelar quem você tirou". **Confira:** mostra apelido, nome completo e a lista de desejos.
4. Com o sistema em "reduzir movimento", repita. **Confira:** revela sem animação.

### CT-042 · Convite fecha depois do sorteio
1. Abra o convite do grupo numa janela anônima.
2. **Confira:** a página diz que o sorteio já foi feito e não há botão de entrar.

### CT-041 · Sorteio impossível
1. Crie um grupo com Ana, Bruno e Carla, com Ana fora do sorteio, e marque Bruno e Carla
   como casal.
2. Toque em sortear. **Confira:** aparece a explicação de que não há sorteio possível com
   essas regras, e nada é gravado (a página continua com "Fazer o sorteio agora").

### CT-044 · Mensagens anônimas
1. Como Davi, abra o balão de mensagens (a janela do chat), toque no lápis, escolha no grupo a
   conversa anônima com quem tirou e envie `Qual o seu tamanho?`.
2. Entre como a pessoa que Davi tirou, abra a janela do chat e a conversa "Seu amigo secreto".
3. **Confira:** a mensagem aparece como de "Seu amigo secreto"; a palavra "Davi" não
   aparece em lugar nenhum da tela nem do aviso no sino.
4. Responda `M`. Como Davi, **confira** que a resposta aparece com o apelido da pessoa.
5. Como a pessoa tirada, toque em "Silenciar" e confirme. Como Davi, envie outra mensagem.
   **Confira:** "Esta conversa foi silenciada."

### CT-045 · Sortear de novo
1. Como Ana, toque em "Sortear de novo" e confirme.
2. **Confira:** "Sorteio número 2 feito"; as conversas anteriores sumiram; cada um tem o
   aviso de que o sorteio foi refeito, com o número 2.

### Organizadora não vê pares
1. Como Ana, abra Participantes e a página do grupo.
2. **Confira:** nenhuma tela mostra quem tirou quem, só quem já viu quem tirou.

## Avisos, conta e administração

### CT-060 · Sino e lembrete
1. Num grupo aberto com alguém sem lista, como Ana toque em "Mandar um lembrete".
2. **Confira:** quem está sem lista vê o sino com 1 e o aviso leva à lista de desejos.
3. Toque de novo. **Confira:** é recusado com o motivo (um por dia).
4. **Confira:** o texto do botão do WhatsApp não traz nenhum nome sorteado.

### CT-061 · Natais passados e copiar grupo
1. Peça a quem executa o banco para encerrar um grupo (ou espere a tarefa diária).
2. Como Ana, em Meus grupos, **confira** o grupo em "Natais passados".
3. Toque em "Copiar grupo". **Confira:** o nome vem com o ano trocado e a data vazia.
4. Salve. **Confira:** o grupo novo só tem Ana e código novo; os antigos membros recebem o
   aviso com o convite.

### CT-062 · Exportar e excluir conta
1. Como `fabio@example.com`, entre num grupo, abra o menu da conta e toque em "Minha conta".
2. Toque em "Baixar meus dados". **Confira:** baixa um JSON com cadastro, grupos e lista;
   não há nenhum campo com quem tirou Fábio.
3. Toque em "Excluir minha conta", digite `EXCLUIR` e confirme.
4. **Confira:** vai para "Sua conta foi excluída"; o grupo mostra uma pessoa a menos.

### CT-070 · Administração
1. Numa janela anônima, abra um convite e denuncie o grupo.
2. Como `bruno@example.com`, abra `/administracao/atendimentos`. **Confira:** 404.
3. Como `admin@example.com`, abra a mesma página e escolha Denúncias. **Confira:** a denúncia aparece com nome,
   descrição, capa e número de pessoas, e nenhum participante, par ou conversa.
4. Toque em "Remover capa" e confirme. **Confira:** o grupo volta para a arte padrão.

### CT-071 · Buscadores
1. Abra `/robots.txt` e `/sitemap.xml`. **Confira:** o sitemap só lista início, como
   funciona, ajuda, amigo oculto, termos e privacidade.
2. Abra um convite e veja os cabeçalhos da resposta. **Confira:** `X-Robots-Tag: noindex`.

### CT-073 · Menu da conta e navegação
1. No celular, toque em "Menu". **Confira:** aparecem "Você entrou como {apelido}", Meus
   grupos, Minha conta, Ajuda e Sair da conta. Como `admin@example.com`, aparecem também
   "Painel" e "Atendimentos"; como Bruno, não aparecem.
2. Pelo teclado, abra o menu com Enter e feche com Escape. **Confira:** o foco volta ao
   botão do menu. Toque fora do menu aberto: ele fecha.
3. Escolha Minha conta. **Confira:** a página abre e o menu já está fechado.
4. Em Avisos, Minha conta e Atendimentos, **confira** o link "Voltar para Meus grupos".
5. Como Bruno, abra `/grupos/{id}/organizacao` de um grupo que Ana organiza. **Confira:** 404.

### CT-088 · Abas do grupo e menu novo
1. No celular, como Carla, abra um grupo aberto. **Confira:** barra no rodapé com Início,
   Minha lista, Quem tirei (com cadeado), Mural e Turma; Início marcado; nada da página fica
   escondido atrás da barra ao rolar até o fim. Sem engrenagem para Carla.
2. Toque em Quem tirei. **Confira:** cadeado e "Abre depois do sorteio", com "Ver a minha lista".
3. Toque em "Menu". **Confira:** Meus grupos, a lista dos grupos com o atual em negrito,
   Criar grupo, Entrar com código, Ajuda e Fale conosco. Não aparecem Avisos nem páginas do
   grupo. "Entrar com código" leva ao campo de código em Meus grupos.
4. Como Ana, no mesmo grupo. **Confira:** engrenagem "Organizar o grupo" ao lado do nome; o
   próximo passo do Início é o dela (Convidar ou Fazer o sorteio), e "Escreva a sua lista de
   desejos" aparece como linha abaixo, se a lista dela estiver vazia. Em Turma, botão "Convidar".
5. No computador (1280px). **Confira:** botão de menu e logo à esquerda do cabeçalho, como no
   celular; o menu abre como gaveta pela esquerda e fecha no X, no Esc ou tocando fora; abas
   sob o nome do grupo, com sublinhado dourado na ativa. No celular (390px), o chat é um botão
   redondo no canto inferior direito, acima das abas do grupo; ele abre na tela toda e o X fecha.
   No topo, o sino abre um balão com os avisos recentes e o link Ver todos os avisos.
6. Como Eva (fora do grupo), abra `/grupos/{id}` e `/grupos/{id}/mural`. **Confira:** 404 nos
   dois, sem o nome do grupo.

### CT-090 · Avisos no navegador: convite no topo até a pessoa responder
Pré-requisito: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` no ambiente. Use o
Chrome ou o Edge no computador, ou o Chrome no Android, numa janela normal (não anônima).
1. Como Eva, entre no site. **Confira:** o cartão "Avisos no navegador" aparece no topo, logo
   abaixo do cabeçalho, com "Ligar avisos no navegador" e "Agora não", sem cobrir o menu, o
   sino nem a conta; o resto da tela fica escurecido; o navegador ainda não perguntou nada.
2. Sem responder, feche a aba e abra o site de novo. **Confira:** o cartão volta.
3. Toque em "Agora não". **Confira:** o cartão e o fundo escuro somem juntos. Recarregue e
   abra Mensagens: o cartão não volta neste aparelho.

### CT-091 · Avisos no navegador: ligar, receber e desligar
1. Como Carla, toque em "Ligar avisos no navegador" e aceite no navegador. **Confira:**
   "Pronto. Os avisos chegam neste aparelho."; em Minha conta, "Avisos neste aparelho"
   ligado.
2. Feche a aba. Como Bruno, mande uma mensagem com nome para Carla. **Confira:** a
   notificação diz "Mensagem nova de Bruno no grupo {grupo}." e não mostra o texto. Toque
   nela: abre o início do grupo com a janela do chat aberta na conversa com Bruno.
3. Depois do sorteio, como quem tirou Carla, mande uma mensagem anônima. **Confira:** a
   notificação diz "Mensagem nova do seu amigo secreto no grupo {grupo}.", sem nome nem
   texto. Carla responde: a notificação de quem a tirou diz "Resposta nova de quem você tirou
   no grupo {grupo}.", sem o nome de Carla.
4. Mande três mensagens seguidas. **Confira:** fica uma notificação só por conversa, não três.
5. Em Minha conta, desligue o interruptor e mande outra mensagem. **Confira:** nenhuma
   notificação. Ligue de novo, saia da conta e mande outra. **Confira:** nenhuma notificação.
6. Bloqueie as notificações do site no navegador e abra Minha conta. **Confira:** "Bloqueado
   no navegador" com o caminho para liberar, sem interruptor.

### CT-092 · Avisos no navegador no iPhone
1. No Safari do iPhone, fora da tela de início, abra Avisos. **Confira:** o cartão explica que
   os avisos chegam só com o site na tela de início; em Minha conta, a mesma explicação.
2. Adicione à Tela de Início, abra pelo ícone, entre e ligue em Minha conta. **Confira:** o
   iPhone pergunta e, aceito, os avisos chegam como no CT-091.

### CT-SEC-141 · Notificação sem segredo
1. Rode `npm test`. **Confira:** os casos de `tests/unit/push.test.ts` passam: para cada tipo de
   aviso e de mensagem, nenhum nome de quem foi tirado, nenhum texto de mensagem, nenhum id de
   pessoa e só caminho relativo do site.
2. Rode `npm run test:rls`. **Confira:** `tests/rls/inscricoes-push.test.ts` passa (a tabela
   não abre para anon nem para authenticated, nem para a própria dona).

### CT-072 · Tarefa diária protegida
1. Abra `/api/tarefas/diaria` no navegador. **Confira:** 503 se `CRON_SECRET` não estiver na
   Vercel, 401 se estiver. Nunca 200.
2. Com `CRON_SECRET` cadastrada, abra Schedules no painel da Vercel e use "Run Schedule".
   **Confira:** a execução termina com 200.

## Regressão e segurança (0.2.0)

Os casos de convite gastam o limite de códigos errados do IP (10 em 10 minutos). Rode cada
um numa janela anônima nova e, entre um e outro, espere 10 minutos ou peça a quem executa o
banco para limpar `public.eventos_limite`. Para inventar um código que não existe, troque
o último caractere de um código válido.

### CT-074 · Título do convite depois do limite
1. Numa janela anônima, abra `/convite/<código do CT-002>`. **Confira:** a aba mostra
   "Você foi chamado para Natal da Família".
2. Abra 10 vezes `/convite/<código que não existe>`. **Confira:** cada uma dá 404 e a aba
   mostra só "Convite".
3. Abra de novo `/convite/<código do CT-002>`. **Confira:** aparece "Muitas tentativas" e a
   aba mostra só "Convite", sem o nome do grupo. A página não diz se o código existe.

### CT-075 · Limite na capa do convite
1. Numa janela anônima, abra `/convite/<código do CT-002>/capa`. **Confira:** a foto abre.
2. Abra `/convite/<código que não existe>/capa`. **Confira:** 404.
3. Repita o passo 2 até somar 10 códigos errados. Abra a capa do código válido.
   **Confira:** 429 com "Muitas tentativas"; a capa do código que não existe também dá 429.
   Depois do primeiro 429, a resposta é a mesma para código certo e errado.

### CT-076 · Denúncia de código que não existe
1. Numa janela anônima, abra `/convite/<código do CT-002>`, denuncie o grupo e anote a
   mensagem: "Denúncia recebida. Obrigado por avisar."
2. Copie o formulário de denúncia para um código que não existe (pelas ferramentas do
   navegador, troque o campo `codigo` antes de enviar). **Confira:** a mesma mensagem.
3. Como `admin@example.com`, abra Atendimentos, filtro Denúncias. **Confira:** só a denúncia do
   passo 1 aparece.

### CT-077 · Cookies de sessão protegidos
1. Na URL de preview (https), entre como Ana.
2. Nas ferramentas do navegador, abra os cookies do site. **Confira:** os cookies que
   começam com `sb-` têm `HttpOnly` e `Secure` marcados.
3. No console, rode `document.cookie`. **Confira:** nenhum cookie `sb-` aparece.

### CT-078 · Admin rebaixado perde o acesso na hora
1. Entre como `admin@example.com` e abra `/administracao`. **Confira:** o Painel
   abre.
2. Sem sair, peça a quem executa o banco para tirar o `papel` do `app_metadata` desse
   usuário no Supabase Auth.
3. Recarregue a página. **Confira:** 404 na hora, sem esperar o login vencer; o menu da
   conta pode ainda mostrar "Painel" até o login renovar, mas o link dá 404.

### CT-079 · Par do ano passado sem sinal em grupo pequeno
1. Num grupo encerrado com sorteio feito, como Ana toque em "Copiar grupo", deixe ligada a
   regra de não repetir o par do ano passado e salve.
2. Faça entrar no grupo novo só mais duas pessoas do grupo antigo (3 no total).
3. Como Ana, em "Organizar", faça o sorteio. **Confira:** aparece só "Sorteio
   número 1 feito. Avise a turma para ver quem tirou.", sem nenhuma frase dizendo que não deu
   para evitar os pares do ano passado. A dica fixa "Quando dá, o sorteio evita repetir os
   pares do ano passado." pode aparecer: ela é igual em todo grupo copiado.
4. Desfaça e sorteie de novo algumas vezes. **Confira:** a mensagem é sempre a mesma.

### CT-080 · Transições e barra de progresso
1. No celular, em Meus grupos, toque num grupo. **Confira:** a página nova entra deslizando
   da direita e o cabeçalho fica parado, sem piscar nem deslizar.
2. Abra o Mural e toque em "Voltar para {nome do grupo}". **Confira:** a página do grupo
   entra deslizando da esquerda.
3. No navegador, limite a rede a "3G lento" e toque num link. **Confira:** uma barra fina
   dourada cresce no topo até a página chegar.
4. Ligue "reduzir movimento" no sistema (ou emule `prefers-reduced-motion: reduce` nas
   ferramentas do navegador) e repita os passos 1 e 2. **Confira:** a página troca sem
   deslizar; a barra do passo 3 aparece parada, sem animar.

## Mensagens com nome (adendo 1 da spec)

Use um grupo aberto com Ana (organizadora), Bruno e Carla. Aplique antes a migração
`20261217000003_cria_mensagens_privadas`.

### CT-081 · Mensagem com nome
1. Como Carla, toque no balão do topo e no lápis (Nova mensagem). **Confira:** no grupo, a
   lista com Ana e Bruno, sem a Carla e sem conversa anônima (ainda não houve sorteio).
2. Toque em Bruno e envie `Vai ter chocolate na troca?`, e depois `Outra pergunta`.
3. Como Bruno, abra o sino. **Confira:** um aviso só, "Carla te mandou mensagem em <grupo>.";
   no balão do topo, a bolinha com 1 (uma conversa com mensagem nova).
4. Toque no aviso. **Confira:** a página de avisos continua atrás e a janela do chat abre na
   conversa, com as duas mensagens e "Carla" embaixo de cada uma; voltando para a lista pela
   seta, a linha da Carla não tem mais mensagens novas.
5. Como Ana, abra a conversa com Bruno. **Confira:** a conversa da Carla com o Bruno não
   aparece.

### CT-083 · Bloquear e desbloquear
1. Como Bruno, na conversa com a Carla, abra o ⋮ do topo, toque em "Bloquear Carla" e confirme. **Confira:**
   "Você bloqueou Carla neste grupo." e o campo de escrever some.
2. Como Carla, envie outra mensagem ao Bruno. **Confira:** "Não deu para enviar.", sem
   nenhuma palavra sobre bloqueio, e a mensagem não aparece para o Bruno.
3. Como Bruno, no ⋮, toque em "Desbloquear Carla" e confirme. Como Carla, envie de novo.
   **Confira:** chega.

### CT-084 · Denunciar mensagem com nome
1. Como Bruno, toque na bandeira ao lado de uma mensagem da Carla e confirme. **Confira:**
   o diálogo fecha sem erro e a mensagem continua na conversa.
2. Como admin, abra Denúncias. **Confira:** tipo "Mensagem com nome", só com o texto e os
   dados do grupo; nem "Carla" nem "Bruno" aparecem.

### CT-085 · Conversa com quem não é do grupo
1. Como Carla, abra `/grupos/<id do grupo>/mensagens/com/<id>` com o id de alguém de fora do
   grupo, com um texto qualquer e com o próprio id dela. **Confira:** nos três, o início do
   grupo; com o id de outra pessoa, a janela do chat abre com "Esta conversa não está
   disponível."; com o texto qualquer, a janela não abre. Nenhuma conversa aparece.

### CT-089 · Chat: a janela do balão (o chat não tem tela própria)
Use o grupo sorteado do CT-044 e o grupo do CT-081.
1. No celular, como Bruno, **confira** o botão redondo do chat no canto, com a bolinha de
   conversas com mensagem nova. Toque nele. **Confira:** a janela na tela toda, com X para
   fechar, e todas as conversas de todos os
   grupos, da mais recente para a mais antiga: nome (ou "Seu amigo secreto" / "Quem você
   tirou" com a etiqueta Anônimo), nome do grupo, prévia, hora e o número de novas.
2. Toque numa conversa. **Confira:** na mesma janela, sem trocar de página: seta de voltar,
   nome, ⋮ no topo; seus balões à direita, os da outra pessoa à esquerda com a bandeira; o
   campo de escrever preso no rodapé, com o botão de enviar em ícone. Envie e **confira** que
   o balão aparece sem recarregar a página.
3. Como a outra pessoa, responda. Volte ao Bruno e espere até 20 s com a conversa aberta.
   **Confira:** a resposta aparece sozinha (com leitor de tela, ela é anunciada).
4. Na lista, toque no lápis (Nova mensagem). **Confira:** os grupos abertos, cada um com as
   conversas anônimas (se há sorteio) e as pessoas do grupo, e "1 mensagem nova" na pessoa
   que escreveu; escolher abre a conversa. Grupo só com você mostra "Convidar".
5. Antes de ver quem tirou, **confira** que a conversa anônima com quem a pessoa tirou se chama
   "Quem você tirou", sem nome. Depois de abrir, ela mostra o nome. Como a pessoa tirada,
   **confira** que a conversa aparece só como "Seu amigo secreto", sem nome nem apelido de quem
   escreve, em nenhum lugar da tela nem do código da página.
6. No computador (1280 px), **confira** a barra "Mensagens" no canto inferior direito, com o
   contador, sem cobrir botões do fim das páginas. Clique: abre a lista. Clique numa conversa,
   envie uma mensagem e volte para a lista pela seta, tudo sem sair da página.
7. Recarregue a página. **Confira:** o painel continua aberto na mesma conversa. Aperte Esc.
   **Confira:** recolhe e o foco fica na barra. Clique no balão do topo: o painel abre, sem
   trocar de página.
8. Com o painel aberto, troque de aba do navegador por um minuto e volte. **Confira** (aba de
   rede das ferramentas do navegador) que não houve busca enquanto a aba estava escondida, e
   que com o painel recolhido nenhuma busca acontece.
9. Saia da conta e abra a página de um convite. **Confira:** nem o balão nem o painel aparecem.
10. No celular, abra a janela, abra uma conversa e troque de página pelo menu. **Confira:** a
    página nova aparece com a janela recolhida; o botão do canto volta na mesma conversa.

### CT-089a · Endereços antigos das mensagens abrem a janela
1. Logado, abra cada endereço, no celular e no computador. **Confira:** a página indicada, com
   a janela do chat aberta, e o endereço da barra já é o da página:
   - `/mensagens`: Meus grupos, na lista de conversas.
   - `/mensagens/nova`: Meus grupos, na Nova mensagem de todos os grupos.
   - `/grupos/<id>/mensagens`: o início do grupo, na Nova mensagem só desse grupo, com "Ver
     todos os grupos" quando há outros.
   - `/grupos/<id>/mensagens/com/<id da pessoa>`: o início do grupo, na conversa com nome.
   - `/grupos/<id>/mensagens/para-quem-tirei` e `.../de-quem-me-tirou`: o início do grupo, na
     conversa anônima certa.
2. Depois de cada um, abra outra página. **Confira:** a janela não abre de novo sozinha.
3. Em Quem tirei (depois de abrir a porta), no perfil de uma pessoa ("Mandar mensagem"), em
   Turma (ícone de mensagem) e no início do grupo ("Mandar mensagem anônima"), toque no link.
   **Confira:** a janela abre na conversa certa e a página não muda.

### CT-086 · Ações por ícone
1. Como Ana, abra Casais, Mural, Convidar, Turma e a folha "Editar desejo".
   **Confira:** tirar casal e apagar recado são lixeiras, copiar link e gerar código novo são
   ícones, subir e descer são setas, e as opções de cada pessoa ficam no ⋮. Nenhuma ação é
   texto sublinhado.
2. No computador, pare o mouse sobre cada ícone. **Confira:** aparece a dica com o nome da
   ação. Com leitor de tela, **confira** que o nome é lido (por exemplo "Tirar Bruno e Carla
   da lista").
3. Pelo teclado, abra o ⋮ com Enter, navegue com as setas e feche com Escape. **Confira:** o
   foco volta ao ⋮. Abra uma confirmação e cancele: o foco volta ao ícone que a abriu.
4. Em qualquer subpágina, **confira** que o voltar ("‹ nome") é uma seta sem sublinhado e
   que a área de toque tem pelo menos 44px.

### CT-087 · Página não encontrada, Meus grupos e Minha conta
1. Logada como Ana, abra `/nao-existe` e `/grupos/00000000-0000-0000-0000-000000000000`.
   **Confira:** um cabeçalho só (o logado, com o seu apelido), a folha branca até o fim da
   tela e um botão dourado "Meus grupos" com texto legível. Deslogada, `/nao-existe` mostra
   o cabeçalho público e o botão "Ir para o início".
2. Em Meus grupos, **confira:** cada grupo é uma linha inteira clicável com seta, nome em
   destaque e um selo de estado ("Falta sortear", "Esperando o sorteio", "Falta ver quem
   tirou" ou "Sorteio feito"); o rótulo "Código do convite" se lê bem sobre o papel.
3. Em Minha conta, **confira:** "Salvar" afastado da dica de cima e os botões com a mesma
   largura (largura total no celular). Em "Excluir minha conta", "Cancelar" fecha a confirmação.
4. Na Ajuda, no celular, **confira:** perguntas separadas por um fio e nenhuma palavra
   quebrada com hífen.

### CT-093 · Ajustes de usabilidade nas páginas públicas
1. Deslogado, abra a página inicial. **Confira:** o campo tem o rótulo "Código do convite";
   ao digitar `k7qm4xzp` aparece `K7QM-4XZP` (caixa alta e hífen sozinhos), e colar com
   espaços ou sem hífen dá no mesmo. "Feito para o Natal" mostra seis linhas, cada uma com
   ícone, título e uma frase.
2. Em Como funciona, **confira:** os cinco passos com número em círculo dourado e título
   curto, o botão dourado "Criar grupo" no fim e nenhuma palavra quebrada com hífen nem texto
   justificado, no celular e no computador.
3. No rodapé de qualquer página pública, **confira:** os links sem sublinhado, que só
   aparece com o mouse em cima ou no foco do teclado.
4. Abra o convite de um grupo aberto no celular, sem login. **Confira:** "Entrar com email"
   dourado, de largura total (com a entrada pelo celular ligada, "Entrar com número de telefone"
   verde logo abaixo), preso ao pé da tela enquanto o topo verde aparece; os passos com número
   em círculo; "Denunciar este grupo" como botão pequeno com bandeira; e "Conhecer o Amigos
   de Sorte" no rodapé, sem sublinhado.
5. Em Entrar, **confira:** "‹ Voltar" com seta. Em Concluir cadastro, **confira:** a barra
   de dois segmentos no lugar de "Passo 2 de 2", "Você entrou pelo ..." junto da frase de
   apoio, a dica do nome em uma frase e nada escrito abaixo do botão.

### CT-094 · Ajustes de usabilidade em Meus grupos
1. Como Ana, abra Meus grupos. **Confira:** o "+" ao lado de "Deste ano" leva a Criar grupo e
   tem o nome "Criar grupo" no leitor de tela; no computador aparece como pílula com o texto.
2. Em Natais passados, **confira:** a capa do mesmo tamanho das de cima e, no grupo que Ana
   organizou, o ícone de copiar à direita ("Copiar o grupo Natal 2025 da firma") leva a
   Copiar grupo.
3. Com uma conta sem grupo, **confira:** a caixa tracejada com a frase e o botão dourado
   "Criar grupo", e o campo do código logo abaixo.

### CT-095 · Ajustes de usabilidade no formulário do grupo
1. Como Ana, abra Criar grupo no celular. **Confira:** três seções, "O grupo", "A troca" e "O
   sorteio", sem fio atravessando os títulos; as capas numa fileira que rola para o lado, com
   "Sua foto" primeiro; dicas de uma frase só.
2. Digite `100` no valor e saia do campo. **Confira:** vira `100,00`, com "R$" fixo à esquerda.
   Crie o grupo e **confira** no Início "até R$ 100".
3. Abra Editar de um grupo já sorteado. **Confira:** "Eu também participo: sim. Travado depois
   do sorteio." com cadeado, sem caixa de seleção apagada, e Salvar continua funcionando.

### CT-096 · Ajustes de usabilidade no início do grupo
1. Como Ana, no celular, abra o grupo sorteado. **Confira:** a contagem numa linha, as
   portinhas pequenas numa fileira, "até R$ 100 · Casa da vó Cida" e o selo "você organiza";
   o cartão "Seu próximo passo" aparece sem rolar muito.
2. Como Carla, no mesmo grupo, toque no ⋮ ao lado do nome. **Confira:** "Denunciar o grupo"
   (e "Denunciar a capa", se a capa for foto). Denuncie com "Outro". **Confira:** o diálogo
   mostra "Recebemos. Obrigado por avisar." e "Fechar" devolve o foco ao ⋮. No pé da página
   não há mais "Denunciar este grupo".
3. Num grupo ainda aberto, como participante, **confira** que "Sair do grupo" é o último item
   do ⋮, em vermelho.

### CT-097 · Ajustes de usabilidade em Turma
1. Como Ana (organiza), abra Turma. **Confira:** "sem lista" em dourado só em quem não tem
   lista, nenhum "lista pronta"; o ⋮ de Bruno tem "Passar a organização", "Remover do grupo"
   (vermelho), um fio e "Denunciar o apelido Bruno".
2. Como Carla (participa), abra Turma. **Confira:** nenhum selo de lista; cada outra pessoa
   tem o balão e o ⋮ só com "Denunciar o apelido ..."; nenhuma bandeirinha ao lado do nome.
3. Com alguém removido, **confira** a seção recolhida "Fora do grupo (1)", que abre com
   "Liberar". No fim da folha, a linha com cadeado sobre quem vê a lista.

### CT-098 · Ajustes de usabilidade em Minha lista
1. Como Carla, abra Minha lista e o "+". **Confira:** só o campo do link tem dica; "Salvar" é
   dourado; o preço tem "R$" fixo e `59,9` vira `59,90` ao sair do campo.
2. Cole `loja.com.br/caneca` no link e salve. **Confira:** o item abre
   `https://loja.com.br/caneca` em "Ver na loja". Com `javascript:alert(1)`, **confira** o erro
   no campo e nada salvo.
3. **Confira** a linha com cadeado sobre quem vê a lista no fim da folha, e não no topo verde.

### CT-099 · Convite fechado e casais travados
1. Como Ana, num grupo já sorteado, abra Convidar. **Confira:** um quadro com cadeado diz que o
   convite está fechado, com o botão "Ver a turma" que leva à Turma.
2. Abra Casais. **Confira:** cada par (ou o quadro vazio) tem o cadeado e "Travado depois do
   sorteio", e a dica manda desfazer o sorteio em Organizar para mudar.
3. Num grupo aberto só com a Ana, abra Casais. **Confira:** o quadro vazio diz que dá para marcar
   quando tiver mais gente no grupo.

### CT-100 · Quem tirei com botão para abrir
1. Como Carla, num grupo sorteado, abra Quem tirei. **Confira:** abaixo do presente há o botão
   dourado "Ver quem eu tirei", e não há "Voltar para o grupo".
2. Toque em "Ver quem eu tirei". **Confira:** aparece quem a Carla tirou e a lista da pessoa, com
   "Mandar mensagem anônima" (balão, contorno dourado) e "Esconder de novo".
3. Toque em "Mandar mensagem anônima". **Confira:** abre a conversa anônima com quem ela tirou.

### CT-101 · Organizar mais enxuto
1. Como Ana, num grupo aberto, abra Organizar. **Confira:** em Dados do grupo, cada atalho tem
   ícone, "Convite" leva a Convidar e não há "Ver participantes e remover alguém".
2. Num grupo sorteado, **confira** uma seção "Encerrar ou excluir" com "Encerrar o grupo" e
   "Excluir o grupo" em vermelho, e nenhum "Convite" na lista.

### CT-102 · Minha conta com a seção Sua conta
1. Como Ana, abra Minha conta. **Confira:** o e-mail aparece em "Seu perfil" com cadeado, sem
   campo para editar; no fim, "Sua conta" tem as linhas "Baixar meus dados", "Sair da conta" e
   "Excluir minha conta" (vermelha).
2. Toque em "Excluir minha conta". **Confira:** abre um diálogo com o texto do que acontece, quem
   assume cada grupo e o campo EXCLUIR. "Cancelar" e Esc fecham, e o foco volta para a linha.
3. "Baixar meus dados" baixa o arquivo; "Sair da conta" sai.

### CT-082 · Quem eu tirei, depois do sorteio
1. Como Ana, faça o sorteio. Como Carla, abra a janela do chat e a Nova mensagem antes de ver
   quem tirou. **Confira:** a conversa anônima "Quem você tirou", sem nome, e as pessoas na
   mesma ordem de antes.
2. Veja quem tirou e toque em "Perguntar algo para <nome>, sem se entregar". **Confira:** a
   janela abre na conversa anônima com o nome, sem sair de Quem tirei. Na Nova mensagem, só a
   opção anônima mudou (nome e "Você aparece como Seu amigo secreto").
3. Na conversa anônima, toque em "Mandar com meu nome". **Confira:** a conversa com nome e o
   alerta "Isso não revela que você tirou essa pessoa, mas o que você escrever pode."
4. Entre como a pessoa que a Carla tirou e abra a Nova mensagem do grupo. **Confira:** a linha
   da Carla é igual às outras, sem "Anônimo", e a ordem é a mesma de antes.

### CT-SEC-127 a 130 · Mensagens com nome no banco
Rodam em `npm run test:rls` (`tests/rls/mensagens-privadas.test.ts`) e no
`tests/e2e/mensagens-privadas.spec.ts` (texto cifrado no banco). **Confira:** todos passam.

## Amigos Kids, fatia 1 (spec 0002)

Use um grupo aberto com Ana (organizadora), Bruno e Carla. Aplique antes a migração
`20261217000010_cria_kids_rodas_criancas_e_responsaveis`. Os números são os da spec 0002.

### 0002 CT-080 · Ligar e desligar
1. Como Bruno, abra o grupo e o menu. **Confira:** nada de "Amigos Kids"; o endereço
   `/grupos/<id>/amigos-kids` dá 404.
2. Como Ana, em "Organizar", toque em "Ligar o Amigos Kids". **Confira:** a seção
   mostra "Crianças cadastradas" e "Desligar o Amigos Kids".
3. Como Bruno, abra o sino. **Confira:** "<grupo> agora tem Amigos Kids. Cadastre as
   crianças da sua casa."; no Resumo do grupo, o cartão menta do Amigos Kids com o balão,
   "Um amigo secreto só da criançada, com sorteio separado." e "Cadastrar as crianças da
   casa"; no menu, o item "Amigos Kids". Depois de cadastrar, o cartão diz "1 criança: Pedro."
   e o botão vira "Ver o Amigos Kids".
   Antes de ligar, como Ana, o mesmo cartão aparece no Resumo com "Ativar Amigos Kids", que
   liga o Amigos Kids ali mesmo; Bruno não vê o cartão.
4. No fim do roteiro, como Ana, toque em "Desligar o Amigos Kids". **Confira:** o botão só
   habilita depois de digitar `desligar`; depois, o atalho e o item somem, quem tinha criança
   recebe o aviso de desligado e a rota volta a dar 404.

### 0002 CT-081 · Cadastrar, editar e tirar
1. Como Bruno, toque em "Cadastrar uma criança", escreva `Pedro`, idade `7` anos, sem marcar
   o aceite. **Confira:** o erro aponta a caixa e nada aparece na lista.
2. Troque a idade para `13`. **Confira:** "O Amigos Kids é para crianças de até 12 anos.".
   Troque para `24` meses. **Confira:** pede de 0 a 23 meses.
3. Volte para `7` anos, marque o aceite e cadastre. **Confira:** vai para a ficha "Pedro",
   com "7 anos" e "Responsável: você".
4. Em "Editar dados de Pedro", troque para `8` e salve. **Confira:** "Dados salvos.".
5. Toque em "Tirar Pedro do Amigos Kids" e confirme. **Confira:** volta à lista, sem o Pedro.

### 0002 CT-083 · Quem vê a lista
1. Como Bruno, cadastre `Lia`, 4 anos. Como Carla, que não tem criança, abra o Amigos Kids.
   **Confira:** "Lia, 4 anos" e "Responsável: Bruno", sem sobrenome, data ou foto; a linha
   "Só as pessoas deste grupo veem esta lista. Fora do grupo, ninguém."
2. Como Carla, abra o endereço da Lia (copie do Bruno). **Confira:** o perfil da Lia, sem a
   ficha (veja o 0005 CT-238). Abra o de editar. **Confira:** 404.
3. Sem login, abra a página do convite. **Confira:** nenhuma palavra sobre Amigos Kids ou
   criança, nem no título nem na prévia do WhatsApp.
4. Como Ana, na lista, toque na lixeira "Tirar Lia" e confirme. **Confira:** a Lia sai da lista.

### 0002 CT-087 · Saída do responsável
1. Como Bruno, cadastre `Caio`, 9 anos. Como Ana, remova o Bruno do grupo. **Confira:** o
   Caio some da lista do Amigos Kids.
2. Como Carla, cadastre `Theo`, 8 meses, e abra "Minha conta". **Confira:** a seção de
   excluir conta diz que Theo sai junto.

### 0002 CT-082 · Dividir o cuidado (fatia 2)
Aplique antes `20261218000120_kids_dividir_o_cuidado`.
1. Como Bruno, cadastre `Alice`, 5 anos, e abra "Editar dados de Alice". **Confira:** a seção
   "Quem cuida de Alice" com "Você · Responsável" e a lista "Quem vai cuidar junto".
2. Escolha Carla e toque em "Dividir o cuidado de Alice". **Confira:** "Convite enviado para
   Carla. Até a resposta, o convite aparece nos avisos dessa pessoa.", a linha "Carla ·
   Convite enviado" e "Cancelar o convite".
3. Como Carla, abra o endereço da ficha de Alice com `/editar`. **Confira:** 404 (convite
   pendente não abre a ficha).
4. Como Carla, abra Avisos. **Confira:** "Bruno quer dividir com você o cuidado de Alice no
   Amigos Kids de <grupo>.", com a caixa "Também sou responsável por Alice." e os botões
   "Recusar o convite" e "Aceitar o convite". Toque em Aceitar sem marcar. **Confira:** o erro
   pede a caixa.
5. Marque e aceite. **Confira:** vai para a página de Alice, com a ficha e "Responsável:
   você e Bruno" (ou "Bruno e você"); Bruno recebe "Carla aceitou dividir com você o cuidado
   de Alice em <grupo>."
6. Como Bruno, cadastre `Theo`, 8 meses, convide Ana e, como Ana, toque em "Recusar o
   convite". **Confira:** os botões somem e o aviso passa a dizer "Bruno convidou você para
   dividir o cuidado de Theo em <grupo>. Esse convite já foi respondido ou cancelado."; Bruno
   recebe "Ana recusou o convite para cuidar de Theo em <grupo>."; Theo continua só com Bruno.
7. Como Carla, em "Editar dados de Alice", toque em "Deixar de cuidar de Alice" e confirme.
   **Confira:** volta ao Amigos Kids; Alice continua, só com Bruno.
8. Como Bruno, em Theo, toque em "Deixar de cuidar de Theo". **Confira:** a confirmação diz
   "Só você cuida de Theo. Deixar de cuidar tira Theo do Amigos Kids..."; confirmado, Theo
   some da lista.
9. Com Alice com 2 responsáveis, abra a edição. **Confira:** sem a lista para convidar mais
   alguém (máximo de 2).

### 0002 CT-085 (parte da lista) · Lista de desejos da criança (fatia 4)
Aplique antes `20261218000121_cria_kids_desejos`.
1. Como Bruno, na página de Alice, toque em "Escrever a lista de Alice". **Confira:** "A lista
   de Alice está vazia. Quem tirar vai agradecer uma dica.", a ajuda sobre tamanho de roupa e
   endereço, e a linha "Só os responsáveis por Alice veem esta lista...".
2. Toque em "Adicionar um desejo", escreva `Bicicleta aro 16`, detalhes `azul`, preço `350`,
   e salve. **Confira:** o item aparece com "azul · R$ 350,00"; na página de Alice, "Lista de
   desejos de Alice · 1 desejo".
3. Inclua mais um item e use "Subir na lista" e a lixeira. **Confira:** a ordem muda e o item
   excluído some.
4. Como Carla (sem criança) e como Ana (organiza), abra o endereço da lista. **Confira:** 404,
   e a página de Alice não mostra a lista nem a contagem.
5. Com um convite pendente para Carla cuidar de Alice, abra o endereço da lista como Carla.
   **Confira:** 404. Depois de aceitar, a lista aparece igual para ela.
6. Com o sorteio das crianças no ar (fatia 3), quem cuida da criança que tirou Alice vê a
   lista na página de quem a criança tirou; ninguém mais.

### 0002 CT-SEC-136 e 139 · Lista da criança no banco
Rodam em `npm run test:rls` (`tests/rls/kids-desejos.test.ts`) e em
`tests/e2e/amigos-kids-cuidado.spec.ts` (CT-082 e a lista). **Confira:** todos passam.

### 0002 CT-SEC-131 e 132 · Amigos Kids no banco
Rodam em `npm run test:rls` (`tests/rls/kids.test.ts`) e em
`tests/e2e/amigos-kids.spec.ts`. **Confira:** todos passam.

## Amigos Kids, fatia 3: sorteio e quem tirou (spec 0002)

Aplique antes a migração `20261218000100_cria_kids_exclusoes_sorteios_e_atribuicoes`. Use um
grupo aberto com Ana (organizadora), Bruno, Carla e Eva, e o Amigos Kids ligado. Ana cadastra
`Alice` (5 anos) e `Theo` (8 meses); Bruno cadastra `Pedro` (7 anos). Os números são os da
spec 0002. Em nenhuma tela deve aparecer a palavra "porta".

### 0002 CT-084 · Quem não se tira e sorteio impossível
1. Como Carla, no Amigos Kids, toque em "Quem não se tira". **Confira:** "Alice e Theo" com
   "da mesma casa", a frase "Irmãos não se tiram" e nenhum botão de marcar par.
2. Como Carla, abra `/grupos/<id>/amigos-kids/organizacao`. **Confira:** 404.
3. Como Ana, em "Organizar o Amigos Kids", toque em "Sortear as crianças agora" e confirme.
   **Confira:** "Com irmãos e pares que não se tiram, Alice só teria uma criança para tirar"
   (ou Theo, ou Pedro); o sorteio continua "ainda não feito".
4. Como Ana, em "Quem não se tira", marque `Pedro` e `Alice` e depois tire o par pela lixeira.
   **Confira:** "Par marcado." e o par some da lista.
5. Como Carla, cadastre `Lia` (4 anos); como Eva, `Caio` (9 anos). Como Ana, sorteie de novo
   com 5 crianças. **Confira:** "Sorteio feito. Avise as famílias." e o botão "Avisar as
   famílias no WhatsApp", com o texto sem nome de criança.
6. Com o sorteio feito, **confira:** "Cadastrar uma criança" some, "Quem não se tira" fica
   travado e, em "Organizar", "Desligar o Amigos Kids" dá lugar a "Desfaça o sorteio antes de
   desligar.".

### 0002 CT-084b · Irmãos podem se tirar
1. Num grupo só com Alice, Theo e Pedro, como Ana, em "Organizar o Amigos Kids", toque em
   "Deixar irmãos se tirarem". **Confira:** "Quem não se tira" diz "Irmãos podem se tirar. Os
   responsáveis vão saber quem tirou cada irmão." e o sorteio com 3 crianças sai.
2. Depois do sorteio, **confira:** a chave aparece travada até desfazer.

### 0002 CT-085 · Quem a criança tirou
1. Como Bruno, abra o aviso "O sorteio do Amigos Kids de <grupo> saiu." e, no Amigos Kids,
   toque em "Ver quem Pedro tirou". **Confira:** o nome não aparece antes do toque (veja o
   código-fonte da página: o nome sorteado não está lá).
2. Toque no presente. **Confira:** "Pedro tirou <nome>, <idade>", os responsáveis da criança
   tirada e "Só os responsáveis por Pedro veem quem Pedro tirou. Nem quem organiza vê.".
   "Esconder de novo" fecha. Logo abaixo, "A lista de <nome>" com os desejos da criança
   tirada, ou "<nome> ainda não tem lista de desejos. Vale perguntar aos responsáveis.".
3. Com o movimento reduzido ligado no aparelho, repita. **Confira:** abre sem animação de giro.
4. Como Carla e como Ana, abra o endereço de Pedro em `/quem-tirou`. **Confira:** 404.

### 0002 CT-SEC-134 · Quem organiza não vê par alheio
1. Como Ana, percorra Organizar, Organizar o Amigos Kids, Quem não se tira e o Amigos Kids.
   **Confira:** nenhuma frase "<criança> tirou <criança>", a não ser a de Alice e a de Theo,
   na página de cada uma e só depois do toque.

### 0002 CT-087 · Sortear de novo e saída do responsável
1. Como Ana, toque em "Sortear as crianças de novo" e confirme. **Confira:** Bruno recebe
   "foi feito de novo (sorteio 2)".
2. Como Eva, tente sair do grupo. **Confira:** "O sorteio das crianças já foi feito. Fale com
   quem organiza para sair.".
3. Como Ana, em Turma, remova Eva. **Confira:** a confirmação diz "Isso também tira Caio do
   Amigos Kids e desfaz o sorteio das crianças."; depois, Caio some, o sorteio das crianças
   volta a "ainda não feito" e Bruno recebe "O sorteio número 2 do Amigos Kids de <grupo> foi
   desfeito.". O sorteio dos adultos não muda.
4. Como Ana, em "Organizar o Amigos Kids", com o sorteio feito, tire Lia pela lixeira.
   **Confira:** "Tirar Lia desfaz o sorteio das crianças." e Carla recebe "Quem organiza
   <grupo> tirou uma criança sua do Amigos Kids.".

### 0002 RN-61b · Sorteio das crianças mais à mão
1. Num grupo aberto com o Amigos Kids ligado e só Alice e Pedro cadastrados, como Ana, no
   Início do grupo, toque em "Fazer o sorteio agora". **Confira:** a caixa "Sortear as crianças
   do Amigos Kids junto" aparece desmarcada e travada, com "2 crianças até agora. Precisa de
   pelo menos 3 crianças para sortear.". Toque em "Voltar".
2. Como Carla, cadastre `Lia`. Como Ana, toque de novo em "Fazer o sorteio agora". **Confira:**
   a caixa vem marcada. Confirme. **Confira:** "Sorteio feito" no Início e, no Amigos Kids, "O
   sorteio das crianças já foi feito."; Bruno recebe os dois avisos.
3. Repita num grupo com Alice e Theo (irmãos) e Pedro, com a caixa marcada. **Confira:** o
   sorteio dos adultos sai, e o Início e "Organizar" dizem "As crianças do Amigos Kids ainda
   não foram sorteadas." com o atalho para o Amigos Kids.
4. Como Bruno (não organiza), abra a confirmação do sorteio num grupo dele, se houver, e o
   Amigos Kids de Ana. **Confira:** nenhuma caixa nem botão de sortear as crianças.
5. Num grupo com 3 crianças sem sorteio, como Ana, abra o Amigos Kids. **Confira:** o botão
   dourado "Sortear as crianças"; confirme com "Sortear 3 crianças". **Confira:** "Sorteio
   feito. Avise as famílias.", "Sortear as crianças de novo" e "Desfazer o sorteio das
   crianças" ali mesmo; desfazer volta o botão dourado. O sorteio dos adultos não muda.
6. Em nenhum passo aparece "<criança> tirou <criança>" para Ana.
Rodam em `tests/e2e/amigos-kids.spec.ts` (terceiro e quarto casos) e em
`tests/unit/kids-sorteio.test.ts`.

### 0002 CT-SEC-133 · Par no banco
Rodam em `npm run test:rls` (`tests/rls/kids-sorteio.test.ts`), em
`tests/unit/kids-sorteio.test.ts` e no segundo caso de `tests/e2e/amigos-kids.spec.ts`.
**Confira:** todos passam.

## Administração e Fale conosco (spec 0003, fatias 1 e 1b)

Localmente, `admin@example.com` é o dono (o seed marca `dono`). Para a Equipe, use também
`bruno@example.com` e `carla@example.com`. Os casos automáticos estão em
`tests/e2e/administracao.spec.ts`, `tests/rls/administracao.test.ts` e
`tests/unit/administracao.test.ts`.

### 0003 CT-210 · Só administrador entra
1. Sem login, abra `/administracao`. **Confira:** vai para `/entrar`.
2. Como Bruno, abra `/administracao`, `/administracao/usuarios`, `/administracao/equipe` e
   `/administracao/atendimentos`. **Confira:** 404 em todas.
3. Abra `/administracao/denuncias` como `admin@example.com`. **Confira:** cai em
   Atendimentos, filtro Denúncias e abertos.

### 0003 CT-211 · Lista de usuários (seção 15)
1. Como admin, abra Administração > Usuários. **Confira:** cada conta com apelido, nome,
   selo de estado (Ativa, Suspensa, Bloqueada, Banida), e-mail, celular, data do cadastro,
   último login e os grupos com o papel ("organiza" ou "participa"). Nenhum par de sorteio.
2. Busque "carla" e depois o celular dela. **Confira:** a Carla aparece nas duas buscas e a URL
   continua `/administracao/usuarios`, sem `?`.
3. Em Estado, escolha "Banida". **Confira:** só contas banidas (ou "Ninguém encontrado.").
4. Com mais de 30 contas, toque em "Carregar mais". **Confira:** a lista cresce sem repetir.
5. Toque no apelido da Carla. **Confira:** a ficha com contato, último login com hora, todos os
   grupos com papel e o histórico de medidas. Em Auditoria, **confira** "admin.usuario.listar"
   e "admin.usuario.consultar".

### 0003 CT-212 · Suspender e reativar
1. Na ficha da Carla, toque no ⋮ ("Ações para Carla"). **Confira:** Suspender, Bloquear,
   Encerrar as sessões e, por último em vermelho, Banir. Escolha Suspender, categoria Spam,
   prazo "Sem prazo", deixe o motivo em branco e confirme.
2. Como Carla, **confira** a faixa fixa "Sua conta está suspensa..." em todas as telas logadas
   e o aviso "Sua conta foi suspensa" no sino.
3. Tente salvar o nome em Minha conta, publicar no mural, curtir, mudar a lista de desejos e
   sair do grupo. **Confira:** todos recusados com a frase da suspensão; nada muda.
4. **Confira:** ela ainda vê os grupos, quem tirou, os avisos (marca como lidos) e envia um
   Fale conosco.
5. Como admin, ⋮ > Reativar. **Confira:** a faixa some e a Carla recebe "Sua conta foi reativada".

### 0003 CT-213 · Bloquear e desbloquear
1. Pelo ⋮, bloqueie a Carla. **Confira:** a Carla cai em `/conta-bloqueada` em qualquer
   página (e `/conta-suspensa` também leva para lá), com a explicação, o botão Fale conosco e
   Sair, e mais nada.
2. Como Ana, **confira** que o grupo sorteado segue igual.
3. ⋮ > Desbloquear. **Confira:** a Carla volta a usar tudo e vê "Sua conta foi desbloqueada".

### 0003 CT-214 · Banir (sem volta)
1. Use uma conta de teste com e-mail, celular e um grupo sem sorteio. ⋮ > Banir. **Confira:** o
   diálogo diz que não tem volta e só confirma com BANIR digitado em maiúsculas.
2. **Confira:** a ficha fica "Banida", sem o ⋮ de ações; a pessoa sai dos grupos e some das
   listas do grupo; o login de novo é recusado.
3. Na entrada pelo celular de um convite com esse número na lista, **confira:** "Esse número
   não está na lista deste grupo."
4. Depois que a conta sair do Auth (tarefa diária, 30 dias; no local, apague o usuário),
   crie conta nova com o mesmo e-mail. **Confira:** ao concluir o cadastro, cai em
   `/entrar/nao-deu-certo`.
5. No banco local, **confira** que as linhas de `identidades_banidas` dessa conta vencem 24
   meses depois do banimento (`expira_em` igual a `criado_em` mais 24 meses). Mude o
   `criado_em` de uma delas para 25 meses atrás e tente de novo o passo 3 ou 4. **Confira:**
   a identidade vencida não bloqueia mais.

### 0003 CT-215 · Encerrar sessões
1. Com a Carla logada em duas janelas, escolha "Encerrar as sessões" no ⋮ da ficha.
2. Na janela da Carla, navegue. **Confira:** vai para `/entrar`, sem erro.

### 0003 CT-220 · Equipe
1. Como `admin@example.com`, abra Equipe e dê o papel ao Bruno com motivo. **Confira:** o
   Bruno vê o Painel; Bruno não vê Equipe (404).
2. Como Bruno, tente aplicar medida no admin. **Confira:** recusa.
3. Como dono, no ⋮ da linha do Bruno, escolha "Tirar o papel" e confirme com motivo. **Confira:** a próxima página do Bruno em
   `/administracao` dá 404.
4. Dê o papel a 3 pessoas e tente a quarta. **Confira:** "A equipe já tem 3 pessoas".

### 0003 CT-221 · Nada de par nem de autor na rede
1. Com as ferramentas do navegador abertas na aba Rede, percorra Painel, Usuários, uma
   ficha, Atendimentos e Auditoria.
2. **Confira:** nenhuma resposta contém `quem_tira_id`, `quem_recebe_id`, `presenteado_id`,
   `denunciante_id` ou e-mail de terceiros (fora do e-mail que o próprio admin consultou).

### 0003 CT-230 · Fale conosco sem login
1. Numa janela anônima, abra Fale conosco pelo rodapé. **Confira:** só os assuntos Conta e
   LGPD, com campo de e-mail.
2. Escolha LGPD, "Excluir meus dados", digite um e-mail e envie. **Confira:**
   "Atendimento nº ..." com o número.
3. Envie mais 3 vezes na mesma hora. **Confira:** a quarta é recusada pelo limite.

### 0003 CT-231 · Fale conosco logada e resposta
1. Como Bruno, abra Fale conosco pelo menu (ao lado de Ajuda). **Confira:** os quatro
   assuntos e nenhum campo de e-mail.
2. Escolha "Outro" e envie um texto.
3. Como admin, abra Atendimentos, filtro Outro. Abra o atendimento, responda.
   **Confira:** o Bruno recebe o aviso e vê a resposta.
4. Abra o atendimento LGPD do CT-230. **Confira:** o prazo de 15 dias aparece em destaque
   quando faltam 3 dias ou menos; o e-mail só aparece depois de "Ver o e-mail para responder", com motivo,
   e a Auditoria registra.

### 0003 CT-232 · Botão de denunciar
1. Como Bruno, no mural, toque na bandeira ao lado de um recado. **Confira:** o nome
   acessível é "Denunciar recado" e o alvo do toque tem 44 px.
2. Escolha "Golpe ou spam" e envie. **Confira:** "Recebemos. Obrigado por avisar."
3. Repita na página do grupo, num apelido em Participantes, na capa (foto) e num desejo da
   pessoa que o Bruno tirou, em "Quem tirei".
4. Como admin, abra Atendimentos, filtro Denúncias. **Confira:** as denúncias aparecem;
   a do desejo mostra só o texto do desejo, sem dona nem quem denunciou.

### 0003 CT-270 · Lista de grupos (seção 16)
1. Como admin, abra Administração > Grupos. **Confira:** os grupos mais novos primeiro, cada
   um com nome, quem organiza (link para a ficha da pessoa), pessoas, crianças, estado,
   situação e data; nenhum campo de busca e nada na URL além de `/administracao/grupos`.
2. Toque em "Sorteado" e depois em "Suspenso". **Confira:** a lista filtra sem mudar a URL.
3. Com mais de 30 grupos, toque em "Ver mais grupos". **Confira:** os próximos aparecem
   abaixo, sem repetir.

### 0003 CT-271 · Auditoria do grupo
1. No grupo da Ana, faça: editar o grupo, gerar código novo, marcar um casal, sortear,
   publicar e curtir no mural, mandar mensagem anônima e remover alguém.
2. Como admin, abra o grupo e "Ver a auditoria". **Confira:** cada ação com quem fez e
   quando; a remoção diz quem removeu e quem saiu; **nenhum** par, texto do post, texto de
   mensagem, mensagem anônima ou desejo aparece.
3. Filtre por "Sorteio", depois por uma pessoa e por um período. **Confira:** só as ações
   certas; "Ver ações mais antigas" traz as próximas.

### 0003 CT-272 · Suspender e reativar grupo
1. Na ficha do grupo, ⋮ > Suspender, com motivo. **Confira:** todos do grupo recebem "A
   administração suspendeu..." no sino.
2. Como Bruno (membro) e Ana (quem organiza), **confira:** a faixa fixa "Este grupo está
   suspenso..." em todas as telas do grupo, o selo "Suspenso" em Meus grupos, quem tirei,
   lista, mural e chat abrem para ler, os botões de gravar somem e o convite não abre.
3. Tente uma ação de escrita por um link antigo (por exemplo, editar o grupo). **Confira:**
   cai na página do aviso, com o Fale conosco.
4. ⋮ > Reativar. **Confira:** a faixa some e todos recebem "...foi reativado".

### 0003 CT-273 · Bloquear e desbloquear grupo
1. ⋮ > Bloquear. **Confira:** todos recebem o aviso; em Meus grupos o grupo continua, com o
   selo "Bloqueado" e sem foto, e leva à página do aviso.
2. Abra qualquer página do grupo, a capa e o convite. **Confira:** nada abre; o chat não
   lista o grupo.
3. ⋮ > Desbloquear. **Confira:** tudo volta e todos recebem "...foi desbloqueado".

### 0003 CT-274 · Auditoria da administração
1. Depois do CT-272 e do CT-273, abra Auditoria. **Confira:** `admin.grupo.suspender`,
   `reativar`, `bloquear`, `desbloquear` e as consultas, com o motivo quando houve.

### 0003 CT-275 · Grupo parado também no banco
1. No ambiente local, com o grupo suspenso, rode `npm run test:rls`. **Confira:**
   `tests/rls/grupos-bloqueados.test.ts` passa (leitura sim, escrita não, auditoria só pelo
   servidor).

### 0003 CT-276 · Ver como organizador (seção 17)
1. Como admin, abra a ficha do grupo da Ana e toque em "Ver como organizador". **Confira:** a
   faixa presa no topo "Você está vendo este grupo como o organizador vê, só para leitura." com
   "Voltar para a administração"; o menu da administração some; as abas Início, Mural e Turma e a
   engrenagem de Organizar; nenhuma aba "Minha lista" ou "Quem tirei".
2. Passe por Início, Turma, Mural, Organizar, Casais, Convidar, Entrar pelo celular (se ligado)
   e Amigos Kids. **Confira:** a URL de cada uma começa com
   `/administracao/grupos/{id}/ver-como-organizador`, sem `?`; F5 em cada uma abre a mesma tela.
3. **Confira:** todo botão (sortear, lembrete, convidar, liberar, ⋮, curtir, WhatsApp, excluir)
   aparece apagado e não faz nada; não há campo de postar nem de comentar, nem bandeira de
   denunciar; o código do convite aparece como pontinhos e não há link para copiar.
4. **Confira:** o balão de mensagens do topo e a janela do chat não aparecem; na Turma não há
   o ícone de mensagem; nada mostra lista de desejos, quem tirou quem ou mensagem anônima.
5. Como Bruno (não admin), abra a mesma URL. **Confira:** "Página não encontrada".

### 0003 CT-277 · Ver como organizador na auditoria
1. Depois do CT-276, abra a auditoria do grupo e a Auditoria da administração. **Confira:**
   uma linha "viu o grupo como quem organiza vê, só para leitura" e uma
   `admin.ver_como_organizador`, sem página vista nem nomes.
2. Abra "Ver como organizador" de novo em menos de 30 minutos. **Confira:** nenhuma linha nova.
3. No banco local, confira que o admin não ganhou curtida, post nem comentário no grupo.

## Entrar pelo celular (spec 0004)

Números de celular fictícios no formato `DD9XXXXXXXX` (escolha os 8 últimos dígitos à
vontade, com um DDD da lista da Anatel). A Ana organiza um grupo aberto.

### 0004 CT-222 · Ligar a opção e cadastrar os números
1. Como Ana, abra Organizar, "Entrar pelo celular". **Confira:** o interruptor desligado,
   "Nenhum número ainda" e a frase "Só você, que organiza, vê estes números".
2. Ligue o interruptor. **Confira:** a frase muda para "Ligado".
3. Cole três números de uma vez, um por linha: dois válidos e um com DDD 20, e toque em
   "Salvar". **Confira:** "Lista salva: 2 números entraram.", "Esse DDD não existe" para o
   terceiro, que fica sozinho na sua linha,
   e os dois na lista como "Ainda não entrou", no formato `(DD) 9XXXX-XXXX`.
4. Adicione de novo um dos números. **Confira:** "Esse número já está na lista."
5. No ⋮ de um número, "Remover da lista", e confirme. **Confira:** ele sai da lista.
6. Como Carla (participante), abra o endereço da página. **Confira:** página não encontrada.

### 0004 CT-222b · Números também em Convidar e na Turma
1. Com a opção ligada, como Ana, abra Convidar. **Confira:** abaixo do link e do código, a seção
   "Adicionar números", igual à de Organizar (linhas com máscara, + amarelo, Enviar arquivo e
   Salvar). Adicione um número. **Confira:** "Lista salva: 1 número entrou."
2. Abra a Turma. **Confira:** depois das pessoas, "Lista de celulares", com "Só você, que
   organiza, vê estes números.", a contagem ("N números, ninguém entrou ainda.") e o número
   novo com "Ainda não entrou". No ⋮ dele, "Remover da lista" tira o número.
3. Como Carla (participante), abra Convidar e a Turma. **Confira:** nenhum número e nenhuma
   das duas seções (CT-SEC-209).
4. Como Ana, desligue a opção. **Confira:** Convidar e Turma sem as duas seções; a lista
   continua guardada em Organizar.

### 0004 CT-223 · Onde a entrada pelo celular aparece
1. Sem login, abra o convite de um grupo com a opção desligada. **Confira:** só "Entrar com
   email"; `/convite/{codigo}/celular` dá página não encontrada.
2. Abra a página inicial e `/entrar`. **Confira:** nenhuma das duas oferece o celular.
3. Abra o convite do grupo da Ana (opção ligada), sem login. **Confira:** no computador,
   "Entrar com email" (dourado, envelope) à esquerda e "Entrar com número de telefone" (verde,
   texto e celular brancos) à direita, na mesma linha e com a mesma altura; no celular
   estreito, um embaixo do outro, cada um de largura total. Logada, a opção some e o botão
   volta a ser "Entrar no grupo".

### 0004 CT-224 · Primeiro acesso
1. Numa janela anônima no celular, abra o convite e toque em "Entrar com número de telefone".
   **Confira:** o teclado numérico e a máscara enquanto digita; 0 no começo não entra.
2. Digite um número da lista. **Confira:** "Falta pouco", com o número e "Trocar".
3. Tente o PIN 123456 e envie sem aceitar os Termos. **Confira:** "Esse PIN é fácil de
   adivinhar" e o pedido do aceite; o nome digitado continua no campo.
4. Preencha "Bia", um PIN bom, a repetição e aceite. **Confira:** você cai no grupo.
5. Como Ana, abra a lista. **Confira:** "Entrou como Bia" no número.

### 0004 CT-225 · Mesma resposta para fora da lista e número usado
1. Sem login, digite um número fora da lista. Depois, um número que já entrou com outra
   conta. **Confira:** os dois recebem "Esse número não está na lista deste grupo. Fale com
   quem organiza."
2. Digite um número com 8 depois do DDD. **Confira:** "Celular começa com 9 depois do DDD."

### 0004 CT-226 · Segundo acesso em outro navegador
1. Em outro navegador, convite, "Entrar com número de telefone", o número da Bia. **Confira:** "Digite
   o seu PIN" e "Esqueci meu PIN", que mostra "Peça para quem organiza o grupo zerar o seu PIN."
2. PIN errado. **Confira:** "Não deu para entrar com esse celular e PIN."
3. PIN certo. **Confira:** o grupo da Bia; Minha conta diz "Você entra pelo celular" com o
   número e não mostra e-mail.

### 0004 CT-227 · O que a conta de convidado não faz
1. Como Bia, abra o Menu. **Confira:** sem "Criar grupo". `/criar-grupo` explica que é
   preciso completar a conta com o Google.
2. Na página do grupo, **confira:** sem a engrenagem Organizar; `/grupos/{id}/organizacao`
   dá página não encontrada.
3. Em Minha conta, **confira:** o nome sem campo para editar, com a explicação.
4. Como Ana, em Turma, abra o ⋮ da Bia. **Confira:** sem "Passar a organização".

### 0004 CT-228 · Completar a conta com Google (só no preview, com o Google de verdade)
1. Como Bia (conta de convidado), em Minha conta, **confira:** "Completar a conta" com o
   botão "Completar a conta com Google".
2. Toque nele e escolha um Google que ainda não entrou no Amigos de Sorte. **Confira:** a
   volta para Minha conta com "Você entra com {e-mail do Google}", o perfil com campos para
   editar e "Criar grupo" no Menu.
3. **Confira:** os mesmos grupos, a mesma lista de desejos, o mesmo sorteio e as mesmas
   mensagens de antes; como Ana, a lista de celulares ainda mostra "Entrou como Bia".
4. Saia e entre de novo pelo Google. **Confira:** a mesma conta. Pelo convite, "Entrar com o
   celular" com o número da Bia agora pede para entrar com o Google.
5. Repita o passo 2 com um Google que já tem conta no site. **Confira:** "Não deu para
   completar a conta", e a Bia continua entrando com número e PIN.

### 0004 CT-229 · Celular obrigatório na conta completa
1. Entre com uma conta do Google que ainda não tem celular. **Confira:** "Qual é o seu
   celular?"; Meus grupos e Minha conta voltam para essa tela; Termos, Política, Sair e
   Excluir a conta funcionam.
2. Digite um número sem o 9 depois do DDD. **Confira:** "Celular começa com 9 depois do DDD."
3. Digite o número da Ana. **Confira:** "Esse número já é de outra conta do Amigos de Sorte.
   Confira o número ou use outro."
4. Digite um número livre. **Confira:** Meus grupos abre; em Minha conta, "Celular" com o
   número e "Trocar o celular".

### 0004 CT-230 · Juntar com a conta de convidado
1. A Bia entrou pelo celular num grupo da Ana. Em outro navegador, entre com o Google da Bia
   (sem celular) e digite o número dela. **Confira:** "Este número ainda é seu?".
2. "Não, usar outro número". **Confira:** o campo do número vazio de novo; a conta de
   convidado continua entrando com o PIN.
3. Repita o passo 1, digite o PIN da conta do celular e toque em "Sim, juntar as contas".
   **Confira:** Meus grupos com o grupo da Ana; "Quem tirei", a lista e as mensagens da Bia estão
   lá; entrar pelo celular com o número e o PIN não abre mais a conta de convidado.

### 0004 CT-231 · As duas contas no mesmo grupo
1. A conta com Google e a de convidado da mesma pessoa estão no mesmo grupo. Junte as contas
   com o PIN certo. **Confira:** "Você está duas vezes no grupo {nome}. Peça para quem
   organiza liberar o seu número nesse grupo e tente de novo." e nada mudou.
2. Como Ana, libere o número nesse grupo e repita. **Confira:** as contas se juntam.

### 0004 CT-SEC-210 · Juntar sem o PIN certo
1. Em "Este número ainda é seu?", digite um PIN errado. **Confira:** "Não deu para juntar com
   esse celular e PIN." e nada mudou; com 5 erros, o número fica bloqueado por 15 minutos.

### 0004 CT-SEC-212 · O par depois de juntar
1. Junte as contas de alguém que já foi sorteado. **Confira:** "Quem tirei" mostra o mesmo par
   para a pessoa; a Ana, o administrador e os outros continuam sem ver quem tirou quem.

### 0004 CT-232 · Liberar o número de novo
1. Como Ana, na lista, ⋮ do número da Bia, "Liberar o número de novo". **Confira:** o
   diálogo diz que a Bia sai do grupo e que o sorteio, se feito, precisa ser refeito.
2. Confirme. **Confira:** "Ainda não entrou" no número e a Bia fora de Turma. Com o grupo
   sorteado, o sorteio é desfeito e a turma é avisada.

### 0004 CT-233 · Zerar o PIN
1. Como Ana, ⋮ de um número que já entrou, "Zerar o PIN", e confirme.
2. Em outro navegador, entre com esse número. **Confira:** "Crie um PIN novo", sem o campo
   do nome; depois do PIN novo, a mesma conta, nos mesmos grupos.

### 0004 CT-234 · Todo mundo da lista entrou
1. Como Ana, num grupo aberto com a opção ligada, deixe na lista só números que ainda não
   entraram e garanta 3 pessoas no sorteio contando quem vai entrar.
2. Entre com cada número. **Confira:** enquanto falta alguém, nenhum aviso; quando o último
   entra, a Ana recebe um aviso só: "Todo mundo da sua lista de celulares já entrou em
   {grupo}. Está na hora de fazer o sorteio.", com notificação no navegador se ligada.
3. Tire da lista o último número que faltava (Remover da lista). **Confira:** o aviso sai do
   mesmo jeito, uma vez só.

### 0004 CT-SEC-208 · Tentativas de PIN
1. Erre o PIN 5 vezes seguidas. **Confira:** a mesma frase a cada vez; na sexta, nem o PIN
   certo entra por 15 minutos.
2. De um mesmo IP, passe de 30 tentativas em uma hora (número e PIN somados). **Confira:**
   "Muitas tentativas. Espere alguns minutos e tente de novo."

## Perfil na turma e avatar (spec 0005)

A Ana organiza um grupo com a Carla e o Bruno. Use nomes completos com dois nomes ou mais.

### 0005 CT-INT-019 · Iniciais no lugar da foto
1. Como Ana, abra Turma. **Confira:** cada pessoa com as iniciais do primeiro e do segundo
   nome ("Maria da Silva" aparece como MS), sempre com a mesma cor de fundo ao recarregar.
2. Em Minha conta, troque o nome para um nome só, sem sobrenome. **Confira:** uma letra só no
   menu da conta, ao lado do apelido. Volte o nome.
3. Abra o mural e, na janela do chat, a lista e a Nova mensagem. **Confira:** as iniciais de quem
   escreveu e das pessoas; as conversas anônimas continuam com o "?" ou a letra no selo verde,
   nunca com as iniciais coloridas de alguém.

### 0005 CT-235 · Perfil de outra pessoa
1. Como Bruno, em Turma, toque no nome da Carla. **Confira:** o perfil com o avatar grande, o
   apelido, o nome completo, "Lista pronta, com N desejos" (ou "Ainda sem lista"), "Mandar
   mensagem" e "Denunciar o apelido Carla"; nenhum desejo aparece.
2. Toque em "Turma", no topo. **Confira:** a volta para a lista.

### 0005 CT-236 · Quem tirou vê a lista no perfil
1. Depois do sorteio, como a pessoa que tirou a Carla, abra o perfil dela antes de ver quem
   tirou. **Confira:** igual ao do passo 1 do CT-235, sem a lista.
2. Revele quem tirou e toque no nome da Carla. **Confira:** o perfil dela com "A lista de Carla",
   os desejos com os links das lojas e o botão de denunciar cada desejo.

### 0005 CT-237 · O próprio perfil
1. Como Carla, abra o próprio perfil em Turma. **Confira:** "(você)", "A sua lista" com os
   desejos e "Editar a minha lista"; sem "Mandar mensagem" nem denúncia.

### 0005 CT-SEC-213 · Perfil fora do grupo
1. Copie o endereço do perfil da Carla. Como Eva, que não é do grupo, abra o endereço.
   **Confira:** página não encontrada, sem o nome da Carla.
2. Como Ana, troque no endereço o id da Carla pelo id de alguém de outro grupo, e depois por
   um id inventado. **Confira:** página não encontrada nos dois casos.
3. Remova o Bruno do grupo e abra o perfil dele. **Confira:** página não encontrada.

### 0005 CT-SEC-214 · O perfil não dá pista do sorteio
1. Antes do sorteio, como Bruno, abra o perfil da Carla e salve o HTML da página (Ctrl+S).
2. Sorteie e, como Bruno (que não tirou a Carla), salve de novo. **Confira:** o miolo da
   página é igual nos dois arquivos; nada diz se a Carla tirou alguém nem quem a tirou.

### 0005 CT-239 · Escolher o avatar
1. Como Ana, abra Minha conta, seção "Avatar", e toque no "Gorro de Natal". **Confira:**
   "Avatar salvo." e o gorro no menu da conta.
2. Abra Turma, o próprio perfil e uma conversa com nome com a Carla. **Confira:** o gorro nos
   três lugares; no próprio perfil, "Trocar o avatar" leva de volta à grade.
3. Como Carla, abra a conversa anônima com quem ela tirou. **Confira:** o selo anônimo, sem o
   desenho de ninguém.
4. Como Ana, toque em "Usar as iniciais". **Confira:** as iniciais de volta em todo lugar.

### 0005 CT-240 · Conta de convidado escolhe o avatar
1. Entre com uma conta de convidado (pelo celular) e escolha a "Fatia de pizza" em Minha
   conta. **Confira:** "Avatar salvo." e o nome continua o mesmo, sem campo para trocar.

### 0005 CT-238 · Perfil da criança
1. Com o Amigos Kids ligado, como Bruno, cadastre `Lia`, 4 anos, e na ficha dela toque no
   "Foguete", em "Avatar de Lia". **Confira:** "Avatar salvo." e o foguete na lista de crianças.
2. Como Carla, que não é responsável, toque no nome da Lia na lista. **Confira:** o foguete, "Lia",
   "4 anos" e "Filho(a) de Bruno"; sem "Ficha", sem a grade de avatares e sem "Editar dados".

### 0005 CT-SEC-215 · Avatar fora da lista
1. Pelas ferramentas do navegador, mande a ação com `avatar` igual a um endereço de imagem ou
   a uma palavra que não está na lista. **Confira:** "Escolha um dos desenhos da lista ou as
   suas iniciais." e nada muda.
2. Pela API do Supabase, com a chave pública e a sessão da Ana, grave `avatar` com um valor
   fora da lista. **Confira:** recusado pelo banco.

### 0005 CT-MIG-014 · A migração com o código anterior
1. Em homologação, aplique `20261218000050_perfil_e_avatar` com a versão anterior do site no
   ar. **Confira:** entrar, Turma, mural, mensagens, Minha conta e Amigos Kids seguem iguais.

## Mural como feed e escolha dos avisos (spec 0006)

A Ana organiza um grupo com a Carla e o Bruno. Para os passos "No navegador", ligue os avisos
no aparelho em Minha conta, "Avisos no navegador".

### 0006 CT-SEC-218 · As escolhas de avisos são só suas
1. Como Carla, abra Minha conta e toque em "Escolher o que avisar". **Confira:** a tabela "O
   que avisar" com "No site" e "No navegador" em cada linha, tudo marcado menos "Curtidas nos
   meus posts: no navegador", e a frase dos avisos que sempre chegam embaixo.
2. Desmarque "Amigos Kids: no site". **Confira:** "Salvo." logo abaixo; ao recarregar, a caixa
   continua desmarcada e "Amigos Kids: no navegador" continua marcada.
3. Como Ana, ligue o Amigos Kids do grupo. **Confira:** o Bruno recebe o aviso no sino; a Carla
   não.
4. Pela API do Supabase, com a chave pública e a sessão da Ana, leia e tente gravar
   `preferencias_avisos` da Carla. **Confira:** nada volta na leitura e a gravação é recusada.
5. Desligue a internet e toque numa caixa. **Confira:** a caixa volta como estava e aparece o
   motivo.

### 0006 CT-241 · Post com formatação
1. Como Ana, abra o Mural. **Confira:** "Ninguém postou ainda. Combine o lugar e a hora por
   aqui." num grupo sem posts.
2. Escreva `Troca no sábado`, selecione "sábado" e toque em **B**; depois escreva ` _às 20h_`,
   pule uma linha, escreva `Tragam <b>doce</b>` e escolha a árvore de Natal no botão de emoji.
   **Confira:** o contador "N de 1.000 caracteres".
3. Toque em "Publicar". **Confira:** "sábado" em negrito, "às 20h" em itálico, a quebra de
   linha, a árvore, e `<b>doce</b>` aparecendo como texto, sem negrito. O campo volta vazio.
4. No computador, abra a grade de emojis e ande pelas setas; Escape fecha e volta ao botão.

### 0006 CT-243 · Post novo avisa os outros
1. Depois do CT-241, como Carla e como Bruno, abra o sino. **Confira:** "Ana postou no mural
   de {grupo}.", que leva ao mural. Como Ana, nenhum aviso do próprio post.
2. Com os avisos no navegador ligados, confira a notificação: "Novidade no mural de {grupo}.",
   sem nome e sem o texto do post.

### 0006 CT-248 · O que avisar com posts novos
1. Como Bruno, em "O que avisar", desmarque "Posts novos no mural: no site". Como Carla,
   publique um post. **Confira:** o Bruno não recebe aviso no sino; a Ana recebe.
2. Como Bruno, marque de novo "no site" e desmarque "no navegador". Como Carla, publique
   outro. **Confira:** o aviso aparece no sino do Bruno e nenhuma notificação chega no
   aparelho dele.

### 0006 CT-246 · Fixar no topo
1. Como Ana (organiza), no ⋮ de um post da Carla, toque em "Fixar no topo" e confirme.
   **Confira:** o post acima do feed com "Fixado por quem organiza", sem repetir na lista; a
   Carla e o Bruno recebem "Quem organiza {grupo} fixou um post no topo do mural.".
2. Fixe outro post. **Confira:** o novo fica no topo e o anterior volta para a lista.
3. No ⋮ do fixado, toque em "Desafixar". **Confira:** nenhum post no topo.

### 0006 CT-247 · Participante não fixa
1. Como Carla, abra o ⋮ de um post dela. **Confira:** só "Apagar post", sem "Fixar no topo".
   Num post do Bruno, a Carla não tem o ⋮.
2. Pelas ferramentas do navegador, chame a ação de fixar com a sessão da Carla. **Confira:**
   recusada (página não encontrada) e nada muda.

### 0006 CT-250 · Ver posts anteriores
1. Num grupo com 45 posts, abra o Mural. **Confira:** 20 posts e "Ver posts anteriores".
2. Toque duas vezes. **Confira:** 40 e depois 45 posts, nenhum repetido, e o botão some.

### 0006 CT-242 · Marcar com @
1. Como Ana, no campo do mural, digite `Oi @br`. **Confira:** a lista abre com o Bruno; a
   própria Ana não aparece. Toque Enter. **Confira:** o campo fica `Oi @Bruno `.
2. Digite `e @` e depois Escape. **Confira:** a lista fecha sem escolher ninguém. Apague o `@`,
   termine o texto e publique. **Confira:** "@Bruno" em destaque, que leva ao perfil dele.
3. Como Bruno, abra o sino. **Confira:** "Ana marcou você no mural de {grupo}." e nenhum aviso
   de post novo por esse post. A Carla recebe o de post novo.
4. Como Carla, comente nesse post `Valeu @an` e escolha a Ana com Tab. **Confira:** a Ana
   recebe a marcação, e não o aviso de comentário.
5. Com o leitor de tela, ande pela lista com as setas. **Confira:** ele lê o nome da pessoa
   em destaque e quantas pessoas estão na lista.

### 0006 CT-SEC-216 · @ de quem não é do grupo
1. Como Carla, publique `Forjado @[{id de alguém de fora do grupo}]`, e pelas ferramentas do
   navegador troque o campo escondido `marcacoes` pelo id de fora com o apelido "Bruno".
   **Confira:** o post mostra o id como texto, sem destaque, e ninguém recebe aviso.
2. Num post antigo que marcou alguém que depois saiu do grupo. **Confira:** "@Usuário
   desconhecido", sem link.

### 0006 CT-244 · Curtir
1. Como Carla, toque no coração de um post do Bruno. **Confira:** o coração cheio e "1
   curtida". Toque de novo: o coração vazio e "Curtir". Toque mais uma vez: "1 curtida".
   **Confira:** o Bruno tem um aviso só, "Carla curtiu o seu post no mural de {grupo}.".
2. Como Ana, curta o mesmo post e toque em "2 curtidas". **Confira:** a lista com a Ana e a
   Carla. Curtir o próprio post não avisa ninguém.
3. Com o leitor de tela, confira que o coração diz "Curtir o post de Bruno" e se está marcado.

### 0006 CT-245 · Comentar
1. Como Carla, num post do Bruno, escreva `Eu **levo** o refri` em "Escreva um comentário" e
   toque em "Comentar". **Confira:** o comentário embaixo do post na forma "**Carla** comentou:
   Eu levo o refri", com o apelido e "levo" em negrito, e o campo vazio. O Bruno recebe "Carla comentou o seu post no mural de {grupo}.".
2. Com mais de 2 comentários no post, recarregue. **Confira:** só os 2 mais recentes e "Ver os
   N comentários"; ao tocar, todos aparecem, do mais antigo para o mais novo.

### 0006 CT-249 · Apagar comentário e post
1. Como Ana (organiza), toque na lixeira do comentário da Carla e confirme "Apagar
   comentário". **Confira:** ele some.
2. Como Carla, num comentário da Ana. **Confira:** só a bandeirinha de denunciar, sem lixeira.
3. Como Bruno, apague o próprio post no ⋮. **Confira:** o post some, e com ele os comentários
   e as curtidas.

### 0006 CT-SEC-217 · Comentários e curtidas só no grupo
1. Rode `npm run test:rls -- mural-e-avisos`. **Confira:** quem é de fora e anon não leem
   comentários nem curtidas; ninguém lê marcações pela API, nem quem foi marcado; ninguém comenta, curte ou edita pela API; apagar comentário alheio
   não pega e quem organiza apaga.

### 0006 CT-SEC-219 · Limites do mural
1. Como Carla, faça mais de 60 comentários numa hora no mesmo grupo (ou preencha os limites no
   banco local). **Confira:** "Muitas tentativas. Espere alguns minutos e tente de novo." e
   nada gravado. O mesmo para curtidas, acima de 300 por hora; o coração volta como estava.

### 0006 RN-259 · Grupo encerrado
1. Encerre o grupo e abra o Mural. **Confira:** "O mural fica só para leitura.", sem campo de
   escrever, sem ⋮, e os posts continuam aparecendo.

### 0006 CT-INT-020 · O analisador do texto
1. Rode `npm test -- texto-do-mural`. **Confira:** os casos de `**a**`, `_a_`, marcas sem par,
   marcas aninhadas, `@[id]` válido, inválido e de quem saiu, HTML e `javascript:` passam.

### 0006 CT-MIG-015 · A migração com o código anterior
1. Em homologação, aplique `20261218000060_preferencias_avisos`,
   `20261218000070_mural_feed`, `20261218000080_curtidas_e_comentarios` e
   `20261218000090_mencoes` com a versão anterior do site no ar. **Confira:** o mural antigo
   lista, grava e apaga recados; os avisos e as mensagens seguem iguais.

## Remover alguém do grupo (spec 0001, RN-17a)

### 0001 RN-17a · O que fica de quem foi removido
1. Num grupo aberto com Ana (organiza), Carla e Bruno: como Bruno, publique um post no mural,
   curta e comente um post da Carla, e mande uma mensagem com nome para a Carla. Como Carla,
   publique um post que marca `@Bruno`.
2. Como Ana, em Turma, abra o ⋮ do Bruno e toque em "Remover do grupo". **Confira:** a
   confirmação diz "A conta de Bruno no site continua; neste grupo, a pessoa some do chat, e o
   que ela postou, comentou e curtiu no mural fica como Usuário desconhecido." Confirme.
3. Como Carla, abra o Mural. **Confira:** o post do Bruno aparece com "Usuário desconhecido",
   avatar neutro com "?" e sem link; o comentário diz "Usuário desconhecido comentou:"; a
   marcação no post dela virou "@Usuário desconhecido"; em "1 curtida", a lista mostra
   "Usuário desconhecido". O nome do Bruno não aparece em lugar nenhum da página (nem no código
   da página, pelo "Exibir código-fonte").
4. Ainda como Carla, abra Avisos. **Confira:** "Usuário desconhecido curtiu o seu post...",
   "Usuário desconhecido comentou o seu post..." e "Usuário desconhecido te mandou mensagem
   em...", que leva à lista do chat.
5. Abra o chat. **Confira:** a conversa com o Bruno sumiu da lista; em "Nova mensagem", o grupo
   não lista o Bruno. Como Bruno, **confira:** a conversa com a Carla também sumiu, o grupo saiu
   de Meus grupos, e a conta, o perfil e os outros grupos dele continuam iguais.
6. Como Ana, em Turma, toque em "Liberar" no Bruno, e faça o Bruno entrar de novo pelo convite.
   **Confira:** o post antigo dele continua como "Usuário desconhecido", a marcação no post da
   Carla volta a mostrar "@Bruno", e a conversa com nome entre os dois começa vazia.
7. Com uma criança cadastrada pelo Bruno e pela Carla (os dois responsáveis aceitos), remova o
   Bruno. **Confira:** a criança continua no Amigos Kids, com a Carla. Com uma criança só do
   Bruno, a confirmação avisa que ela sai junto, e ela sai.

## Acessibilidade e desempenho (a cada release)

1. Navegue o CT-002 e o CT-044 só pelo teclado. **Confira:** todo controle é alcançável e
   o foco é visível.
2. Rode o Lighthouse no celular na página inicial e no convite. **Confira:** LCP abaixo de
   2,5 s e CLS abaixo de 0,1; acessibilidade sem erro.

---

## Defeitos encontrados

Nenhum registrado nesta versão. Formato: `DEF-001 · caso · o que aconteceu · captura`.

### CT-251 · Emoji no chat
1. Como Carla, abra uma conversa com nome e escreva "Vai ter chocolate? ". Toque no botão de
   emoji à esquerda do campo. **Confira:** a grade abre acima do campo, com desenhos coloridos
   (nenhum quadradinho vazio).
2. Toque no presente. **Confira:** o 🎁 entra no fim do texto e o cursor continua no campo.
3. Aperte Esc (ou toque fora). **Confira:** a grade fecha. Envie. **Confira:** o balão mostra
   o texto com o 🎁, e no celular de quem recebe também.

### CT-252 · Um celular por linha
1. Como organizadora, em Celulares do grupo, digite um número no campo "Celular 1". **Confira:**
   a máscara `(00) 00000-0000` aparece enquanto digita.
2. Toque no + amarelo logo depois do campo. **Confira:** uma linha nova abaixo, com o cursor
   nela, e a linha de cima com um X no lugar do +. Digite outro e
   aperte Enter. **Confira:** mais uma linha. Só a última tem o +; as outras têm o X para tirar.
3. Na última linha, digite um número com DDD 20 e toque em "Salvar". **Confira:** os
   dois bons entram na lista e só o de DDD 20 volta, sozinho na primeira linha, com o motivo.
4. Copie três números separados por quebra de linha e cole na linha vazia. **Confira:** cada
   número vai para a sua linha.

### CT-253 · Enviar arquivo de telefones
1. Num bloco de notas, escreva um arquivo `lista.txt` com: um número só com dígitos; na mesma
   linha, depois de `;`, outro com `+55` na frente; na linha de baixo, um com máscara
   `(DD) 9XXXX-XXXX`, uma vírgula e `12345`.
2. Como organizadora, em Celulares do grupo, toque em "Enviar arquivo" e escolha o arquivo.
   **Confira:** "4 números lidos do arquivo. 1 precisa de correção"; os três bons aparecem cada
   um na sua linha, com máscara e sem o 55; o `12345` aparece marcado, com o motivo.
3. Corrija o `12345` na própria linha. **Confira:** o motivo some. Toque em "Salvar".
   **Confira:** "Lista salva: 4 números entraram."
4. Envie um arquivo com uma palavra no meio (ex.: "Tia" antes de um número na linha 2).
   **Confira:** o arquivo é recusado com "Confira a linha 2." e nenhuma linha muda.

### CT-254 · Convite sem tocar em "Entrar com email"
1. Numa janela anônima, abra o link de um convite. Não toque em "Entrar com email": digite
   `/entrar` na barra de endereço e entre com uma conta Google nova.
2. Conclua o cadastro. **Confira:** o botão diz "Concluir e entrar no grupo".
3. Informe o celular. **Confira:** a pessoa cai dentro do grupo, e o grupo aparece em Meus grupos.

