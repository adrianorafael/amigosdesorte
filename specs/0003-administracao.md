# 0003. Administração do site: a área do dono

> **Status: Aprovada em 17/12/2026.** As decisões do dono estão na seção 13. A fatia 1 (fundação e pessoas), a tela Equipe e a fatia 1b (Fale conosco, Atendimentos e o botão de denunciar) estão implementadas; o resto segue as fatias da seção 11. Antes desta spec existia só `/administracao/denuncias`, com arquivar, remover a capa e excluir o grupo (RF-070).

| | |
| --- | --- |
| **Status** | Aprovada em 17/12/2026 |
| **Versão alvo** | 0.3.0 (fatia 1) em diante, uma versão menor por fatia |
| **Depende de** | `specs/0001-amigos-de-sorte.md` (inclusive o Adendo 1, mensagens privadas) |
| **Convive com** | `specs/0002-amigos-kids.md` (em escrita por outro agente; ver seção 9) |
| **Nível de segurança** | N3. A área de administração é o alvo mais valioso do site |
| **Serviços pagos** | Nenhum. Tudo cabe nos planos gratuitos da Vercel e do Supabase |
| **Numeração** | Esta spec usa a faixa **200**: RF-200 a RF-231, RN-200 a RN-226, CT-200 em diante, CT-SEC-200 em diante. A 0001 vai até RF-071, RN-45, CT-085 e CT-SEC-130. A faixa 100 fica livre para a 0002 |

## 1. Regras que esta spec não pode quebrar

Valem as doze regras do `AGENTS.md`. As que mais apertam aqui, escritas de forma que dá para testar:

1. **Tudo é grátis.** Nenhuma tela, métrica, coluna ou sanção ligada a pagamento, plano ou limite que se libera pagando.
2. **Ninguém vê quem tirou quem, nem o dono.** Nenhuma tela, ação, exportação, registro de auditoria, aviso ou relatório da administração lê `atribuicoes`, `mensagens_anonimas` ou `desejos`, nem mostra dado que permita deduzir um par. Isso inclui: (a) nenhuma linha do tempo por pessoa; (b) nenhum dado de "abriu a porta", "tem conversa anônima" ou "quantas mensagens mandou" por pessoa ou por grupo; (c) nenhuma métrica por grupo ou por pessoa; (d) nenhuma sanção a pessoa nascida de denúncia de mensagem anônima (RN-212).
3. **Mensagem anônima não tem autor, nem para o administrador.** A denúncia de mensagem anônima mostra só o texto copiado e o grupo. O sistema nunca resolve, mostra, grava nem pune "quem escreveu".
4. **Ninguém pesquisa grupos.** Para quem usa o site, nada muda. O administrador também **não** pesquisa por nome e não tem lista de grupos: ele chega a um grupo por código de convite exato, id exato, denúncia ou pela ficha de quem organiza (RN-203).
5. **LGPD.** Cada dado mostrado tem finalidade escrita (seção 7), o administrador vê o mínimo, toda leitura de dado pessoal fica na auditoria com motivo, e os prazos de retenção estão na seção 7.
6. **Quem age vem da sessão.** O administrador é sempre `exigirAdmin()`; o alvo (id de pessoa, de grupo, de denúncia) vem do caminho da URL ou do formulário e é validado no servidor.
7. **Toda ação da administração é auditada**: quem, o quê, em quem, quando e por quê, com motivo obrigatório (RN-201).

**Limite honesto da regra 2.** O dono tem o painel do Supabase e a chave secreta: tecnicamente, o banco inteiro. A promessa vale para o produto (nenhum caminho do site entrega par) e para a conduta do dono, que se compromete a nunca consultar `atribuicoes` nem decifrar mensagens. Isso entra em `docs/seguranca.md` como risco aceito, e a Política de privacidade diz o mesmo em linguagem simples.

## 2. Vocabulário

"Bloquear" já tem dono no site: é o que uma pessoa faz com outra nas mensagens (RN-43) e o que a organizadora faz com quem removeu (bloqueio do convite). A administração usa outras palavras, e a interface nunca mistura.

| Termo | Sentido |
| --- | --- |
| **Dono** | A conta com `app_metadata.dono = true` e `papel = 'admin'`. É a conta do `ADMIN_EMAIL` (variável da Vercel), marcada por `npm run db:seed`; só o seed grava `dono` |
| **Administrador** | Conta com `app_metadata.papel = 'admin'`: o dono e até 3 pessoas da equipe |
| **Restringir** (pessoa) | A pessoa continua entrando, mas não escreve para os outros |
| **Suspender** (pessoa) | A pessoa não usa o site por um prazo. Reversível |
| **Banir** (pessoa) | A pessoa sai do site de vez e não cria conta nova com a mesma identidade |
| **Congelar o convite** (grupo) | Ninguém novo entra. O resto do grupo segue normal |
| **Suspender** (grupo) | O grupo fica só para leitura, com aviso neutro |
| **Excluir** (grupo) | O grupo some para todos (já existe, RF-027 e RF-070) |
| **Medida** | Qualquer um dos itens acima, mais remover capa e apagar texto denunciado |
| **Pedido de revisão** | O recurso de quem recebeu uma medida |

## 3. Requisitos funcionais

**G. Administração do site** (o RF-070 continua valendo e é ampliado pelos RF-205 a RF-209)

| # | Requisito |
| --- | --- |
| RF-200 | O administrador abre o **Painel** e vê o que pede atenção: denúncias abertas e atrasadas, pedidos de revisão, medidas ativas, pausas ligadas e a última execução da tarefa diária. |
| RF-201 | Toda ação e toda consulta a dado pessoal na administração pede um motivo e fica registrada na auditoria. |
| RF-202 | O administrador encontra uma **pessoa** pelo e-mail exato ou pelo id e vê a ficha dela: apelido, nome, data do cadastro, provedores de login, número de grupos, grupos que organiza, denúncias sobre conteúdo com nome dela e medidas. Nunca pares, portas, listas de desejos nem conversas. |
| RF-203 | O administrador **restringe**, **suspende**, **bane**, **encerra as sessões** de uma pessoa e desfaz restrição, suspensão e banimento. |
| RF-204 | A pessoa suspensa ou banida vê uma página neutra com o prazo e o caminho para pedir revisão. A pessoa restrita vê uma faixa e a recusa neutra ao tentar escrever. |
| RF-205 | O administrador encontra um **grupo** pelo código de convite exato, pelo id, por uma denúncia ou pela ficha de quem organiza. Nunca por nome e nunca por lista. |
| RF-206 | A ficha do grupo mostra só o que a página pública mostra (nome, capa, descrição, número de pessoas), mais estado, datas, quem organiza, número de denúncias e medidas. Nunca participantes, mural, casais, pares, listas ou conversas. |
| RF-207 | O administrador **congela o convite**, **suspende**, **libera**, **remove a capa** e **exclui** um grupo. |
| RF-208 | A fila de **denúncias** junta as repetidas, mostra prazo de atendimento, estado e prioridade, e cada denúncia termina com um resultado registrado. |
| RF-209 | Em denúncia de recado do mural ou de mensagem com nome, o administrador apaga o texto denunciado e, se preciso, abre a ficha de quem escreveu. Em denúncia de mensagem anônima, as únicas medidas são apagar a mensagem e encerrar aquela conversa, sem saber de quem é. |
| RF-210 | Quem denunciou recebe um aviso de que a denúncia foi analisada, sem o resultado. Quem foi denunciado nunca fica sabendo quem denunciou. |
| RF-211 | Quem recebeu uma medida pede revisão uma vez por medida, dentro do site, e recebe a resposta por aviso. |
| RF-212 | O administrador exclui uma conta a pedido do titular (LGPD), pela mesma rotina da RN-38. Ele **não** gera a exportação de dados de ninguém (RN-218). |
| RF-213 | **Relatórios** mostram só números agregados do site inteiro, por semana, com número abaixo de 5 escondido, e exportam os mesmos números em CSV. |
| RF-214 | **Auditoria** lista as ações da administração, com filtro por tipo de ação e por alvo. |
| RF-215 | Em **Configurações**, o administrador pausa partes do site (grupos novos, entradas por convite, mensagens, mural, envio de capa, cadastros novos) e publica um aviso de manutenção. |
| RF-216 | Só o dono dá e tira o papel de administrador. Ninguém aplica medida no dono, e administrador não aplica medida em administrador. |
| RF-217 | O administrador liga a verificação em duas etapas (TOTP) na própria conta, e a área de administração passa a exigi-la. |
| RF-218 | Quando uma conta de administrador estoura os limites da administração, a área trava para ela e o dono recebe um aviso. |

## 4. Telas e rotas

Todas sob `/administracao`, em `app/(logado)/administracao/`, declaradas em `lib/rotas.ts`. Toda página, ação e handler começa com `exigirAdmin()` (ou `exigirDono()`); sem o papel, **404**. Nenhuma navegação usa query string. E-mail e código de convite **nunca** entram em URL: o formulário de consulta envia por Server Action, que audita, limita e redireciona para a ficha pelo id. Todas com `noindex` e `Cache-Control: private, no-store`.

