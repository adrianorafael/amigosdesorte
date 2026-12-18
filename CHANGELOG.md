# Changelog

Formato de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e versões em
[SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado

- Administração > Grupos > Ver como organizador (spec 0003, seção 17, RF-283, RN-274 a
  RN-276). Na ficha do grupo, o botão abre o grupo como quem organiza vê, só para leitura,
  em `/administracao/grupos/[id]/ver-como-organizador` (Início, Turma, Mural, Organizar,
  Casais, Convidar, celulares e a organização do Amigos Kids), sem entrar na conta de
  ninguém. Faixa presa no topo com "Voltar para a administração". Todo botão, ⋮, curtir e
  WhatsApp aparece desabilitado, sem formulário; não há postar, comentar, denunciar nem
  copiar convite, e o código do convite não sai do servidor. Chat, Quem tirei, mensagens
  anônimas, listas de desejos e pares ficam de fora (a janela e o balão do chat somem nessas
  páginas). As ações do grupo continuam exigindo membro, então recusam o administrador. Cada
  abertura grava `admin.ver_como_organizador` na auditoria do grupo e na da administração, no
  máximo uma a cada 30 minutos por grupo e administrador. Sem migração.
- As telas de Início, Turma, Mural, Organizar, Casais, Convidar, celulares e organização do
  Amigos Kids passaram para `components/telas-do-grupo/`, usadas pelas páginas do grupo e
  pela leitura do administrador. Nada muda para quem usa o site.
- Administração > Grupos (spec 0003, seção 16, RF-280 a RF-282). Lista de todos os grupos em
  `/administracao/grupos`, de 30 em 30, sem busca por nome, com quem organiza (link para a
  ficha da pessoa), pessoas, crianças do Amigos Kids, estado, situação e data, e filtros por
  estado e situação. Ficha do grupo em `/administracao/grupos/[id]`, com Bloquear ou
  Desbloquear e Suspender ou Reativar no ⋮ (confirmação e motivo opcional). Auditoria do grupo
  em `/administracao/grupos/[id]/auditoria`: todas as ações do grupo com quem fez e quando,
  filtro por tipo, pessoa e período, de 50 em 50. Nunca guarda par, texto de mensagem, autor
  de mensagem anônima, texto do mural, desejo, nome de criança nem quem denunciou.
- Grupo bloqueado e grupo suspenso (RN-271 a RN-273). Bloqueado: ninguém entra (páginas,
  convite, capa e chat), o grupo fica em Meus grupos com o selo "Bloqueado" e leva a
  `/aviso-do-grupo/[id]`, com o Fale conosco (no menu, também). Suspenso: todos leem e ninguém
  grava, com faixa fixa em todas as telas do grupo, selo em Meus grupos e, no Início, o passo
  "Grupo suspenso pela administração" no lugar do que pediria para gravar. Avisos novos, sempre ligados:
  `grupo_bloqueado`, `grupo_desbloqueado`, `grupo_suspenso` e `grupo_reativado`.
- Migração `20261218000150_grupos_bloqueio_suspensao_e_eventos` (expandir): `grupos.bloqueado_em`
  e `grupos.suspenso_em`, `privado.grupo_liberado` e `privado.grupo_editavel` com políticas
  restritivas em todas as tabelas do grupo e na capa, o gatilho `zz_grupo_parado` que recusa
  gravar pela via 2, a tabela `eventos_dos_grupos` (RLS ligada, sem política e sem grant)
  preenchida por gatilhos, e os quatro avisos no `check`. Rollback no cabeçalho do arquivo.

- Administração: lista de usuários, suspender, bloquear e banir (spec 0003, seção 15).
  `/administracao/usuarios` lista todas as contas com apelido, nome, e-mail, celular,
  cadastro, último login, estado (Ativa, Suspensa, Bloqueada, Banida) e grupos com o papel,
  de 30 em 30 por "Carregar mais", com filtro por estado e busca pela pessoa (nome, apelido,
  e-mail ou celular; nunca por grupo, e fora da URL). A ficha mostra o contato completo e
  todos os grupos e grava a consulta na auditoria. Suspender: a pessoa entra e vê, mas toda
  ação de escrita é recusada no servidor e na API, menos Fale conosco, denúncia, avisos, sair
  e excluir a conta, com uma faixa fixa em todas as telas. Bloquear: a pessoa só vê
  `/conta-bloqueada` (explicação, Fale conosco e Sair); `/conta-suspensa` redireciona para lá.
  Os dois se desfazem pela ficha (Reativar e Desbloquear), com motivo opcional. Banir pede
  BANIR digitado, não se desfaz pela interface e guarda por 24 meses o HMAC do e-mail, dos
  provedores e do celular: o login e o cadastro novo com o mesmo e-mail são recusados, e o
  celular banido não entra pelo convite nem é cadastrado. A pessoa sempre recebe aviso ao ser
  suspensa, bloqueada, reativada ou desbloqueada (avisos novos `conta_bloqueada`,
  `conta_desbloqueada` e `conta_reativada`). Política de privacidade e Termos atualizados.
  **Migração** `20261218000130_conta_suspensa_sem_escrita.sql` (expandir).

- O que fica de quem sai ou é removido do grupo (spec 0001, RN-17a). A conta continua no site,
  com perfil e outros grupos; as crianças seguem a RN-56 (a que tem outra responsável aceita
  fica com ela). No grupo, a pessoa some das conversas com nome, para os dois lados (lista,
  "Nova mensagem", contadores e a página da conversa). No mural, os posts, comentários,
  curtidas e marcações dela continuam, como "Usuário desconhecido": sem apelido, avatar, link
  nem id, com o avatar neutro; "Quem curtiu" mostra "Usuário desconhecido" e o @ vira
  "@Usuário desconhecido" (antes, "@alguém que saiu", e o autor continuava com nome e avatar).
  Os avisos que traziam o apelido dela (curtida, comentário, marcação, post, mensagem com nome,
  entrada no grupo, convite do Amigos Kids) mostram "Usuário desconhecido", e a exportação
  dos dados também. Tudo resolvido na leitura, sem apagar nada: o nome só aparece se a
  participação atual da pessoa começou antes do que ela fez, então quem é liberado e volta
  entra como pessoa nova, e as conversas com nome recomeçam do zero. A confirmação de
  "Remover do grupo" na Turma explica isso numa frase. Os avisos novos de post, comentário,
  curtida, entrada e convite do Amigos Kids passam a guardar o id de quem fez a ação. Sem
  migração.

- Sorteio das crianças mais à mão (spec 0002, RN-61b). Na confirmação do sorteio dos adultos
  (no Início do grupo e em "Organizar"), quem organiza o Amigos Kids vê a caixa "Sortear as
  crianças do Amigos Kids junto", marcada quando há pelo menos 3 crianças e o sorteio delas
  ainda não foi feito, e travada com o motivo nos outros casos. Marcada, as crianças são
  sorteadas logo depois dos adultos, com as mesmas regras e o mesmo limite; se não fecharem, o
  sorteio dos adultos vale do mesmo jeito e a tela lembra que as crianças ficaram para sortear
  no Amigos Kids. No início do Amigos Kids (`/grupos/[id]/amigos-kids`), quem organiza o
  Amigos Kids tem o botão dourado "Sortear as crianças" e, depois do sorteio, "Sortear as
  crianças de novo" e "Desfazer o sorteio das crianças". Para os outros, nada muda. Sem
  migração.

- Amigos Kids, fatia 3: sorteio das crianças e "Quem tirou" (spec 0002, RF-086 a RF-090,
  RF-096 e os avisos do RF-097). "Quem não se tira" (`/grupos/[id]/amigos-kids/quem-nao-se-tira`)
  mostra a todo o grupo os irmãos ("da mesma casa") e os pares marcados por quem organiza o
  Amigos Kids, que marca e tira pares antes do sorteio. Em "Organizar o Amigos Kids"
  (`/grupos/[id]/amigos-kids/organizacao`), quem organiza sorteia as crianças com pelo menos 3,
  desfaz e sorteia de novo (5 por dia, à parte dos adultos), avisa as famílias no WhatsApp e
  tira criança (com o sorteio feito, isso desfaz o sorteio); quem organiza o grupo liga ou
  desliga "Irmãos podem se tirar" antes do sorteio. Sorteio impossível é explicado e nada é
  gravado. O responsável vê quem a criança tirou em `/grupos/[id]/amigos-kids/[criancaId]/quem-tirou`,
  só no toque, com a lista de desejos da criança tirada logo abaixo; ninguém mais vê, nem
  quem organiza. A leitura do par fica só em
  `lib/dados/kids-segredo.ts`. Remover ou excluir a conta da única responsável por uma criança
  desfaz o sorteio das crianças e avisa os outros responsáveis; ela não sai sozinha do grupo
  com o sorteio das crianças feito. Desligar o Amigos Kids fica travado até desfazer o sorteio.
  Avisos novos: sorteio das crianças feito, refeito, desfeito e criança tirada por quem
  organiza, sem nome de criança. A exportação de dados inclui quem cada criança tirou. Sai a
  frase "O sorteio das crianças chega em breve.".
- Amigos Kids, fatia 3 (banco): migração `20261218000100_cria_kids_exclusoes_sorteios_e_atribuicoes`
  (expandir), com `kids_exclusoes`, `kids_sorteios` e `kids_atribuicoes`, RLS e grants só de
  leitura (o par só para os responsáveis de quem tira), as funções `privado.cuido_de` e
  `privado.eh_do_kids`, os gatilhos que recusam par de irmãos e desfazem o sorteio quando uma
  criança sorteada sai, e quatro avisos novos. Casos em `tests/rls/kids-sorteio.test.ts`.

- Entrar pelo celular ligado: quem organiza vê também a seção "Adicionar números" em Convidar
  (`/grupos/[id]/chamar-a-turma`) e a "Lista de celulares", com o estado e o ⋮ de cada número,
  no fim da Turma (`/grupos/[id]/participantes`). Participantes não veem nenhuma das duas
  (RN-233, CT-SEC-209). As seções saíram para `components/celulares/secao-adicionar.tsx` e
  `components/celulares/secao-lista.tsx`, usadas também em Organizar; as ações de celulares
  revalidam Convidar.
- Adicionar números: botão "Enviar arquivo" (.txt ou .csv, até 64 KB e 200 números). O arquivo é
  lido no próprio navegador, sem subir para o servidor: números separados por vírgula, ponto e
  vírgula ou quebra de linha, só com dígitos, espaços e `+ ( ) -` (qualquer outro caractere
  recusa o arquivo, dizendo a linha). Cada número fica só com os dígitos: 11 são do Brasil, 13
  começando com 55 perdem o 55. Cada um vai para uma linha da tela, para conferir e corrigir; os
  que não servem aparecem marcados, com o motivo (`lerArquivoDeCelulares` em `lib/celular.ts`).
- Adicionar números (entrar pelo celular): um celular por linha, cada um com a máscara
  `(00) 00000-0000`, e o + em círculo amarelo logo depois do campo (ou Enter) abre a próxima linha;
  as linhas de cima trocam o + pelo X
  de tirar. O botão do fim se chama "Salvar" e responde "Lista salva: N números entraram". Colar vários
  números num campo espalha cada um na sua linha; os que têm problema voltam, cada um na sua.
- Amigos Kids, fatia 4, lista de desejos da criança (spec 0002, RF-091, RN-64): na página da
  criança, o responsável abre "Escrever a lista de Alice" (`/grupos/[id]/amigos-kids/[criancaId]/lista-de-desejos`)
  e mantém até 20 desejos, com os mesmos campos e a mesma folha da lista dos adultos
  (`ListaDeDesejos` e `FormDesejo` recebem as ações e os textos; o esquema do desejo foi para
  `lib/esquemas/desejo.ts`). A ajuda diz "Vale tamanho de roupa, personagem preferido, o que
  Alice já tem. Não escreva endereço nem dado de saúde." Só os responsáveis aceitos veem a
  lista e, depois do sorteio das crianças, os responsáveis de quem a tirou; nem quem organiza,
  nem o resto do grupo, nem convite pendente. A leitura para quem tirou fica pronta em
  `listaDaCriancaSorteada` (`lib/dados/kids-desejos.ts`, pela RLS) para a página da criança
  sorteada. Ações em `actions/kids-desejos.ts` (`salvarDesejoKids`, até 120 por hora;
  `apagarDesejoKids`; `reordenarDesejosKids`). A exportação de dados inclui a lista das
  crianças de que a pessoa cuida; a tarefa diária apaga a lista 90 dias depois do fim do grupo.
  Migração `20261218000121_cria_kids_desejos` (expandir): `kids_desejos` com RLS (política
  `kids_desejos_select`), sem grant de escrita, gatilhos de limite e de grupo encerrado,
  `kids_criancas.total_desejos` mantido por gatilho, e as funções `privado.cuido_de` e
  `privado.kids_tirei_no_grupo` (esta consulta o sorteio kids só se as tabelas dele existirem).
- Amigos Kids, fatia 2, dividir o cuidado (spec 0002, RF-084, RN-54): em "Dados de Alice", o
  responsável vê quem cuida e convida outra pessoa do grupo ("Dividir o cuidado de Alice"). A
  pessoa recebe o aviso "Marina quer dividir com você o cuidado de Alice no Amigos Kids de
  <grupo>." e responde no próprio aviso (ou em "Convites para você", no início do Amigos
  Kids): "Aceitar o convite", marcando "Também sou responsável por Alice." com o mesmo texto
  de aceite do cadastro, ou "Recusar o convite". Quem já cuida é avisado da resposta. Até 2
  responsáveis por criança, convite pendente incluído; o convite pendente pode ser cancelado
  por quem convidou. "Deixar de cuidar de Alice" vale para qualquer responsável antes do
  sorteio das crianças; se era o último, a criança sai do Amigos Kids, e a confirmação diz
  isso. Convite pendente não dá acesso à ficha. Ações em `actions/kids-cuidado.ts`
  (`convidarResponsavel`, até 20 por hora; `cancelarConviteKids`; `responderConviteKids`;
  `deixarDeCuidar`), dados em `lib/dados/kids-cuidado.ts`. Migração
  `20261218000120_kids_dividir_o_cuidado` (expandir): avisos `kids_convite_responsavel`,
  `kids_convite_aceito` e `kids_convite_recusado`, e `kids_responsaveis.consentimento_versao`
  (versão do aceite de quem aceitou dividir o cuidado, fora do grant). Os avisos guardam só o
  `crianca_id`; o nome é lido na hora de mostrar.
