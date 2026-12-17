# 0002. Amigos Kids: o amigo secreto das crianças dentro do grupo

| | |
| --- | --- |
| **Status** | Aprovada em 17/12/2026 |
| **Data** | 17/12/2026 |
| **Versão alvo** | 0.4.0, publicada em fatias (seção 10) |
| **Depende de** | `specs/0001-amigos-de-sorte.md`, inclusive o Adendo 1 (mensagens privadas) |
| **Nível de segurança** | N3, com dado de criança (LGPD, art. 14). Textos legais saem como rascunho, pendentes de revisão jurídica |
| **Serviços pagos** | Nenhum. Tudo grátis, para todos |

Pedido do dono: "dentro dos grupos poderia ter uma opção de criar grupo Amigos Kids, para os pais cadastrarem seus filhos e fazerem um subgrupo gerenciado por eles, onde eles interagem com os outros pais e amigos secretos dos filhos. Muitas vezes os pais de bebês e crianças querem fazer o amigo secreto das crianças separado dos adultos. Nele seria interessante informar o nome da criança e a idade. O nome do responsável é um dos pais que está no grupo. Ele só vê o Amigos Kids se o Admin do grupo ativar a opção para existir esse subgrupo."

A numeração continua a da spec 0001: RF-080 em diante, RN-46 em diante, CT-080, CT-INT-010, CT-SEC-131 e CT-MIG-012 em diante. As 12 regras do `AGENTS.md` valem sem exceção. Onde esta spec diz "como no adulto", vale a regra citada da 0001, trocando pessoa por criança.

## 1. Objetivo

Quem organiza o grupo liga o Amigos Kids. A partir daí, cada adulto do grupo cadastra as crianças da casa (nome e idade), as crianças são sorteadas entre si em um sorteio separado do dos adultos, e o responsável faz tudo no lugar da criança: abre a porta dela, cuida da lista de desejos e conversa com os outros responsáveis. Ninguém, nem quem organiza, vê quem tirou quem.

## 2. A dinâmica, em uma página

1. **Ligar.** Em "Organizar o grupo", quem organiza toca em "Ligar o Amigos Kids". Desligado, o Amigos Kids não existe para ninguém: não há cartão, item de menu nem rota (tudo responde 404).
2. **Cadastrar.** Qualquer pessoa do grupo cadastra uma criança: como ela é chamada, a idade e o aceite do responsável. A criança não tem conta, não tem login e não entra no site. Quem cadastra é o responsável por ela.
3. **Dividir o cuidado.** O responsável convida uma segunda pessoa do grupo (a mãe, o pai, a avó) para cuidar da mesma criança. Os dois veem e fazem as mesmas coisas por ela. No máximo 2 responsáveis por criança.
4. **Sortear.** Quem organiza o Amigos Kids sorteia as crianças quando quiser, com pelo menos 3. Criança só tira criança. Por padrão, irmãos (crianças com um responsável em comum) não se tiram; quem organiza o grupo pode ligar "Irmãos podem se tirar" (RN-55). Quem organiza o Amigos Kids pode marcar outros pares que não se tiram. O sorteio das crianças não depende do sorteio dos adultos: pode vir antes, depois, ou existir sozinho.
5. **Abrir a porta.** Cada criança tem a própria porta. Só os responsáveis por ela abrem e veem o nome que ela tirou, de preferência com a criança ao lado.
6. **Presentear.** Quem tirou vê a lista de desejos e a idade da criança sorteada, e conversa com o responsável dela sem se identificar ("Amigo secreto de Alice"). Para falar com nome, usa as mensagens privadas que o grupo já tem.
7. **Conversar entre responsáveis.** O Amigos Kids tem um mural próprio, visto só pelos responsáveis, para combinar valor, lugar e hora.
8. **Encerrar.** O Amigos Kids fecha junto com o grupo e fica só para leitura. Os dados das crianças são apagados nos prazos da seção 6.

### Vocabulário

| Termo na tela | Significado | Nunca use |
| --- | --- | --- |
| Amigos Kids | O amigo secreto das crianças dentro de um grupo. Sempre com as duas maiúsculas | subgrupo, grupo infantil, módulo |
| criança | Quem é sorteada no Amigos Kids. De 0 a 12 anos | menor, dependente, filho (a pessoa pode ser avó, tio, madrinha) |
| responsável | O adulto do grupo que cadastrou a criança ou aceitou dividir o cuidado | tutor, guardião, dono |
| dividir o cuidado | Convidar o segundo responsável | corresponsável, compartilhar acesso |
| quem organiza o Amigos Kids | Quem sorteia as crianças. No início, quem organiza o grupo | admin, moderador |
| porta da Alice | A revelação de quem a Alice tirou | porta kids |
| Amigo secreto de Alice | O lado sem nome da conversa, para quem cuida da Alice | remetente, anônimo |

No código, tudo leva o prefixo `kids` (tabelas `kids_*`, `actions/kids.ts`, `lib/dados/kids*.ts`). O termo interno para o conjunto é "roda kids"; ele não aparece em tela.

## 3. Decisões de desenho

Cada linha é uma decisão tomada. As que só o dono pode tomar estão repetidas na seção 11.

| Tema | Decisão | Por quê |
| --- | --- | --- |
| Quem cadastra | Qualquer membro do grupo, inclusive quem só organiza e quem não participa do sorteio dos adultos | O responsável é "um dos pais que está no grupo". Não exigir participação no sorteio adulto atende quem só vem pela criança |
| Dados da criança | `nome` (primeiro nome ou apelido, 2 a 24 caracteres) e idade (`valor` e `unidade`: 0 a 23 meses ou 1 a 12 anos) | Mínimo para presentear: saber quem é e o que serve para a idade. Idade em meses porque presente de bebê de 4 meses e de 20 meses é outro |
| O que não se coleta | Sobrenome, data de nascimento, foto, sexo, escola, tamanho de roupa em campo próprio, observação livre na ficha | Data de nascimento identifica mais do que a idade e não melhora o presente. Tamanho e gosto vão na lista de desejos, que só quem tirou lê |
| Limites | 6 crianças por responsável por grupo; 100 crianças por grupo; 2 responsáveis por criança | Cobre família grande e segura abuso. O algoritmo já aguenta 200 |
| Limite do grupo | Criança **não** conta no limite de 3 a 200 nem no número de participantes da página pública | O limite conta contas que entraram pelo convite. Contar crianças mudaria um número público e revelaria que há crianças |
| Quem vê a lista de crianças | **Todo o grupo** (decisão do dono, 17/12/2026): qualquer membro vê o primeiro nome, a idade e os responsáveis de cada criança. Nunca sobrenome, data de nascimento ou foto, que não são coletados. Fora do grupo, nada | O grupo já entra por convite e cada família quer saber para quem é o amigo secreto. A fronteira real é o grupo; filtrar por responsável seria só barreira de conforto, já que qualquer membro entra na lista ao cadastrar uma criança. A lista de desejos, o par e as conversas continuam restritos (seção 8) |
| Página pública do convite | **Nada** sobre o Amigos Kids. Nem selo, nem contagem, nem nome | RF-016 lista o que é público e criança não entra. Quem organiza escreve na descrição, se quiser |
| Quem sorteia as crianças | Quem organiza o grupo. Ela pode passar a organização do Amigos Kids a um responsável (RF-095) | Atende "gerenciado por eles" sem criar dois poderes ao mesmo tempo. Ligar e desligar fica sempre com quem organiza o grupo |
| Sorteio separado | Tabelas e estado próprios (`aberto`, `sorteado`). Mesmo dia de troca do grupo; valor do presente e um "combinado" próprios e opcionais | Presente de criança costuma ter outro valor. Data própria criaria conflito com o encerramento automático do grupo |
| Irmãos | Por padrão não se tiram. Quem organiza o grupo decide, com a chave "Irmãos podem se tirar" na organização do Amigos Kids, desligada por padrão (decisão do dono, 17/12/2026). "Irmãos" são crianças com pelo menos um responsável aceito em comum | Desligada, o mesmo adulto nunca fica nos dois lados do par nem do canal anônimo. Ligada, famílias pequenas conseguem sortear, e o preço é dito na tela: os responsáveis vão saber quem tirou cada irmão, e a conversa sem nome entre irmãos fica fechada (RN-59) |
| Mínimos | 3 crianças e, para cada uma, pelo menos 2 crianças possíveis (regra das duas opções da RN-27) | Com 2 crianças não há segredo. A regra das duas opções impede forçar um par. Com irmãos excluídos, ela barra "2 irmãos e 1 primo"; com "Irmãos podem se tirar" ligada, essa família sorteia |
| Número ímpar | Não importa. O sorteio é uma roda, não pares fechados | Igual ao adulto |
| Ano passado | Mesma regra flexível e silenciosa do adulto: só com 6 crianças ou mais e 3 opções para cada uma. A criança é ligada à do ano anterior quando o responsável usa "Trazer do ano passado" | Mesmo motivo da RN-27, passo 4: avisar revelaria o par antigo |
| Reuso | Tabelas novas `kids_*`. O serviço puro `sortear()` é reutilizado sem mudança. Nenhuma coluna nova em `atribuicoes`, `mensagens_anonimas` ou `mensagens_privadas` | Mexer na tabela do segredo dos adultos arriscaria a regra 2 e a compatibilidade com o código anterior |
| Desligar | Apaga na hora crianças, listas, mural kids e conversas, com confirmação que nomeia a perda. Com o sorteio das crianças feito, o botão fica travado até desfazer o sorteio | Dado de criança não fica escondido "para o caso de religar". Dois passos evitam perder o sorteio por toque errado |
| Criança em dois grupos | Dois cadastros independentes. Não existe "meus filhos" na conta | Nenhum dado de criança fora de um grupo; sair do grupo apaga tudo dela ali |