| Rota | Tela | Acesso |
| --- | --- | --- |
| `/administracao` | Painel | Administrador |
| `/administracao/denuncias` | Fila: abertas e em análise, a mais urgente e antiga primeiro | Administrador |
| `/administracao/denuncias/tratadas` | Tratadas nos últimos 12 meses, 30 por página (`/pagina/[n]`) | Administrador |
| `/administracao/denuncias/[id]` | Uma denúncia (ou o conjunto das repetidas), evidência e medidas | Administrador |
| `/administracao/denuncias/[id]/capa` | Capa do grupo denunciado (já existe) | Administrador |
| `/administracao/usuarios` | Consulta por e-mail exato ou id | Administrador |
| `/administracao/usuarios/[id]` | Ficha da pessoa e medidas | Administrador |
| `/administracao/grupos` | Consulta por código de convite exato ou id | Administrador |
| `/administracao/grupos/[id]` | Ficha do grupo e medidas | Administrador |
| `/administracao/grupos/[id]/capa` | Capa do grupo consultado | Administrador |
| `/administracao/medidas` | Medidas ativas e pedidos de revisão pendentes | Administrador |
| `/administracao/medidas/[id]` | Uma medida, o pedido de revisão e a resposta | Administrador |
| `/administracao/relatorios` | Números agregados | Administrador |
| `/administracao/relatorios/exportar` | `GET`, CSV dos mesmos números | Administrador |
| `/administracao/auditoria` | Ações da administração, 50 por página (`/pagina/[n]`) | Administrador |
| `/administracao/configuracoes` | Pausas e aviso de manutenção | Administrador |
| `/administracao/equipe` | Quem é administrador; dar e tirar o papel | **Dono** |
| `/administracao/minha-seguranca` | Verificação em duas etapas da própria conta | Administrador |
| `/conta-suspensa` | Página neutra de quem está suspenso ou foi banido nesta sessão | Sessão com medida ativa |
| `/conta-suspensa/pedir-revisao` | Formulário do pedido de revisão | Idem |

Navegação: a gaveta ganha o item "Administração" só para quem tem o papel confirmado. Dentro da área, um menu fixo com as nove entradas, na ordem da tabela. Estados de cada tela seguem o padrão da 0001 (carregando, vazio, erro, sucesso). Vazios: "Nenhuma denúncia aberta.", "Nenhuma medida ativa.", "Ninguém com esse e-mail.", "Nenhum grupo com esse código." Toda tela repete a linha "Aqui não aparecem participantes, pares do sorteio nem conversas."

### 4.1 Painel

Cartões com link: denúncias abertas (com quantas passaram do prazo), pedidos de revisão pendentes, medidas ativas (pessoas e grupos), pausas ligadas, última execução da tarefa diária (data e se deu certo) e alertas de limite da administração (RF-218). São números da fila de trabalho do próprio administrador, exatos. Nada de métricas de uso aqui: elas ficam em Relatórios.

### 4.2 Ficha da pessoa (`/administracao/usuarios/[id]`)

Mostra: apelido, nome completo, e-mail (inteiro se a consulta foi pelo e-mail; mascarado, como `a***@gmail.com`, se a ficha foi aberta por outro caminho), provedores de login, data do cadastro, data do último login (só o dia), "participa de N grupos", "organiza N grupos" com a lista dos que organiza (nome, estado e link para a ficha do grupo), denúncias tratadas sobre recado ou mensagem com nome dela (contagem e links), medidas ativas e passadas, pedidos de revisão. Se a 0002 existir: "tem crianças cadastradas: sim ou não", sem nome nem idade.

Não mostra, e nenhuma consulta desta tela lê: quem tirou, quem a tirou, se abriu a porta, lista de desejos, conversas, bloqueios de mensagens, grupos de que só participa (só o número), atividade por data, denúncias que **ela fez**.

Ações: Restringir, Suspender, Banir, Encerrar as sessões, Desfazer a medida, Excluir a conta a pedido do titular.

### 4.3 Ficha do grupo (`/administracao/grupos/[id]`)

Mostra: nome, descrição, capa, número de pessoas e limite, estado (`aberto`, `sorteado`, `encerrado`), "suspenso" e "convite congelado" quando for o caso, data de criação, dia da troca, quem organiza (apelido, com link para a ficha), número de denúncias abertas e tratadas, medidas, e, se a 0002 existir, se o Amigos Kids está ligado. O estado `sorteado` não é segredo: todo o grupo sabe.

Não mostra: lista de participantes, mural (só o recado copiado numa denúncia), casais que não se tiram, código do convite, nada do sorteio além do estado.

Ações: Congelar o convite, Descongelar, Suspender o grupo, Liberar o grupo, Remover a capa, Excluir o grupo.

## 5. Regras de negócio

### 5.1 Fundação

- **RN-200. Papel conferido no servidor de autenticação.** `exigirAdmin()` (em `lib/acesso.ts`) usa `papelConfirmado` (ida ao Supabase Auth com `getUser()`), nunca só a claim do token. Devolve `{ sessao, ehDono }`, com `ehDono` lido de `app_metadata.dono === true` na mesma resposta do `getUser()`. `exigirDono()` dá 404 para quem não é dono. `exigirPapel('admin')` continua existindo e vira apelido de `exigirAdmin()`.
- **RN-201. Auditoria com motivo.** Toda ação e toda consulta da administração passa por `lib/admin/auditoria.ts` (`auditarAdmin(tx, { adminId, acao, alvoTipo, alvoId, motivo, detalhes })`), na **mesma transação** do efeito. Sem motivo, a ação é recusada antes de qualquer leitura. Motivo de medida e de exclusão: texto de 10 a 500 caracteres. Motivo de consulta: um valor de lista fixa (`denuncia`, `pedido_do_titular`, `suporte`, `seguranca`) mais texto opcional. `acao` sempre começa com `admin.` (lista na seção 6.3). `detalhes` aceita só chaves de uma lista fechada e nunca guarda e-mail, código de convite, texto de mensagem ou par. Consulta que não encontra nada também é registrada, com alvo `nao_encontrado`.
- **RN-202. Consulta de pessoa.** Só por e-mail **exato** (normalizado em minúsculas) ou por id. Nunca por nome, apelido ou trecho. A busca por e-mail é SQL parametrizado em `auth.users` pela via 2; nenhuma tabela de `public` passa a guardar e-mail.
- **RN-203. Consulta de grupo.** Só por código de convite **exato e ativo** (normalizado como na página do convite) ou por id. Código revogado ou inexistente: "Nenhum grupo com esse código." Sem lista geral, sem ordenação "mais recentes", sem busca por nome. Os outros dois caminhos são o link numa denúncia e a lista de grupos organizados na ficha de uma pessoa.
- **RN-204. Limites da administração**, por conta de administrador, em `eventos_limite`: consultas de pessoa ou grupo, 30 por hora e 200 por dia; medidas, 30 por hora; exportar CSV, 10 por dia; mudança em Configurações, 20 por hora. Ao estourar: a ação é recusada, grava `admin.limite_estourado` e o dono recebe o aviso `alerta_administracao`. Três estouros em 24 horas travam a área para aquela conta até o dono liberar em Equipe (para o próprio dono, a trava dura 1 hora).
- **RN-205. Confirmação forte.** Banir, excluir grupo e excluir conta pedem digitar o apelido da pessoa ou o nome do grupo, além do motivo. A confirmação diz o que se perde, como manda a seção 2.9 da 0001.
- **RN-206. Quem não pode ser alvo.** Ninguém aplica medida na própria conta nem no dono. Administrador não aplica medida em administrador: primeiro o dono tira o papel.

### 5.2 Medidas em pessoas

| | Restrição | Suspensão | Banimento |
| --- | --- | --- | --- |
| Prazo | 7 ou 30 dias | 7, 30 dias ou sem prazo | Sem prazo |
| Entra no site | Sim | Só vê `/conta-suspensa` | Não entra |
| Lê os grupos, abre a porta, vê a lista de quem tirou | Sim | Não | Não |
| Edita a própria lista de desejos | Sim | Não | Não |
| Escreve recado, mensagem anônima ou com nome | Não | Não | Não |
| Cria grupo, entra em grupo, envia capa, edita grupo, sorteia | Não | Não | Não |
| Baixa os próprios dados e exclui a própria conta | Sim | Sim, a partir de `/conta-suspensa` | Até a conta ser apagada (RN-209) |
| Continua nos grupos e nos sorteios | Sim | Sim | Sai de todos (RN-209) |
| Sessões | Mantidas | Encerradas | Encerradas e login recusado |

