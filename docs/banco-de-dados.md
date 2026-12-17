# Banco de dados

Postgres do Supabase. Toda tabela tem RLS ligada, `anon` e `authenticated` começam sem
nenhum grant, e cada grant é dado coluna por coluna quando possível. As funções de apoio
das políticas ficam no schema `privado`, que a API não expõe.

## Tabelas

| Tabela | O que guarda | Quem lê pela API | Quem escreve |
| --- | --- | --- | --- |
| `perfis` | Nome completo, apelido, `avatar` (uma das 32 chaves de `lib/avatares.ts` ou nulo para as iniciais, conferido por `perfis_avatar_check`), aceite dos termos, `conta_de_convidado` (conta criada pelo celular, ainda sem Google) | A própria pessoa e quem divide grupo com ela | A pessoa (só nome, apelido e avatar, e nunca na conta de convidado); o resto pela via 2. O gatilho `privado.perfis_convidado_trava` recusa a troca de nome, apelido ou termos de conta de convidado em qualquer via; o avatar da conta de convidado sai pela ação `escolherAvatar` |
| `grupos` | Dados do grupo, limite, total, status, `bloqueado_em` e `suspenso_em` (medidas da administração, spec 0003, seção 16) | Membros, enquanto o grupo não está bloqueado | Via 2 |
| `membros` | Quem está em qual grupo e com que papel | Membros do grupo | Via 2 (a pessoa só marca `mural_visto_em`) |
| `convites` | Código ativo e revogados | Membros (sem `revogado_em`) | Via 2 |
| `grupo_bloqueios` | Quem foi removido e não volta | Organizadora | Via 2 |
| `exclusoes` | Casais que não se tiram | Membros | Via 2 |
| `sorteios` | Número, status, motivo do cancelamento | Membros | Via 2 |
| `atribuicoes` | Quem tirou quem | **Só quem tira**, a própria linha | Via 2; a pessoa só marca `revelado_em` |
| `desejos` | Lista de desejos | A dona e quem a tirou no sorteio ativo | A dona (via 1, com gatilho de limite) |
| `mural_recados` | Posts do mural (spec 0006; o nome da tabela não mudou): texto como a pessoa escreveu, com `**`, `_` e `@[id]` (1 a 1.400 caracteres no banco; o servidor limita a 1.000 à vista), `fixado_em` (um fixado por grupo, `mural_um_fixado_por_grupo`) | Membros | Via 2; apagar pela via 1 (autora ou quem organiza); fixar só pela via 2 |
| `mural_comentarios` | Comentários dos posts (spec 0006): `recado_id` (cascata ao apagar o post), `grupo_id` copiado do post por gatilho, `autor_id` (fica nulo se a conta for apagada), texto de 1 a 900 no banco (500 à vista) | Membros | Via 2; apagar pela via 1 (quem escreveu ou quem organiza) |
| `mural_curtidas` | Uma curtida por pessoa e post (chave `recado_id, usuario_id`), `grupo_id` copiado do post por gatilho. `mural_recados.total_curtidas` e `total_comentarios` são mantidos por gatilho | Membros | Só via 2 |
| `mural_mencoes` | Quem foi marcado com @ em cada post (`comentario_id` nulo) ou comentário (`recado_id` é o post do comentário), só membros do grupo na hora (RN-256). Serve para o aviso e para o teste. Cascata ao apagar post, comentário ou conta | Ninguém pela API (RLS ligada, sem política e sem grant) | Só via 2 |
| `mensagens_anonimas` | Conversas, cifradas, **sem autor** | Os dois lados da conversa (sem `lida_em`, que o servidor grava ao abrir a conversa só para contar as novas de quem recebeu) | Via 2 |
| `mensagens_privadas` | Conversas com nome, cifradas, **sem nada do sorteio** | Remetente e destinatário, enquanto são do grupo (sem `lida_em`) | Via 2, com gatilho de membro e de bloqueio |
| `bloqueios_mensagens` | Quem bloqueou quem nas mensagens com nome | Só quem bloqueou | Via 2 |
| `kids_rodas` | Amigos Kids ligado no grupo (a linha existir), estado, chave "Irmãos podem se tirar", total de crianças | Membros | Via 2 |
| `kids_criancas` | Primeiro nome, idade e `avatar` da criança (mesma lista fechada, `kids_criancas_avatar_check`), aceite do responsável (versão e data) | Membros, sem `consentimento_*`, `cadastrada_por`, `origem_id` e `total_desejos` | Via 2, com gatilho de grupo encerrado e de contagem |
| `kids_desejos` | Lista de desejos da criança: até 20 itens, os mesmos campos da lista dos adultos | Responsáveis aceitos da criança (`privado.cuido_de`) e, depois do sorteio kids, os responsáveis de quem a tirou (`privado.kids_tirei_no_grupo`) | Via 2, com gatilhos de limite, grupo encerrado e `kids_criancas.total_desejos` |
| `kids_responsaveis` | Quem cuida de cada criança (aceito ou convite pendente), quem convidou e a versão do aceite de quem aceitou dividir o cuidado | A própria linha; as aceitas, para os membros (sem `convidado_por` e `consentimento_versao`) | Via 2, com gatilho de limites; FK em cascata para `membros` |
| `kids_exclusoes` | Pares de crianças que não se tiram, marcados por quem organiza o Amigos Kids (até 50). Os irmãos não ficam aqui: saem dos responsáveis aceitos na hora do sorteio | Membros | Via 2, com gatilho que confere o grupo das duas crianças |
| `kids_sorteios` | Sorteio das crianças: número, estado (`ativo`, `cancelado`), motivo do cancelamento (`refeito`, `desfeito`, `crianca_saiu`, `conta_excluida`) e a cópia da chave "Irmãos podem se tirar". Um ativo por grupo (`kids_sorteios_um_ativo`) | Responsáveis aceitos e quem organiza (`privado.eh_do_kids`), sem `feito_por`, `cancelado_em` e `motivo_cancelamento` | Via 2 (`lib/dados/kids-sorteio.ts`) |
| `kids_atribuicoes` | **O par do sorteio das crianças** | **Só os responsáveis aceitos de quem tira** (`privado.cuido_de(quem_tira_id)`), sem `silenciada_em`. Nenhuma política para quem organiza, para o administrador nem para quem recebe | Via 2, com gatilho que recusa par de irmãos quando o sorteio foi feito com a chave desligada (RN-59) |
| `notificacoes` | Avisos | A dona | Via 2; a dona só marca `lida_em` |
| `denuncias` | Denúncias: tipo (`grupo`, `capa`, `recado`, `apelido`, `desejo`, `mensagem_anonima`, `mensagem_privada`), cópia do texto, `alvo_id`, `denunciado_id` (nunca em mensagem anônima nem em desejo) e `denunciante_id` (nunca em desejo) | Ninguém (spec 0003, RN-226) | Via 2 |
| `auditoria` | Ações sensíveis; as da administração (`admin.*`) com `motivo`, `alvo_tipo` e `detalhes` de lista fechada | Ninguém | Via 2 |
| `sancoes` | Medidas da administração: restrição, suspensão, banimento, saída forçada (e, nas próximas fatias, medidas em grupo), com categoria, motivo interno, prazo, quem aplicou e quem desfez | Ninguém | Via 2, depois de `exigirAdmin()`; gatilho recusa medida em pessoa ligada a denúncia de mensagem anônima |
| `identidades_banidas` | Só o HMAC-SHA-256 do e-mail, de cada provedor e do celular de quem foi banido; 24 meses a partir do banimento (spec 0003, seção 15); a checagem e a limpeza usam o que vencer antes, `expira_em` ou `criado_em` mais 24 meses | Ninguém | Via 2 |
| `atendimentos` | Fale conosco: assunto, pedido da LGPD, texto, prazo, resposta; e-mail de contato só de quem escreveu sem login | A própria pessoa, sem `email_contato` e `respondido_por` | Via 2 |
| `inscricoes_push` | Avisos no navegador: uma linha por aparelho (endereço do serviço de push, chaves públicas `p256dh` e `auth`, resumo curto do navegador, `criado_em`, `ultimo_uso_em`). No máximo 10 por pessoa; sai com a conta (cascata em `perfis`) e quando o serviço de push responde 404 ou 410 | Ninguém (RLS ligada, sem política, sem grant para anon e authenticated) | Via 2 (`lib/dados/inscricoes-push.ts`) |
| `celulares` | Entrar pelo celular (spec 0004): o celular de cada conta, com 11 dígitos (`DD9XXXXXXXX`, DDD da lista da Anatel conferido por `privado.ddd_valido`), um por conta e um dono por número. Na conta de convidado, também o hash bcrypt do PIN (`extensions.crypt`, custo 10), os erros seguidos e o bloqueio de 15 minutos. Sai com a conta (cascata) | Ninguém (RLS ligada, sem política, sem grant para anon e authenticated) | Via 2 (`lib/dados/celulares.ts`) |
| `grupo_celulares` | A lista de números de um grupo com "Entrar pelo celular" e quem entrou com cada um. Sai com o grupo, com a conta de quem entrou (RF-246) e 90 dias depois do encerramento | Ninguém pela API; quem organiza vê pela via 2 | Via 2 (`lib/dados/celulares.ts`) |
| `preferencias_avisos` | "O que avisar" (spec 0006, RF-272): por pessoa e categoria (lista fechada, a mesma de `lib/preferencias-de-avisos.ts`), as caixas `no_site` e `no_navegador`. Sem linha vale o padrão da spec. Sai com a conta (cascata) | A própria pessoa | A própria pessoa (insert e update só da própria linha); o servidor grava pela via 2 (`lib/dados/preferencias-avisos.ts`) |
| `eventos_dos_grupos` | Auditoria do grupo (spec 0003, RF-282): `tipo` (`area.acao`), `ator_id`, `alvo_id`, `detalhes` (só campos mudados, contagens, motivo da administração; nunca par, texto, desejo, nome de criança nem quem denunciou), sem chave estrangeira. Sai com o grupo (gatilho `apagar_eventos_do_grupo`) | Ninguém (RLS ligada, sem política e sem grant); o servidor lê depois de `exigirAdmin()` | Gatilhos `eventos_do_grupo` nas tabelas do grupo; quem fez vem de `app.ator` (marcado pelo servidor), `auth.uid()` ou do dono da linha. A administração grava pela via 2 (`privado.registrar_evento_do_grupo`) |
| `eventos_limite` | Limites de taxa (IP só como hash) | Ninguém | Via 2 |