## 4. Requisitos funcionais

**F. Amigos Kids**

| # | Requisito |
| --- | --- |
| RF-080 | Quem organiza o grupo liga o Amigos Kids em "Organizar o grupo". Desligado, nenhum membro vê cartão, item de menu ou rota do Amigos Kids. Ao ligar, todos os membros são avisados. |
| RF-081 | Quem organiza o grupo desliga o Amigos Kids. Tudo o que ele contém é apagado, e os responsáveis são avisados. Com o sorteio das crianças feito, é preciso desfazer o sorteio antes. |
| RF-082 | Qualquer membro cadastra uma criança com nome, idade e o aceite de responsável, e passa a ser o responsável por ela. Até 6 crianças por responsável e 100 por grupo. |
| RF-083 | O responsável edita o nome e a idade da criança e a tira do Amigos Kids. Depois do sorteio das crianças, só quem organiza o Amigos Kids tira uma criança, e isso desfaz o sorteio. |
| RF-084 | O responsável convida outra pessoa do grupo para dividir o cuidado da criança. A pessoa aceita ou recusa. Cada criança tem no máximo 2 responsáveis, e qualquer um dos dois deixa de cuidar quando quiser, antes do sorteio. |
| RF-085 | Todo membro do grupo vê a lista de crianças, com primeiro nome, idade e responsáveis. Se a lista de desejos de cada criança está pronta, só os responsáveis e quem organiza veem. Fora do grupo, nada, nem na página pública do convite. |
| RF-086 | Por padrão, irmãos não se tiram. Quem organiza o grupo liga ou desliga "Irmãos podem se tirar" enquanto o Amigos Kids está `aberto`. Quem organiza o Amigos Kids marca outros pares de crianças que não se tiram. Todos os responsáveis veem a lista completa de quem não se tira e o estado da chave. |
| RF-087 | Quem organiza o Amigos Kids sorteia as crianças quando quiser, com pelo menos 3, sem depender do sorteio dos adultos. Criança só tira criança, nunca a si mesma nem um par marcado, e só tira um irmão com "Irmãos podem se tirar" ligada. Sorteio impossível é explicado e nada é gravado. |
| RF-088 | Ninguém vê quem tirou quem no Amigos Kids: nem quem organiza, nem o administrador do site. O responsável vê só o nome que cada criança dele tirou. |
| RF-089 | Quem organiza o Amigos Kids desfaz o sorteio ou sorteia de novo. As conversas do sorteio anterior são apagadas e todos os responsáveis são avisados do número do sorteio. |
| RF-090 | O responsável descobre quem a criança tirou tocando na porta dela. O nome não aparece antes do toque, e a porta fecha de novo. |
| RF-091 | O responsável mantém a lista de desejos da criança, com até 20 itens. A lista é vista só pelos responsáveis dela e, depois do sorteio, pelos responsáveis de quem a tirou. |
| RF-092 | Os responsáveis de quem tirou e os responsáveis de quem foi tirada conversam sem que o lado de quem tirou seja identificado. Quem recebe silencia a conversa e denuncia uma mensagem. |
| RF-093 | Da lista de crianças e da porta aberta, o responsável manda mensagem com nome ao responsável de outra criança, pelas mensagens privadas do grupo (RF-052). Para a criança sorteada, o caminho padrão é a conversa sem nome. |
| RF-094 | Os responsáveis publicam recados no mural do Amigos Kids, com o próprio apelido, vistos só pelos responsáveis e por quem organiza. |
| RF-095 | Quem organiza o grupo passa a organização do Amigos Kids a um responsável, e a retoma quando quiser. |
| RF-096 | Quando o único responsável por uma criança sai do grupo, é removido ou exclui a conta, a criança sai junto. Se o sorteio das crianças estava feito, ele é desfeito e os responsáveis são avisados. Se a criança tem outro responsável, ela fica e nada muda. |
| RF-097 | O site avisa os responsáveis do sorteio, das mensagens e dos convites para dividir o cuidado, e lembra quem não abriu a porta ou não escreveu a lista. Quem organiza recebe o texto pronto para o WhatsApp, sem nome de criança. |
| RF-098 | O Amigos Kids encerra junto com o grupo e fica só para leitura. Em natais passados, o responsável vê quem cada criança dele tirou. A exportação de dados inclui as crianças da pessoa. O responsável apaga os dados da criança a qualquer momento, mesmo com o grupo encerrado. |
| RF-099 | No grupo copiado, o Amigos Kids nasce ligado e vazio. O responsável traz a criança do ano passado com um toque, confirma a idade e aceita de novo. Quando dá, o sorteio evita repetir os pares do ano anterior, sem avisar. |

## 5. Regras de negócio

### Ligar, desligar e organizar

- **RN-46.** Ligar cria a linha de `kids_rodas` do grupo (`status = 'aberto'`, `irmaos_podem_se_tirar = false`). Só quem organiza o grupo, com o grupo `aberto` ou `sorteado`. Grupo `encerrado` não liga. Cria o aviso `kids_ligado` para todos os membros. `exigirKidsAtivo(grupoId)` roda em toda página e ação do Amigos Kids: sem a linha, **404**, igual ao de um grupo que não existe.
- **RN-47.** Desligar apaga a linha de `kids_rodas` e, por cascata, tudo o que é `kids_*` do grupo. Confirmação por digitação da palavra "desligar", com o texto: "Desligar o Amigos Kids apaga as 6 crianças cadastradas, as listas de desejos e o mural dos responsáveis. Não dá para desfazer." Com `status = 'sorteado'`, a ação recusa: "O sorteio das crianças já foi feito. Desfaça o sorteio antes de desligar." Avisa os responsáveis (`kids_desligado`). Grava `auditoria` com a ação e o grupo, nunca nome de criança.
- **RN-48.** Quem organiza o Amigos Kids é `kids_rodas.organizador_id`; nulo quer dizer "quem organiza o grupo". Só quem organiza o grupo passa e retoma a organização, e só para um responsável com criança aceita no grupo. Se a pessoa escolhida deixa de ser responsável ou sai do grupo, a coluna volta a nulo. `exigirOrganizadorKids(grupoId)` aceita a pessoa da coluna ou, com a coluna nula, quem organiza o grupo. Quem organiza o grupo continua vendo a lista e podendo tirar uma criança (moderação), mas, com a organização passada, não sorteia.
- **RN-49.** Estados do Amigos Kids. `aberto`: cadastro, edição, dividir o cuidado, pares que não se tiram e a chave "Irmãos podem se tirar" liberados; sem porta nem conversa. `sorteado`: cadastro novo, saída de criança pelo responsável, dividir o cuidado e pares ficam travados; porta e conversas abertas. Grupo `encerrado`: tudo só para leitura, qualquer que seja o estado do Amigos Kids. O estado do sorteio dos adultos não muda nada aqui, com uma consequência que a tela explica: depois do sorteio dos adultos o convite fecha, então nenhuma família nova entra, mas quem já está no grupo ainda cadastra crianças.
- **RN-50.** Encerramento. A tarefa diária passa a encerrar também o grupo `aberto` **sem** `data_troca` que tenha sorteio kids ativo há mais de 90 dias (hoje esse grupo nunca encerraria). As outras transições da RN-08 não mudam.

### Crianças e responsáveis