- **RN-207. Restrição.** Toda ação de escrita social confere `medidaAtiva(usuarioId)` e recusa com "Sua conta está com o envio pausado até <data>. Você continua vendo seus grupos e a sua porta." A área logada mostra a mesma frase numa faixa. Ninguém mais vê nada. A restrição é a medida padrão para texto abusivo com nome, porque não estraga o amigo secreto dos outros.
- **RN-208. Suspensão.** Implementação: as sessões não são apagadas, porque `exigirSessao()` manda a pessoa para `/conta-suspensa` na próxima requisição e a RLS já corta a leitura; ela precisa da sessão para baixar os dados ou excluir a conta. `exigirSessao()` lê a medida ativa na mesma consulta do perfil e manda para `/conta-suspensa`, de onde só saem: pedir revisão, baixar os dados, excluir a conta e sair. **O sorteio não é desfeito**: a pessoa continua tirada e tirando, e quem a tirou continua vendo a lista dela. O grupo não recebe aviso e nada na lista de participantes muda. Se ela organiza um grupo e a suspensão passa de 7 dias, o administrador escolhe na hora: manter ou passar a organização para o membro mais antigo (aviso `organizacao_transferida`, já existente). A função `privado.eh_membro` passa a devolver falso para quem tem suspensão ou banimento ativo, então a API REST para de entregar dado na hora, sem esperar o token vencer.
- **RN-209. Banimento.** Em transação, roda a saída dos grupos da RN-38 (transfere ou exclui os grupos organizados; sai dos grupos; desfaz o sorteio dos grupos `sorteado`, com o aviso que já existe e sem dizer o motivo), grava a medida e a identidade banida (RN-210). Depois, fora da transação: marca o usuário no Supabase Auth com `ban_duration` pelo cliente admin (`auth.admin.updateUserById`), o que recusa login e renovação de sessão. O perfil fica guardado por 30 dias para o pedido de revisão; a tarefa diária então apaga o usuário no Auth (cascata), e sobra só a identidade banida. Desfazer o banimento dentro dos 30 dias tira o `ban_duration` (`'none'`) e a identidade banida; os grupos não voltam.
- **RN-210. Identidade banida.** `identidades_banidas` guarda só um HMAC-SHA-256, com segredo do servidor (derivado como os outros, ADR 0005), do e-mail normalizado e de cada par provedor mais id do provedor. No retorno do login e em `concluirCadastro`, identidade que bate é recusada: a conta recém-criada é apagada e a pessoa cai em `/entrar/nao-deu-certo`, com a frase comum. Guardada por 24 meses.
- **RN-211. Encerrar as sessões.** Grava um marco de tempo (`sancoes.tipo = 'saida_forcada'`). `exigirSessao()` trata como sem sessão todo token emitido antes do marco (claim `iat`). Para a renovação não devolver um token novo, as sessões da pessoa são apagadas em `auth.sessions` pela via 2; **Conferido no Supabase local em 17/12/2026: o papel `postgres` apaga essas linhas** (as renovações em `auth.refresh_tokens` caem em cascata). Se um dia não puder, o código cai num `ban_duration` de 1 hora, que vence sozinho. O `auth.admin.signOut` do `supabase-js` pede o token da própria pessoa e por isso não serve aqui. Não invente outra API.
- **RN-212. Mensagem anônima nunca vira medida em pessoa.** Nenhum código resolve o autor de uma mensagem anônima para a administração, nem para contar "reincidência" de forma automática. Motivo: quem denuncia é quem recebeu; ligar a denúncia a uma medida em quem escreveu entregaria o par. As medidas possíveis estão na RN-216. O banco reforça: `denuncias.denunciado_id` é obrigatoriamente nulo quando `tipo = 'mensagem_anonima'` (`check`).
- **RN-213. O que a pessoa fica sabendo.** A categoria da medida, em frase neutra, e o prazo. Nunca o texto do motivo interno, a denúncia, quem denunciou, nem quantas denúncias houve.

### 5.3 Medidas em grupos

- **RN-214. Congelar o convite.** `convites.congelado_em`. A página pública, a capa pública e a entrada respondem o mesmo 404 de código inexistente (sem virar oráculo). A organizadora vê "O convite deste grupo está em pausa. Por enquanto ninguém novo entra." e não gera código novo. Quem já entrou não percebe diferença.
- **RN-215. Suspender o grupo.** `grupos.suspenso_em`. O convite se comporta como congelado. Para os membros, o grupo fica como um grupo encerrado mais a faixa "Este grupo está em análise e fica só para leitura por enquanto. Quem você tirou continua guardado." Recusadas: mural, mensagens, lista de desejos, editar, capa, remover gente, transferir, sortear, desfazer, copiar. **Continuam**: ler a página do grupo, abrir a própria porta e ver a lista de quem tirou (suspender não pode estragar um Natal já sorteado), sair do grupo e excluir a conta. Um gatilho recusa `insert` em `mural_recados`, `mensagens_anonimas` e `mensagens_privadas` de grupo suspenso, mesmo pela via 2. A tarefa diária pula os lembretes de grupo suspenso e continua encerrando e apagando nos prazos. Liberar o grupo zera a coluna e avisa os membros. Suspender o grupo principal suspende o subgrupo Amigos Kids; o contrário não.
- Excluir o grupo e remover a capa continuam como hoje (RF-070), agora com motivo obrigatório e disponíveis também na ficha do grupo.

### 5.4 Denúncias

- **RN-216. Evidência e medidas por tipo.** O administrador vê só a cópia do texto (`alvo_texto`, até 500 caracteres), o motivo escrito por quem denunciou, os dados públicos do grupo e a capa. Nunca abre a conversa, o mural ou a lista em volta.

| Tipo | Medidas possíveis |
| --- | --- |
| `grupo` | Arquivar, remover a capa, congelar o convite, suspender o grupo, excluir o grupo, abrir a ficha de quem organiza |
| `recado` | Arquivar, apagar o recado, abrir a ficha de quem escreveu, medidas no grupo |
| `mensagem_privada` | Arquivar, apagar a mensagem, abrir a ficha de quem escreveu (questão 1 aprovada), medidas no grupo |
| `mensagem_anonima` | Arquivar, apagar a mensagem, **encerrar a conversa** (o servidor marca `silenciada_em` daquela conversa nos dois sentidos, a partir de `alvo_id`, sem mostrar de quem é), medidas no grupo. Nunca medida em pessoa |

- **RN-217. Quem denunciou fica protegido.** `denunciante_id` não aparece em nenhuma tela, exportação ou registro de auditoria. O sistema usa o campo só para: juntar repetidas, mandar o aviso `denuncia_analisada` e contar denúncias arquivadas por denunciante (a tela mostra apenas "esta pessoa já teve 5 ou mais denúncias arquivadas", sem nome, para o administrador pesar). Avisos a quem foi denunciado nunca citam denúncia. "Abrir a ficha de quem escreveu" só existe para `recado` e `mensagem_privada`, usa `denunciado_id`, pede motivo e é auditado; quem **recebeu** a mensagem com nome nunca é mostrado.
- **RN-218. Exportação de dados não é feita pelo administrador.** O arquivo da RN-39 traz o nome de quem a pessoa tirou. Por isso o administrador nunca o gera nem o vê: o titular baixa logado, inclusive suspenso. Pedido de quem não consegue entrar é atendido com a exclusão (RF-212) ou com a liberação do acesso.
- **RN-219. Estados, repetidas e prazo.** Estados: `aberta`, `em_analise`, `resolvida` (teve medida), `arquivada` (sem medida). A mesma pessoa não abre duas denúncias do mesmo alvo enquanto a primeira está aberta (a segunda responde sucesso e não grava). A fila mostra **um cartão por alvo** (grupo, ou `tipo` mais `alvo_id`), com o número de denúncias; tratar o cartão trata todas. Prioridade `urgente` para tudo que vem de subgrupo Amigos Kids e para o que o administrador marcar; o resto, `normal`. Meta interna: primeira análise em 48 horas, e em 24 horas para urgentes e de 15 de novembro a 10 de janeiro. Passou da meta, o cartão ganha "atrasada" e entra no número do Painel. Denúncia nova gera o aviso `denuncia_nova` para os administradores (no máximo um não lido).
- **RN-220. Resultado obrigatório.** Fechar pede um resultado (`sem_medida`, `conteudo_apagado`, `capa_removida`, `conversa_encerrada`, `convite_congelado`, `grupo_suspenso`, `grupo_excluido`, `pessoa_com_medida`) e o motivo. Apagar recado ou mensagem denunciada usa `alvo_id`; se o texto já não existe, a medida conta como feita.
- **RN-221. Pedido de revisão.** Um por medida, texto de 20 a 1.000 caracteres, em `/conta-suspensa/pedir-revisao` (pessoa suspensa ou banida, enquanto o perfil existe), na faixa da restrição, ou na página do grupo suspenso (só a organizadora). Resposta em até 7 dias: `mantida` ou `desfeita`, com aviso neutro. Quem foi banido e já não entra escreve para o e-mail de contato dos Termos, que o dono define depois (questão 2); até lá, só existe o pedido dentro do site, enquanto a pessoa ainda entra. Na fatia 1, o botão "Pedir revisão" de `/conta-suspensa` leva ao Fale conosco (fatia 1b); o formulário próprio da RN-221 vem na fatia 4.

### 5.5 Relatórios, configurações e segurança do dono

