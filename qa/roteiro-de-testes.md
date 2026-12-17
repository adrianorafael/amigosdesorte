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
5. **Confira:** a página do grupo abre; a capa mostra a foto; o bloco "Chame a turma"
   mostra o código em 8 portinhas no formato `XXXX-XXXX`.
6. Toque em "Copiar link". **Confira:** aparece "Link copiado.".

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
1. Na janela anônima do CT-006, toque em "Entrar no grupo".
2. **Confira:** vai para `/entrar`, com os botões Google, Facebook e Microsoft.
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
1. Como Ana, no bloco "Chame a turma", toque em "Gerar código novo" e confirme.
2. Abra o código antigo numa janela anônima. **Confira:** página "Essa porta não abre", com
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
1. Como Carla, em "Neste grupo", abra "Mural do grupo" e publique `Troca no sábado?`.
   **Confira:** aparece com "Carla". Como Bruno, a página do grupo mostra "1 recado novo"
   até ele abrir o mural.
2. Como Ana (organizadora), apague o recado. **Confira:** some para todos.

### CT-010 · Sair, remover, transferir
1. Como Nina, toque em "Sair do grupo" e confirme. **Confira:** volta para Meus grupos.
2. Como Ana, abra Participantes, remova Carla e confirme. **Confira:** Carla some da lista e
   aparece em "Bloqueados". Como Carla, abra o convite: **confira** que ela não consegue entrar.
3. Como Ana, libere Carla. Como Carla, entre de novo pelo convite.
4. Como Ana, transfira a organização para Bruno. **Confira:** Bruno passa a ver os botões
   de organizar e recebe o aviso "Agora você organiza".
5. Transfira de volta para Ana (como Bruno).

### CT-012 · Excluir grupo
1. Como Ana, crie um grupo `Descartável`, abra "Organizar o grupo" e toque em "Excluir o grupo".
2. Digite um nome diferente. **Confira:** o botão fica desabilitado.
3. Digite `Descartável` e confirme. **Confira:** volta para Meus grupos sem o grupo.

## Sorteio e porta

Antes: grupo do CT-002 com Ana, Bruno, Carla e Davi (aumente o limite se precisar).

### CT-040 · Casal e sorteio
1. Como Ana, abra "Organizar o grupo", depois "Casais que não se tiram", e marque Bruno e
   Carla.
2. Volte a "Organizar o grupo", toque em "Fazer o sorteio agora" e confirme.
3. **Confira:** aparece "Sorteio número 1 feito" e o botão de avisar no WhatsApp.
4. Entre como cada um dos quatro e abra a própria porta.
5. **Confira:** ninguém tirou a si mesmo; Bruno não tirou Carla e Carla não tirou Bruno;
   os quatro nomes tirados são diferentes.

### CT-043 · A porta guarda o segredo
1. Como Davi, abra "Minha porta" e, antes de tocar, veja o código-fonte.
2. **Confira:** o nome tirado não está no HTML.
3. Toque na porta. **Confira:** ela abre e mostra apelido, nome completo e a lista de desejos.
4. Com o sistema em "reduzir movimento", repita. **Confira:** a porta abre sem animação.

### CT-042 · Convite fecha depois do sorteio
1. Abra o convite do grupo numa janela anônima.
2. **Confira:** a página diz que o sorteio já foi feito e não há botão de entrar.

### CT-041 · Sorteio impossível
1. Crie um grupo com Ana, Bruno e Carla, com Ana fora do sorteio, e marque Bruno e Carla
   como casal.
2. Toque em sortear. **Confira:** aparece a explicação de que não há sorteio possível com
   essas regras, e nada é gravado (a página continua com "Fazer o sorteio agora").

### CT-044 · Mensagens anônimas
1. Como Davi, abra "Mensagens", "Para quem eu tirei", e envie `Qual o seu tamanho?`.
2. Entre como a pessoa que Davi tirou e abra "De quem me tirou".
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
2. **Confira:** nenhuma tela mostra quem tirou quem, só quem já abriu a porta.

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
2. Como `bruno@example.com`, abra `/administracao/denuncias`. **Confira:** 404.
3. Como `admin@example.com`, abra a mesma página. **Confira:** a denúncia aparece com nome,
   descrição, capa e número de pessoas, e nenhum participante, par ou conversa.
4. Toque em "Remover capa" e confirme. **Confira:** o grupo volta para a arte padrão.

### CT-071 · Buscadores
1. Abra `/robots.txt` e `/sitemap.xml`. **Confira:** o sitemap só lista início, como
   funciona, ajuda, amigo oculto, termos e privacidade.
2. Abra um convite e veja os cabeçalhos da resposta. **Confira:** `X-Robots-Tag: noindex`.

### CT-073 · Menu da conta e navegação
1. No celular, toque em "Menu". **Confira:** aparecem "Você entrou como {apelido}", Meus
   grupos, Minha conta, Ajuda e Sair da conta. Como `admin@example.com`, aparece também
   "Denúncias"; como Bruno, não aparece.
2. Pelo teclado, abra o menu com Enter e feche com Escape. **Confira:** o foco volta ao
   botão do menu. Toque fora do menu aberto: ele fecha.