Grupo bloqueado ou suspenso (spec 0003, RN-271 e RN-272): as políticas restritivas `<tabela>_grupo_liberado` (`privado.grupo_liberado`, não bloqueado) cortam leitura e escrita em todas as tabelas do grupo, e `<tabela>_grupo_editavel_ins`, `_upd` e `_del` (`privado.grupo_editavel`, nem bloqueado nem suspenso) cortam a escrita, menos em `membros` (marcar o mural como visto) e `atribuicoes` (abrir a porta). O gatilho `zz_grupo_parado` recusa insert pela via 2 com `grupo_bloqueado` ou `grupo_suspenso`, fora da junção de contas. A capa tem as mesmas restritivas em `storage.objects`.

As funções `privado.eh_membro`, `eh_organizador` e `compartilha_grupo` devolvem falso para
quem tem suspensão ou banimento valendo (`privado.conta_liberada`, spec 0003, RN-208). A
função `privado.ampliar_check` soma valores a um `check (coluna in (...))` a partir do que
está no banco; só as migrações a usam. A função `privado.conta_pode_escrever` devolve falso
para quem tem suspensão (`restricao`), bloqueio (`suspensao`) ou banimento valendo e entra
nas políticas restritivas de escrita (spec 0003, seção 15). Na interface, `restricao` se
chama "suspensa" e `suspensao` se chama "bloqueada".

