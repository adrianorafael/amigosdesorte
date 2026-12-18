# Segurança

**Nível N3** (dados de terceiros e LGPD): o site guarda nome completo de pessoas convidadas
por outras, e o par do sorteio é segredo.

## O que o site promete

1. Ninguém pesquisa grupos. Só entra quem tem o link ou o código.
2. Fora do grupo, só aparecem nome, capa, descrição e número de participantes.
3. Os dados dos participantes só são vistos por quem está no grupo.
4. Ninguém vê quem tirou quem, nem a organizadora, nem o administrador do site.
5. Quem recebe mensagem anônima não descobre quem escreveu.
6. Mensagem com nome entre duas pessoas do grupo é lida só pelas duas, e nada nela indica
   quem tirou quem.
7. Amigos Kids (spec 0002): criança não tem conta e nada dela aparece fora do grupo. Dentro
   do grupo, aparecem só o primeiro nome, a idade e os responsáveis. Ninguém vê quem tirou
   quem entre as crianças. Sair do grupo, desligar o Amigos Kids ou excluir a conta apaga os
   dados da criança.
8. A administração (spec 0003) também não vê quem tirou quem nem o autor de mensagem
   anônima. Ela vê o mínimo para tratar denúncias e atendimentos, sempre com motivo
   registrado. O autor de recado ou de mensagem com nome denunciada só aparece por uma ação
   com motivo; quem recebeu e quem denunciou nunca aparecem.

## Como cada promessa é cumprida

| Promessa | Onde |
| --- | --- |
| Código seguro | 8 caracteres de um alfabeto de 32, gerados com `crypto.randomBytes` (40 bits). Inexistente e revogado dão o mesmo 404. Limites por IP e por pessoa para códigos errados |
| Página pública mínima | A consulta do convite seleciona só nome, descrição, capa, total, limite e status. `noindex` e `Referrer-Policy: no-referrer` |
| Dados só para membros | RLS com `privado.eh_membro()`, mais `exigirMembro()` em toda página e ação |
| Sigilo do par | Política de `atribuicoes` só para quem tira; nome revelado só no toque da porta, nunca no HTML inicial |
| Par do ano anterior | A regra de não repetir o par só entra com 6 pessoas ou mais e quando, com ela, cada um ainda tem 3 opções; fora disso é ignorada antes de sortear. Nenhuma resposta, tela ou coluna diz se ela valeu, para que remover gente e sortear de novo não revele quem tirou quem no ano anterior. Teste: `tests/unit/sorteio.test.ts` |
| Anonimato | `mensagens_anonimas` não tem coluna de autor; texto cifrado (AES-256-GCM) com `CHAVE_CIFRA_MENSAGENS` (ou a chave derivada da `SUPABASE_SECRET_KEY`, ADR 0005); resposta só com texto, data e `minha` |
| Mensagens com nome | `mensagens_privadas` não tem coluna, marca nem referência a sorteio; política só para remetente e destinatário que ainda são do grupo, sem `lida_em` no grant; texto cifrado como as anônimas. A linha de quem eu tirei, em Mensagens, só muda para mim e só depois de eu abrir a porta; a ordem da lista é a mesma para todos. Gatilho `privado.conferir_mensagem_privada` recusa mensagem com bloqueio ou com gente de fora do grupo, mesmo pela via 2. Quem foi bloqueado recebe "Não deu para enviar." e não lê `bloqueios_mensagens`. 30 mensagens por hora por pessoa. A denúncia copia só o texto |