- Chat: botão de emoji ao lado do campo, com uma grade de 48 emojis comuns que aparecem em
  qualquer celular. O emoji entra onde está o cursor; Esc ou um toque fora fecha a grade.
- Avatares: mais 8 desenhos, com um tom rosa: batom, bolsa, sapato de salto, laço de fita,
  coroa, flor, vidro de esmalte e espelho de mão (32 no total). Migração
  `20261218000055_mais_avatares` (expandir).
- Mural como feed, fatia 4: digitar `@` no campo do post ou do comentário abre a lista de
  quem está no grupo, filtrada pelo que vem depois, sem diferença de acento e maiúscula; setas
  andam, Enter, Tab ou toque escolhe e Escape fecha. A lista é um `listbox` ligado ao campo por
  `aria-controls` e `aria-activedescendant`, com o total lido pelo leitor de tela (RF-261). O
  servidor troca o "@Apelido" escolhido por `@[id]` só se a pessoa ainda é do grupo, até 10 por
  texto (RN-256). O post mostra "@Apelido" com link para o perfil, e quem saiu aparece como
  "@alguém que saiu", sem link (RN-257). Quem é marcado recebe `mural_mencao` no lugar do aviso
  de post novo ou de comentário (RF-269, RN-260). Migração `20261218000090_mencoes`
  (expandir): tabela `mural_mencoes`, só do servidor, com RLS ligada e sem grant.