`privado.juntar_contas(origem, destino)` (spec 0004, RN-245) passa tudo da conta de
convidado para a conta com Google numa transação: participações (a linha nova entra antes,
para as crianças do Amigos Kids mudarem de responsável sem serem apagadas), desejos, pares
do sorteio, mensagens anônimas e privadas, bloqueios, casais, recados, avisos, aparelhos,
denúncias, atendimentos, medidas, auditoria, a lista de celulares e o número, sem PIN. Se as
duas contas estão num mesmo grupo, não move nada e devolve o nome do grupo (RN-246). Só o
servidor chama, depois do PIN; o par nunca passa pelo app (`tests/rls/juntar-contas.test.ts`).

O par do sorteio é o dado mais sensível. A única política de leitura de `atribuicoes`
exige `quem_tira_id = auth.uid()`: a organizadora e o administrador não têm política, e
quem foi tirado não lê a linha em que aparece como `quem_recebe_id`.

## Storage

Bucket privado `capas`, pasta igual ao id do grupo. Membros leem; só a organizadora envia,
troca e apaga. A capa pública do convite é servida pelo servidor (`/convite/[codigo]/capa`),
não por URL do bucket.

## Migrações

Em `supabase/migrations/`, numeradas por data. Todas são compatíveis com a versão anterior do
código: colunas novas entram com padrão, nada é renomeado ou apagado no mesmo release
(expandir, migrar, contrair).