- **RN-222. Relatórios só de agregados.** A tarefa diária grava um retrato por dia em `metricas_diarias` e a tela lê só essa tabela. Regras: (a) dimensão máxima é o site inteiro por semana; nunca por grupo, por pessoa, por cidade ou por provedor de login; (b) número de período abaixo de 5 aparece como "menos de 5", na tela e no CSV; (c) totais acumulados aparecem arredondados para baixo no múltiplo de 5, para a diferença entre dois dias não revelar número pequeno; (d) nenhuma métrica cruza sorteio com mensagem. Métricas: contas novas; contas com login nos últimos 30 dias; grupos criados; grupos por estado; grupos por faixa de tamanho (3 a 5, 6 a 10, 11 a 20, 21 a 50, 51 a 200); sorteios feitos; recados e mensagens enviados (um número só, somando os canais); denúncias por tipo e por resultado; tempo mediano até a primeira análise; medidas por tipo; pedidos de revisão e quantos foram aceitos; recusas por limite de taxa por família de chave (`convite`, `codigo_errado`, `denuncia`, `mensagem`, `criar_grupo`); execuções da tarefa diária. O CSV tem as colunas `semana, metrica, valor` e é auditado.
- **RN-223. Pausas.** `configuracoes` guarda as chaves `novos_cadastros`, `novos_grupos`, `entradas_por_convite`, `mensagens` (anônimas e com nome), `mural`, `envio_de_capa`, `amigos_kids` e `aviso_de_manutencao` (texto de até 200 caracteres e data de fim). Cada ação afetada lê a chave uma vez por requisição e recusa com "Isso está em pausa por alguns minutos. Tente de novo mais tarde." Abrir a porta, ler o grupo, sair, baixar os dados e excluir a conta **não têm pausa**. Ligar ou desligar pede motivo e é auditado; o Painel mostra as pausas ligadas.
- **RN-224. Equipe** (antecipada para a fatia 1, decisão do dono). Só o dono vê `/administracao/equipe`. Dar o papel: pelo e-mail exato de uma conta com cadastro completo, com motivo; grava `app_metadata.papel = 'admin'` pelo cliente admin. Tirar o papel vale na hora (RN-200) e encerra as sessões da conta (RN-211). `dono` só nasce no seed (`ADMIN_EMAIL`); não existe ação que o grave. No máximo 3 administradores além do dono (`TETO_DA_EQUIPE`). Recuperar o acesso do dono: `docs/manutencao.md`.
- **RN-225. Verificação em duas etapas.** TOTP do Supabase Auth (`auth.mfa.enroll`, `challenge`, `verify`), tudo no servidor, em `/administracao/minha-seguranca`. Com um fator ativo, `exigirAdmin()` exige a claim `aal` igual a `aal2` e, sem ela, manda para o desafio. Confira na documentação do Supabase Auth, na implementação, o comportamento com login social e sem cliente no navegador. Até essa fatia sair, o dono e a equipe ligam a verificação em duas etapas na conta do Google, da Microsoft ou do Facebook que usam para entrar (recomendação registrada em `docs/manutencao.md`).
- **RN-226. Políticas antigas saem.** `denuncias_select_admin` e `auditoria_select_admin` confiam na claim do token, que vale até 1 hora depois de o papel cair. O código já lê as duas tabelas pela via 2, então a fatia 1 remove as duas políticas e o `grant select`: `denuncias`, `auditoria` e todas as tabelas novas ficam com RLS ligada, sem política e sem grant, como `eventos_limite`.

### 5.6 Textos neutros (prontos para a interface)

| Onde | Texto |
| --- | --- |
| `/conta-suspensa`, com prazo | "Sua conta está suspensa até 24 de dezembro. Enquanto isso, você não entra nos seus grupos. Seus grupos e quem você tirou continuam guardados." |
| `/conta-suspensa`, sem prazo | "Sua conta está suspensa por descumprir os Termos de uso. Se acha que foi engano, peça uma revisão." |
| `/conta-suspensa`, banimento | "Sua conta foi encerrada por descumprir os Termos de uso. Você pode pedir uma revisão até 16 de janeiro." |
| Botões | "Pedir revisão", "Baixar meus dados", "Excluir minha conta", "Sair" |
| Aviso `conta_restrita` | "O envio de recados e mensagens da sua conta está pausado até 24 de dezembro. Você continua vendo seus grupos e a sua porta." |
| Aviso `grupo_suspenso` | "O grupo Natal da família Souza está em análise e fica só para leitura por enquanto." |
| Aviso `grupo_liberado` | "O grupo Natal da família Souza voltou ao normal." |
| Aviso `grupo_excluido`, pela administração | "O grupo Natal da família Souza foi retirado do site por descumprir os Termos de uso." |
| Aviso `denuncia_analisada` | "Analisamos a sua denúncia. Obrigado por avisar." |
| Aviso `revisao_respondida` | "Revisamos o seu pedido e a medida foi desfeita." ou "Revisamos o seu pedido e a medida continua valendo." |
| Recado ou mensagem apagada | Some sem marca para os outros. Quem escreveu não recebe aviso só por isso |

## 6. Modelo de dados e segurança

### 6.1 Tabelas e colunas novas

Todas as migrações são aditivas, menos a RN-226. Toda tabela nova: RLS ligada, `revoke all ... from anon, authenticated`, nenhuma política, nenhum grant. Acesso só pela via 2, depois de `exigirAdmin()`.

**sancoes** (medidas em pessoas e grupos)

| Coluna | Tipo e regra |
| --- | --- |
| `id` | `bigint` PK |
| `alvo_tipo` | `text` em (`usuario`, `grupo`) |
| `usuario_id` | FK `perfis on delete cascade`, nulo; `grupo_id` FK `grupos on delete cascade`, nulo; `check` de exatamente um preenchido |
| `tipo` | `text` em (`restricao`, `suspensao`, `banimento`, `saida_forcada`, `convite_congelado`, `grupo_suspenso`) |
| `categoria` | `text` em (`assedio`, `conteudo_improprio`, `spam`, `fraude`, `protecao_de_crianca`, `seguranca_da_conta`, `outro`) |
| `motivo` | `text`, 10 a 500. Interno: nunca vai para a tela de quem recebeu a medida |
| `denuncia_id` | FK `denuncias on delete set null`, nulo. `check`: nulo quando a denúncia é de mensagem anônima e o alvo é pessoa (garantido na ação e por gatilho) |
| `inicio`, `ate` | `timestamptz`; `ate` nulo é sem prazo |
| `aplicada_por`, `desfeita_por` | FK `perfis on delete set null` |
| `desfeita_em`, `motivo_da_reversao` | nulos |
| `revisao_texto` (20 a 1.000), `revisao_pedida_em`, `revisao_resposta` em (`mantida`, `desfeita`), `revisao_respondida_em` | nulos |

Índices: `(usuario_id) where desfeita_em is null`, `(grupo_id) where desfeita_em is null`, `(revisao_pedida_em) where revisao_respondida_em is null`. Índice único parcial `(usuario_id, tipo)` e `(grupo_id, tipo)` para medida ativa, fora `saida_forcada`.

**identidades_banidas**: `id`, `identificador_hmac text unique`, `sancao_id` (FK `set null`), `expira_em`, `criado_em`.

**configuracoes**: `chave text` PK (com `check` da lista da RN-223), `valor jsonb`, `atualizado_por` (FK `set null`), `atualizado_em`.

**metricas_diarias**: `dia date`, `metrica text`, `valor integer`, PK `(dia, metrica)`. Sem dado pessoal.

**Colunas novas**

| Tabela | Coluna |
| --- | --- |
| `auditoria` | `motivo text` (até 500), `alvo_tipo text`, `detalhes jsonb`. As ações antigas seguem com os três nulos |
| `denuncias` | `alvo_id bigint` (id do recado ou da mensagem; sem FK, porque aponta para três tabelas), `denunciado_id uuid` (FK `set null`; só `recado`, `mensagem_privada` e, em `grupo`, quem organizava; `check` nulo em `mensagem_anonima`), `prioridade text` (`normal`, `urgente`), `resultado text` (lista da RN-220), `primeira_analise_em timestamptz`; `status` ganha `em_analise` (o `check` só cresce) |
| `grupos` | `suspenso_em timestamptz` (os membros podem ler; o motivo fica em `sancoes`) |
| `convites` | `congelado_em timestamptz` |
| `notificacoes.tipo` | ganha `conta_restrita`, `grupo_suspenso`, `grupo_liberado`, `denuncia_analisada`, `denuncia_nova`, `revisao_respondida`, `alerta_administracao` |

`alvo_id` de mensagem anônima aponta para uma linha que **não tem autor** e nunca é mostrado; serve só para apagar a mensagem e encerrar a conversa.

### 6.2 Onde o código mora

| Arquivo | Papel |
| --- | --- |
| `lib/acesso.ts` | `exigirAdmin()`, `exigirDono()`; `exigirSessao()` passa a ler a medida ativa junto do perfil (uma consulta) |
| `lib/admin/auditoria.ts`, `lib/admin/limites.ts` | RN-201 e RN-204 |
| `lib/dados/admin/usuarios.ts`, `grupos.ts`, `medidas.ts`, `relatorios.ts`, `configuracoes.ts` | Leituras e escritas, todas com `import 'server-only'`. **Nenhum arquivo de `lib/dados/admin/` ou `lib/admin/` importa `lib/dados/segredo.ts` ou `lib/dados/mensagens-anonimas.ts`, nem cita `atribuicoes` ou `desejos`**; a exceção única e nomeada é `encerrarConversaDaDenuncia`, que vive em `lib/dados/mensagens-anonimas.ts` e não devolve nada além de sucesso. Um scanner novo em `scripts/scan/` prova isso no `pre-commit` |
| `actions/admin-usuarios.ts`, `admin-grupos.ts`, `admin-medidas.ts`, `admin-configuracoes.ts`, `admin-equipe.ts`; `actions/denuncias.ts` (ampliado) | Só ações (`'use server'`), cada uma: `exigirAdmin()`, Zod, limite, transação com efeito mais auditoria |
| `lib/dados/medidas.ts` | `medidaAtiva()` e as guardas de escrita usadas pelas ações comuns |

### 6.3 Ações de auditoria