- Mural como feed, fatia 3: cada post tem o coração de curtir (`aria-pressed`, liga e desliga
  na hora e volta como estava se o servidor recusa) e o total, que abre quem curtiu (RF-262).
  Os 2 comentários mais recentes aparecem embaixo do post, com "Ver os N comentários" para
  abrir todos, e um campo de comentar de até 500 caracteres com **B**, *I* e emoji (RF-263).
  Quem escreveu apaga o próprio comentário, quem organiza apaga qualquer um, e os outros
  denunciam pela bandeirinha (tipo de denúncia `comentario`, RF-264). Curtir avisa quem postou
  uma vez só por pessoa (`mural_curtida`, chave única), comentar avisa quem postou
  (`mural_comentario`), e quem for marcado num comentário recebe a marcação no lugar
  (RF-269, RF-270, RN-260). Limites de 60 comentários e 300 curtidas por hora por pessoa em cada
  grupo (RN-258). Ações novas em `actions/mural.ts`: `curtir`, `verQuemCurtiu`,
  `verComentarios`, `comentar` e `apagarComentario`. Os comentários entram na exportação dos
  dados e, ao juntar a conta de convidado, comentários e curtidas passam para a conta completa.
  Migração `20261218000080_curtidas_e_comentarios` (expandir): tabelas `mural_comentarios` e
  `mural_curtidas` com RLS (membros leem; apagar comentário só autora ou quem organiza; escrita
  só pelo servidor), os totais `mural_recados.total_curtidas` e `total_comentarios` mantidos
  por gatilho, e o tipo `comentario` no `check` de `denuncias.tipo`.
- Mural como feed, fatia 2: o mural mostra os posts do mais novo para o mais antigo, 20 por
  vez, com "Ver posts anteriores" (ação `carregarPostsAnteriores`, cursor pelo id, sem query
  string), avatar, apelido com link para o perfil e há quanto tempo (RF-257). O campo de
  escrever aceita até 1.000 caracteres, com contador, os botões **B** e *I*, Ctrl+B e Ctrl+I, e
  uma grade de 64 emojis (RF-258 a RF-260). O texto é guardado como a pessoa escreveu e um
  analisador próprio (`lib/texto-do-mural.ts`) monta negrito, itálico e quebra de linha em
  elementos React; HTML, link e qualquer outra coisa ficam como texto (RN-255). Quem organiza
  fixa um post de qualquer pessoa pelo ⋮ ("Fixar no topo"), um por grupo, com o selo "Fixado
  por quem organiza", e desafixa (RF-266, RF-267). Post novo avisa os outros membros
  (`mural_post`, numa só inserção com `insert ... select`, RF-268) e fixar avisa o grupo
  (`mural_fixado`, RF-271). Limite de 20 posts por hora por pessoa em cada grupo (RN-258).
  Esqueleto de três posts enquanto o feed carrega. Ações novas em `actions/mural.ts`
  (`publicarPost`, `apagarPost`, `carregarPostsAnteriores`, `fixarNoTopo`, `desafixar`), no
  lugar de `publicarRecado` e `apagarRecado`. Na tela, "recado" passa a ser "post". Migração
  `20261218000070_mural_feed` (expandir): `mural_recados.fixado_em`, índice único de um fixado
  por grupo e o `check` do texto de 1 a 1.400 caracteres (1.000 à vista, mais as marcações
  `@[id]`).
- Mural como feed e escolha dos avisos (spec 0006, aprovada em 18/12/2026), fatia 1: em
  `/minha-conta/avisos`, "O que avisar", uma linha por tipo de aviso (posts novos, marcações,
  comentários, curtidas e post fixado no mural, mensagens privadas e anônimas, sorteio,
  lembretes, quem entrou no grupo e Amigos Kids), cada uma com as caixas "No site" (o aviso no
  sino) e "No navegador" (a notificação), que salvam na hora (RF-272, ação
  `salvarEscolhaDeAviso`, até 300 por hora). Sem escolha, vale o padrão da spec: tudo ligado,
  menos curtidas no navegador. "No site" desligado não grava o aviso; "No navegador" desligado
  grava sem mandar notificação, também nas mensagens (RN-262). Os avisos que mudam o que a
  pessoa pode fazer (saída do grupo, grupo excluído ou recomeçado, organização passada, conta
  restrita, atendimento respondido e alerta da administração) continuam sempre ligados. Link
  em Minha conta, no balão do sino e na página de avisos. `criarAvisos` agora grava todos os
  avisos de um evento numa inserção só. Migração `20261218000060_preferencias_avisos`
  (expandir): tabela `preferencias_avisos` com RLS (cada pessoa lê e muda só as próprias) e os
  tipos de aviso do mural no `check` de `notificacoes.tipo`. Juntar a conta de convidado leva
  junto as escolhas que a conta completa ainda não tinha.
- Perfil e avatar, fatia 4: a criança do Amigos Kids tem perfil em
  `/grupos/[id]/amigos-kids/[criancaId]` para todo o grupo, com avatar, primeiro nome, idade e
  "Filho(a) de" com os responsáveis aceitos (RF-252); na lista, cada nome leva ao perfil. Os
  responsáveis veem, na mesma página, a ficha e a grade para escolher o avatar da criança
  (RF-255, ação `escolherAvatarDaCrianca`). Editar continua só para os responsáveis.