3. Escolha Minha conta. **Confira:** a página abre e o menu já está fechado.
4. Em Avisos, Minha conta e Denúncias, **confira** o link "Voltar para Meus grupos".
5. Como Bruno, abra `/grupos/{id}/organizacao` de um grupo que Ana organiza. **Confira:** 404.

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
3. Como `admin@example.com`, abra `/administracao/denuncias`. **Confira:** só a denúncia do
   passo 1 aparece.

### CT-077 · Cookies de sessão protegidos
1. Na URL de preview (https), entre como Ana.
2. Nas ferramentas do navegador, abra os cookies do site. **Confira:** os cookies que
   começam com `sb-` têm `HttpOnly` e `Secure` marcados.
3. No console, rode `document.cookie`. **Confira:** nenhum cookie `sb-` aparece.

### CT-078 · Admin rebaixado perde o acesso na hora
1. Entre como `admin@example.com` e abra `/administracao/denuncias`. **Confira:** a lista
   abre.
2. Sem sair, peça a quem executa o banco para tirar o `papel` do `app_metadata` desse
   usuário no Supabase Auth.
3. Recarregue a página. **Confira:** 404 na hora, sem esperar o login vencer; o menu da
   conta pode ainda mostrar "Denúncias" até o login renovar, mas o link dá 404.

### CT-079 · Par do ano passado sem sinal em grupo pequeno
1. Num grupo encerrado com sorteio feito, como Ana toque em "Copiar grupo", deixe ligada a
   regra de não repetir o par do ano passado e salve.
2. Faça entrar no grupo novo só mais duas pessoas do grupo antigo (3 no total).
3. Como Ana, em "Organizar o grupo", faça o sorteio. **Confira:** aparece só "Sorteio
   número 1 feito. Avise a turma para abrir a porta.", sem nenhuma frase dizendo que não deu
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
1. Como Carla, abra o menu, "Mensagens". **Confira:** a frase "As conversas anônimas com o
   seu amigo secreto abrem depois do sorteio." e a lista com Ana e Bruno, sem a Carla.
2. Toque em Bruno e envie `Vai ter chocolate na troca?`, e depois `Outra pergunta`.
3. Como Bruno, abra o sino. **Confira:** um aviso só, "Carla te mandou mensagem em <grupo>.";
   no menu, "Mensagens" com o número 2.
4. Toque no aviso. **Confira:** as duas mensagens com "Carla" embaixo de cada uma; voltando
   a "Mensagens", a linha da Carla não tem mais mensagens novas.
5. Como Ana, abra a conversa com Bruno. **Confira:** a conversa da Carla com o Bruno não
   aparece.

### CT-083 · Bloquear e desbloquear
1. Como Bruno, na conversa com a Carla, toque em "Bloquear Carla" e confirme. **Confira:**
   "Você bloqueou Carla neste grupo." e o campo de escrever some.
2. Como Carla, envie outra mensagem ao Bruno. **Confira:** "Não deu para enviar.", sem
   nenhuma palavra sobre bloqueio, e a mensagem não aparece para o Bruno.
3. Como Bruno, toque em "Desbloquear Carla". Como Carla, envie de novo. **Confira:** chega.

### CT-084 · Denunciar mensagem com nome
1. Como Bruno, toque em "Denunciar" numa mensagem da Carla e confirme. **Confira:**
   "Denúncia recebida."
2. Como admin, abra Denúncias. **Confira:** tipo "Mensagem com nome", só com o texto e os
   dados do grupo; nem "Carla" nem "Bruno" aparecem.

### CT-085 · Conversa com quem não é do grupo
1. Como Carla, troque o final do endereço da conversa pelo id de alguém de fora do grupo, por
   um texto qualquer e pelo próprio id dela. **Confira:** 404 nos três.

### CT-082 · Quem eu tirei, depois do sorteio
1. Como Ana, faça o sorteio. Como Carla, abra "Mensagens" antes de abrir a porta.
   **Confira:** todas as linhas iguais, na mesma ordem de antes.
2. Abra a porta e volte a "Mensagens". **Confira:** só a linha de quem a Carla tirou mudou:
   leva à conversa anônima ("Anônimo: você aparece como Seu amigo secreto") e tem "Mandar
   com meu nome" ao lado.
3. Toque em "Mandar com meu nome". **Confira:** o alerta "Isso não revela que você tirou essa
   pessoa, mas o que você escrever pode."
4. Entre como a pessoa que a Carla tirou e abra "Mensagens". **Confira:** a linha da Carla é
   igual às outras, sem "Anônimo" nem link extra, e a ordem é a mesma de antes.

### CT-SEC-127 a 130 · Mensagens com nome no banco
Rodam em `npm run test:rls` (`tests/rls/mensagens-privadas.test.ts`) e no
`tests/e2e/mensagens-privadas.spec.ts` (texto cifrado no banco). **Confira:** todos passam.

## Acessibilidade e desempenho (a cada release)

1. Navegue o CT-002 e o CT-044 só pelo teclado. **Confira:** todo controle é alcançável e
   o foco é visível.
2. Rode o Lighthouse no celular na página inicial e no convite. **Confira:** LCP abaixo de
   2,5 s e CLS abaixo de 0,1; acessibilidade sem erro.

---

## Defeitos encontrados

Nenhum registrado nesta versão. Formato: `DEF-001 · caso · o que aconteceu · captura`.