- **RN-51.** Cadastro, pela via 2, em transação: `exigirMembro`, `exigirKidsAtivo`, estado `aberto`, limites conferidos com a linha de `kids_rodas` travada (`FOR UPDATE`). Grava a criança, o responsável (`aceito_em = now()`), a versão e a data do aceite. Nome: 2 a 24 caracteres, texto puro, sem sobrenome (a ajuda do campo pede, o servidor não tem como conferir). Idade: `meses` de 0 a 23 ou `anos` de 1 a 12 (idade máxima de 12 anos, decisão do dono; a partir dos 13, a pessoa entra no grupo com a própria conta). Exibição por `formatarIdade` em `lib/servicos/kids.ts`: "menos de 1 mês", "1 mês", "8 meses", "1 ano", "5 anos". Limite de taxa: 10 cadastros por hora por pessoa.
- **RN-52.** Aceite do responsável. Caixa obrigatória, desmarcada por padrão, com o texto da seção 6. Sem ela, nada é gravado. A versão do texto fica em `kids_criancas.consentimento_versao`. Mudou o texto, muda a versão; cadastros antigos não são reabertos.
- **RN-53.** Editar e tirar. Qualquer responsável aceito edita nome e idade enquanto o grupo não está `encerrado` (corrigir erro de digitação não mexe no sorteio). Tirar a criança: com `aberto`, qualquer responsável aceito, com a confirmação "Tirar a Alice do Amigos Kids apaga a lista de desejos dela."; com `sorteado`, o responsável vê "O sorteio das crianças já foi feito. Fale com quem organiza o Amigos Kids para tirar a Alice.", e quem organiza o Amigos Kids (ou o grupo) tira com a confirmação "Tirar a Alice desfaz o sorteio das crianças. Você vai precisar sortear de novo.", desfazendo e apagando na mesma transação. Com o grupo `encerrado`, o responsável usa "Apagar os dados da Alice", que apaga a criança, a lista, os pares e as conversas em que ela está, sem desfazer nada.
- **RN-54.** Dividir o cuidado. Um responsável aceito escolhe outro membro do grupo na lista de participantes. Grava `kids_responsaveis` com `aceito_em` nulo e cria o aviso `kids_convite_responsavel`. A pessoa convidada aceita (marcando "Também sou responsável por esta criança", com o mesmo texto de aceite) ou recusa (a linha é apagada). Convite pendente não dá acesso a nada além do nome e da idade daquela criança no próprio convite, e não conta como irmão. Só com o Amigos Kids `aberto`. Máximo de 2 linhas por criança, pendente incluída. Qualquer responsável aceito deixa de cuidar; se era o último, vale a RN-56.
- **RN-55.** Irmãos. Duas crianças são irmãs para o sorteio quando têm pelo menos um responsável **aceito** em comum, calculado na hora do sorteio por `paresDeIrmaos()` (função pura em `lib/servicos/kids.ts`). A chave `kids_rodas.irmaos_podem_se_tirar` (padrão desligada) decide se esses pares entram nas exclusões. Só quem organiza o grupo muda a chave, só com o Amigos Kids `aberto`; o sorteio copia o valor em `kids_sorteios.irmaos_podem_se_tirar`, e é essa cópia que vale para o sorteio feito. Desligada, a tela "Quem não se tira" mostra os irmãos com o rótulo "da mesma casa", junto dos pares marcados por quem organiza. Ligada, a tela diz "Irmãos podem se tirar. Os responsáveis vão saber quem tirou cada irmão." e a chave tem a ajuda: "Ligado, o adulto que cuida de dois irmãos abre as duas portas e fica sabendo quem tirou cada um. A conversa sem nome entre irmãos fica fechada, porque o mesmo adulto estaria dos dois lados."
- **RN-56.** Saídas. Ao apagar um membro (sair, ser removido, excluir a conta), as linhas dele em `kids_responsaveis` saem por cascata. Criança sem nenhum responsável aceito é apagada. Se havia sorteio kids ativo e uma criança dele foi apagada, o sorteio é cancelado (motivo `crianca_saiu` ou `conta_excluida`), as atribuições e conversas dele são apagadas e os responsáveis recebem `kids_sorteio_desfeito`. Isso vale em duas camadas: a ação faz tudo na transação, com os avisos, e gatilhos no banco garantem o mesmo resultado se a ação falhar (seção 8). Na tela:
  - Participante que tenta sair com o grupo `aberto` e o Amigos Kids `sorteado`, sendo o único responsável por alguma criança: bloqueado, "O sorteio das crianças já foi feito. Fale com quem organiza para sair."
  - Quem organiza remove essa pessoa: a confirmação soma a frase "Isso também tira a Alice e o Theo do Amigos Kids e desfaz o sorteio das crianças."
  - Excluir conta (RN-38, passo 1): a tela lista as crianças que sairão junto.

### Sorteio

- **RN-57.** Quem não se tira. `kids_exclusoes`, só quem organiza o Amigos Kids, com `aberto`, até 50 pares. Visível a todo o grupo, como a lista de crianças e como na RN-25.
- **RN-58.** Sorteio kids. `fazerSorteioKids`, em transação pela via 2: trava `kids_rodas` com `FOR UPDATE`, exige `aberto` e grupo não encerrado; carrega as crianças com pelo menos um responsável aceito; monta as exclusões (irmãos da RN-55, só com a chave desligada, mais `kids_exclusoes`); copia a chave em `kids_sorteios.irmaos_podem_se_tirar`; chama `sortear()` de `lib/servicos/sorteio.ts` **sem alterar o serviço**, com `id` da criança e o nome no lugar do apelido, e `crypto.randomInt`; grava `kids_sorteios` e `kids_atribuicoes`; muda para `sorteado`; cria os avisos; grava `auditoria` sem pares. A resposta nunca contém pares e nenhum log os registra. Antes de confirmar, quem organiza vê quantas crianças, quantos pares que não se tiram e quantas sem lista.
- **RN-59.** Invariante do segredo. Com `kids_sorteios.irmaos_podem_se_tirar` desligada (o padrão), em toda atribuição kids gravada quem tira e quem recebe **não têm nenhum responsável aceito em comum**: o serviço garante pela exclusão de irmãos, a ação confere de novo antes de gravar e aborta se falhar, e o gatilho do banco recusa. É o que impede um adulto de estar nos dois lados de um par ou de uma conversa. Com a chave ligada, o par entre irmãos é permitido, e a invariante passa a ser a da conversa: **nenhuma conversa sem nome (RN-65) existe entre duas crianças com responsável aceito em comum**. A ação de enviar recusa ("Alice e Theo são da mesma casa. Conversem por perto."), a porta não mostra "Escrever sem me identificar" para esse par, e quem cuida da criança sorteada não vê a conversa "Amigo secreto de Theo" quando o lado de lá é da mesma casa. O gatilho de `kids_atribuicoes` só aceita par com responsável em comum quando o sorteio tem a chave ligada. Troca assumida e dita na tela: o adulto comum sabe quem tirou cada irmão; os outros responsáveis e quem organiza continuam sem ver par alheio.
- **RN-60.** Mensagens de erro para quem organiza o Amigos Kids:
  - Menos de 3: "Precisa de pelo menos 3 crianças para sortear. Chame mais uma família e tente de novo."
  - `opcoes_insuficientes`: "Com irmãos e pares que não se tiram, a Alice só teria uma criança para tirar. Chame mais uma família ou tire um par da lista."
  - `inviavel`: "Com essas regras não dá para fechar o sorteio das crianças. Chame mais uma família ou tire um par da lista."
- **RN-61.** Desfazer e sortear de novo, como na RN-30: cancela com motivo, apaga `kids_atribuicoes` e `kids_mensagens` do sorteio, avisa todos os responsáveis com o número do sorteio. Limite: 5 sorteios kids por grupo a cada 24 horas, contado à parte do sorteio dos adultos. Desfazer ou refazer o sorteio dos adultos não toca no das crianças, e o contrário também.
- **RN-61b.** Sorteio das crianças mais à mão (pedido do dono, 17/12/2026). Na confirmação do sorteio dos adultos, quem organiza o Amigos Kids vê a caixa "Sortear as crianças do Amigos Kids junto", marcada quando há pelo menos 3 crianças com responsável e o sorteio das crianças ainda não foi feito; nos outros casos, desmarcada e travada, com o motivo. Marcada, a mesma ação sorteia as crianças **depois** de gravar o sorteio dos adultos, fora da transação deles, com as regras, o limite e os avisos da RN-58 a RN-61. Se as crianças não fecharem, o sorteio dos adultos continua valendo e a tela diz que as crianças ficaram para sortear no Amigos Kids. No início do Amigos Kids, quem organiza o Amigos Kids tem o botão "Sortear as crianças" e, depois do sorteio, "Sortear as crianças de novo" e "Desfazer o sorteio das crianças", como na organização. Para os outros, nada muda.
- **RN-62.** Ano passado. No grupo com `grupo_origem_id`, o formulário de cadastro mostra "Trazer do ano passado" com as crianças de que a pessoa era responsável aceita no grupo de origem, se ainda existirem. O toque preenche o nome, deixa a idade em branco, exige novo aceite e grava `kids_criancas.origem_id`. Com `kids_rodas.evitar_par_anterior` ligado, o sorteio passa como `paresAnteriores` os pares do último sorteio kids ativo do grupo de origem, traduzidos por `origem_id`. Vale a mesma regra flexível e silenciosa (6 crianças ou mais, 3 opções para cada uma), sem aviso por sorteio. A página de organização mostra sempre "Quando dá, o sorteio evita repetir os pares do ano passado."