`admin.usuario.consultar`, `admin.usuario.restringir`, `.suspender`, `.banir`, `.encerrar_sessoes`, `.desfazer_medida`, `.excluir_conta`; `admin.grupo.consultar`, `.congelar_convite`, `.descongelar_convite`, `.suspender`, `.liberar`, `.remover_capa`, `.excluir`; `admin.denuncia.analisar`, `.fechar`, `.apagar_conteudo`, `.encerrar_conversa`, `.abrir_autor`; `admin.revisao.responder`; `admin.relatorio.exportar`; `admin.configuracao.mudar`; `admin.equipe.dar_papel`, `.tirar_papel`, `.liberar_trava`; `admin.mfa.ativar`, `.remover`; `admin.limite_estourado`. As ações `denuncia.arquivar`, `denuncia.remover_capa` e `denuncia.excluir_grupo` de hoje são renomeadas para a forma nova.

A auditoria não tem `update` nem `delete` por nenhum caminho do app: só a tarefa diária apaga, pelo prazo. A tela de Auditoria mostra **só** linhas `admin.*`, com o apelido do administrador, a ação, o alvo (tipo e id, com link para a ficha, o que gera nova consulta auditada), o motivo e a data. Ela não mostra as ações comuns (`sorteio.fazer`, `membro.remover`), para não virar linha do tempo de grupo ou de pessoa.

### 6.4 Riscos e como cada um é tratado

| Risco | Tratamento |
| --- | --- |
| Administração entregar par ou autor | RN-212, RN-216, `check` em `denuncias` e `sancoes`, scanner de importações, CT-SEC-200 a 204 |
| Dedução por números pequenos | RN-222 (menos de 5, arredondamento, sem dimensão de grupo ou pessoa) |
| Conta de administrador roubada | RN-200, RN-204, RN-205, RN-225; a área trava ao estourar limite e o dono é avisado |
| Ex-administrador com token ainda válido | RN-200 e RN-226: nenhuma política confia na claim |
| Administrador curioso | Sem busca por nome, sem lista, motivo obrigatório, tudo auditado e limitado |
| Quem foi denunciado descobrir quem denunciou | RN-213, RN-217, textos da seção 5.6 |
| Denúncia usada para derrubar grupo alheio | Suspender é reversível e mantém a porta; excluir pede confirmação forte; contagem de denúncias arquivadas por denunciante |
| Medida estragar o amigo secreto dos outros | Restrição como padrão; suspensão não desfaz sorteio; grupo suspenso mantém a porta |
| CSRF e injeção | Server Actions com a conferência de origem; SQL só com o template do `postgres`; Zod em toda entrada; CSV com células iniciadas por `=`, `+`, `-` ou `@` prefixadas com apóstrofo |

## 7. Dados pessoais (acréscimos à seção 2.11 da 0001)

| Dado | Finalidade | Retenção |
| --- | --- | --- |
| Medidas (`sancoes`) | Aplicar os Termos e responder a pedidos de revisão | 24 meses depois do fim da medida, ou até a conta ou o grupo serem apagados |
| Pedido de revisão (texto) | Direito de contestar a medida | Junto com a medida |
| Identidade banida (só HMAC) | Impedir a volta de quem foi banido | 24 meses |
| Auditoria da administração (`admin.*`) | Prestação de contas do administrador | **24 meses** (a auditoria comum segue em 12) |
| `denunciado_id`, `alvo_id` | Tratar a denúncia | 12 meses, com a denúncia |
| Métricas diárias | Acompanhar o site; sem dado pessoal | 24 meses |
| Configurações | Operação | Enquanto valerem |

Base legal proposta (pendente de revisão jurídica, como o resto): legítimo interesse e exercício regular de direitos para medidas, auditoria e identidade banida; cumprimento de obrigação legal para pedidos do titular. A Política de privacidade ganha, no mesmo commit de cada fatia: o que o administrador vê e o que nunca vê, os prazos acima, o caminho do pedido de revisão e o limite honesto da seção 1. Pedido do titular para apagar a conta apaga também as medidas dele (cascata); a identidade banida, se houver, fica até o prazo.

## 8. Critérios de aceite (os que definem a fatia 1 e os de sigilo)

```
RF-202  DADO o dono na tela Usuários
        QUANDO ele digita o e-mail exato da Carla e o motivo "denúncia"
        ENTÃO abre a ficha da Carla sem par, porta, lista nem conversa,
          a URL não contém o e-mail e a auditoria ganha admin.usuario.consultar

RF-203  DADO a Carla num grupo sorteado
        QUANDO o dono a suspende por 7 dias com motivo
        ENTÃO a próxima página que ela abre é /conta-suspensa com a data,
          a API REST não devolve mais os grupos dela, o sorteio do grupo continua valendo
          e ninguém do grupo recebe aviso

RF-205  DADO o dono na tela Grupos
        QUANDO ele digita "Natal" no campo
        ENTÃO a resposta é "Nenhum grupo com esse código." e nenhuma consulta por nome roda

RF-207  DADO um grupo sorteado suspenso pelo dono
        QUANDO o Bruno, participante, abre o grupo
        ENTÃO ele vê a faixa neutra, abre a própria porta e não consegue escrever no mural

RF-209  DADO uma denúncia de mensagem anônima
        QUANDO o dono abre a denúncia
        ENTÃO ele vê só o texto e o grupo, as medidas em pessoa não existem na tela,
          e "Encerrar a conversa" silencia a conversa sem mostrar nome nenhum

RF-213  DADO uma semana com 3 denúncias
        QUANDO o dono abre Relatórios ou baixa o CSV
        ENTÃO o valor aparece como "menos de 5" nos dois
```

## 9. Amigos Kids (spec 0002) e mensagens privadas (Adendo 1)

- **Mensagens privadas.** Já considerado: tipo `mensagem_privada` na fila, `denunciado_id` para o autor (questão 1), quem recebeu nunca aparece, apagar a mensagem por `alvo_id`. A ação `denunciarMensagemPrivada` passa a gravar `alvo_id` e `denunciado_id`; `denunciarMensagem` (anônima) grava só `alvo_id`.
- **Amigos Kids.** Premissas a conferir quando a 0002 for aprovada: (a) nome e idade de criança **não aparecem** em nenhuma tela da administração; a ficha do responsável mostra só "tem crianças cadastradas: sim ou não"; (b) denúncia vinda de subgrupo Kids nasce `urgente`; (c) suspender o grupo principal suspende o subgrupo; (d) banir ou excluir a conta do responsável apaga as crianças dele, pela cascata que a 0002 definir; (e) Relatórios só contam "subgrupos Kids ativos", nunca por idade; (f) a pausa `amigos_kids` desliga a criação de subgrupos; (g) categoria `protecao_de_crianca` nas medidas; (h) os pares do sorteio das crianças têm o mesmo sigilo, inclusive para a administração. A 0002 usa a faixa 100 de numeração.

## 10. Casos de teste

**Unitários (`npm test`)**

| Caso | Cobre |
| --- | --- |
| CT-200 | RN-222: supressão abaixo de 5, arredondamento de totais, CSV com as mesmas regras e sem fórmula |
| CT-201 | RN-201: motivo curto ou ausente recusa; `detalhes` com chave fora da lista recusa |
| CT-202 | RN-210: HMAC do e-mail normalizado é estável e não é reversível sem o segredo |
| CT-203 | RN-207 a RN-209: tabela de o que cada medida recusa, medida vencida não vale, medida desfeita não vale |
| CT-204 | RN-219: cálculo de "atrasada" em 48 e 24 horas, dentro e fora da temporada, no fuso de São Paulo |
| CT-205 | Scanner: arquivo de `lib/dados/admin/` que cite `atribuicoes` ou importe `segredo.ts` falha o `pre-commit` |

**RLS e banco (`npm run test:rls`, em `tests/rls/administracao.test.ts`)**

| Caso | Cobre |
| --- | --- |
| CT-SEC-200 | `sancoes`, `identidades_banidas`, `configuracoes`, `metricas_diarias`: `anon`, membro comum e **token com `papel = admin`** recebem vazio ou recusa pela API |
| CT-SEC-201 | RN-226: `denuncias` e `auditoria` não respondem mais pela API, nem a token de administrador |
| CT-SEC-202 | `check`: denúncia de `mensagem_anonima` com `denunciado_id` é recusada; medida em pessoa ligada a denúncia de mensagem anônima é recusada |
| CT-SEC-203 | RN-208: com suspensão ativa, a pessoa recebe vazio de `grupos`, `membros`, `mural_recados` e `mensagens_privadas` pela API, com token ainda válido |
| CT-SEC-204 | RN-215: `insert` em mural e mensagens de grupo suspenso é recusado pelo gatilho, mesmo pela via 2 |
| CT-SEC-205 | Token de administrador não lê `atribuicoes`, `mensagens_anonimas` nem `desejos` alheios (repete a prova da 0001 depois das migrações novas) |
| CT-SEC-206 | Auditoria: papel do app não consegue `update` nem `delete` |

**E2E e roteiro de QA (`npm run test:e2e`, `tests/e2e/administracao.spec.ts`)**