| Arquivo | O que cria |
| --- | --- |
| `…01_cria_funcoes_privadas` | Schema `privado` e as funções das políticas |
| `…02_cria_perfis` | `perfis` e o gatilho que cria o perfil no cadastro |
| `…03_cria_grupos_e_membros` | `grupos`, `membros` |
| `…04_cria_convites_e_bloqueios` | `convites`, `grupo_bloqueios` |
| `…05_cria_exclusoes` | `exclusoes` |
| `…06_cria_sorteios_e_atribuicoes` | `sorteios`, `atribuicoes` |
| `…07_cria_desejos` | `desejos` com limite de 20 por gatilho |
| `…08_cria_mural` | `mural_recados` |
| `…09_cria_mensagens_anonimas` | `mensagens_anonimas` |
| `…10_cria_notificacoes` | `notificacoes` |
| `…11_cria_denuncias_e_auditoria` | `denuncias`, `auditoria` |
| `…12_cria_eventos_limite` | `eventos_limite` |
| `…13_cria_bucket_capas` | Bucket `capas` e as políticas dele |
| `20261217000003_cria_mensagens_privadas` | `mensagens_privadas`, `bloqueios_mensagens`, o gatilho `privado.conferir_mensagem_privada` e os tipos `mensagem_privada` em `notificacoes` e `denuncias` |
| `20261217000010_cria_kids_rodas_criancas_e_responsaveis` | Amigos Kids, fatia 1: `kids_rodas`, `kids_criancas`, `kids_responsaveis`, os gatilhos `privado.kids_criancas_antes`, `kids_criancas_contar`, `kids_responsaveis_antes` e `kids_responsaveis_depois_de_apagar`, e os avisos `kids_ligado` e `kids_desligado` (o `check` é ampliado a partir do que está no banco, sem reescrever a lista) |

