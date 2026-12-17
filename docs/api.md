# API: Server Actions e Route Handlers

Toda escrita é uma Server Action em `actions/`. Toda ação valida a entrada com Zod, confere
a sessão e a permissão no servidor e devolve `{ ok, dados }` ou `{ erro, campos }`, com
mensagens em português prontas para a tela. Nenhuma resposta traz par de sorteio ou autor
de mensagem anônima. A conversa com nome confere no servidor que a outra pessoa é do mesmo
grupo; quem escreve vem sempre da sessão.

## Server Actions

| Ação | Arquivo | Quem pode | Limite |
| --- | --- | --- | --- |
| `entrarCom` | `conta.ts` | Qualquer pessoa | Do Supabase Auth |
| `concluirCadastro` | `conta.ts` | Logada | |
| `salvarConta` | `conta.ts` | Logada | |
| `sair` | `conta.ts` | Logada | |
| `escolherAvatar` | `conta.ts` | Logada, inclusive conta de convidado. Grava só a coluna `avatar` do próprio perfil: uma das 32 chaves ou vazio para as iniciais | 60/hora por pessoa |
| `excluirMinhaConta` | `conta.ts` | Logada, digitando EXCLUIR | |
| `abrirCodigo` | `convite.ts` | Qualquer pessoa | 20/min por IP; códigos errados à parte |
| `guardarConvite` | `convite.ts` | Qualquer pessoa | |
| `entrarNoGrupo` | `convite.ts` | Logada com cadastro | 10/hora por pessoa |
| `criarGrupo` | `grupo.ts` | Logada (com `origem`: organizadora do grupo encerrado) | 5/dia; 10 organizando |
| `editarGrupo` | `grupo.ts` | Organizadora | Capa: 10/hora |
| `gerarCodigoNovo` | `grupo.ts` | Organizadora | 5/dia por grupo |
| `sairDoGrupo` | `membros.ts` | Participante, antes do sorteio. Com o sorteio das crianças feito, recusa quem é a única responsável por alguma criança | |
| `removerParticipante`, `liberarParticipante` | `membros.ts` | Organizadora. Remover a única responsável por uma criança, com o sorteio das crianças feito, desfaz esse sorteio e avisa os outros responsáveis | |
| `transferirOrganizacao` | `membros.ts` | Organizadora | |
| `encerrarGrupo` | `membros.ts` | Organizadora, depois do sorteio | |
| `excluirGrupo` | `membros.ts` | Organizadora, digitando o nome | |
| `salvarDesejo`, `apagarDesejo`, `reordenarDesejos` | `conteudo.ts` | Membro, na própria lista | 20 itens |
| `publicarPost` | `mural.ts` | Membro, grupo não encerrado, sem restrição na conta. Até 1.000 caracteres à vista; `@[id]` de quem não é do grupo vira texto; até 10 marcações | 20/hora por pessoa em cada grupo |
| `apagarPost` | `mural.ts` | Autora ou quem organiza (RLS `mural_delete` confere de novo), grupo não encerrado | |
| `carregarPostsAnteriores` | `mural.ts` | Membro, só leitura: 20 posts antes do id dado | 600/hora por pessoa (`mural-leitura:`) |
| `fixarNoTopo`, `desafixar` | `mural.ts` | Quem organiza (`exigirOrganizador`), grupo não encerrado. Um fixado por grupo | Fixar: 30/hora por grupo |
| `curtir` | `mural.ts` | Membro, grupo não encerrado, sem restrição na conta. Liga ou desliga a curtida e devolve o estado e o total; avisa quem postou uma vez só | 300/hora por pessoa em cada grupo (só curtida nova conta) |
| `verQuemCurtiu`, `verComentarios` | `mural.ts` | Membro, só leitura, de um post do próprio grupo | 600/hora por pessoa (`mural-leitura:`) |
| `comentar` | `mural.ts` | Membro, grupo não encerrado, sem restrição na conta. Até 500 caracteres à vista, com `**`, `_` e `@[id]` (de quem não é do grupo vira texto). Avisa quem postou e quem foi marcado | 60/hora por pessoa em cada grupo |
| `apagarComentario` | `mural.ts` | Quem escreveu ou quem organiza (RLS `mural_comentarios_delete` confere), grupo não encerrado | |
| `salvarCasal`, `apagarCasal` | `conteudo.ts` | Organizadora, antes do sorteio | 100 pares |
| `fazerSorteio`, `sortearDeNovo`, `desfazerSorteio` | `sorteio.ts` | Organizadora | Sortear: 5 a cada 24 h; desfazer: 10 a cada 24 h. A resposta traz só o número do sorteio, nunca se a regra do ano passado valeu. Com `sortearKids=sim`, `fazerSorteio` sorteia as crianças depois, fora da transação dos adultos, se quem sorteia organiza o Amigos Kids (limite e regras de `fazerSorteioKids`); a resposta traz só o número do sorteio das crianças ou o aviso de que ficaram para depois |
| `abrirPorta` | `porta.ts` | Quem tirou (via 1) | |
| `enviarMensagemAnonima` | `mensagens.ts` | Os dois lados da conversa | 30/dia por lado |
| `silenciarConversa` | `mensagens.ts` | Quem foi tirado | |
| `enviarMensagemPrivada` | `mensagens-privadas.ts` | Membro, para outra pessoa do mesmo grupo, sem bloqueio entre as duas. Recusa sem motivo a mostrar responde "Não deu para enviar." | 30/hora por pessoa |
| `bloquearNasMensagens`, `desbloquearNasMensagens` | `mensagens-privadas.ts` | Membro, sobre outra pessoa do mesmo grupo | |
| `carregarCaixa`, `abrirConversa`, `carregarNovaMensagem` | `chat.ts` | Só leitura, pela sessão. O alvo vindo do navegador é conferido no formato (`alvoValido`) e no servidor como conversa da pessoa; o anônimo leva só grupo e lado. `abrirConversa` marca como lido o que a pessoa recebeu | 900/hora por pessoa (`chat-leitura:`) |
| `ligarAmigosKids`, `desligarAmigosKids` | `kids.ts` | Organizadora. Desligar exige digitar "desligar" e recusa com o sorteio das crianças feito | |
| `cadastrarCrianca` | `kids.ts` | Membro, com o Amigos Kids ligado e aberto, com o aceite marcado. Até 6 crianças por pessoa e 100 por grupo | 10/hora por pessoa |
| `editarCrianca` | `kids.ts` | Responsável aceito pela criança, grupo não encerrado | |
| `escolherAvatarDaCrianca` | `kids.ts` | Responsável aceito pela criança, grupo não encerrado. Grava só a coluna `avatar`: uma das 32 chaves ou vazio para a inicial | 60/hora por pessoa, junto com `escolherAvatar` |
| `convidarResponsavel` | `kids-cuidado.ts` | Responsável aceito pela criança, com o Amigos Kids aberto. O convidado é um membro do grupo que ainda não cuida da criança; até 2 linhas por criança (pendente incluída) e 6 crianças por pessoa | 20/hora por pessoa |
| `cancelarConviteKids` | `kids-cuidado.ts` | Responsável aceito pela criança; só apaga o convite pendente | |
| `responderConviteKids` | `kids-cuidado.ts` | A pessoa convidada (o convite é procurado pela sessão). Aceitar exige a caixa do aceite e o Amigos Kids aberto; recusar vale sempre | |
| `deixarDeCuidar` | `kids-cuidado.ts` | Responsável aceito, com o Amigos Kids aberto. O último responsável leva a criança junto (gatilho da fatia 1) | |
| `salvarDesejoKids`, `apagarDesejoKids`, `reordenarDesejosKids` | `kids-desejos.ts` | Responsável aceito pela criança (`exigirResponsavel`), grupo não encerrado. Gravação pela via 2 com a criança travada; até 20 itens | Salvar: 120/hora por pessoa |
| `tirarCrianca` | `kids.ts` | Responsável aceito ou quem organiza o grupo ou o Amigos Kids (moderação). Com o sorteio das crianças feito, só quem organiza, e o sorteio é desfeito na mesma transação, com aviso. Com o grupo encerrado, só o responsável ("Apagar os dados") | |
| `salvarParKids`, `apagarParKids` | `kids.ts` | Quem organiza o Amigos Kids, antes do sorteio das crianças | 50 pares |
| `mudarIrmaosKids` | `kids.ts` | Quem organiza o grupo, antes do sorteio das crianças | |
| `fazerSorteioKids`, `sortearDeNovoKids`, `desfazerSorteioKids` | `kids.ts` | Quem organiza o Amigos Kids (`kids_rodas.organizador_id` ou, sem ele, quem organiza o grupo). Pelo menos 3 crianças; a resposta traz só o número do sorteio | Sortear: 5 a cada 24 h por grupo, à parte do sorteio dos adultos; desfazer: 10 a cada 24 h |
| `revelarQuemACriancaTirou` | `kids.ts` | Responsável aceito pela criança da página. Devolve nome, idade, avatar e responsáveis da criança tirada e a lista de desejos dela (`listaDaCriancaSorteada`, pela via 1: a RLS decide), e marca `revelado_em` | |
| `mandarLembrete` | `avisos.ts` | Organizadora | 1/dia por grupo |
| `marcarAvisosComoLidos` | `avisos.ts` | Logada | |
| `salvarEscolhaDeAviso` | `preferencias-avisos.ts` | Logada, só a própria escolha. Categoria da lista fechada e canal `no_site` ou `no_navegador`; a outra caixa da linha não muda | 300/hora por pessoa |
| `denunciarGrupo` | `denuncias.ts` | Qualquer pessoa | 5/hora por IP; código que não existe soma nos códigos errados e recebe o mesmo sucesso, sem gravar nada |
| `denunciarMensagem` | `denuncias.ts` | Quem recebeu a mensagem | 5/hora por IP |
| `denunciarMensagemPrivada` | `denuncias.ts` | Quem recebeu a mensagem com nome, ainda no grupo. Copia só o texto | 5/hora por IP |
| `denunciarItem` | `denuncias.ts` | Logada, sobre um item que ela vê (post ou comentário do mural, grupo, desejo de quem ela tirou, apelido, capa). Quem denuncia um desejo não fica gravado, nem a dona do desejo | 5/hora por IP e 10/hora por pessoa |
| `resolverDenuncia` | `denuncias.ts` | Administrador, conferido no Supabase Auth a cada chamada | |
| `enviarAtendimento` | `fale-conosco.ts` | Qualquer pessoa. Sem login, só os assuntos conta e LGPD, com e-mail de contato | Sem login: 3/hora e 10/dia por IP; logada: 5/hora e 20/dia por pessoa |
| `consultarPessoa` | `admin-usuarios.ts` | Administrador. Busca por e-mail exato ou id, com motivo; toda consulta vai para a auditoria | 30/hora e 200/dia por administrador |
| `aplicarMedidaNaPessoa`, `desfazerMedidaDaPessoa` | `admin-usuarios.ts` | Administrador, com motivo e consulta auditada nos últimos 30 minutos. Ninguém aplica medida em administrador nem em si mesmo | 30/hora por administrador |
| `carregarGrupos`, `carregarEventosDoGrupo` | `admin-grupos.ts` | Administrador. Próxima página da lista de grupos (filtro de estado e situação, nunca nome) e da auditoria do grupo (tipo, pessoa, período), por cursor | 600/hora por administrador |
| `mudarSituacaoDoGrupo` | `admin-grupos.ts` | Administrador. Bloquear, desbloquear, suspender ou reativar o grupo, com motivo opcional; auditoria da administração, evento do grupo e aviso a todos na mesma transação | 30/hora por administrador (o mesmo das medidas em pessoa) |
| `darPapelDeAdministrador`, `tirarPapelDeAdministrador` | `admin-equipe.ts` | Só o dono (conta do `ADMIN_EMAIL`). Até 3 administradores além do dono | 10/hora |
| `responderAoAtendimento`, `arquivarOAtendimento`, `verEmailDoAtendimento` | `admin-atendimentos.ts` | Administrador. Ver o e-mail de contato pede motivo e vai para a auditoria | 60/hora por administrador |
| `entrarDeTeste` | `teste.ts` | Só fora de produção, com `LOGIN_DE_TESTE=ligado` | 5 a cada 15 min por e-mail |

