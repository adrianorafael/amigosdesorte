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

Os testes que provam isso: `tests/rls/privacidade.test.ts` (19 casos),
`tests/rls/mensagens-privadas.test.ts` (10 casos), `tests/e2e/fluxo-completo.spec.ts` e
`tests/e2e/mensagens-privadas.spec.ts`.

## Outras defesas

- Login só por Google, Facebook e Microsoft. Em produção, o provedor de e-mail e senha fica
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
| Tarefa diária por rota pública com segredo | A spec pediu assim | Rota protegida por `CRON_SECRET` em tempo constante; trocar por alvo `function` do Vercel Schedules é melhoria futura |

## Backup

O plano gratuito do Supabase **não tem backup automático**. O dono faz o dump antes de toda
migração e toda semana de novembro a janeiro (comandos em [`manutencao.md`](manutencao.md)).
Cópias guardadas por até 30 dias, como diz a Política de privacidade.

## Ações manuais do dono

- Configurar os apps OAuth no Google, Facebook e Microsoft e colar os segredos no painel do
  Supabase (Authentication, Providers), nunca no repositório.
- Desligar o provedor de e-mail e senha no Supabase de produção.
- Conferir Site URL e Redirect URLs do Auth: só o domínio de produção com
  `/autenticacao/retorno`.
- Fazer e testar o backup.

## Como reportar uma falha

Use o relatório privado de vulnerabilidade do GitHub, na aba Security do repositório. Não
abra issue pública com detalhes da falha.