- Perfil e avatar, fatia 3: em Minha conta, a seção "Avatar" (`/minha-conta#avatar`) com 24
  desenhos de objetos de Natal, comida e brinquedos, em SVG do próprio site, e "Usar as
  iniciais" (RF-254). O avatar escolhido aparece em Turma, no perfil, no menu da conta, no
  mural e nas conversas com nome; a conversa anônima continua com o selo anônimo. No próprio
  perfil, "Trocar o avatar" leva para a grade. A conta de convidado também escolhe o avatar,
  pela ação `escolherAvatar` (até 60 por hora), e continua sem trocar o nome. Migração
  `20261218000050_perfil_e_avatar` (expandir): `perfis.avatar` e `kids_criancas.avatar`, os
  dois com a lista fechada das 24 chaves no banco, grant só da coluna `avatar`, e o gatilho
  `perfis_convidado_trava`, que recusa troca de nome, apelido ou termos de conta de convidado
  mesmo vinda do servidor. A exportação de dados inclui o avatar.
- Perfil e avatar, fatia 2: cada pessoa tem um perfil no grupo,
  `/grupos/[id]/participantes/[pessoa]`, com avatar, apelido, nome completo, "organiza" e a
  situação da lista ("Lista pronta, com N desejos" ou "Ainda sem lista"), "Mandar mensagem" e
  "Denunciar o apelido" (RF-247, RF-250). Em Turma, cada nome leva ao perfil (RF-251), e na
  porta, depois de abrir, o nome de quem você tirou também (RF-248). Quem tirou a pessoa e já
  abriu a porta vê a lista inteira no perfil dela; a própria pessoa vê a sua, com "Editar a
  minha lista" (RF-249). Para os outros, a página é igual com ou sem sorteio (RN-253). Quem
  não é do grupo, saiu ou foi removido recebe 404 (RN-254).
- Perfil na turma e avatar (spec 0005, aprovada em 18/12/2026), fatia 1: o avatar padrão são
  as iniciais (`lib/iniciais.ts`), uma letra para quem tem um nome só e duas para quem tem dois
  ou mais, sem contar "da", "de", "do", "das", "dos" e "e", com o acento mantido e "?" sem
  letra nenhuma (RN-249). O fundo é uma de 6 cores do tema, sempre a mesma para a pessoa, com
  contraste acima de 5:1 em cada par (RN-250). O componente `Avatar` aparece em Turma, no menu
  da conta, nas conversas com nome (caixa, nova mensagem e topo da conversa), no mural e na
  lista de crianças do Amigos Kids. A conversa anônima continua com o selo anônimo, nunca com
  o avatar de alguém.
- Entrar pelo celular: quando todo número da lista já entrou, quem organiza recebe o aviso
  "Todo mundo da sua lista de celulares já entrou em {grupo}. Está na hora de fazer o
  sorteio." (RN-248), uma vez por tamanho da lista, também na notificação do navegador.
  Migração `20261218000030_aviso_todos_entraram` (expandir).
- Entrar pelo celular (spec 0004, aprovada em 17/12/2026), fatia 1: `lib/celular.ts` com
  a validação do celular do Brasil (11 dígitos, os 67 DDDs da Anatel, nono dígito, `+55`
  tirado do começo), a máscara `(DD) 9XXXX-XXXX` e a regra do PIN de 6 números, com testes
  unitários; migração `20261218000010_celulares` (expandir) com as tabelas `celulares` e
  `grupo_celulares` (RLS ligada, sem grant para anon e authenticated), `privado.ddd_valido`,
  `grupos.entrar_pelo_celular` e `perfis.conta_de_convidado`; a conta de convidado não troca
  o nome pela API; a lista de números sai 90 dias depois do encerramento do grupo. Testes de
  RLS em `tests/rls/celulares.test.ts`. `enable_manual_linking` ligado no Supabase local.
- Entrar pelo celular, fatia 2: em Organizar, "Entrar pelo celular"
  (`/grupos/[id]/organizacao/celulares`) com o interruptor da opção, o campo para um ou
  vários números colados (cada inválido volta com o motivo; repetido é ignorado; a lista vai
  até o limite de pessoas do grupo) e a lista com "Ainda não entrou" ou "Entrou como
  {nome}". No ⋮ de cada número: Remover da lista (quem entrou continua no grupo), Liberar o
  número de novo (a pessoa sai do grupo pela regra de remoção, que desfaz o sorteio, e a conta
  de convidado perde o número) e Zerar o PIN. A conta de convidado nunca organiza: não recebe
  a organização nem na exclusão da conta de quem organiza.
- Entrar pelo celular, fatia 3: no convite de um grupo com a opção ligada e sem login,
  "Entrar com o celular" (`/convite/{codigo}/celular`), com máscara `(00) 00000-0000` e
  teclado numérico. Número da lista e livre: primeiro acesso com "Como você quer ser
  chamado?", PIN de 6 números, a repetição e o aceite dos Termos; a conta de convidado é
  criada no Supabase Auth com um e-mail interno que nunca recebe nada, a sessão abre por um
  link mágico gerado e conferido no servidor, e a pessoa entra no grupo. Acessos seguintes:
  número e PIN, de qualquer aparelho; 5 PINs errados bloqueiam o número por 15 minutos e o
  IP tem 30 tentativas por hora; a frase de erro nunca diz se o número existe. "Esqueci meu
  PIN" explica que quem organiza zera o PIN. A conta de convidado não vê Criar grupo, vê o
  nome sem edição em Minha conta e não aparece como opção para receber a organização.
  Política de privacidade com o celular, o PIN e a lista do grupo.
- Entrar pelo celular, fatia 4: em Minha conta, a conta de convidado tem "Completar a conta
  com Google", que liga o Google à mesma conta (`linkIdentity`). Na volta, a conta vira
  completa: fica com o mesmo número, os mesmos grupos, listas, porta e mensagens, o PIN
  deixa de valer, o nome completo vem do Google quando faltava e o e-mail interno dá lugar ao
  do Google. Se o Google recusa ou já é de outra conta, `/minha-conta/nao-deu-certo` explica
  e a conta continua como estava.
- Entrar pelo celular, fatia 5: toda conta completa tem celular. Quem entra pelo Google sem
  número cai em "Qual é o seu celular?" (`/meu-celular`) e só sai dali informando um número
  válido; antes disso funcionam Sair, os Termos, a Política e Excluir a conta. Número de
  outra conta completa é recusado. Número de conta de convidado pergunta "Este número ainda é
  seu?": com "Sim" e o PIN dela, as contas se juntam pela função `privado.juntar_contas`
  (migração `20261218000020_juntar_contas`), que move grupos, listas, porta, pares,
  mensagens, avisos e crianças do Amigos Kids dentro do banco, e a conta de convidado é
  apagada; com as duas no mesmo grupo, a junção para e explica o que fazer. Em Minha conta,
  "Celular" com "Trocar o celular". A exportação de dados traz o celular, e o seed dá
  números fictícios aos usuários de teste.