| Caso | Cobre |
| --- | --- |
| CT-210 | RF-200: quem não é administrador recebe 404 em todas as rotas de `/administracao` e em toda ação `admin-*` |
| CT-211 | RF-202: consulta por e-mail exato; e-mail fora da URL; consulta sem motivo recusada; linha na auditoria |
| CT-212 | RF-203 e RF-204: restringir, tentar escrever no mural, ver a frase; a porta abre |
| CT-213 | RF-203: suspender, ver `/conta-suspensa`, baixar os dados, o grupo sorteado segue igual para os outros |
| CT-214 | RF-203: banir sai dos grupos, login novo com a mesma conta cai em `/entrar/nao-deu-certo`; desfazer em 30 dias devolve o acesso |
| CT-215 | RF-205: código exato abre a ficha; nome do grupo no campo não encontra nada |
| CT-216 | RF-207: congelar o convite dá o mesmo 404 de código inexistente; suspender e liberar o grupo, com a porta funcionando |
| CT-217 | RF-208 e RF-209: duas denúncias do mesmo alvo viram um cartão; mensagem anônima só oferece apagar e encerrar a conversa; nenhum nome na tela |
| CT-218 | RF-210 e RF-211: aviso a quem denunciou; pedido de revisão único e resposta |
| CT-219 | RF-213 e RF-215: relatório com "menos de 5"; pausa de grupos novos recusa a criação com a frase e não afeta a porta |
| CT-220 | RF-216 a RF-218: só o dono vê Equipe; medida no dono é recusada; papel tirado derruba o acesso na hora; estouro de limite trava e avisa |
| CT-221 | Inspeção: nenhuma resposta de rede das telas da administração contém `quem_tira_id`, `quem_recebe_id`, `presenteado_id`, `denunciante_id` ou e-mail de terceiros |

## 11. Plano de implementação em fatias

Cada fatia tem a própria migração aditiva, os próprios testes, atualiza README, CHANGELOG, `docs/` e o roteiro de QA no mesmo commit, e sobe sozinha. Depois da fatia 1, as fatias 2, 3, 5 e 6 mexem em arquivos diferentes e podem ir em paralelo; a 7 não depende de nenhuma.

| # | Fatia | Entrega | Requisitos | Depende de |
| --- | --- | --- | --- | --- |
| 1 | **Fundação e pessoas** (implementada, com a Equipe) | Migração (`sancoes`, colunas da `auditoria`, RN-226); `exigirAdmin`; auditoria com motivo e limites; Painel mínimo; Usuários (consulta, ficha, restringir, suspender, banir, encerrar sessões, desfazer); `/conta-suspensa` com contato; guardas de escrita; `eh_membro` com suspensão; Auditoria (lista simples); `identidades_banidas` | RF-200 a RF-204, RF-214, RF-216 (parte), RN-200 a RN-213 | Nada |
| 2 | **Grupos** | `grupos.suspenso_em`, `convites.congelado_em`, gatilho; consulta e ficha do grupo; congelar, suspender, liberar, remover capa, excluir; faixa neutra e avisos | RF-205 a RF-207, RN-203, RN-214, RN-215 | 1 |
| 3 | **Denúncias** | Colunas novas de `denuncias`; fila por alvo, estados, prazo, prioridade, resultado; apagar conteúdo; encerrar conversa anônima; abrir autor; avisos `denuncia_nova` e `denuncia_analisada` | RF-208 a RF-210, RN-216, RN-217, RN-219, RN-220 | 1 (e 2 para as medidas em grupo; sem ela, ficam as três de hoje) |
| 4 | **Revisão e pedidos do titular** | Pedido de revisão, tela Medidas, resposta, exclusão de conta a pedido | RF-211, RF-212, RN-218, RN-221 | 1 |
| 5 | **Configurações** | `configuracoes`, pausas, aviso de manutenção | RF-215, RN-223 | 1 |
| 6 | **Relatórios** | `metricas_diarias` na tarefa diária, tela e CSV. Os números começam no dia em que a fatia sobe | RF-213, RN-222 | 1 |
| 7 | **Segurança do dono** | TOTP, exigência de `aal2`, trava por limite com liberação (a Equipe foi para a fatia 1) | RF-216 a RF-218, RN-224, RN-225 | 1 (a parte de TOTP, nada) |
| 8 | **Amigos Kids** | Itens da seção 9, depois da 0002 aprovada e no ar | Seção 9 | 2, 3 e a 0002 |

Ordem em produção de cada fatia, como manda `docs/manutencao.md`: backup, `db push --dry-run`, `db push`, depois o deploy. Exceção: a parte RN-226 da fatia 1 é contração (tira política e grant); como o código atual já não usa a API para essas tabelas, ela pode ir na mesma migração, mas o teste CT-SEC-201 roda antes no preview.

## 12. Impacto na documentação

`README.md` (o que a administração faz), `CHANGELOG.md`, `docs/seguranca.md` (promessas 4 e 5 estendidas à administração, risco aceito da seção 1, MFA), `docs/banco-de-dados.md`, `docs/api.md` (handlers novos), `docs/manutencao.md` (rotina: olhar o Painel; como promover o dono pelo seed; como liberar a trava), `qa/roteiro-de-testes.md` (CT-200 em diante), Termos de uso (medidas, pedido de revisão, contato) e Política de privacidade (seção 7). `specs/0001`, RF-070 e RN-44 ganham nota apontando para esta spec.

## 13. Questões em aberto (decisões que só o dono toma)

**Decisões do dono, 17/12/2026:**

1. **Sim**, só o autor, só pelo botão "Abrir a ficha de quem escreveu", com motivo obrigatório e auditoria; quem recebeu e quem denunciou nunca aparecem; mensagem anônima continua sem autor. A RN-44 da spec 0001 ganhou a emenda.
2. **O e-mail de contato fica para depois.** Por enquanto, só o pedido dentro do site, enquanto a pessoa ainda entra.
3. e 4. **Sim**: HMAC da identidade banida por 24 meses; banir tira a pessoa dos grupos e desfaz o sorteio dos grupos dela como a exclusão de conta; suspender não desfaz.
5. **Verificação em duas etapas fica para a fatia 7**; até lá, o dono liga a verificação em duas etapas no Google.
6. **Equipe de até 3 pessoas já**, além do dono: a tela Equipe sobe na fatia 1. Só o dono (conta do `ADMIN_EMAIL`, com `app_metadata.dono = true` gravado pelo seed) dá e tira o papel, e toda mudança fica na auditoria.

Texto original das questões:

1. **O administrador pode ver quem escreveu um recado ou uma mensagem com nome denunciada?** Hoje a RN-44 diz que ele nunca vê quem escreveu nem quem recebeu. Sem isso, não há como restringir quem assedia. *(proposta: sim, só o autor, só ao tocar em "Abrir a ficha de quem escreveu", com motivo e auditoria; quem recebeu e quem denunciou nunca aparecem; mensagem anônima continua sem autor para sempre)*
2. **Qual é o canal de contato para quem foi banido e não entra mais?** O site não envia e-mail, mas precisa de um endereço para receber. *(proposta: pedido de revisão dentro do site para todos os casos em que a pessoa ainda entra, mais um e-mail de contato escrito nos Termos; o dono informa o endereço)*
3. **Guardar a identidade de quem foi banido, em forma de HMAC, por 24 meses, para impedir a volta?** *(proposta: sim; sem isso o banimento dura um clique)*
4. **Banir desfaz o sorteio dos grupos em que a pessoa estava, como já acontece quando alguém exclui a conta; suspender não desfaz.** *(proposta: sim; por isso a suspensão é a medida para dezembro e o banimento fica para casos graves)*
5. **Verificação em duas etapas obrigatória para entrar na administração?** *(proposta: sim, a partir da fatia 7; até lá, o dono liga a verificação em duas etapas na conta social que usa)*
6. **Haverá outros administradores além do dono?** *(proposta: não nesta versão; a tela Equipe fica na fatia 7 e só é construída se o dono quiser ajuda, com teto de 3 pessoas)*

## Aprovação

| | |
| --- | --- |
| **Aprovada em** | 17/12/2026 |
| **Por** | Dono do site |
| **Alterações pedidas** | Equipe de até 3 já na fatia 1; contato para banidos definido depois; Fale conosco com Atendimentos e botão de denunciar (fatia 1b, seção 14) |

## 14. Fatia 1b: Fale conosco, Atendimentos e o botão de denunciar

Decisão do dono, 17/12/2026: "O menu de Denúncia deveria ser uma opção dentro do Fale Conosco, pois um usuário poderia estar reportando coisas como falha na sua conta, pedido de remoção de algum dado, atendimentos a requisitos da LGPD, Denúncias e outros." E: "claro que poderia ter um pequeno botão denunciar/reportar abuso ao lado de coisas denunciáveis."

**Quem usa o site.** `/fale-conosco`, na gaveta (ao lado de Ajuda), no rodapé e na Ajuda. Assuntos em cartões: "Problema na minha conta", "Meus dados (LGPD)" (acesso, correção, exclusão, portabilidade, retirar consentimento, com o aviso de que baixar os dados e excluir a conta já se fazem sozinho em Minha conta), "Denunciar um grupo, recado ou mensagem" (com a dica de que a bandeirinha ao lado do item é o caminho mais rápido; aceita o código do convite, nunca nome de grupo) e "Sugestão ou outro assunto". Texto de 10 a 2.000 caracteres. Logado, quem escreve vem da sessão (5 por hora, 20 por dia) e a página lista os próprios atendimentos com a resposta. Sem login, só conta e LGPD, com e-mail de contato e limite por IP (3 por hora, 10 por dia). Sucesso: "Atendimento nº 1234" e o prazo (7 dias; 15 para LGPD, art. 19 da LGPD). `/conta-suspensa` leva para cá o pedido de revisão.