### Porta, lista e conversas

- **RN-63.** Porta da criança, como na RN-32. `abrirPortaKids(grupoId, criancaId)` exige que a sessão seja de um responsável aceito daquela criança (`exigirResponsavel`), senão 404. Lê pela via 1 a linha de `kids_atribuicoes`, a ficha e a lista de desejos da criança sorteada e os apelidos dos responsáveis dela; grava `revelado_em` na primeira vez. O nome não vem no HTML inicial. `Cache-Control: no-store`. Com dois responsáveis, os dois abrem; `revelado_em` é um só.
- **RN-64.** Lista de desejos da criança, como na RN-23: até 20 itens, mesmos campos e limites, sem foto. Escrita pela via 2 depois de `exigirResponsavel`. A ajuda da tela diz: "Vale tamanho de roupa, personagem preferido, o que ela já tem. Não escreva endereço nem dado de saúde."
- **RN-65.** Conversa sem nome, como na RN-33 e na RN-34. Uma conversa por criança sorteada e por sorteio: `(kids_sorteio, presenteada)`. Rotas sem id do outro lado: `[criancaId]` é sempre uma criança **da própria pessoa**, e o servidor resolve o resto pela sessão. Em "para quem tirou", a conversa é a da criança que a minha tirou; em "de quem tirou", é a da minha criança. `kids_mensagens` não tem coluna de autor. A leitura sai só de `lib/dados/kids-mensagens.ts`, com texto, data e `minha` (verdadeiro quando a mensagem é do meu lado; com dois responsáveis, o lado é dos dois). Nunca id, nome ou apelido do outro lado. Na tela de quem cuida da criança sorteada, o outro lado é "Amigo secreto de Alice"; na tela de quem tirou, é "Responsável por Pedro" (ele já sabe quem são pela porta). Avisos: "O Amigo secreto de Alice te escreveu" e "O responsável por Pedro respondeu". Texto de 1 a 500 caracteres, cifrado com a mesma chave; 30 mensagens por dia por conversa e por lado.
- **RN-66.** Silenciar e denunciar, como na RN-35. Qualquer responsável da criança sorteada silencia (`kids_atribuicoes.silenciada_em`). A denúncia copia só o texto em `denuncias.alvo_texto` com `tipo = 'mensagem_kids'`; o administrador vê o texto e o grupo, nunca criança nem adulto.
- **RN-67.** Mensagem com nome. O Amigos Kids não cria canal com nome: usa `rota.conversaPrivada(grupoId, membroId)` do Adendo 1. Na lista de crianças, cada apelido de responsável é um link "Mandar mensagem". Na porta aberta, o botão principal é "Escrever sem me identificar" (a conversa da RN-65) e o secundário é "Mandar com meu nome para a Juliana", com o alerta do RF-053: "Isso não revela que a Alice tirou o Pedro, mas o que você escrever pode." A RN-42 continua valendo: `mensagens_privadas` não ganha coluna nem marca do Amigos Kids, e o bloqueio da RN-43 vale igual.
- **RN-68.** Mural do Amigos Kids, como na RN-24, em `kids_recados`: 1 a 500 caracteres, 30 por página, 10 por minuto por pessoa. Leem e publicam só os responsáveis aceitos e quem organiza (`privado.eh_do_kids`), mesmo com a lista de crianças aberta a todo o grupo. Apaga o autor e quem organiza o Amigos Kids ou o grupo. Denúncia de recado usa o tipo `recado` que já existe.

### Avisos e ciclo de vida

- **RN-69.** Tipos novos em `notificacoes.tipo`: `kids_ligado`, `kids_desligado`, `kids_convite_responsavel`, `kids_sorteio_feito`, `kids_sorteio_refeito`, `kids_sorteio_desfeito`, `kids_mensagem`, `kids_crianca_removida`, `kids_lembrete_lista`, `kids_lembrete_porta`. `dados` guarda o nome do grupo e, quando o aviso fala da **própria** criança, o `crianca_id`; o nome é lido na hora de mostrar. Se a criança não existe mais, o texto cai para "uma criança sua". **Nenhum aviso, log, linha de auditoria ou denúncia guarda nome de criança**, e nenhum guarda a criança sorteada. Lembretes da tarefa diária: lista vazia a 7 dias da troca; porta fechada 2 dias depois do sorteio kids, uma vez por sorteio. Texto do WhatsApp: "O sorteio do Amigos Kids do <grupo> saiu. Abra a porta de cada criança: <link>".
- **RN-70.** Natais passados e exportação. Em `/grupos`, o grupo encerrado mostra, para o responsável, "A Alice tirou o Pedro" (só o par das próprias crianças). `exportarDados` inclui as crianças de que a pessoa é responsável (nome, idade, grupo), a lista de desejos delas, quem cada uma tirou e as mensagens do lado dela. Nunca quem tirou a criança.
- **RN-71.** Copiar grupo (RN-36). Se o grupo de origem tinha Amigos Kids, o novo nasce com ele ligado, com o valor e o combinado copiados, sem nenhuma criança e sem pares de `kids_exclusoes`.

## 6. Privacidade e dados da criança

O que o site promete sobre o Amigos Kids, para somar a `docs/seguranca.md`:

1. Criança não tem conta e nada dela aparece fora do grupo. Dentro do grupo, aparecem só o primeiro nome, a idade e os responsáveis.
2. Ninguém vê quem tirou quem. O responsável vê só o que as crianças dele tiraram.
3. Quem cuida da criança sorteada não descobre quem escreveu.
4. Sair do grupo, desligar o Amigos Kids ou excluir a conta apaga os dados da criança.

**Texto do aceite (versão `kids-2026-12`, pendente de revisão jurídica):**

> Sou mãe, pai ou responsável legal por esta criança e autorizo o uso do nome e da idade dela neste grupo, só para o amigo secreto. Sei que as pessoas deste grupo veem esses dados, e que posso apagar tudo quando quiser.

O site não tem como conferir o parentesco: o aceite é uma declaração. O risco fica registrado e é contido pelo que a criança guarda (só nome e idade), por quem vê (só o grupo, que entra por convite) e por quem pode tirar a criança da lista (quem organiza). O texto é rascunho, pendente de revisão jurídica (decisão do dono, 17/12/2026), como os Termos.

| Campo | Finalidade | Quem vê | Retenção |
| --- | --- | --- | --- |
| Nome da criança | Saber quem foi tirada | Todo o grupo | Até tirar a criança, desligar o Amigos Kids, o responsável sair ou 24 meses depois do encerramento |
| Idade | Orientar o presente | Todo o grupo | A mesma |
| Vínculo com o responsável | Dar acesso ao adulto certo; regra dos irmãos | Todo o grupo | A mesma |
| Aceite (versão e data) | Provar o consentimento do art. 14 | Só o servidor | A mesma |
| Lista de desejos da criança | Orientar o presente | Responsáveis dela e de quem a tirou | Apagada 90 dias depois do encerramento, ou com a criança |
| Par do sorteio kids | O responsável saber quem a criança tirou; não repetir o par | Só os responsáveis de quem tira | 24 meses depois do encerramento, ou quando o sorteio é desfeito |
| Conversas sem nome (cifradas) | Tirar dúvidas do presente | Os dois lados | 90 dias depois do encerramento, ou quando o sorteio é desfeito |
| Recados do mural kids | Combinar a troca | Responsáveis e quem organiza | 90 dias depois do encerramento |

A política de privacidade, os termos e a tela de exclusão de conta citam esses campos no mesmo commit da fatia que os cria. A frase dos termos sobre menores ganha: "Crianças não usam o site. No Amigos Kids, quem usa é o responsável."

Regras de exposição que a implementação não pode quebrar:

- Página pública, Open Graph, título, sitemap e texto do WhatsApp: nenhum dado de criança.
- A gaveta sabe só `kids: boolean` de cada grupo. Sem contador ligado ao sorteio.
- `quemTirouACrianca()` existe só para entregar aviso e conferir silêncio; o resultado nunca sai do servidor.
- Toda tela com dado de criança traz a linha de quem vê: "Só as pessoas deste grupo veem esta lista. Fora do grupo, ninguém." e "Só os responsáveis pela Alice veem quem ela tirou. Nem quem organiza vê."
- Em roda pequena dá para desconfiar por eliminação, como em qualquer amigo secreto. A ajuda diz isso sem rodeio: "Com poucas crianças, sobra pouco mistério. Quanto mais famílias, melhor o segredo."

## 7. Telas e rotas

Rotas novas em `lib/rotas.ts`, sem query string. Em todas: quem não é membro, Amigos Kids desligado, `[id]` ou `[criancaId]` inválido, ou criança que não é da pessoa respondem **404**.

| Rota | Chave em `rota` | O que faz | Acesso |
| --- | --- | --- | --- |
| `/grupos/[id]/amigos-kids` | `amigosKids` | Início do Amigos Kids: minhas crianças, a lista de todas, atalhos | Membro. A lista (nome, idade, responsáveis) para todo o grupo |
| `/grupos/[id]/amigos-kids/cadastrar-crianca` | `cadastrarCrianca` | Formulário de nome, idade e aceite | Membro, com `aberto` |
| `/grupos/[id]/amigos-kids/[criancaId]` | `crianca` | Ficha da minha criança: porta, lista, conversas, responsáveis | Responsável aceito |
| `/grupos/[id]/amigos-kids/[criancaId]/editar` | `editarCrianca` | Nome, idade, dividir o cuidado, tirar do Amigos Kids | Responsável aceito |
| `/grupos/[id]/amigos-kids/[criancaId]/porta` | `portaDaCrianca` | Revelação | Responsável aceito, com `sorteado` ou encerrado |
| `/grupos/[id]/amigos-kids/[criancaId]/lista-de-desejos` | `listaDaCrianca` | Editar a lista da criança | Responsável aceito |
| `/grupos/[id]/amigos-kids/[criancaId]/mensagens/para-quem-tirou` | `kidsParaQuemTirou` | Conversa com os responsáveis de quem a criança tirou | Responsável aceito |
| `/grupos/[id]/amigos-kids/[criancaId]/mensagens/de-quem-tirou` | `kidsDeQuemTirou` | Conversa com o amigo secreto da criança | Responsável aceito |
| `/grupos/[id]/amigos-kids/quem-nao-se-tira` | `kidsQuemNaoSeTira` | Irmãos e pares marcados | Membro; edição só de quem organiza o Amigos Kids |
| `/grupos/[id]/amigos-kids/mural` | `muralKids` | Mural dos responsáveis | Responsáveis e quem organiza (`exigirDoKids`) |
| `/grupos/[id]/amigos-kids/organizacao` | `organizacaoKids` | Sortear, desfazer, valor e combinado, "Irmãos podem se tirar" (só quem organiza o grupo), tirar criança, passar a organização, botão do WhatsApp | Quem organiza o Amigos Kids ou o grupo |

**Onde aparece fora dessas rotas**

- `/grupos/[id]/organizacao`: seção "Amigos Kids" com "Ligar o Amigos Kids" ou, ligado, o resumo (crianças, estado) e os links "Organizar o Amigos Kids" e "Desligar o Amigos Kids".
- `/grupos/[id]`: cartão "Amigos Kids" em "Neste grupo", só com ele ligado. Sem criança minha: "O amigo secreto das crianças deste grupo. 6 crianças até agora." e "Cadastrar uma criança". Com criança minha: uma linha por criança ("Alice, 5 anos") com o próximo passo ("Escrever a lista", "Abrir a porta da Alice").
- Gaveta (`components/gaveta-de-navegacao.tsx`): item "Amigos Kids" na seção do grupo em foco, depois de "Mensagens", quando `GrupoDoMenu.kids` é verdadeiro.
- `/grupos/[id]/mensagens`: bloco "Amigos Kids", só para responsáveis e depois do sorteio kids, com as duas conversas de cada criança ("Para quem a Alice tirou", "Amigo secreto de Alice").
- `/avisos`: o convite para dividir o cuidado mostra "Aceitar" e "Recusar" no próprio aviso.

**Ações** em `actions/kids.ts` (só ações; auxiliares em `lib/dados/kids*.ts` com `server-only`): `ligarAmigosKids`, `desligarAmigosKids`, `salvarCombinadoKids`, `mudarIrmaosKids`, `passarOrganizacaoKids`, `cadastrarCrianca`, `editarCrianca`, `tirarCrianca`, `convidarResponsavel`, `responderConviteKids`, `deixarDeCuidar`, `salvarParKids`, `apagarParKids`, `fazerSorteioKids`, `sortearDeNovoKids`, `desfazerSorteioKids`, `abrirPortaKids`, `salvarDesejoKids`, `apagarDesejoKids`, `reordenarDesejosKids`, `enviarMensagemKids`, `silenciarConversaKids`, `denunciarMensagemKids`, `publicarRecadoKids`, `apagarRecadoKids`. O usuário vem sempre da sessão; `criancaId` vem da URL e é conferido contra a sessão.

Novos em `lib/acesso-kids.ts` (arquivo próprio, para não misturar com `lib/acesso.ts`): `exigirKidsAtivo`, `exigirDoKids` (responsáveis e quem organiza: mural e organização), `exigirResponsavel(grupoId, criancaId)`, `exigirOrganizadorKids`. A lista de crianças pede só `exigirMembro` e `exigirKidsAtivo`.

**Estados de cada tela**

| Tela | Carregando | Vazio | Erro | Sucesso |
| --- | --- | --- | --- | --- |
| Início do Amigos Kids | Esqueleto de lista | Sem nenhuma criança: "Nenhuma criança por aqui ainda. Cadastre a primeira e chame as outras famílias." com "Cadastrar uma criança". Membro sem criança: a lista de todas e o mesmo botão | Mensagem e "Tentar de novo" | Minhas crianças no topo, depois a lista de todas, com nome, idade e responsáveis |
| Cadastrar criança | Botão desabilitado com "Cadastrando" | Campos vazios, aceite desmarcado | Erro por campo; limite: "Você já cadastrou 6 crianças neste grupo."; sorteado: "O sorteio das crianças já foi feito. Peça a quem organiza para desfazer e cadastre de novo." | Vai para a ficha, com "Escrever a lista da Alice" em destaque |
| Ficha da criança | Esqueleto | Antes do sorteio: "O sorteio das crianças ainda não foi feito. Enquanto isso, escreva a lista da Alice." | Mensagem e "Tentar de novo" | Porta em destaque, lista, conversas, responsáveis |
| Editar criança | Botão desabilitado | não se aplica | Erro por campo; convite: "Essa pessoa já cuida de 6 crianças neste grupo." | "Dados salvos." ou "Convite enviado para o Rafael." |
| Porta da criança | Porta fechada | Sem sorteio: "O sorteio das crianças ainda não foi feito." | "Não conseguimos abrir a porta. Tente de novo." | Porta aberta: "A Alice tirou o Pedro, 7 anos", a lista dele e os dois botões da RN-67 |
| Lista da criança | Esqueleto de lista | "A lista da Alice está vazia. Quem tirar vai agradecer uma dica." com "Adicionar um desejo" | Erro por campo | O item aparece na lista |
| Conversas | Esqueleto de conversa | "Nenhuma mensagem ainda. Pergunte o tamanho, a cor, o que a criança já tem." | O texto fica no campo, com o motivo; "Esta conversa foi silenciada." | A mensagem entra na conversa |
| Quem não se tira | Esqueleto de lista | "Só os irmãos não se tiram. Todas as outras crianças podem tirar umas às outras." | Mensagem do motivo | A lista, com "da mesma casa" nos irmãos |
| Mural do Amigos Kids | Esqueleto de três recados | "Ninguém escreveu ainda. Combine o valor e a hora da troca das crianças por aqui." | O texto fica no campo, com o motivo | O recado aparece no topo |
| Organizar o Amigos Kids | Botões desabilitados | Menos de 3 crianças: o contador e a frase da RN-60 | Frases da RN-60 | "Sorteio feito. Avise as famílias." com o botão do WhatsApp. A chave "Irmãos podem se tirar" aparece para quem organiza o grupo, travada depois do sorteio |
| Seção em Organizar o grupo | Botão desabilitado com "Ligando" | Desligado: "Um amigo secreto só das crianças, dentro deste grupo. Os responsáveis cadastram as crianças e abrem a porta por elas." | Frase da RN-47 | "Amigos Kids ligado. A turma já foi avisada." |