- Avisos no navegador (Web Push), por aparelho e só para quem liga. A permissão nunca é
  pedida ao carregar: um convite discreto ("Ligar avisos no navegador" e "Agora não",
  lembrado no aparelho) aparece depois de abrir os avisos, as mensagens ou o painel de
  mensagens, ou logo depois de entrar num grupo. Minha conta ganhou a seção "Avisos no
  navegador", com interruptor e o estado do aparelho (ligado, desligado, bloqueado no
  navegador com o caminho para liberar, não suportado, ou iPhone fora da tela de início).
  O aviso sai a cada aviso do site e a cada mensagem nova, anônima ou com nome, depois da
  resposta (`after`), com até 30 por pessoa por hora e uma notificação por grupo ou por
  conversa. O texto é genérico porque aparece na tela bloqueada: nunca o texto da mensagem,
  quem escreveu uma anônima ou quem a pessoa tirou, e sem id de pessoa no conteúdo. Service
  worker em `public/sw.js`, manifesto em `app/manifest.ts` (com ícones), tabela
  `inscricoes_push` (migração `20261217000040`, fechada para a API, até 10 aparelhos por
  pessoa, apagada no 404/410, na saída da conta no aparelho e na exclusão da conta, e
  incluída na exportação de dados), biblioteca `web-push` 4.0.0 e as variáveis opcionais
  `VAPID_PUBLIC_KEY` (ou `NEXT_PUBLIC_VAPID_PUBLIC_KEY`), `VAPID_PRIVATE_KEY` e
  `VAPID_SUBJECT`. Sem elas, o recurso fica desligado. Política de privacidade atualizada.
- Chat. Balão de conversas no topo, ao lado do sino, com a bolinha de conversas com mensagem
  nova (com nome e anônimas). No celular abre `/mensagens`, a caixa de mensagens de todos os
  grupos, da mais recente para a mais antiga (nome ou "Seu amigo secreto"/"Quem você tirou",
  grupo, prévia, hora e novas), e a conversa abre em tela cheia, com voltar, ⋮ no topo,
  balões e o campo preso no rodapé. Nova mensagem em `/mensagens/nova` (grupo e pessoa). No
  computador, painel recolhível no canto inferior direito com a lista, a conversa e a nova
  mensagem, sem sair da página; lembra se estava aberto (localStorage), Esc recolhe, e busca
  de novo a cada 15 s só aberto e com a aba visível (leitura com limite de 900 por hora por
  pessoa). Sem painel nem balão para quem não está logado.
- Administração, fatia 1 (spec 0003, aprovada em 17/12/2026). Painel em `/administracao`
  com denúncias e atendimentos abertos, pedidos da LGPD perto do prazo, medidas valendo e a
  última execução da tarefa diária. Usuários em `/administracao/usuarios`: consulta só por
  e-mail exato ou id, com motivo obrigatório, auditoria e limite (30 por hora, 200 por dia);
  a ficha só abre depois de uma consulta auditada nos últimos 30 minutos e nunca mostra
  pares, portas, listas, conversas nem os grupos de que a pessoa só participa.
- Medidas em pessoas, com categoria e motivo: restringir (7 ou 30 dias; a pessoa vê a faixa
  "envio pausado" e recebe o aviso `conta_restrita`), suspender (7, 30 dias ou sem prazo;
  só vê `/conta-suspensa`, de onde baixa os dados, exclui a conta, pede revisão pelo Fale
  conosco ou sai; o sorteio continua valendo), encerrar as sessões e banir (sai dos grupos
  como na exclusão de conta, conta bloqueada no Supabase Auth, identidade guardada só como
  HMAC por 24 meses para impedir conta nova; a conta é apagada pela tarefa diária depois de
  30 dias). Desfazer com motivo. Ninguém aplica medida em si, no dono ou em outra pessoa da
  equipe.
- Equipe em `/administracao/equipe`, só para o dono (conta do `ADMIN_EMAIL`, marcada com
  `app_metadata.dono` pelo seed): dar e tirar o papel de administrador de até 3 pessoas,
  com motivo e auditoria; tirar o papel encerra as sessões da conta.
- Auditoria da administração em `/administracao/auditoria`, 50 por página, só ações
  `admin.*`, com motivo. Retenção de 24 meses para essas linhas.
- Fale conosco em `/fale-conosco` (gaveta, rodapé e Ajuda): problema na conta, pedidos da
  LGPD, denúncias e sugestões, com número de protocolo e a lista dos próprios atendimentos.
  Sem login, só conta e LGPD, com e-mail de contato e limite por IP. Na administração,
  "Denúncias" virou "Atendimentos" (`/administracao/atendimentos`), com filtros por tipo e
  situação, prazo de 15 dias da LGPD destacado, resposta com aviso `atendimento_respondido`
  e e-mail de contato visível só por ação com motivo. `/administracao/denuncias` redireciona.
- Botão de denunciar (bandeirinha) ao lado do recado do mural, do apelido na lista de
  participantes, do desejo na porta, do grupo e da capa na página do grupo, além do convite
  e das mensagens. Resposta neutra "Recebemos. Obrigado por avisar."; denúncia de desejo não
  guarda quem denunciou.
- Migrações `20261217000020_cria_administracao_fundacao` (tabelas `sancoes` e
  `identidades_banidas`, colunas `motivo`, `alvo_tipo` e `detalhes` em `auditoria`,
  `privado.eh_membro`, `eh_organizador` e `compartilha_grupo` falsos para conta suspensa ou
  banida, avisos novos e remoção das políticas `denuncias_select_admin` e
  `auditoria_select_admin`) e `20261217000021_cria_atendimentos` (tabela `atendimentos`,
  colunas `alvo_id` e `denunciado_id` em `denuncias`, tipos `desejo`, `apelido` e `capa`).
  Aplicar antes de publicar este código.

- Amigos Kids, fatia 1 (spec 0002, "Ligar e cadastrar"). Quem organiza liga e desliga o
  Amigos Kids na seção nova de "Organizar o grupo" (desligar pede a palavra "desligar" e
  apaga todas as crianças). Ligado, aparecem o atalho "Amigos Kids" em "Neste grupo" e o
  item "Amigos Kids" na gaveta, e a turma recebe o aviso "<grupo> agora tem Amigos Kids.".
  Desligado, as rotas respondem 404.
- Cadastrar uma criança (`/grupos/[id]/amigos-kids/cadastrar-crianca`): primeiro nome e
  idade (0 a 23 meses ou 1 a 12 anos), com o aceite do responsável obrigatório (versão
  `kids-2026-12`, rascunho pendente de revisão jurídica). Até 6 crianças por responsável e
  100 por grupo; 10 cadastros por hora por pessoa. Ficha da criança e edição de nome e idade
  só para os responsáveis; "Tirar <nome> do Amigos Kids" e, com o grupo encerrado, "Apagar
  os dados de <nome>". Quem organiza o grupo também tira uma criança da lista (moderação).
- Lista das crianças em `/grupos/[id]/amigos-kids`, vista por todo o grupo (decisão do dono):
  primeiro nome, idade e responsáveis. Nada na página pública do convite.
- Quando o único responsável sai do grupo, é removido ou exclui a conta, a criança sai
  junto; a tela de excluir conta lista essas crianças. Crianças na exportação de dados;
  retenção de 24 meses depois do encerramento do grupo. Política de privacidade e termos
  citam o Amigos Kids.
- Migração `20261217000010_cria_kids_rodas_criancas_e_responsaveis` (tabelas `kids_rodas`,
  `kids_criancas` e `kids_responsaveis`, com RLS só de leitura, gatilhos de limite e de
  saída, e os avisos `kids_ligado` e `kids_desligado`). Compatível com o código anterior;
  aplicar antes de publicar este código.