**Administração.** O item "Denúncias" virou "Atendimentos" (`/administracao/atendimentos`, filtros por caminho: `/administracao/atendimentos/{todos|denuncias|conta|lgpd|outros}/{abertos|tratados}`, um atendimento em `/administracao/atendimentos/atendimento/[id]`). As denúncias aparecem no filtro Denúncias com as ações de sempre. Pedido LGPD mostra o prazo de 15 dias e fica destacado a 3 dias do fim; o Painel conta os que estão perto. Responder grava a resposta e manda o aviso `atendimento_respondido`; para quem escreveu sem login, o administrador vê o e-mail só por ação com motivo (`admin.atendimento.ver_email`) e responde por fora: o site não envia e-mail. `/administracao/denuncias` redireciona (308) para o filtro Denúncias.

**Dados.** Tabela nova `atendimentos`, e não `denuncias`, porque denúncia aponta para um alvo com medidas próprias, e atendimento é um pedido livre com protocolo, prazo e resposta para a própria pessoa. RLS: a pessoa lê só os próprios, sem `email_contato` e sem `respondido_por` (grant por coluna); escrita só pela via 2. Retenção: e-mail de contato apagado 24 meses depois de tratado; pedidos LGPD guardados 5 anos (prova de que o titular foi atendido, no prazo de prescrição do art. 27 do CDC; pendente de revisão jurídica); os outros, 24 meses.

**Botão de denunciar.** `components/botao-denunciar.tsx`: bandeirinha de 44 px, cor apagada, `aria-label` "Denunciar {o quê}", diálogo com motivo opcional (ofensivo, golpe ou spam, dado pessoal exposto, outro) e texto opcional, resposta neutra "Recebemos. Obrigado por avisar.", 5 por hora por IP e 10 por hora por pessoa. Está em: recado do mural, apelido na lista de participantes, desejo na porta, o grupo e a capa (na página do grupo, para quem não organiza), o grupo na página do convite, mensagem anônima e mensagem com nome. Tipos novos em `denuncias.tipo`: `desejo`, `apelido`, `capa`. Colunas novas: `alvo_id` e `denunciado_id`. **Denúncia de desejo não guarda quem denunciou nem de quem é a lista** (`check`): só quem tirou a pessoa vê a lista, então as duas pontas juntas seriam o par. Denúncia de mensagem anônima nunca guarda o autor (`check`).

## 15. Adendo: lista de usuários, suspender, bloquear e banir (pedido do dono, 17/12/2026)

> **Status: pedido direto do dono, implementado.** Substitui, onde conflitar, as seções 2, 4, 4.2, 5.1 (RN-202, RN-205), 5.2 e 7. O que não está aqui continua valendo.

**Pedido.** "Como administrador geral da plataforma eu deveria ver quais usuários existem, a quais grupos estão associados, seus dados de contato, último login e ter opção de bloquear/desbloquear, suspender ou banir. Bloquear: ele nem acessa. Suspender: ele loga mas não altera nada e nem interage com nada (somente o Fale Conosco e vê notificações). Banimento: o usuário fica desativado (como se a conta não existisse), mas ele não pode mais se cadastrar com o e-mail nem com o telefone banidos. Suspensão e bloqueio podem ser desfeitos pela interface, já o banimento não." E depois: "Sempre é importante ter aviso de bloqueio ou suspensão."

**Nomes.** A interface passa a usar os nomes do dono. Os valores do banco não mudam (migração só de expansão):

| Na interface | `sancoes.tipo` | Efeito |
| --- | --- | --- |
| Suspender / Reativar | `restricao` | Entra e vê tudo; toda ação de escrita é recusada no servidor (`recusaDeEscrita`), menos Fale conosco, denúncia (que é um assunto do Fale conosco), marcar avisos como lidos, escolher os avisos, abrir a própria porta, sair e excluir a conta (LGPD). Na API, as políticas restritivas com `privado.conta_pode_escrever` recusam mudar o perfil, os desejos e apagar recado ou comentário. Faixa fixa em todas as telas logadas |
| Bloquear / Desbloquear | `suspensao` | Não acessa nada: qualquer página leva a `/conta-bloqueada`, com a explicação, o Fale conosco e Sair, e mais nada. A RLS já corta a leitura (`privado.conta_liberada`). `/conta-suspensa` redireciona para lá |
| Banir | `banimento` | Como a RN-209, sem volta pela interface |

Prazos de suspender e bloquear: sem prazo (padrão), 7 ou 30 dias. "Restringir" deixa de aparecer: a suspensão do dono é a restrição de antes, mais rígida.

**RF-219. Lista de usuários** (`/administracao/usuarios`). Todas as contas, as mais novas primeiro, de 30 em 30 por "Carregar mais" (cursor por data de cadastro e id, por ação do servidor, sem query string). Cada linha: apelido (link para a ficha), nome, selo de estado (Ativa, Suspensa, Bloqueada, Banida), Dono ou Equipe, e-mail (o e-mail interno da conta de celular aparece como "sem e-mail"), celular, data do cadastro, último login (`auth.users.last_sign_in_at`) e os grupos com o papel. Filtro por estado e busca por nome, apelido, e-mail ou celular **da pessoa**, parametrizada, com os curingas do `ilike` escapados; nunca por nome de grupo (regra 4). Cada página fica na auditoria (`admin.usuario.listar`, sem o texto buscado). Limite: 120 páginas por hora e 600 por dia. Substitui a RN-202 (consulta só por e-mail exato ou id) por decisão do dono.

**RF-220. Ficha** (`/administracao/usuarios/[id]`). Contato completo (e-mail e celular), provedores, cadastro, último login com hora, todos os grupos com papel e estado do grupo, histórico de medidas. Abrir a ficha grava `admin.usuario.consultar` (um registro por pessoa a cada 30 minutos, com o limite de consultas). Ações no ⋮: Suspender ou Reativar, Bloquear ou Desbloquear, Encerrar as sessões e Banir. Motivo opcional (sem ele, grava "Sem motivo informado pela administração."). Ninguém aplica nada na própria conta, no dono nem em quem é da equipe (RN-206). Nunca mostra pares, portas, listas de desejos nem conversas.

**RN-260. Banir.** Confirmação digitando BANIR (substitui o apelido da RN-205). Efeito da RN-209 (sai dos grupos, sorteios desfeitos com o aviso de sempre, Auth com `ban_duration`, sessões apagadas, conta apagada pela tarefa diária depois de 30 dias). Os HMAC do e-mail, de cada provedor **e do celular** (`celular:<DDD+número>`) vão para `identidades_banidas` por **24 meses a partir do banimento** (`expira_em = now() + 24 meses`, decisão do dono). A checagem ignora a identidade vencida (vale o que vencer antes: `expira_em` ou `criado_em` mais 24 meses, para as linhas que chegaram a ser gravadas sem prazo) e a tarefa diária apaga as vencidas. Recusas: conta nova com o mesmo e-mail ou provedor (retorno do login e concluir cadastro, como antes); o número banido na entrada pelo celular do convite recebe "Esse número não está na lista deste grupo."; cadastrar o número banido em Meu celular recebe a frase de número de outra conta. Não existe "desfazer" para banimento na interface nem na ação do servidor. O conteúdo da pessoa pode aparecer como "Usuário desconhecido" quando a remoção de membros tratar disso.

**RN-261. Sempre há aviso.** Suspender grava `conta_restrita`; bloquear, `conta_bloqueada`; reativar, `conta_reativada`; desbloquear, `conta_desbloqueada`. São avisos sempre ligados (sem caixa em "O que avisar"), com notificação no navegador neutra ("Novidade na sua conta."). O site não envia e-mail. A conta bloqueada vê o aviso na página `/conta-bloqueada`; a suspensa, na faixa fixa.

**Casos de teste.** Unitário: `tests/unit/administracao.test.ts` (estados, motivo opcional, BANIR, busca, celular na identidade). RLS: `tests/rls/administracao.test.ts` (conta suspensa não grava pela API; continua lendo e marcando aviso; conta livre grava; identidade com 24 meses por padrão); prazo da identidade banida também no unitário (vencida não bloqueia, dentro do prazo bloqueia). E2E: `tests/e2e/administracao.spec.ts` (lista, busca fora da URL, filtro, ficha auditada, suspender com escrita recusada, reativar, bloquear, desbloquear, avisos) e `tests/e2e/administracao-banir.spec.ts` (BANIR, sai dos grupos, sem volta, login recusado, celular recusado, cadastro novo com o e-mail recusado).

**Migração.** `20261218000130_conta_suspensa_sem_escrita.sql`, só expansão.

## 16. Adendo: grupos, auditoria do grupo, bloquear e suspender grupo (pedido do dono, 17/12/2026)

> **Status: pedido direto do dono, implementado.** Substitui, onde conflitar, o princípio 4 da seção 1 (só para o administrador), o RF-205, a RN-203 e o que a fatia 2 previa para grupos (congelar, `grupos.suspenso_em` com faixa neutra). O que não está aqui continua valendo. Quem usa o site continua sem pesquisar grupos.