| Amigos Kids (fatia 3): o par das crianças | `kids_atribuicoes` só é lido pelos responsáveis aceitos de quem tira (`privado.cuido_de`), sem política para quem organiza, para o administrador ou para quem recebe; nenhuma tabela nova aceita escrita pela API. A leitura do par pelo servidor fica só em `lib/dados/kids-segredo.ts` (`quemACriancaTirou`, que lê o par pela API e confere a responsabilidade de novo na mesma consulta, e `quemAsMinhasCriancasTiraram`, para a exportação). A página "Quem tirou" (`/grupos/{id}/amigos-kids/{criancaId}/quem-tirou`) passa por `exigirResponsavel` e não traz o nome no HTML: ele sai da ação `revelarQuemACriancaTirou`, no toque, junto com a lista de desejos da criança tirada, lida pela via 1 (`privado.kids_tirei_no_grupo` decide). Sortear, desfazer e marcar pares exigem `exigirOrganizadorKids`; a resposta do sorteio traz só o número; avisos, auditoria e log não guardam par nem nome de criança. O gatilho `kids_atribuicoes_antes` recusa par de irmãos com a chave desligada, e `kids_criancas_antes_de_apagar` desfaz o sorteio quando uma criança sorteada sai por qualquer caminho, mesmo sem passar pela ação |
| Amigos Kids (fatia 4, lista da criança) | `kids_desejos` não aceita escrita pela API e só é lida por `privado.cuido_de(crianca_id)` (responsável aceito) ou `privado.kids_tirei_no_grupo(crianca_id)` (responsável aceito da criança que a tirou no sorteio kids ativo). Não há política para o grupo, para quem organiza nem para convite pendente; a contagem `total_desejos` fica fora do grant. A página da lista e as ações passam por `exigirResponsavel`. A leitura para quem tirou (`listaDaCriancaSorteada`) vai pela via 1 e não lê par nenhum: a RLS decide |
| Amigos Kids (fatia 2, dividir o cuidado) | Convidar, cancelar e deixar de cuidar passam por `exigirResponsavel`; responder procura o convite pela sessão (nunca por id vindo do formulário além da criança). Convite pendente não abre a ficha nem a edição (`exigirResponsavel` exige `aceito_em`) e não conta como irmão. A roda kids é travada em toda escrita, e o gatilho da fatia 1 segura 2 linhas por criança. O aceite de quem aceita grava a data e a versão do texto. Os avisos guardam só o `crianca_id` e o apelido de quem convidou ou respondeu; o nome da criança é lido na hora de mostrar, só para quem ainda é do grupo dela |
| Amigos Kids (fatia 1) | `kids_rodas`, `kids_criancas` e `kids_responsaveis` não aceitam escrita pela API; leitura só com `privado.eh_membro()`, sem o aceite, quem cadastrou e o total de desejos no grant. Toda página e ação passa por `exigirKidsAtivo` (desligado dá 404) e, na ficha e na edição, por `exigirResponsavel` (`lib/acesso-kids.ts`), que confere a criança da URL contra a sessão. Só nome e idade são coletados; aceite com versão e data. Gatilhos seguram 2 responsáveis por criança, 6 crianças por responsável e 100 por grupo, e apagam a criança que fica sem responsável aceito. Auditoria e avisos guardam só ids, nunca nome de criança. A página pública do convite não consulta nenhuma tabela `kids_*` |