| `20261217000020_cria_administracao_fundacao` | Administração, fatia 1: `sancoes` (com o gatilho `privado.conferir_sancao`), `identidades_banidas`, colunas `motivo`, `alvo_tipo` e `detalhes` em `auditoria`, `privado.conta_liberada` e as três funções de membresia reescritas, `privado.ampliar_check`, avisos `conta_restrita` e `alerta_administracao`, e a contração da RN-226 (saem as políticas `denuncias_select_admin` e `auditoria_select_admin` e o `grant select`) |
| `20261217000021_cria_atendimentos` | Fale conosco: `atendimentos` (protocolo a partir de 1000), colunas `alvo_id` e `denunciado_id` em `denuncias`, tipos `desejo`, `apelido` e `capa`, os `check` `denuncias_sem_autor_anonimo` e `denuncias_desejo_sem_denunciante`, e o aviso `atendimento_respondido` |
| `20261217000040_cria_inscricoes_push` | Avisos no navegador: `inscricoes_push` (endereço único em https, RLS ligada, nenhum grant para anon e authenticated). Rollback: `drop table public.inscricoes_push;` |
| `20261218000020_juntar_contas` | Juntar contas (spec 0004, RN-245, expandir): `privado.juntar_contas(origem, destino)`, `security definer` com `search_path` vazio e sem execute para `public`, `anon` e `authenticated`, e `privado.desejos_antes` aceitando a troca de dono do desejo só durante a junção (`privado.juntando_contas`, configuração local da transação). Rollback no cabeçalho do arquivo |
| `20261218000030_aviso_todos_entraram` | Aviso `todos_entraram` (spec 0004, RN-248, expandir): o `check` de `notificacoes.tipo` ganha o valor, ampliado a partir do que está no banco. Rollback no cabeçalho do arquivo |
| `20261218000010_celulares` | Entrar pelo celular (spec 0004, expandir): `celulares` e `grupo_celulares` (RLS ligada, nenhum grant), `privado.ddd_valido`, `grupos.entrar_pelo_celular`, `perfis.conta_de_convidado`, a política `perfis_update_dono` que recusa a troca de nome na conta de convidado. Rollback no cabeçalho do arquivo |
| `20261218000100_cria_kids_exclusoes_sorteios_e_atribuicoes` | Amigos Kids, fatia 3 (expandir): `kids_exclusoes`, `kids_sorteios` e `kids_atribuicoes` com RLS e grants só de leitura; as funções `privado.cuido_de` e `privado.eh_do_kids`; os gatilhos `kids_exclusoes_antes`, `kids_atribuicoes_antes` (irmãos, RN-59) e `kids_criancas_antes_de_apagar` (criança que sai do sorteio ativo de grupo não encerrado cancela o sorteio, apaga os pares e volta a roda para aberto); e os avisos `kids_sorteio_feito`, `kids_sorteio_refeito`, `kids_sorteio_desfeito` e `kids_crianca_removida`, somados ao `check` a partir do que está no banco. O código anterior nunca põe a roda em `sorteado`, então nada muda para ele. Rollback no cabeçalho do arquivo |
| `20261218000070_mural_feed` | Mural como feed (spec 0006, fatia 2, expandir): `mural_recados.fixado_em`, o índice único parcial `mural_um_fixado_por_grupo` e o `check` do texto de 1 a 1.400. O código anterior continua gravando até 500. Rollback no cabeçalho do arquivo |
| `20261218000080_curtidas_e_comentarios` | Curtir e comentar (spec 0006, fatia 3, expandir): tabelas `mural_comentarios` e `mural_curtidas` com RLS e grants mínimos, `mural_recados.total_curtidas` e `total_comentarios` com os gatilhos que os mantêm, e `comentario` no `check` de `denuncias.tipo`. O código anterior não lê nada disso. Rollback no cabeçalho do arquivo |
| `20261218000090_mencoes` | Marcações com @ (spec 0006, fatia 4, expandir): tabela `mural_mencoes`, RLS ligada sem política e sem grant, grupo copiado do post por gatilho. O código anterior não a conhece. Rollback no cabeçalho do arquivo |
| `20261218000060_preferencias_avisos` | Escolha dos avisos (spec 0006, fatia 1, expandir): `preferencias_avisos` (RLS: a dona lê, insere e muda a própria linha; nada para anon) e os tipos `mural_post`, `mural_mencao`, `mural_comentario`, `mural_curtida` e `mural_fixado` no `check` de `notificacoes.tipo`, ampliado a partir do que está no banco. O código anterior não lê a tabela. Rollback no cabeçalho do arquivo |
| `20261218000050_perfil_e_avatar` | Perfil e avatar (spec 0005, expandir): `perfis.avatar` e `kids_criancas.avatar` (nulos, com `check` da lista de 24 chaves), grant de `select (avatar)` nas duas e de `update (avatar)` em `perfis` para authenticated, e `privado.perfis_convidado_trava` com o gatilho `perfis_convidado_trava`. O código anterior não lê a coluna nova e segue funcionando. Rollback no cabeçalho do arquivo |
| `20261218000120_kids_dividir_o_cuidado` | Amigos Kids, fatia 2 (expandir): avisos `kids_convite_responsavel`, `kids_convite_aceito` e `kids_convite_recusado` (o `check` é ampliado a partir do que está no banco) e `kids_responsaveis.consentimento_versao` (nula, fora do grant). Rollback no cabeçalho do arquivo |
| `20261218000121_cria_kids_desejos` | Amigos Kids, fatia 4 (expandir): `kids_desejos` com RLS e só grant de leitura, `privado.kids_desejos_antes` e `kids_desejos_contar`, `privado.cuido_de` e `privado.kids_tirei_no_grupo` (SQL dinâmico com parâmetro, só se `kids_atribuicoes` e `kids_sorteios` existirem; sem a fatia 3, devolve falso). Rollback no cabeçalho do arquivo |
| `20261218000130_conta_suspensa_sem_escrita` | Administração, seção 15 (expandir): `privado.conta_pode_escrever(uuid)` e políticas restritivas que recusam a escrita pela API de quem está suspenso, bloqueado ou banido (perfis, desejos, apagar recado e comentário); avisos `conta_bloqueada`, `conta_desbloqueada` e `conta_reativada` |
| `20261218000150_grupos_bloqueio_suspensao_e_eventos` | Grupo bloqueado e suspenso e auditoria do grupo (spec 0003, seção 16, expandir): `grupos.bloqueado_em`, `grupos.suspenso_em`, índice `grupos_criado_idx`, `privado.grupo_liberado` e `grupo_editavel` com as políticas restritivas (também na capa), o gatilho `zz_grupo_parado`, a tabela `eventos_dos_grupos` com os gatilhos `eventos_do_grupo` e os avisos `grupo_bloqueado`, `grupo_desbloqueado`, `grupo_suspenso` e `grupo_reativado` no `check`. O código anterior não lê as colunas novas e os grupos nascem normais. Rollback no cabeçalho do arquivo |
| `20261218000055_mais_avatares` | Mais 8 avatares (spec 0005, seção 4, expandir): os checks de `perfis.avatar` e `kids_criancas.avatar` ganham `batom`, `bolsa`, `salto`, `laco`, `coroa`, `flor`, `esmalte` e `espelho`. Rollback no cabeçalho do arquivo |