**Pedido.** "O admin também deve ver os grupos que existem, quem são os organizadores, quantas pessoas e quantas crianças tem no grupo, além de auditoria do grupo, uma página com todas as ações que ocorreram, filtráveis e pagináveis. O admin pode bloquear e suspender grupos (bloqueio ninguém acessa, mas não some da lista de grupos das pessoas; já suspensão o dono do grupo e os usuários acessam só como leitura e podem usar o Fale Conosco). Sempre é importante ter aviso de bloqueio ou suspensão."

**RF-280. Lista de grupos** (`/administracao/grupos`, item "Grupos" no menu, depois de Usuários). Todos os grupos, os mais novos primeiro, de 30 em 30 por "Ver mais grupos" (cursor por data de criação e id, por ação do servidor, sem query string). Cada linha: nome (link para a ficha), quem organiza (o grupo e o Amigos Kids, cada um com link para a ficha da pessoa), número de pessoas, número de crianças do Amigos Kids, estado (Aberto, Sorteado, Encerrado), situação (Normal, Bloqueado, Suspenso) e data de criação. Filtros por botão: estado e situação. **Sem busca por nome** (o princípio 4 continua: nenhuma rota ou consulta recebe nome de grupo).

**RF-281. Ficha do grupo** (`/administracao/grupos/[id]`). Dados do grupo, situação com a data, quem organiza, pessoas, crianças, limite, data da troca, "Entrar pelo celular", denúncias abertas e tratadas, e o link para a auditoria. Abrir a ficha ou a auditoria grava `admin.grupo.consultar` (com `via`: ficha ou auditoria). Ações no ⋮: Bloquear ou Desbloquear, Suspender ou Reativar, com confirmação e motivo opcional (até 500 caracteres), gravadas na auditoria da administração (`admin.grupo.bloquear`, `desbloquear`, `suspender`, `reativar`) e na auditoria do grupo.

**RF-282. Auditoria do grupo** (`/administracao/grupos/[id]/auditoria`). Todas as ações do grupo, as mais novas primeiro, de 50 em 50 ("Ver ações mais antigas"), com quem fez, sobre quem e quando. Filtros: tipo (grupo, pessoas, sorteio, mural, denúncias, Amigos Kids, administração), pessoa (quem fez ou sobre quem) e período. Conta apagada aparece como "Usuário desconhecido". Ações registradas: grupo criado, editado e encerrado; pessoa entrou, saiu, foi removida; organização passada; convite gerado; casal marcado e desmarcado; sorteio feito, refeito, desfeito ou cancelado (sem par); post, comentário, curtida, fixar e apagar no mural (sem o texto); denúncia recebida (sem quem denunciou e sem o denunciado); Amigos Kids ligado e desligado, criança cadastrada, editada e tirada (sem nome), responsável convidado, aceitou e saiu, pares que não se tiram, sorteio das crianças; e as medidas da administração com o motivo.

**RN-270. O que a auditoria do grupo nunca guarda.** Par do sorteio (nem dos adultos nem das crianças), texto de mensagem anônima ou com nome, autor de mensagem anônima, desejos, texto de post ou comentário, quem denunciou, nome de criança. Tabela `eventos_dos_grupos`: só acréscimo, RLS ligada, sem política e sem grant para `anon` e `authenticated` (nem o administrador lê pela API: só o servidor, depois de `exigirAdmin()`). Quem grava são gatilhos no banco, com quem fez vindo de `app.ator` (marcado pelo servidor na transação), da sessão da API ou do dono da linha. Sai com o grupo.

**RN-271. Grupo bloqueado.** Ninguém acessa: nenhuma página do grupo, nem convite, nem capa, nem chat. O servidor leva toda página do grupo para `/aviso-do-grupo/[id]`, que explica e tem o Fale conosco. No banco, políticas restritivas (`privado.grupo_liberado`) cortam leitura e escrita pela API e o gatilho `zz_grupo_parado` recusa gravar pela via 2. O grupo **continua em Meus grupos** com o selo "Bloqueado", sem foto, e leva à página do aviso. Excluir a conta continua funcionando (a pessoa sai do grupo junto).

**RN-272. Grupo suspenso.** Todos, inclusive quem organiza, leem tudo (pares de quem tirou, mural, listas, chat) e não gravam nada: toda ação de escrita leva para `/aviso-do-grupo/[id]`, os botões somem e uma faixa fixa diz "Este grupo está suspenso..." com o Fale conosco. No banco, políticas restritivas (`privado.grupo_editavel`) recusam gravar pela API e o gatilho `zz_grupo_parado` recusa pela via 2. Continuam: abrir a própria porta, marcar o mural como visto, sair do grupo, denunciar, Fale conosco. O convite não abre para ninguém novo.

**RN-273. Sempre há aviso.** Bloquear, desbloquear, suspender e reativar mandam a todos do grupo os avisos `grupo_bloqueado`, `grupo_desbloqueado`, `grupo_suspenso` e `grupo_reativado`, sempre ligados (sem caixa em "O que avisar"). Os de bloqueio e suspensão levam à página do aviso; os outros, ao grupo. Selo em Meus grupos e faixa em todas as telas do grupo suspenso.

**Casos de teste.** Unitário: `tests/unit/admin-grupos.test.ts` (filtros, cursor, motivo, tipos de evento, frases). RLS: `tests/rls/grupos-bloqueados.test.ts` (suspenso lê e não grava; bloqueado não lê nem grava; via 2 recusada; auditoria só pelo servidor; nada de par nem de texto nos eventos; remoção com quem removeu). E2E: `tests/e2e/administracao-grupos.spec.ts`. Roteiro: CT-270 a CT-275.

**Migração.** `20261218000150_grupos_bloqueio_suspensao_e_eventos.sql`, só expansão: o código anterior não lê as colunas novas e os grupos nascem normais.

## 17. Adendo: ver o grupo como o organizador vê, só para leitura (pedido do dono, 17/12/2026)

> **Status: pedido direto do dono, implementado sem migração.** Acrescenta à seção 16. Nada muda para quem usa o site.

**Pedido.** "Como administrador master quero poder auditar um grupo acessando o painel 'ver como organizador', mas sem poderes de alterar nada, modo leitura apenas e sem condições de interagir com usuários, nem posts, nem nada. Não quero entrar na conta da pessoa, quero poder ver o grupo como o organizador vê, mas não quero ver chats. Vejo o mural mas sem poder fazer ação nenhuma, nem mesmo like."

**RF-283. Ver como organizador.** Na ficha do grupo, o botão "Ver como organizador" abre `/administracao/grupos/[id]/ver-como-organizador`, com as abas e subpáginas que quem organiza vê, cada uma com rota própria (sem query string): Início, `turma`, `mural` (e `mural/antes-de/[post]` para os posts anteriores), `organizar`, `organizar/casais`, `organizar/convite`, `organizar/celulares` (só com "Entrar pelo celular" ligado) e `amigos-kids` (a organização do Amigos Kids, só com ele ligado). As telas são as mesmas do grupo (`components/telas-do-grupo/`), com a visão `leitura` (`lib/visao-do-grupo.ts`). O servidor lê como administrador (`exigirAdmin()`), sem sessão de ninguém do grupo; o menu da administração some e uma faixa presa no topo diz "Você está vendo este grupo como o organizador vê, só para leitura." com o link "Voltar para a administração". Funciona também com o grupo bloqueado ou suspenso (a faixa diz a situação).

**RN-274. Só leitura de verdade.** Dentro da leitura (`components/somente-leitura.tsx`), todo botão de ação, ⋮, ícone de ação, botão de enviar, curtir e WhatsApp aparece desabilitado (`disabled` e `aria-disabled`), sem formulário e sem ação; não há campo de postar nem de comentar, nem denunciar, nem copiar o convite. O código e o link do convite nunca saem do servidor. Os links das telas vão para a página espelhada; o que não tem espelho vira texto. No servidor, toda ação do grupo exige membro (`exigirMembro`, `exigirOrganizador` e as do Amigos Kids), e o administrador não é membro: qualquer ação chamada da leitura é recusada (404). Nada marca o mural como visto.

**RN-275. Fora da leitura.** Chat (a janela, o balão do topo, a lista de conversas e os contadores somem nessas páginas, e o ícone de mensagem da Turma não aparece), Quem tirei, mensagens anônimas, listas de desejos de qualquer pessoa (só o selo "sem lista", como para quem organiza), perfil das pessoas, editar, copiar, páginas das crianças e qualquer par. Nada pessoal de quem organiza (lista, porta, curtidas): a leitura usa o próprio administrador como "eu", que não é do grupo. Os comentários de cada post já vêm todos do servidor, porque as ações de ver mais recusam quem não é do grupo.

**RN-276. Auditoria da abertura.** Cada abertura grava `admin.ver_como_organizador` na auditoria do grupo (com o administrador como quem fez, "viu o grupo como quem organiza vê, só para leitura") e na auditoria da administração, numa transação, no máximo uma vez a cada 30 minutos por grupo e administrador (trava por `pg_advisory_xact_lock`). Sem detalhes: nem a página vista, nem pessoa, nem texto.

**Casos de teste.** Unitário: `tests/unit/ver-como-organizador.test.ts` (rotas espelhadas, o que não tem espelho, janela de 30 minutos, visão do administrador, controles desabilitados sem formulário, convite sem código). E2E: `tests/e2e/administracao-ver-como-organizador.spec.ts`. Roteiro: CT-276 e CT-277.