## Route Handlers

Todos `GET`. Nenhum muda estado, menos os dois indicados (os endereços antigos das mensagens só gravam um cookie de navegação).

| Rota | O que faz | Proteção |
| --- | --- | --- |
| `/autenticacao/retorno` | Troca o código do provedor pela sessão e decide o destino. Na volta de "Completar a conta com Google" (spec 0004), torna completa a conta de convidado que ganhou a identidade do Google, ou leva a `/minha-conta/nao-deu-certo` quando o Google recusa | PKCE do Supabase; destino sempre interno |
| `/api/tarefas/diaria` | Lembretes, encerramento, retenção | `Authorization: Bearer <CRON_SECRET>`, comparado em tempo constante. Sem `CRON_SECRET`, responde 503 |
| `/convite/[codigo]/capa` | Capa pública do convite | 20/min por IP e a mesma conta de códigos errados de `abrirCodigo`: código que não existe soma na conta e responde 404; com a conta estourada, responde 429 para qualquer código, certo ou errado |
| `/grupos/[id]/capa` | Capa para os membros | Sessão e membro |
| `/administracao/denuncias/[id]/capa` | Capa do grupo denunciado | Administrador |
| `/minha-conta/exportar-dados` | JSON com os dados da pessoa | Sessão; 5 por dia |
| `/mensagens`, `/mensagens/nova`, `/grupos/[id]/mensagens`, `/grupos/[id]/mensagens/com/[membroId]`, `/grupos/[id]/mensagens/para-quem-tirei`, `/grupos/[id]/mensagens/de-quem-me-tirou` | Endereços antigos das telas de mensagens (o chat agora só existe na janela do balão). Redirecionam para Meus grupos ou para o início do grupo e gravam o cookie `abrir-chat` (60 s, com a intenção e a página de destino), que a janela lê, apaga e usa para abrir na conversa certa (`lib/abrir-chat.ts`). Id fora do formato redireciona sem cookie | Sessão (proxy). Não leem dados: quem confere se a conversa é da pessoa é `abrirConversa`. Pré-carregamento não grava o cookie |
| `/sessao-encerrada` | Encerra a sessão local de quem teve a saída forçada pela administração e leva para `/entrar` | Sessão; só limpa o cookie, não muda dados |

Exemplo da tarefa diária no ambiente local:

```bash
curl -H "Authorization: Bearer SEU-CRON-SECRET" http://localhost:3000/api/tarefas/diaria
```

Resposta: `{"ok":true,"gruposEncerrados":0,"lembreteSortear":0,...}` com a contagem de cada passo.