**Microcopy fixa**

- Chave: "Irmãos podem se tirar" (ajuda da RN-55).
- Botões: "Ligar o Amigos Kids", "Desligar o Amigos Kids", "Cadastrar uma criança", "Cadastrar criança" (envio do formulário), "Salvar dados da Alice", "Dividir o cuidado da Alice", "Aceitar o convite", "Recusar o convite", "Deixar de cuidar da Alice", "Tirar a Alice do Amigos Kids", "Apagar os dados da Alice", "Sortear as crianças agora", "Desfazer o sorteio das crianças", "Sortear as crianças de novo", "Abrir a porta da Alice", "Fechar a porta", "Escrever sem me identificar", "Mandar com meu nome para a Juliana", "Enviar mensagem", "Enviar recado", "Passar a organização do Amigos Kids".
- Rótulos e ajudas do cadastro: "Como a criança é chamada" (ajuda: "Só o primeiro nome ou o apelido. Sem sobrenome."); "Idade" (número e a escolha "anos" ou "meses"; ajuda: "Para bebê, use meses.").
- Porta fechada: "Toque para ver quem a Alice tirou. Que tal abrir com ela do lado?"
- Aviso de ligar: "O <grupo> agora tem Amigos Kids. Cadastre as crianças da sua casa."
- Convite: "A Marina quer dividir com você o cuidado da Alice no Amigos Kids do <grupo>."
- Depois do sorteio dos adultos, no cartão: "O convite do grupo já fechou, mas quem está no grupo ainda cadastra crianças."
- **Sem artigo antes do nome da criança.** O site não pergunta o sexo, então nenhum texto de tela pode depender de "a" ou "o". Os exemplos desta spec que dizem "a Alice" e "o Pedro" estão assim só para facilitar a leitura. Na tela, use sempre a forma neutra: "Abrir a porta de Alice", "Alice tirou Pedro, 7 anos", "A lista de Alice está vazia.", "Tirar Alice do Amigos Kids", "Amigo secreto de Alice", "Responsável por Pedro". O apelido dos adultos segue a mesma regra que o site já usa.

## 8. Modelo de dados

Convenções da 0001 (seção 2.5). Exceção de chave: `kids_criancas.id` é `uuid default gen_random_uuid()`, porque aparece na URL. Toda tabela nasce com RLS, `revoke all ... from anon, authenticated`, só os grants de leitura abaixo e políticas `to authenticated`. **Nenhuma tabela `kids_*` aceita escrita pela API**: toda escrita é pela via 2, depois dos helpers de acesso. `anon` não tem grant em nenhuma.

| Tabela | Colunas e regras |
| --- | --- |
| `kids_rodas` | `grupo_id` (`uuid` PK, FK `grupos` cascade); `status` em (`aberto`, `sorteado`), padrão `aberto`; `organizador_id` (FK `perfis` `set null`, nulo); `valor_centavos` (nulo, 100 a 1000000); `combinado` (`text` nulo, até 120); `evitar_par_anterior` (`boolean`, padrão false); `irmaos_podem_se_tirar` (`boolean`, padrão false; criada na fatia 1, usada a partir da fatia 3); `total_criancas` (`integer`, 0 a 100, por gatilho); `criado_em`, `atualizado_em`. A linha existir é o "ligado" |
| `kids_criancas` | `id` (`uuid` PK); `grupo_id` (FK `kids_rodas (grupo_id)` cascade); `nome` (`text`, 2 a 24); `idade_valor` (`smallint`); `idade_unidade` em (`meses`, `anos`), com `check` (meses de 0 a 23, anos de 1 a 12); `cadastrada_por` (FK `perfis` `set null`); `consentimento_versao` (`text`), `consentimento_em` (`timestamptz`), os dois obrigatórios; `origem_id` (FK `kids_criancas` `set null`, nulo); `total_desejos` (`integer`, por gatilho); `criado_em`, `atualizado_em`. Índice `(grupo_id)` |
| `kids_responsaveis` | `crianca_id` (FK `kids_criancas` cascade); `usuario_id` (`uuid`); `grupo_id` (`uuid`); `convidado_por` (FK `perfis` `set null`, nulo); `aceito_em` (`timestamptz` nulo); `criado_em`. PK `(crianca_id, usuario_id)`. FK composta `(grupo_id, usuario_id)` para `membros (grupo_id, usuario_id)` **cascade**: sair do grupo ou excluir a conta apaga o vínculo. Índice `(usuario_id, grupo_id)`. Gatilho `before insert`: recusa a 3ª linha da criança, a 7ª criança da pessoa no grupo e `grupo_id` diferente do da criança |
| `kids_exclusoes` | `id`; `grupo_id` (FK `kids_rodas` cascade); `crianca_a_id`, `crianca_b_id` (FK `kids_criancas` cascade); `check (crianca_a_id < crianca_b_id)`; `unique (grupo_id, crianca_a_id, crianca_b_id)` |
| `kids_sorteios` | `id`; `grupo_id` (FK `kids_rodas` cascade); `numero`; `status` em (`ativo`, `cancelado`); `feito_por` (FK `perfis` `set null`); `cancelado_em`; `motivo_cancelamento` em (`refeito`, `desfeito`, `crianca_saiu`, `conta_excluida`); `irmaos_podem_se_tirar` (`boolean`, cópia da chave da roda na hora do sorteio). Índice único parcial `(grupo_id) where status = 'ativo'`; `unique (grupo_id, numero)` |
| `kids_atribuicoes` | `id`; `sorteio_id` (FK `kids_sorteios` cascade); `grupo_id`; `quem_tira_id`, `quem_recebe_id` (FK `kids_criancas` cascade); `revelado_em`; `silenciada_em`. `unique (sorteio_id, quem_tira_id)`, `unique (sorteio_id, quem_recebe_id)`, `check` de diferentes. Índices `(quem_tira_id)`, `(quem_recebe_id)`, `(grupo_id)` |
| `kids_desejos` | Como `desejos`, com `crianca_id` (FK cascade) no lugar de `usuario_id`. Gatilho recusa o 21º item e escrita em grupo encerrado; gatilho mantém `total_desejos` |
| `kids_mensagens` | `id`; `grupo_id`; `sorteio_id` (FK `kids_sorteios` cascade); `presenteada_id` (FK `kids_criancas` cascade); `sentido` em (`de_quem_tirou`, `de_quem_recebe`); `texto_cifrado`; `lida_em`. **Sem coluna de autor e sem referência à atribuição.** Índice `(sorteio_id, presenteada_id, criado_em)` |
| `kids_recados` | `id`; `grupo_id` (FK `kids_rodas` cascade); `autor_id` (FK `perfis` `set null`); `texto` (1 a 500). Índice `(grupo_id, criado_em desc)` |

Tabelas que já existem só **crescem**: `notificacoes.tipo` ganha os valores da RN-69 e `denuncias.tipo` ganha `mensagem_kids`. Nenhuma coluna nova em `grupos`, `membros`, `atribuicoes`, `mensagens_anonimas` ou `mensagens_privadas`.

**Funções de apoio** no schema `privado`, `security definer`, `set search_path = ''`, só `boolean`, com `auth.uid()` conferido dentro:

- `privado.cuido_de(p_crianca uuid)`: sou responsável **aceito** da criança.
- `privado.eh_do_kids(p_grupo uuid)`: sou responsável aceito de alguma criança do grupo, ou organizo o grupo, ou sou `kids_rodas.organizador_id`.
- `privado.kids_tirei(p_sorteio bigint, p_presenteada uuid)`: alguma criança de que cuido tirou `p_presenteada` naquele sorteio.
- `privado.kids_tirei_no_grupo(p_crianca uuid)`: o mesmo, no sorteio ativo ou do grupo encerrado.

**Leitura pela API (via 1), em palavras**