- Spec 0002 aprovada em 17/12/2026, com a lista de crianças aberta a todo o grupo e a chave
  "Irmãos podem se tirar" (desligada por padrão) decidida por quem organiza o grupo.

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

- Login só com o Google por ora. Os botões do Facebook e da Microsoft saíram do site (davam
  erro: os dois não estão ligados no Supabase de produção). A lista dos provedores ligados
  fica em `PROVEDORES_ATIVOS` (`lib/provedores.ts`); a ação `entrarCom` recusa qualquer
  provedor fora dela. Para religar, basta ligar no Supabase e acrescentar `'facebook'` ou
  `'azure'` na lista. Início, Como funciona, Termos, Política de privacidade, convite,
  README, roteiro de QA e docs passaram a falar só do Google; a versão dos Termos e da
  Política passou para 2026-12-18. Sem migração.
- Identidade banida (spec 0003, seção 15, decisão do dono): o HMAC do e-mail, dos provedores
  e do celular de quem foi banido vale 24 meses a partir do banimento, não mais sem prazo. A
  checagem do cadastro, do login e do celular ignora a identidade vencida (vale o que vencer
  antes, `expira_em` ou `criado_em` mais 24 meses, o que cobre as linhas gravadas sem prazo)
  e a tarefa diária apaga as vencidas. Política de privacidade e Termos voltam a dizer 24
  meses. Sem migração.