| Administração (spec 0003, fatias 1 e 1b) | `exigirAdmin()` e `exigirDono()` em `lib/acesso.ts` conferem o papel no Supabase Auth (`getUser`) a cada requisição; sem o papel, 404. `sancoes`, `identidades_banidas`, `denuncias` e `auditoria` sem política e sem grant: só a via 2 lê. Nenhum arquivo de `lib/admin/`, `lib/dados/admin/` ou `actions/admin-*` lê pares, desejos ou mensagens anônimas (`scripts/scan/scan-admin-sigilo.sh`). Consulta de pessoa só por e-mail exato ou id, com motivo, limite e auditoria; a ficha só abre depois dessa consulta. E-mail e código nunca na URL. `check` no banco: denúncia de mensagem anônima ou de desejo não guarda o denunciado; denúncia de desejo não guarda quem denunciou (as duas pontas juntas seriam o par); medida em pessoa nunca nasce de denúncia de mensagem anônima (gatilho). Toda ação `admin.*` vai para a auditoria com motivo, na mesma transação do efeito |
| Medidas | Bloqueio (`suspensao`) e banimento: `privado.eh_membro` devolve falso na hora (a API para de entregar dado com o token ainda válido) e `exigirSessao()` manda para `/conta-bloqueada`. Suspensão (`restricao`): `recusaDeEscrita()` em toda ação de escrita (exceto Fale conosco, avisos, denúncias, sair e excluir a conta) e `privado.conta_pode_escrever` nas políticas restritivas da API. Encerrar as sessões: marco em `sancoes` (token emitido antes não vale) mais as linhas de `auth.sessions` apagadas pela via 2. Banimento: `ban_duration` no Supabase Auth e HMAC-SHA-256 do e-mail, dos provedores e do celular (segredo derivado do `SAL_DO_IP`), por 24 meses a partir do banimento; conta nova com o mesmo e-mail é apagada no cadastro e o celular banido não entra pelo convite nem é cadastrado. O banimento não se desfaz pela interface |
| Grupo bloqueado ou suspenso e auditoria do grupo (spec 0003, seção 16) | Servidor: `exigirMembro` e `exigirOrganizador` leem a situação do grupo e levam a `/aviso-do-grupo/[id]` quando o grupo está bloqueado, ou quando está suspenso e a ação grava (`{ escrita: true }`). Convite, capa e chat recusam grupo bloqueado. Banco: políticas restritivas com `privado.grupo_liberado` e `privado.grupo_editavel` em todas as tabelas do grupo e na capa, e o gatilho `zz_grupo_parado` que recusa insert também pela via 2. A auditoria do grupo (`eventos_dos_grupos`) não tem política nem grant: só o servidor, depois de `exigirAdmin()`, lê; os gatilhos nunca gravam par, texto de mensagem, autor de mensagem anônima, desejo, texto do mural, nome de criança nem quem denunciou (`tests/rls/grupos-bloqueados.test.ts`). A lista de grupos da administração não recebe nome de grupo |
| Ver como organizador (spec 0003, seção 17) | As páginas `/administracao/grupos/[id]/ver-como-organizador/...` passam por `exigirAdmin()` (`lib/admin/ver-como.ts`) e leem pelas mesmas funções das telas do grupo, sem sessão de quem organiza e sem nada pessoal (lista, porta, par, conversa). O contexto `SomenteLeitura` desabilita botões, ⋮, curtir, enviar e WhatsApp e tira formulários, denúncia e o código do convite; mas a guarda é o servidor: toda ação do grupo exige membro, e o administrador não é membro (`tests/e2e/administracao-ver-como-organizador.spec.ts` chama `curtir` com a sessão do admin e confere a recusa no banco). A janela e o balão do chat não aparecem nessas páginas. Cada abertura vai para a auditoria do grupo e da administração, no máximo uma a cada 30 minutos |
| Fale conosco | `atendimentos`: cada pessoa lê só os próprios, sem `email_contato` nem `respondido_por`; escrita só pela via 2. Sem login: só conta e LGPD, 3 por hora e 10 por dia por IP. O código de convite opcional não vira oráculo. O e-mail de contato só aparece ao administrador por ação com motivo |
| Entrar pelo celular (spec 0004) | `celulares` e `grupo_celulares` sem política e sem grant: só a via 2 lê e grava, depois da sessão (`tests/rls/celulares.test.ts`). O número é conferido em `lib/celular.ts` e de novo no `check` do banco (`privado.ddd_valido`). O PIN só existe como hash bcrypt feito no banco (`extensions.crypt`, custo 10) e é conferido no banco com a linha travada; 5 erros bloqueiam o número por 15 minutos e o IP tem 30 tentativas por hora; fora da lista e número já usado dão a mesma frase, e PIN errado, número sem conta e número bloqueado também. A sessão é sempre do Supabase Auth: link mágico de um e-mail interno (`<uuid>@celular.invalid`) gerado e conferido no servidor, nunca enviado, uso único. A conta de convidado não cria grupo, não organiza, não recebe a organização e não muda o nome, conferido no servidor em cada ação e, para o nome, também na política `perfis_update_dono` (`tests/e2e/entrar-pelo-celular.spec.ts`). Completar a conta com Google liga a identidade à mesma conta (`linkIdentity`, sessão de quem pede) e só então tira a marca de convidado e apaga o PIN; um Google que já é de outra conta é recusado pelo Supabase. Toda conta completa tem celular (RN-243, em `exigirSessao`); um número é de uma conta só, e duas contas completas nunca se juntam (RN-244). Juntar com a conta de convidado exige o PIN dela, com o mesmo bloqueio de 5 erros e os limites por conta e por IP, e roda em `privado.juntar_contas`, sem execute para a API; o par do sorteio é movido dentro do banco e continua visível só para quem tira (`tests/rls/juntar-contas.test.ts`, CT-SEC-210 e CT-SEC-212). Risco aceito pelo dono até a verificação pelo WhatsApp: quem tem o link e sabe um número da lista entra antes da pessoa certa; quem organiza vê o nome e desfaz com Liberar o número de novo |
| Avisos no navegador (Web Push) | Opt-in por aparelho: a permissão do navegador só é pedida no clique em "Ligar avisos no navegador"; o convite do site aparece ao abrir, até a pessoa responder. O texto (`lib/textos-do-push.ts`) aparece na tela bloqueada e é sempre genérico: nunca o texto da mensagem, nunca quem escreveu uma anônima, nunca quem a pessoa tirou (nem na resposta de quem ela tirou); o conteúdo leva só título, frase, caminho relativo e etiqueta, sem id de pessoa (`tests/unit/push.test.ts`, um caso por tipo de aviso e de mensagem). `inscricoes_push` sem política e sem grant: só a via 2 lê e grava, filtrando pela sessão (`tests/rls/inscricoes-push.test.ts`). O servidor só envia para serviços de push conhecidos em https (lista em `enderecoDePushAceito`), contra SSRF. `VAPID_PRIVATE_KEY` só no servidor; a pública vai à página. O service worker não tem cache nem `fetch` e só abre caminhos do próprio site. Limites: 20 inscrições por hora e 30 notificações por hora por pessoa; até 10 aparelhos por pessoa. Sair da conta apaga a inscrição do aparelho; excluir a conta apaga todas |