| Tabela | Quem lê | Colunas fora do grant |
| --- | --- | --- |
| `kids_rodas` | Quem é membro do grupo (`privado.eh_membro`) | nenhuma |
| `kids_criancas` | Quem é membro do grupo (`privado.eh_membro`) | `consentimento_versao`, `consentimento_em`, `origem_id`, `cadastrada_por` |
| `kids_responsaveis` | A própria linha (aceita ou pendente), ou linhas aceitas com `privado.eh_membro(grupo_id)` | `convidado_por` |
| `kids_exclusoes` | `privado.eh_membro(grupo_id)` | nenhuma |
| `kids_sorteios` | `privado.eh_do_kids(grupo_id)` | `feito_por`, `cancelado_em`, `motivo_cancelamento` |
| `kids_atribuicoes` | **Só `privado.cuido_de(quem_tira_id)`.** Não existe política para quem organiza, para o administrador nem para o lado de quem recebe | `silenciada_em` |
| `kids_desejos` | `privado.cuido_de(crianca_id)` ou `privado.kids_tirei_no_grupo(crianca_id)` | nenhuma |
| `kids_mensagens` | `privado.cuido_de(presenteada_id)` ou `privado.kids_tirei(sorteio_id, presenteada_id)` | `lida_em` |
| `kids_recados` | `privado.eh_do_kids(grupo_id)` | nenhuma |

O membro sem criança lê a roda, a lista de crianças (nome e idade), os responsáveis aceitos e os pares que não se tiram; nada de par sorteado, lista de desejos, conversa ou mural. O nome e a idade no convite pendente (RN-54) são lidos pela via 2, só para a criança do convite.

**Caminhos só de servidor** (`import 'server-only'`, nada vai para log):

- `lib/dados/kids-segredo.ts`: `quemACriancaTirou(grupoId, criancaId, usuarioId)`, que confere a responsabilidade na mesma consulta, e `quemTirouACrianca(...)`, só para aviso e silêncio. Único lugar que lê par kids pela via 2.
- `lib/dados/kids-mensagens.ts`: única saída das conversas, com texto, data e `minha`.
- `lib/dados/kids-sorteio.ts`: `executarSorteioKids`, `cancelarSorteioKidsAtivo`, espelhando `lib/dados/sorteio.ts`.
- `lib/dados/kids.ts`: rodas, crianças, responsáveis, pares, desejos, recados.
- `lib/servicos/kids.ts` (puro, sem `next/*` nem `@supabase/*`): `formatarIdade`, `paresDeIrmaos`, `traduzirParesAnteriores`.

**Gatilhos de segurança no banco** (segunda barreira; a ação faz o mesmo na transação, com os avisos):

1. `after delete` em `kids_responsaveis`: se a criança ficou sem responsável aceito, apaga a criança; se a pessoa era `kids_rodas.organizador_id` e não cuida de mais ninguém no grupo, zera a coluna.
2. `before delete` em `kids_criancas`: se a criança está em um sorteio kids `ativo` de grupo não encerrado, cancela o sorteio (motivo `crianca_saiu`), apaga as atribuições e as mensagens dele e volta `kids_rodas.status` para `aberto`. Nunca sobra roda quebrada.
3. `before insert` em `kids_atribuicoes`: recusa par em que as duas crianças têm responsável aceito em comum (RN-59), salvo se o sorteio tem `irmaos_podem_se_tirar` ligada.
4. `before insert` em `kids_mensagens`: recusa mensagem quando a criança presenteada e a que a tirou têm responsável aceito em comum (RN-59, chave ligada).

**Migrações**, todas aditivas e compatíveis com o código anterior (que não conhece nenhuma tabela `kids_*`): `cria_kids_rodas_criancas_e_responsaveis`, `cria_kids_exclusoes_sorteios_e_atribuicoes`, `cria_kids_desejos`, `cria_kids_mensagens`, `cria_kids_recados`. Cada uma traz RLS, grants, políticas e os tipos de aviso que usa. A FK em cascata para `membros` é a única ligação com tabela antiga: o código anterior, ao apagar um membro, passa a apagar também os vínculos kids, que é o efeito desejado. Rollback de cada migração: `drop table` das tabelas dela, `drop function` das funções dela e o `check` de tipo de volta à lista anterior, depois de apagar as linhas com tipo novo. Nada a contrair: não há coluna antiga substituída. Aplicadas pelo dono depois do backup, nunca no build.

## 9. Critérios de aceite e casos de teste

Personagens: Marina (organiza; crianças Alice, 5 anos, e Theo, 8 meses), Juliana (Pedro, 7 anos), Rafael (Lia, 4 anos), Camila (Caio, 9 anos), Diego (sem criança), Bruno (pai da Alice e do Theo).

```
RF-080  DADO um grupo com o Amigos Kids desligado
        QUANDO o Diego abre o grupo, a gaveta e /grupos/{id}/amigos-kids
        ENTÃO não há cartão nem item de menu, e a rota responde 404;
          depois que a Marina toca em "Ligar o Amigos Kids", os três aparecem e o Diego recebe o aviso

RF-082  DADO o Amigos Kids ligado
        QUANDO a Juliana cadastra "Pedro", 7 anos, sem marcar o aceite
        ENTÃO nada é gravado e o erro aponta a caixa; marcando, o Pedro aparece com "Responsável: Juliana"

RF-085  DADO Alice, Theo, Pedro e Lia cadastrados
        QUANDO o Diego, sem criança, abre o Amigos Kids
        ENTÃO ele vê as 4 crianças com nome, idade e responsáveis, sem sobrenome, data ou foto;
          a página pública do convite não muda em nada

RF-087  DADO Alice e Theo (irmãos) e Pedro, com "Irmãos podem se tirar" desligada
        QUANDO a Marina toca em "Sortear as crianças agora"
        ENTÃO ela lê que uma das crianças só teria uma opção e nada é gravado;
          com Lia e Caio cadastrados, o sorteio sai e nem Alice tira Theo nem Theo tira Alice;
          com a chave ligada e só Alice, Theo e Pedro, o sorteio sai, e se Alice tirou Theo
          a porta não oferece "Escrever sem me identificar"

RF-088  DADO o sorteio das crianças feito
        QUANDO a Marina, que organiza, percorre todas as telas e respostas de rede
        ENTÃO ela só encontra quem a Alice e quem o Theo tiraram, e só depois de tocar em cada porta

RF-092  DADO a Alice, que tirou o Pedro
        QUANDO a Marina envia "Ele já tem bicicleta?" em "Escrever sem me identificar"
        ENTÃO a Juliana lê a mensagem de "Amigo secreto de Pedro", sem nome, apelido ou id da Marina,
          e o Bruno, que divide o cuidado da Alice, vê a mesma conversa do lado da Marina

RF-096  DADO o sorteio das crianças feito e a Juliana, única responsável pelo Pedro
        QUANDO a Marina remove a Juliana do grupo e confirma
        ENTÃO o Pedro sai, o sorteio das crianças é desfeito e os responsáveis são avisados;
          o sorteio dos adultos segue a regra dele (RN-31), sem relação com este

RF-081  DADO o Amigos Kids com o sorteio feito
        QUANDO a Marina toca em "Desligar o Amigos Kids"
        ENTÃO a ação recusa e pede para desfazer o sorteio antes; desfeito e confirmado com "desligar",
          as crianças somem do banco e as rotas voltam a responder 404
```

**Unitários (Vitest)**

| Arquivo | Cobre |
| --- | --- |
| `tests/unit/kids.test.ts` | RN-51: `formatarIdade` em 0, 1 e 8 meses, 1 e 5 anos; validação de nome e idade (13 anos e 24 meses recusados). RN-55: `paresDeIrmaos` com um responsável em comum, com dois, com convite pendente (não conta) e sem ninguém em comum. RN-62: `traduzirParesAnteriores` ignora criança sem `origem_id` |
| `tests/unit/sorteio.test.ts` (casos novos, serviço sem mudança) | RF-087: 2 irmãos e 1 primo devolve `opcoes_insuficientes`; 3 irmãos e 2 avulsos devolve `inviavel`; 2 famílias de 2 crianças sorteia sempre cruzado; teste de propriedade com famílias aleatórias nunca devolve par de irmãos |
| `tests/unit/kids-mensagens-dto.test.ts` | RF-092: a resposta do lado "de quem tirou" só tem texto, data e `minha` |

**Integração (banco real, via 2)**

| Caso | Cobre |
| --- | --- |
| CT-INT-010 | RF-082: 10 cadastros paralelos com 1 vaga na roda resultam em 1 criança; a 7ª criança da mesma pessoa é recusada pelo gatilho |
| CT-INT-011 | RN-58: dois sorteios kids paralelos resultam em um ativo; falha no meio não grava nada |
| CT-INT-012 | RN-56: apagar o membro único responsável, direto no banco, apaga a criança, cancela o sorteio kids e apaga atribuições e mensagens |
| CT-INT-013 | RN-56: com segundo responsável aceito, apagar o primeiro mantém a criança e o sorteio |
| CT-INT-014 | RN-59: `insert` em `kids_atribuicoes` de par com responsável em comum é recusado pelo gatilho com a chave desligada e aceito com ela ligada; `insert` em `kids_mensagens` entre irmãos é sempre recusado |
| CT-INT-015 | RN-61: sortear de novo apaga conversas kids; o sorteio dos adultos e as `mensagens_anonimas` não mudam, e o inverso também |
| CT-INT-016 | RN-47, RF-066: desligar apaga todas as linhas `kids_*` do grupo; a retenção apaga nos prazos da seção 6; a tarefa diária rodada duas vezes não duplica aviso kids |
| CT-INT-017 | RN-50: grupo `aberto` sem data, com sorteio kids há 91 dias, é encerrado |