Local: `npx supabase db reset`. Produção: o dono roda, depois do backup,
`npx supabase db push --remote=<ref-do-projeto>` (veja [`manutencao.md`](manutencao.md)).

## Retenção

A tarefa diária apaga: mensagens anônimas, mensagens com nome e bloqueios 90 dias depois do
encerramento do grupo; pares 24
meses depois do encerramento; crianças do Amigos Kids (nome, idade e vínculo) 24 meses
depois do encerramento, e com elas os pares do sorteio das crianças e os pares que não se
tiram (cascata); a lista de desejos das crianças 90 dias depois do encerramento; avisos com
mais de 90 dias; denúncias e auditoria com mais de
12 meses (as linhas `admin.*` da auditoria, 24 meses); medidas 24 meses depois do fim;
identidades banidas vencidas (24 meses); contas banidas há mais de 30 dias (apagadas no
Supabase Auth, com cascata); o e-mail de contato dos atendimentos 24 meses depois de
tratados; atendimentos da LGPD com mais de 5 anos e os outros com mais de 24 meses; limites
de taxa com mais de 2 dias; capas órfãs no Storage. A auditoria do grupo (`eventos_dos_grupos`) não vence por tempo: sai junto com o grupo. As inscrições de avisos no navegador não
vencem por tempo: saem quando a pessoa desliga, sai da conta no aparelho, exclui a conta ou
quando o serviço de push diz que a inscrição não existe mais. Cada execução grava `tarefa.diaria` (ou
`tarefa.diaria.falhou`) na auditoria, que o Painel mostra.