Os testes que provam isso: `tests/rls/privacidade.test.ts` (19 casos), `tests/rls/administracao.test.ts` (12 casos), `tests/unit/administracao.test.ts`, `tests/e2e/administracao.spec.ts`, `tests/rls/kids.test.ts` (18 casos), `tests/rls/kids-sorteio.test.ts` (16 casos), `tests/unit/kids-sorteio.test.ts`, `tests/e2e/amigos-kids.spec.ts`,
`tests/rls/mensagens-privadas.test.ts` (10 casos), `tests/rls/inscricoes-push.test.ts` (7 casos), `tests/rls/celulares.test.ts` (11 casos), `tests/rls/juntar-contas.test.ts` (6 casos),
`tests/unit/push.test.ts`, `tests/e2e/avisos-no-navegador.spec.ts`, `tests/e2e/fluxo-completo.spec.ts` e
`tests/e2e/mensagens-privadas.spec.ts`.

## Outras defesas

- Login só pelos provedores de `PROVEDORES_ATIVOS` (`lib/provedores.ts`), hoje só o Google;
  a ação `entrarCom` recusa qualquer outro (`tests/unit/provedores.test.ts`). Facebook e
  Microsoft estão ocultos por ora. Em produção, o provedor de e-mail e senha fica
  **desligado** no Supabase; `/entrar-de-teste` responde 404.
- Sessão lida com `getClaims()`; papel de administrador só em `app_metadata`. A área de
  administração confere o papel também com `getUser()`, no Supabase Auth: quem perde o papel
  perde o acesso na hora, sem esperar o token vencer.
- Cookies de sessão com `HttpOnly`, `SameSite=Lax`, `Path=/` e `Secure` quando o site é https
  (`lib/supabase/cookies.ts`). Não há cliente do Supabase no navegador: login, PKCE e renovação
  rodam no servidor.
- Server Actions com a conferência de origem do Next.js; Route Handlers sem efeito, menos os
  dois protegidos (veja [`api.md`](api.md)).
- Upload: tipo conferido pelos bytes, imagem reprocessada com `sharp` (sai WebP 960 px, sem
  metadados), bucket privado, caminho gerado pelo servidor. O bucket `capas` só tem política
  de leitura (`capas_select_membro`): envio, troca e remoção passam pelo cliente admin em
  `lib/dados/capas.ts`, depois de `exigirOrganizador` (ou do papel de administração). Ninguém
  sobe arquivo direto com a publishable key, então nenhuma foto escapa do reprocessamento
  (migração `20261217000001_capas_sem_escrita_direta.sql`).
- Privilégios padrão fechados no schema `public` (migração
  `20261217000002_privilegios_padrao_fechados.sql`): tabela, sequência e função novas criadas
  pelo papel `postgres` nascem sem acesso para `anon` e `authenticated`, e função nova não
  herda `EXECUTE` de `PUBLIC`. Cada migração concede o mínimo de forma explícita. Os padrões do
  papel `supabase_admin` ficam como o Supabase deixou: o papel das migrações não pode mudá-los.