**E2E (Playwright)**

| Caso | Cobre |
| --- | --- |
| CT-080 | RF-080, RF-081: ligar, cartão e gaveta aparecem; desligar com confirmação; 404 depois |
| CT-081 | RF-082, RF-083: cadastrar com e sem aceite, editar idade, tirar a criança |
| CT-082 | RF-084: convidar, aceitar pelo aviso, os dois veem a ficha; recusar apaga o convite |
| CT-083 | RF-085: membro sem criança vê a lista com nome e idade; página pública sem nenhuma palavra do Amigos Kids (HTML, Open Graph e rede) |
| CT-084 | RF-086, RF-087: irmãos em "Quem não se tira", sorteio impossível explicado, sorteio feito com 5 crianças |
| CT-085 | RF-090, RF-091: porta fechada no HTML, abre no toque, mostra nome, idade e lista; fecha de novo; movimento reduzido |
| CT-086 | RF-092, RF-093: conversa sem nome vai e volta entre dois lados, silenciar, "Mandar com meu nome" abre a conversa privada com o alerta |
| CT-087 | RF-089, RF-096: sortear de novo com aviso do número; remover o responsável desfaz o sorteio das crianças |
| CT-088 | RF-094, RF-095: recado no mural kids; passar a organização e o novo organizador sorteia |
| CT-089 | RF-098, RF-099: natais passados do responsável, exportação com as crianças, "Trazer do ano passado" no grupo copiado |

**RLS e segurança** (em `tests/rls/kids.test.ts`, com a publishable key e o token de cada usuário)

| Caso | Cobre |
| --- | --- |
| CT-SEC-131 | RF-080: pessoa de fora e Amigos Kids desligado dão 404 em toda rota de `/grupos/{id}/amigos-kids`; `criancaId` de outra pessoa dá 404 |
| CT-SEC-132 | RF-085: `kids_criancas` e `kids_responsaveis` pela API devolvem vazio para quem é de fora e a lista para o membro sem criança, sem as colunas do aceite; `anon` não lê nenhuma tabela `kids_*`; nenhuma aceita escrita pela API |
| CT-SEC-133 | RF-088: `kids_atribuicoes` pela API, com o token de quem organiza, devolve só as linhas das crianças dela; com o token de quem cuida da criança sorteada, não devolve a linha em que ela é `quem_recebe_id` |
| CT-SEC-134 | RF-088: nenhuma resposta de página ou ação de quem organiza contém par alheio, no sorteio e no sortear de novo |
| CT-SEC-135 | RF-092: `kids_mensagens` pela API não tem coluna de autor nem `lida_em`; terceiro responsável recebe vazio; a linha lida direto no banco não tem o texto em claro |
| CT-SEC-136 | RF-091: `kids_desejos` de outra criança devolve vazio, salvo para os responsáveis de quem a tirou |
| CT-SEC-137 | RF-090: o HTML e os dados iniciais da porta da criança não contêm o nome sorteado |
| CT-SEC-138 | RN-69: depois de um fluxo completo, `notificacoes`, `auditoria` e `denuncias` não contêm nenhum nome de criança; a tela do administrador não mostra criança nem responsável |
| CT-SEC-139 | RN-54: convite pendente não lê lista, par, desejos nem conversa |
| CT-SEC-140 | RN-67: `mensagens_privadas` continua sem coluna ou marca do Amigos Kids, e a lista de Mensagens tem a mesma ordem para todos |
| CT-MIG-012 | Com as migrações kids aplicadas e o código da versão anterior, o fluxo completo da 0001 passa; o rollback de cada migração roda limpo |

## 10. Plano de implementação em fatias

Cada fatia é publicável sozinha, com migração própria, testes, política de privacidade, `docs/` e roteiro de QA no mesmo commit. A exportação de dados, a exclusão de conta e a retenção de cada tabela entram na fatia que cria a tabela. Depois da fatia 1, as fatias 2, 3 e 4 correm em paralelo; a 5 espera a 3; a 6 e a 7 esperam a 3.

| # | Fatia | Entrega | Requisitos | Migração |
| --- | --- | --- | --- | --- |
| 1 | Ligar e cadastrar | Seção em Organizar o grupo, cartão, item da gaveta, início do Amigos Kids, cadastrar, editar e tirar criança, aceite, lista para todo o grupo, saídas (RN-56 sem sorteio), helpers de acesso, textos legais, exportação e retenção das crianças | RF-080 a RF-083, RF-085, parte do RF-096 | `cria_kids_rodas_criancas_e_responsaveis` (já com `irmaos_podem_se_tirar` em `kids_rodas`) |
| 2 | Dividir o cuidado | Convite, aceitar e recusar pelo aviso, deixar de cuidar | RF-084 | nenhuma (usa a tabela da fatia 1) |
| 3 | Sorteio e porta | Quem não se tira, chave "Irmãos podem se tirar", sorteio, desfazer, sortear de novo, porta da criança, avisos e texto do WhatsApp, gatilhos de segurança, saídas com sorteio, `kids-segredo.ts` | RF-086 a RF-090, RF-096, parte do RF-097 | `cria_kids_exclusoes_sorteios_e_atribuicoes` |
| 4 | Lista de desejos | Lista da criança; aparece na porta quando a fatia 3 estiver no ar | RF-091 | `cria_kids_desejos` |
| 5 | Conversas | Conversa sem nome, silenciar, denunciar, bloco em Mensagens, botões da RN-67 para as mensagens privadas | RF-092, RF-093 | `cria_kids_mensagens` |
| 6 | Mural e organização passada | Mural do Amigos Kids, passar e retomar a organização | RF-094, RF-095 | `cria_kids_recados` |
| 7 | Ciclo de vida | Lembretes da tarefa diária, RN-50, natais passados, copiar grupo, "Trazer do ano passado" e a regra do par anterior | RF-097 a RF-099 | nenhuma |

Sem a fatia 3, a fatia 1 já serve para as famílias se cadastrarem; a tela diz "O sorteio das crianças chega em breve." só enquanto a 3 não estiver publicada (texto removido no commit da fatia 3).

**Impacto na documentação:** README (o que é o Amigos Kids), CHANGELOG, `docs/seguranca.md` (as quatro promessas e onde cada uma é cumprida), `docs/api.md`, roteiro de QA, `/ajuda`, `/como-funciona`, `/termos-de-uso` e `/politica-de-privacidade`.

## 11. Decisões do dono (17/12/2026)

Todas aplicadas neste documento.

1. **Idade máxima de 12 anos.** A partir dos 13, a pessoa entra no grupo com a própria conta. *(como proposto)*
2. **A lista de crianças é vista por todo o grupo**: primeiro nome, idade e responsáveis. Nunca sobrenome, data de nascimento ou foto, e nada na página pública do convite. Lista de desejos, par, conversas e mural continuam restritos. *(diferente da proposta, que restringia a lista aos responsáveis)*
3. **Irmãos: quem organiza o grupo decide**, com a chave "Irmãos podem se tirar", desligada por padrão. Ligada, a tela avisa que os responsáveis vão saber quem tirou cada irmão, e a conversa sem nome entre irmãos fica fechada (RN-59). *(diferente da proposta, que não deixava desligar)*
4. **Quem organiza o grupo sorteia as crianças e pode passar essa tarefa a um responsável.** Ligar e desligar o Amigos Kids fica sempre com quem organiza o grupo. *(como proposto)*
5. **Retenção igual à dos adultos** (nome, idade e par por 24 meses depois do encerramento), com o responsável podendo apagar antes, e **texto do aceite publicado como rascunho**, pendente de revisão jurídica. *(como proposto)*

## Aprovação

| | |
| --- | --- |
| **Aprovada em** | 17/12/2026 |
| **Por** | Dono do produto |
| **Alterações pedidas** | Lista de crianças visível a todo o grupo (questão 2); chave "Irmãos podem se tirar", desligada por padrão, decidida por quem organiza o grupo (questão 3) |
