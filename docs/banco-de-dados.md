# Banco de dados

Postgres do Supabase. Toda tabela tem RLS ligada, `anon` e `authenticated` começam sem
nenhum grant, e cada grant é dado coluna por coluna quando possível. As funções de apoio
das políticas ficam no schema `privado`, que a API não expõe.

## Tabelas

| Tabela | O que guarda | Quem lê pela API | Quem escreve |
| --- | --- | --- | --- |
| `perfis` | Nome completo, apelido, aceite dos termos | A própria pessoa e quem divide grupo com ela | A pessoa (só nome e apelido); o resto pela via 2 |
| `grupos` | Dados do grupo, limite, total, status | Membros | Via 2 |
| `membros` | Quem está em qual grupo e com que papel | Membros do grupo | Via 2 (a pessoa só marca `mural_visto_em`) |
| `convites` | Código ativo e revogados | Membros (sem `revogado_em`) | Via 2 |
| `grupo_bloqueios` | Quem foi removido e não volta | Organizadora | Via 2 |
| `exclusoes` | Casais que não se tiram | Membros | Via 2 |
| `sorteios` | Número, status, motivo do cancelamento | Membros | Via 2 |
| `atribuicoes` | Quem tirou quem | **Só quem tira**, a própria linha | Via 2; a pessoa só marca `revelado_em` |
| `desejos` | Lista de desejos | A dona e quem a tirou no sorteio ativo | A dona (via 1, com gatilho de limite) |
| `mural_recados` | Recados do grupo | Membros | Via 2; apagar pela via 1 |
| `mensagens_anonimas` | Conversas, cifradas, **sem autor** | Os dois lados da conversa | Via 2 |
| `mensagens_privadas` | Conversas com nome, cifradas, **sem nada do sorteio** | Remetente e destinatário, enquanto são do grupo (sem `lida_em`) | Via 2, com gatilho de membro e de bloqueio |
| `bloqueios_mensagens` | Quem bloqueou quem nas mensagens com nome | Só quem bloqueou | Via 2 |
| `notificacoes` | Avisos | A dona | Via 2; a dona só marca `lida_em` |
| `denuncias` | Denúncias | Só o administrador (`app_metadata.papel`) | Via 2 |
| `auditoria` | Ações sensíveis | Só o administrador | Via 2 |
| `eventos_limite` | Limites de taxa (IP só como hash) | Ninguém | Via 2 |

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

Local: `npx supabase db reset`. Produção: o dono roda, depois do backup,
`npx supabase db push --remote=<ref-do-projeto>` (veja [`manutencao.md`](manutencao.md)).

## Retenção

A tarefa diária apaga: mensagens anônimas, mensagens com nome e bloqueios 90 dias depois do
encerramento do grupo; pares 24
meses depois do encerramento; avisos com mais de 90 dias; denúncias e auditoria com mais de
12 meses; limites de taxa com mais de 2 dias; capas órfãs no Storage.