- CSP com `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, HSTS e `Permissions-Policy`
  em `next.config.ts`. A CSP completa ainda roda em modo relatório; a parte obrigatória já
  bloqueia molduras, `base-uri` e `object`.
- Texto livre do mural (spec 0006): limite de tamanho no servidor e no banco, e um analisador
  próprio (`lib/texto-do-mural.ts`) que só conhece negrito, itálico, quebra de linha e a
  marcação `@[id]`, montando elementos React. Nada de `dangerouslySetInnerHTML`, nada de link
  clicável no texto (golpe por link é o risco maior num grupo de família). Marcação de quem
  não é do grupo vira texto no servidor e não avisa ninguém. A notificação no navegador nunca
  leva o texto nem o nome de quem postou.
- Comentários e curtidas (spec 0006): RLS deixa só quem é do grupo ler; ninguém grava pela
  API (sem grant de `insert` nem `update`), o servidor grava pela via 2 conferindo a sessão e o
  grupo. Apagar comentário pela via 1, e a política só deixa quem escreveu ou quem organiza.
  Limites de 60 comentários e 300 curtidas por hora por pessoa em cada grupo.
- Marcações com @ (spec 0006): o editor manda o "@Apelido" escolhido e o id num campo
  escondido; o servidor só troca por `@[id]` quem é membro do grupo na hora, e `@[id]` digitado
  ou forjado de quem não é vira texto, sem aviso (CT-SEC-216). `mural_mencoes` não é lida nem
  gravada pela API.
- Logs sem código de convite, par, texto de mensagem, e-mail ou IP cru.
- Limites de taxa na tabela `eventos_limite`, com o IP só como hash com sal. Contar e gravar
  rodam numa transação com trava por chave (`pg_advisory_xact_lock`), sem corrida.
- Código de convite inexistente conta nos limites de códigos errados (10 em 10 minutos e 50
  por dia por IP, 10 por hora por pessoa) em todo lugar que responde se o código existe: o
  campo de código, a página do convite e o título dela, a foto de capa e a denúncia de grupo.
  A denúncia com código inexistente responde como se tivesse dado certo e não grava nada. Com
  o limite estourado, o título da página é só "Convite", sem nome nem imagem.

## Desvios aceitos pelo dono

| Desvio | Motivo | Risco |
| --- | --- | --- |
| Revisor humano é o próprio dono | Projeto pessoal | Revisão pelo autor do pedido; o dono leu e aceitou |
| Squad sequencial numa sessão só, sem subagentes | Pedido do dono | Quem escreveu também revisou; mitigado com testes de RLS e E2E automáticos (veja [`squad.md`](squad.md)) |
| Repositório público | Escolha do dono | Nenhum segredo no repositório; scanners no `pre-commit` |
| O dono tem o painel do Supabase e a chave secreta | Inerente a quem opera o site | Tecnicamente, o dono lê o banco inteiro. A promessa vale para o produto (nenhum caminho do site entrega par) e para a conduta do dono, que se compromete a nunca consultar `atribuicoes` nem decifrar mensagens (spec 0003, seção 1) |
| Verificação em duas etapas da administração só na fatia 7 | Decisão do dono | Até lá, o dono e a equipe ligam a verificação em duas etapas no Google que usam para entrar |
| Entrada pelo celular sem verificação por mensagem (spec 0004, D3 e 9.2) | Sem custo até o lançamento; a verificação pelo WhatsApp vem depois | Quem tem o link e sabe um número da lista entra antes da pessoa certa. Mitigado: só números da lista, o organizador vê o nome de quem entrou e libera o número, e depois do primeiro acesso ninguém entra sem o PIN |
| Tarefa diária por rota pública com segredo | A spec pediu assim | Rota protegida por `CRON_SECRET` em tempo constante; trocar por alvo `function` do Vercel Schedules é melhoria futura |

## Backup

O plano gratuito do Supabase **não tem backup automático**. O dono faz o dump antes de toda
migração e toda semana de novembro a janeiro (comandos em [`manutencao.md`](manutencao.md)).
Cópias guardadas por até 30 dias, como diz a Política de privacidade.

## Ações manuais do dono

- Configurar o app OAuth no Google (e, quando forem ligados, no Facebook e na Microsoft) e colar os segredos no painel do
  Supabase (Authentication, Providers), nunca no repositório.
- Desligar o provedor de e-mail e senha no Supabase de produção. A entrada pelo celular
  continua funcionando assim: ela usa a API de administração e o link mágico conferido no
  servidor, sem login por e-mail.
- Ligar "Allow manual linking" (Authentication, Sign In / Providers) no Supabase de
  produção, para "Completar a conta com Google" (spec 0004). No local, já vem ligado em
  `supabase/config.jsonc`.
- Conferir o limite de verificações de token por IP (Authentication, Rate Limits). A
  sessão da conta de convidado é aberta pelo servidor, então todas as entradas pelo celular
  saem dos IPs da Vercel; o padrão (30 a cada 5 minutos por IP) pode ser pouco num pico.
- Aplicar a migração `20261218000020_juntar_contas` em produção, depois do backup e antes
  de publicar a fatia 5: o código chama `privado.juntar_contas`.
- Depois da fatia 5, toda conta completa sem celular cai em "Qual é o seu celular?" no
  próximo acesso, inclusive a do dono.
- Conferir Site URL e Redirect URLs do Auth: só o domínio de produção com
  `/autenticacao/retorno`.
- Fazer e testar o backup.
- Ligar a verificação em duas etapas na conta do Google que usa para
  entrar, e pedir o mesmo a quem entrar na equipe.

## Como reportar uma falha

Use o relatório privado de vulnerabilidade do GitHub, na aba Security do repositório. Não
abra issue pública com detalhes da falha.