- Convite sem login (`/convite/{codigo}`): o topo perde o "Entrar" (fica "Como funciona" e
  "Ajuda"). O botão dourado passa a ser "Entrar com email", com envelope, e a entrada pelo
  celular vira "Entrar com número de telefone", verde com texto e ícone brancos, à direita do
  dourado e com a mesma altura (no celular estreito, um embaixo do outro). O verde é o do
  WhatsApp escurecido (#168040), para o texto branco ter contraste de 5:1. Logada, o botão
  continua "Entrar no grupo".
- Início do grupo: no Resumo, a linha "Turma" virou atalho para a aba Turma, com a seta.

- Chat sem tela própria: tudo acontece na janela do balão (painel do canto no computador, tela
  cheia pelo botão flutuante no celular). A lista de conversas, a Nova mensagem (de todos os
  grupos ou só de um, com "Convidar" quando o grupo só tem a pessoa e o aviso de que as
  conversas anônimas abrem depois do sorteio), a conversa com nome, as duas conversas anônimas,
  bloquear, silenciar e denunciar ficam na janela. As páginas `/mensagens`, `/mensagens/nova`,
  `/grupos/[id]/mensagens`, `.../mensagens/com/[membroId]`, `.../para-quem-tirei` e
  `.../de-quem-me-tirou` viraram rotas que só redirecionam (para o início do grupo, ou para Meus
  grupos) e deixam a intenção num cookie de um minuto, ligado à página de destino; lá a janela
  lê, apaga e abre na conversa certa (`lib/abrir-chat.ts`). Links salvos, avisos antigos e
  notificações do navegador continuam valendo. Com JS, todo link para esses endereços (avisos,
  perfil "Mandar mensagem", Turma, Quem eu tirei, início do grupo) abre a janela sem trocar de
  página e sem pré-carregamento (`components/link.tsx`). No celular, cada página começa com a
  janela recolhida. Na Nova mensagem, a conversa com nome mostra quantas mensagens novas tem.

- Usabilidade, menu da conta: "Sair da conta" ganha o ícone de saída.

- Usabilidade, Minha conta: "Baixar os seus dados", "Sair" e "Excluir conta" deixam de ser três
  seções e viram a seção "Sua conta", com três linhas de ícone: "Baixar meus dados", "Sair da
  conta" e "Excluir minha conta", em vermelho. Excluir abre um diálogo com o que acontece, quem
  assume cada grupo e a confirmação digitando EXCLUIR. O e-mail de acesso passa para dentro de
  "Seu perfil", como linha de leitura com cadeado.

- Usabilidade, Organizar: os atalhos de Dados do grupo ganham ícone à esquerda, e entra
  "Convite" (link e código) enquanto o grupo está aberto. Sai "Ver participantes e remover
  alguém", que é a aba Turma. Encerrar e Excluir viram uma seção só, "Encerrar ou excluir",
  com "Excluir o grupo" em vermelho.

- Usabilidade, Quem tirei: abaixo do presente fechado entra o botão dourado "Ver quem eu tirei",
  além do toque no presente. Sai "Voltar para o grupo" (as abas já levam de volta) e sai a faixa
  que repetia o nome do grupo. Depois de aberto, o atalho vira "Mandar mensagem anônima", com o
  balão, em contorno.

- Usabilidade, Convidar e Casais: com o convite fechado, Convidar mostra um quadro com cadeado,
  o motivo e o botão "Ver a turma". Em Casais, depois do sorteio, cada par e o quadro vazio
  ganham o cadeado com "Travado depois do sorteio", e a dica diz onde desfazer o sorteio. Com
  menos de duas pessoas, o quadro vazio avisa que dá para marcar quando tiver mais gente.

- Usabilidade, Minha lista: "Salvar" da folha e "Adicionar o primeiro desejo" passam a ser
  dourados. Das quatro dicas da folha, fica só a do link ("Cole o endereço da página do
  produto."); os exemplos viram texto de exemplo dentro do campo. O preço tem "R$" fixo e
  formata ao sair do campo, e o link aceita endereço sem "https://", que entra sozinho (no
  navegador e em `salvarDesejo`). A frase sobre quem vê a lista desce para uma linha com
  cadeado no fim da folha.

- Usabilidade, Turma: o selo de lista aparece só para quem organiza e só quando falta
  ("sem lista", em dourado); quem participa não vê selo de lista de ninguém. A bandeirinha
  solta ao lado do nome sai: "Denunciar o apelido ..." vira o último item do ⋮ de cada
  pessoa, depois de um fio (para quem organiza, depois de "Passar a organização" e "Remover do
  grupo"); quem participa também ganha o ⋮. As pessoas removidas ficam numa seção recolhida
  "Fora do grupo (N)", e o aviso de quem vê a lista vira uma linha com cadeado no fim da folha.
  `MenuDeOpcoes` aceita `separar` no item.

- Usabilidade, início do grupo: o topo fica curto. A contagem vira uma linha ("7 dias até a
  troca · quinta-feira, 24"), as portinhas encolhem para 56 px numa fileira, valor e local
  numa linha só ("até R$ 100 · Casa da vó Cida") e "Organização: você" vira o selo "você
  organiza" (quem participa vê "organiza: Ana"). Assim o próximo passo aparece na primeira
  tela do celular. "Denunciar o grupo" e "Denunciar a capa" saem do pé da página e vão para
  o ⋮ ao lado do nome do grupo, junto de "Sair do grupo", que agora fica por último. O
  diálogo do ⋮ aceita uma frase de sucesso (`sucesso` em `Confirmacao`) e a denúncia agradece
  no próprio diálogo (`components/denuncia-no-menu.tsx`). A Ajuda diz onde fica.

- Usabilidade, criar, editar e copiar grupo: o formulário vira três seções sem fios, "O
  grupo" (nome, descrição e capa), "A troca" (dia, valor e local) e "O sorteio" (quantas
  pessoas e as regras). Dicas de uma frase ("Aparece no convite.", "Não coloque endereço nem
  telefone.", "De 3 a 200."), descrição marcada como opcional, valor com "R$" fixo no campo e
  formatado ao sair (`100` vira `100,00`). No celular, as capas ficam numa fileira rolável de
  72 px, com "Sua foto" (ícone de câmera) primeiro. Sai a frase sobre o código de 8
  caracteres. Com o sorteio feito, as regras travadas viram linhas de leitura com cadeado.

- Usabilidade, Meus grupos: "+" redondo ao lado de "Deste ano" leva a Criar grupo (pílula com
  o rótulo no computador); sem grupo, uma caixa com a frase e o botão dourado "Criar grupo".
  Em Natais passados, a capa tem o mesmo tamanho dos grupos ativos e "Copiar grupo" vira o
  ícone de copiar à direita da linha. O cartão do sorteio não repete mais "O sorteio saiu".

- Usabilidade, páginas públicas: na página inicial, o campo vira "Código do convite", com
  caixa alta e hífen automáticos (`lib/mascaras.ts`, também em Meus grupos, onde "Abrir
  convite" passa a ser botão de contorno), e "Feito para o Natal" vira seis linhas com
  ícone, título e uma frase (os textos são os mesmos). Como funciona ganha passos com número
  em círculo dourado e o botão "Criar grupo" no fim. Texto institucional sem hifenização e
  sem justificar em qualquer largura; rodapé sem sublinhado em todas as páginas. No convite,
  "Entrar no grupo" ocupa a largura toda e fica preso ao pé da tela no celular, os passos
  usam o mesmo número em círculo, "Denunciar este grupo" vira botão pequeno com contorno e
  "Conhecer o Amigos de Sorte" vai para o rodapé. Entrar: "‹ Voltar" com seta. Concluir
  cadastro: barra de dois segmentos no lugar de "Passo 2 de 2", o provedor junto da frase de
  apoio, dicas de uma frase e sem a frase abaixo do botão.


- Mural: cada comentário aparece como "Adriano comentou: texto do comentário", com o apelido em
  negrito (ainda levando ao perfil), seguido de "comentou:" e do texto. Data e botões seguem iguais.
- O site para de falar em "porta" e "portinha": "Ver quem eu tirei", "O sorteio saiu", "Falta
  ver quem tirou", "Revelar quem você tirou" e "Página não encontrada", também nos avisos, nas
  conversas e nas dicas dos formulários. O endereço `/grupos/{id}/minha-porta` vira
  `/grupos/{id}/quem-tirei`, e o antigo redireciona (avisos e notificações já enviados).
  "Criar o calendário do grupo" vira "Criar um grupo".
- Páginas públicas (Ajuda, Como funciona, Fale conosco, Amigo oculto, Termos e Política):
  quem está logado vê o cabeçalho da área logada, não mais "Entrar".
- Entrar: "Sem senha nova. Não pedimos CPF nem endereço." vira "Site seguro e dados essenciais."
- Página do grupo: o Amigos Kids sai da lista do Resumo e vira um cartão menta com confete,
  um balão que flutua (parado para quem pede menos movimento), "Kids" e o botão em vermelho.
  Sem crianças, chama para "Cadastrar as crianças da casa"; com crianças, diz quantas e quais.
  Desligado, quem organiza vê o mesmo cartão com "Ativar Amigos Kids", que liga ali mesmo.
- Amigos Kids: o endereço da criança, que dava 404 para quem não é responsável, agora mostra o
  perfil dela a todo o grupo, com os mesmos dados da lista (spec 0005, RF-252).
- Página inicial: sai o lembrete "Três dias antes da troca, o site avisa a turma...".
- Página inicial: o título vira "Amigo secreto sem papelzinho e sem confusão", o texto de
  apoio vira "Monte o amigo secreto, convide sua turma pelo link e divirtam-se!" e "Feito
  para dezembro" vira "Feito para o Natal".
- Página do grupo, "Seu próximo passo": os botões ocupam a largura toda, alinhados um
  embaixo do outro (antes, os que ficam dentro de formulário encolhiam ao texto).
- Avisos no navegador: o convite aparece no topo, abaixo do cabeçalho, toda vez que o site abre,
  até a pessoa responder em "Ligar avisos no navegador" ou "Agora não". Enquanto ele está aberto,
  o resto da tela fica escurecido, como num modal, e o fundo sai junto com o convite. O cartão não
  tem mais o ícone de sino.
- Meus grupos: "(você organiza)" aparece ao lado do nome do grupo, sem negrito, em vez de
  ficar na linha de baixo.
- Menu no computador: volta a ser a gaveta retrátil do celular, aberta pelo botão de menu. Sai a
  barra lateral fixa, e o conteúdo volta a ficar centralizado.
- Mensagens no celular: o ícone do topo virou um botão redondo flutuante no canto inferior
  direito. Ele abre o chat na tela toda, com um X para fechar. No computador nada muda.
- Avisos: o sino do topo abre um balão com os oito avisos mais recentes, no mesmo desenho do
  menu da conta, e um link para ver todos. Abrir o balão marca os avisos como vistos.
- Meus grupos: os grupos deste ano ficam na folha branca. Sai o título "Tem um código?" e o botão
  "Criar um grupo novo" (criar fica no menu); a explicação do código foi para um ícone de ajuda
  (?) ao lado de "Código do convite", que abre um balão ao tocar, passar o mouse ou focar.
- As conversas (`/grupos/<id>/mensagens/com/<pessoa>`, `para-quem-tirei` e
  `de-quem-me-tirou`) viraram chat. Bloquear, desbloquear e silenciar ficam no ⋮ do topo,
  com confirmação; denunciar é a bandeira ao lado de cada mensagem recebida. Nenhuma ação em
  texto sublinhado. Abrir uma conversa anônima passa a marcar como lidas as mensagens
  recebidas nela (`mensagens_anonimas.lida_em`, que já existia fora do grant da API): a data
  serve só para a contagem de novas de quem recebeu e o outro lado nunca a vê. Mensagens
  anônimas antigas contam como novas até a primeira abertura da conversa.
- Nova organização do site (plano de usabilidade, fatias 2 e 3). Dentro de um grupo, cinco
  abas fixas: Início, Minha lista, Quem tirei, Mural e Turma (no celular, barra presa no
  rodapé com ícone e rótulo; no computador, abas sob o nome do grupo). Quem tirei aparece
  desde antes do sorteio, trancada com cadeado e a explicação "Abre depois do sorteio"; para
  quem não entra no sorteio, Minha lista e Quem tirei não aparecem. O nome do grupo, a
  engrenagem "Organizar o grupo" (só quem organiza) e o ⋮ com "Sair do grupo" moram no
  cabeçalho do grupo (`app/(logado)/grupos/[id]/layout.tsx`, que faz a mesma checagem de
  membro das páginas: quem não é do grupo continua recebendo 404). Subpáginas (organizar,
  editar, copiar, casais, convidar, conversas, Amigos Kids) seguem com Voltar e sem abas.
- O menu (gaveta no celular, barra lateral a partir de 1100px) só troca de contexto: Meus
  grupos com a lista dos grupos (o atual em negrito), Criar grupo, Entrar com código, Ajuda e
  Fale conosco, cada um com ícone. Saíram as páginas do grupo e o item Avisos (fica o sino).
- Casco do computador: a barra lateral branca ocupa a altura toda, com o logo no topo e uma
  borda fina; o cabeçalho verde fica só sobre o conteúdo, e o conteúdo começa a 48px da
  barra, numa grade de até 1080px (listas, conta e avisos em 640px).
- Início do grupo: para quem organiza, o próximo passo é o da organização (convidar,
  sortear com lembrete e "Convidar mais gente", avisar a turma, copiar) e o passo pessoal
  vira linha clicável abaixo. "Neste grupo" virou "Resumo" (turma, listas prontas, sorteio
  e, com ele ligado, Amigos Kids). Botões de abrir a porta e criar a lista em dourado.
- Nomes: "Seus calendários" virou "Meus grupos"; "Contando os dias", "Deste ano"; "Montar o
  calendário do grupo", "Criar grupo"; "Minha porta", "Quem tirei"; "Quem está no grupo",
  "Turma"; "Chame a turma", "Convidar" (botão em Turma e no Início; a página continua);
  "Mural do grupo", "Mural"; "Organizar o grupo", "Organizar". Nenhuma rota mudou.
- Administração sem ação em texto sublinhado: as medidas da ficha (Restringir, Suspender,
  Encerrar as sessões e, por último em vermelho, Banir), Desfazer a medida, Tirar o papel e
  Encerrar sem resposta ficam num menu ⋮, cada uma com diálogo de confirmação e motivo. A
  auditoria pagina com botões ‹ ›. No Amigos Kids, "Tirar {criança}" virou lixeira com
  confirmação.
- Política de privacidade: nova seção "O que a administração vê" e novos dados na tabela
  (atendimentos do Fale conosco, e-mail de contato de quem escreve sem login, medidas da
  administração, resumo cifrado da identidade banida), com os prazos de cada um. Termos de
  uso: bandeira de denunciar, Fale conosco e as medidas da administração, com pedido de
  revisão. A versão dos termos não mudou; cabe ao dono decidir se pede novo aceite.
- Correções P1 da auditoria de usabilidade: a página não encontrada mostra um cabeçalho só
  (o logado, para quem tem sessão) e um botão dourado legível ("Meus grupos" ou "Ir para o
  início"); a Ajuda separa as perguntas com respiro e fio e não hifeniza mais; Minha conta
  põe "Salvar" a 32px dos campos e todos os botões na mesma largura; em Meus grupos o rótulo
  do código ficou legível e cada grupo virou linha clicável com selo de estado ("Falta
  sortear", "Esperando o sorteio", "Falta abrir a porta", "Sorteio feito"); na área
  logada, a folha branca vai até o fim da tela em página curta.
- Ações de linha viraram botões de ícone, com nome acessível, dica ao parar o mouse e área
  de toque de 44px: lixeira para tirar casal e apagar recado (com confirmação em diálogo),
  ícone de copiar ao lado do link do convite, setas girando para gerar código novo (com
  confirmação), setas para subir e descer um desejo. "Sair do grupo" foi para o ⋮ ("Opções
  do grupo") ao lado do voltar da página do grupo. "Mandar mensagem anônima", o lembrete
  para quem está sem lista e "Criar minha lista de desejos" no aviso viraram botões; "Ver
  na loja" ganhou ícone de link externo; "Liberar" virou botão pequeno; cada aviso com
  destino virou linha inteira clicável. O voltar ("‹ nome") é uma seta sem sublinhado. O ⋮
  da lista de participantes virou o componente comum `MenuDeOpcoes`, sem mudar o
  comportamento.
- O menu da conta do administrador mostra Painel e Atendimentos no lugar de Denúncias. A
  denúncia de mensagem com nome guarda quem escreveu, que a administração só abre com motivo
  (emenda da RN-44, decisão do dono). As ações da administração na auditoria passam a se
  chamar `admin.*`. Restrição, suspensão e banimento valem em todas as ações de escrita
  (recado, mensagens, criar, editar e entrar em grupo, sortear).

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

- Editar os dados do grupo (nome, descrição, capa, limite, data, valor, local, regras, entrar pelo celular) dava erro desde a auditoria do grupo: o gatilho `privado.eventos_do_grupo()` montava a lista de campos de um jeito que o Postgres recusava. A migração `20261218000170` troca por `array_append`; já aplicada em produção.

- Convite: quem abria o link do convite e fazia login pelo "Entrar" do topo (ou pelo Google
  direto), sem tocar em "Entrar no grupo", terminava o cadastro e o celular sem entrar no grupo.
  Agora abrir o convite sem estar logado já guarda o convite por 2 horas (`proxy.ts`), e Meus
  grupos leva para `/entrar-no-grupo` enquanto houver convite guardado: quem se cadastrou a
  partir do convite entra no grupo, venha por onde vier.
- Avisos: a lista e o contador ignoram tipos de aviso que esta versão não conhece. Antes, um
  aviso de tipo mais novo (num rollback, por exemplo) derrubava a página de avisos.

- Avisos: um tipo de aviso que o código não conhece (gravado por uma versão mais nova, por
  exemplo depois de voltar uma publicação) não derruba mais a tela de avisos; aparece como
  "Tem novidade em <grupo>.".
- Amigos Kids, dividir o cuidado: o aviso de convite já respondido ou cancelado diz isso e
  perde os botões; em "Dados de Alice", "Convite enviado para Carla." fica na tela até a
  resposta.
- A página de avisos e o sino não quebram mais com um tipo de aviso que a versão no ar não
  conhece (gravado por uma versão mais nova, antes de um rollback): aparece "Novidade em
  {grupo}.".
- `/entrar` não diz mais que o site não pede telefone: o celular passou a ser pedido de toda
  conta (spec 0004).

- Menu da conta não fica mais por baixo das portinhas; apelido visível no celular; logo em
  320 px; contador do sino no desktop; respiro do lembrete; nomes de grupo em Meus grupos
  no celular; "1 pessoa"; alvos de toque de 44 px; faixa verde no fim das páginas.
- A gaveta passa a mostrar o grupo recém-criado ou em que a pessoa acabou de entrar.
- Mensagens do grupo sem mais ninguém: o link "Chame a turma" vira o botão "Convidar", como
  na Turma.
- Caixa de mensagens no computador: alinhada à grade das outras páginas (a 48 px da barra
  lateral, coluna de 640 px), sem o cartão centralizado.

### Corrigido

- "Abrir convite" sem código não deforma mais o botão: largura estável e o erro aparece
  embaixo do campo, também em Meus grupos.

### Segurança

- `denuncias` e `auditoria` não respondem mais pela API, nem a token de administrador: a
  política antiga confiava na claim do token, que vale até 1 hora depois de o papel cair
  (spec 0003, RN-226). Conta suspensa ou banida deixa de ler os grupos pela API na hora.
  Scanner novo `scripts/scan/scan-admin-sigilo.sh`: a administração não lê pares, desejos
  nem mensagens anônimas.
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
