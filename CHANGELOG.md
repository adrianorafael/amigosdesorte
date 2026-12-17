# Changelog

Formato de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e versões em
[SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado

- Mensagens privadas com nome entre pessoas do mesmo grupo, antes e depois do sorteio
  (`/grupos/[id]/mensagens/com/[membroId]`). "Mensagens" virou a central do grupo: as duas
  conversas anônimas no topo e a lista da turma com as mensagens novas de cada pessoa. Para
  quem a pessoa tirou, a linha leva à conversa anônima, com "Mandar com meu nome" ao lado e
  o alerta "Isso não revela que você tirou essa pessoa, mas o que você escrever pode."
- Bloquear e desbloquear alguém nas mensagens com nome do grupo (quem foi bloqueado só vê
  "Não deu para enviar.") e denunciar uma mensagem com nome, copiando só o texto.
- Aviso "<apelido> te mandou mensagem em <grupo>.", um por pessoa até ser lido; contador de
  mensagens novas no item "Mensagens" da gaveta, que agora aparece para todo membro.
- Limite de 30 mensagens com nome por hora por pessoa; retenção de 90 dias depois do
  encerramento do grupo; mensagens com nome na exportação de dados.
- Migração `20261217000003_cria_mensagens_privadas` (tabelas `mensagens_privadas` e
  `bloqueios_mensagens`, com RLS, e tipos novos de aviso e de denúncia). Compatível com o
  código anterior; aplicar antes de publicar este código.

### Alterado

- Campos opcionais dizem "(opcional)" ao lado do título, e a dica abaixo do campo fica só
  com o exemplo ou a explicação. Vale para a lista de desejos, o grupo e a denúncia.
- Minha lista de desejos: a lista vem primeiro, com o contador ("2 de 20") e um botão
  redondo "+" ao lado do título. Cada desejo tem à direita um lápis (editar) e uma lixeira
  (excluir, com confirmação); sai o link "Mudar este desejo" e o formulário fixo no topo.
  "+" e lápis abrem a mesma folha ("Novo desejo" ou "Editar desejo"), que sobe do rodapé no
  celular e fica centralizada no computador, com os campos em uma coluna e "Salvar" e
  "Cancelar". Subir e descer na lista ficam dentro da folha de edição. Sem JavaScript, a
  folha aparece no fim da página.
- Menu no computador: a partir de 1100px de largura, o menu fica aberto como barra lateral
  fixa à esquerda, branca, e o botão de três linhas some; a página atual aparece em negrito,
  sem fundo nem contorno. Abaixo disso, continua a gaveta.
- Quem está no grupo: cada pessoa aparece com a inicial num círculo, o apelido em negrito,
  o nome completo menor e, à direita, um selo "lista pronta" (verde) ou "sem lista ainda"
  (vermelho); no celular o selo desce para baixo do nome. "(você)" e "organiza" ficam junto
  do apelido. Ao lado de cada outra pessoa, um balão leva direto à conversa com nome
  ("Mandar mensagem para ..."), enquanto o grupo não estiver encerrado. Para quem organiza, os links
  "Remover ..." e "Passar a organização" saem da lista e viram um botão de opções (⋮) por
  pessoa, com um menu pequeno (Escape fecha, setas navegam); cada item abre uma confirmação
  em janela ("Remover Caetano do grupo?", com "Remover" e "Cancelar"). As ações e a
  autorização no servidor não mudaram.
- Cabeçalho: o apelido e a seta terminam alinhados com a margem do conteúdo em qualquer
  largura, sem margem negativa; apelido longo ganha reticências em vez de ser cortado.
- Capa "presente": ganhou um laço dourado no centro, no cruzamento das fitas.
- O botão do menu mostra só o ícone de três linhas, em todas as larguras; "Menu" fica
  para leitor de tela.
- Ícone do site: caixa de presente vermelha vista de frente, com laço dourado em pé.
- Navegação refeita: botão Menu sempre à esquerda abre uma gaveta com Meus grupos, as
  funções do grupo (lista de desejos, minha porta, mensagens, chame a turma, organizar),
  outros grupos, criar grupo, Avisos e Ajuda. O apelido fica sempre à direita, sem moldura,
  e abre Minha conta, Denúncias (admin) e Sair. Mural e Quem está no grupo ficam só na
  página do grupo. Links de voltar no formato "‹ Meus grupos".

### Corrigido

- Menu da conta não fica mais por baixo das portinhas; apelido visível no celular; logo em
  320 px; contador do sino no desktop; respiro do lembrete; nomes de grupo em Meus grupos
  no celular; "1 pessoa"; alvos de toque de 44 px; faixa verde no fim das páginas.
- A gaveta passa a mostrar o grupo recém-criado ou em que a pessoa acabou de entrar.

### Corrigido

- "Abrir convite" sem código não deforma mais o botão: largura estável e o erro aparece
  embaixo do campo, também em Meus grupos.

### Segurança

- A capa do grupo só é gravada pelo servidor, depois do tratamento da imagem; a organizadora
  não escreve mais direto no Storage. Tabelas, sequências e funções novas não dão mais
  acesso padrão a `anon` e `authenticated` (migrações `20261217000001` e `20261217000002`).

## [0.2.0] - 2026-12-17

### Adicionado

- Navegação com resposta ao toque e transição entre páginas: avançar desliza da direita,
  voltar desliza da esquerda, as abas do topo esmaecem e a barra fica parada. Barra de progresso
  no topo enquanto a página chega. Tudo desligado com "reduzir movimento".
- Menu da conta no cabeçalho, com Minha conta, Sair e, para admin, Denúncias; no celular,
  também Meus grupos e Ajuda. Fecha ao navegar, com Escape e ao tocar fora.
- Páginas do grupo `mural`, `chamar-a-turma` e `organizacao`.

### Alterado

- A página do grupo mostra só "Seu próximo passo" (uma ação principal por estado e papel) e
  a lista "Neste grupo"; sorteio, edição e exclusão foram para "Organizar o grupo".
- Lista de desejos: o formulário vem primeiro, com só o título visível e os detalhes num
  bloco opcional; estado vazio com chamada para ação.
- "Voltar para Meus grupos" nas telas de primeiro nível; item atual do cabeçalho pela rota;
  sino com rótulo "Avisos" no desktop; Minha conta agrupada, com "Excluir conta" por último.

- `SAL_DO_IP` e `CHAVE_CIFRA_MENSAGENS` ficaram opcionais: sem elas, o app deriva as duas da
  `SUPABASE_SECRET_KEY` com HKDF-SHA256 (ADR 0005). `CRON_SECRET` ficou opcional: sem ela, a
  tarefa diária fica desligada e a rota responde 503.

### Segurança

- Código de convite inexistente passa a contar nos limites de códigos errados também no
  título da página do convite, na foto de capa e na denúncia de grupo, que deixam de revelar
  se o código existe.
- Cookies de sessão com `HttpOnly` e `Secure` (em https); papel de admin conferido no Supabase
  Auth a cada acesso à administração; limite de taxa sem corrida entre requisições.
- A regra de não repetir o par do ano passado só entra com 6 pessoas ou mais e quando cada
  um ainda tem 3 opções, e o sorteio não avisa mais quando ela cai: o aviso deixava a
  organizadora de um grupo pequeno descobrir quem tirou quem no ano anterior.

## [0.1.0] - 2026-12-16

Primeira versão. Tudo grátis, para todos.

### Adicionado

- Login com Google, Facebook e Microsoft, cadastro com nome completo e apelido, e entrada
  automática no grupo de quem chegou por um convite.
- Grupos de 3 a 200 pessoas com capa de arte ou foto, descrição, data, valor e local.
- Convite por código de 8 caracteres, com página pública que mostra só nome, capa,
  descrição e número de participantes, e código novo quando a organizadora quiser.
- Lista de desejos, mural, casais que não se tiram e regra de não repetir o par do ano
  anterior em grupos copiados.
- Sorteio pela organizadora, com refazer e desfazer; porta que revela só o nome tirado.
- Mensagens anônimas nos dois sentidos, com silenciar e denunciar.
- Avisos no site, lembretes automáticos pela tarefa diária e texto pronto para o WhatsApp.
- Sair, remover, bloquear, transferir a organização, encerrar, excluir e copiar o grupo.
- Minha conta: editar dados, baixar os dados em JSON e excluir a conta.
- Administração das denúncias, sem acesso a participantes, pares ou conversas.
- Páginas Como funciona, Ajuda, Amigo oculto, Termos de uso e Política de privacidade.

### Segurança

- RLS em todas as tabelas, Storage privado e conferência de permissão no servidor.
- Mensagens anônimas guardadas cifradas e sem autor.
- Limites de taxa por pessoa e por IP (o IP só entra como hash com sal).
- A conexão ao banco descarta os parâmetros extras que a integração Vercel e Supabase põe
  na `POSTGRES_URL` e mantém só o `sslmode`.
