# 0004. Entrar pelo celular: convite por lista de números

| | |
| --- | --- |
| **Status** | Aprovada em 17/12/2026, nas decisões do dono abaixo |
| **Data** | 17/12/2026 |
| **Versão alvo** | 0.5.0, publicada em fatias (seção 11) |
| **Depende de** | `specs/0001-amigos-de-sorte.md` (com o Adendo 1), `specs/0002-amigos-kids.md`, `specs/0003-administracao.md` |
| **Nível de segurança** | N3. Telefone é dado pessoal de terceiros, e a entrada sem verificação por mensagem é provisória (seção 3) |
| **Serviços pagos** | Nenhum. Sem SMS e sem WhatsApp nesta versão |

Pedido do dono: o organizador decide se libera a entrada pelo celular, cadastra os números e manda o
mesmo link do grupo para todos. Quem abre o link pode entrar com o número do celular, que só é aceito
se estiver na lista. A pessoa informa o próprio nome e participa dos sorteios, mas só cria grupos,
organiza e altera os próprios dados depois de ligar um login padrão (Google) pelo perfil. O celular
passa a ser obrigatório no cadastro padrão, e contas com o mesmo número se unem. Só Brasil.

A numeração continua a das specs anteriores: RF-232, RN-227, CT-222, CT-SEC-207, CT-INT-018 e
CT-MIG-013 em diante. As 12 regras do `AGENTS.md` valem sem exceção.

## 1. A dinâmica, em uma página

1. **Ligar.** Em "Organizar o grupo", quem organiza liga "Entrar pelo celular". Desligado, nada
   desta spec aparece para o grupo.
2. **Cadastrar os números.** Quem organiza digita os celulares, um por vez ou colando vários. Só
   números, sem nomes. O país é sempre o Brasil e não aparece na tela.
3. **Mandar o link.** O mesmo link de convite de sempre, para todo mundo.
4. **Entrar pelo celular.** Quem abre o link vê "Entrar com Google" e, abaixo, "Entrar com o
   celular". Essa segunda opção só existe na página de um convite de grupo com a opção ligada,
   nunca na página inicial nem em `/entrar`.
5. **Primeiro acesso.** A pessoa digita o número. Se ele está na lista daquele grupo e ainda não foi
   usado, ela informa como quer ser chamada, cria um PIN de 6 dígitos e entra no grupo.
6. **Próximos acessos.** Número e PIN, de qualquer aparelho, a partir do link de um grupo em que ela
   está ou foi convidada.
7. **Conta de convidado.** Participa: lista de desejos, porta, mural, mensagens, Amigos Kids. Não
   cria grupo, não organiza e não muda nome, apelido nem foto. Pode baixar os dados e excluir a conta.
8. **Completar a conta.** No perfil, "Completar a conta com Google". Depois disso, é uma conta como
   qualquer outra, e o número continua ligado a ela.
9. **Celular obrigatório no cadastro padrão.** Quem entra pelo Google informa o celular antes de
   usar o site. Se o número já é de uma conta de convidado, o site pergunta se ele ainda é da pessoa e
   pede o PIN daquela conta para uni-las. Se não é mais, ela informa outro número.

### Vocabulário

| Termo na tela | Significado | Nunca use |
| --- | --- | --- |
| entrar pelo celular | A opção do grupo e o jeito de entrar com número e PIN | login por telefone, OTP, SMS |
| celular | O número da pessoa, sempre com DDD | telefone fixo, WhatsApp (até a seção 12) |
| PIN | Os 6 dígitos que a pessoa cria no primeiro acesso | senha, código, token |
| conta de convidado | Conta criada pelo celular, ainda sem Google | conta temporária, conta anônima, conta limitada |
| completar a conta | Ligar o Google à conta de convidado | migrar, converter, ativar |
| juntar as contas | Unir a conta de convidado à conta com Google da mesma pessoa | mesclar, fundir, merge |

## 2. Decisões de desenho

- **D1. Só Brasil.** O DDI +55 é fixo e não aparece. O número é guardado como 11 dígitos (DDD + 9 +
  8 dígitos). O DDI só entra na tela e no banco quando chegar a verificação pelo WhatsApp (seção 12).
- **D2. A conta de convidado é uma conta do Supabase Auth.** Nada de sessão própria (AGENTS.md, regra
  7). O servidor cria o usuário pela API de administração e abre a sessão com um link mágico gerado e
  conferido no próprio servidor, que nunca vai por e-mail (seção 8, a confirmar no protótipo, P1).
- **D3. PIN pessoal no lugar do código por mensagem.** Telefone não é segredo: está na agenda de
  muita gente. Sem PIN, quem soubesse o celular da Carla entraria como Carla e veria quem ela tirou,
  o que quebra a regra 2 do `AGENTS.md`. O PIN é criado pela própria pessoa no primeiro acesso e é
  exigido em todo acesso seguinte e para juntar as contas.
- **D4. O primeiro a usar o número fica com ele.** O organizador vê o nome de quem entrou com cada
  número e pode liberar o número de novo. Esse é o risco que sobra até a seção 12 (ver 9.2).
- **D5. Conta completa não perde nada.** Completar a conta liga o Google à mesma conta: grupos,
  listas, pares e mensagens ficam onde estão.
- **D6. Uma pessoa, uma vaga por grupo.** Se o número digitado no link já é de uma conta completa, a
  entrada pelo celular não cria conta nova: pede para a pessoa entrar com o Google.

## 3. Requisitos funcionais

| ID | Requisito |
| --- | --- |
| RF-232 | Quem organiza liga e desliga "Entrar pelo celular" em Organizar o grupo |
| RF-233 | Quem organiza adiciona números (um ou vários colados), remove números e vê, por número, "Ainda não entrou" ou "Entrou como {nome}" |
| RF-234 | Quem organiza libera um número de novo: a conta que entrou com ele sai do grupo e o número volta para "Ainda não entrou" |
| RF-235 | Quem organiza zera o PIN de um número: no próximo acesso, a pessoa cria um PIN novo e a conta continua a mesma |
| RF-236 | A página do convite mostra "Entrar com o celular" só quando o grupo tem a opção ligada e a pessoa não está logada |
| RF-237 | Primeiro acesso: número da lista e ainda livre, nome, PIN e confirmação do PIN; a conta de convidado é criada e entra no grupo |
| RF-238 | Acessos seguintes: número e PIN; a pessoa entra e, se o número também está na lista deste grupo, entra nele |
| RF-239 | A conta de convidado não cria grupo, não organiza, não recebe a organização e não muda nome, apelido nem foto |
| RF-240 | A conta de convidado entra em outros grupos pelo código ou pelo link, como qualquer pessoa |
| RF-241 | No perfil, "Completar a conta com Google" liga o Google à conta de convidado, que vira conta completa |
| RF-242 | Quem entra pelo Google sem celular cadastrado informa o celular antes de usar o site |
| RF-243 | Se o celular informado é de uma conta de convidado, o site pergunta "Este número ainda é seu?"; com "Sim" e o PIN certo, junta as contas; com "Não", pede outro número |
| RF-244 | Se o celular informado é de outra conta completa, o site recusa e pede outro número |
| RF-245 | Em Minha conta, a pessoa com conta completa troca o celular (com a mesma checagem de RF-243 e RF-244) |
| RF-246 | A exportação de dados inclui o celular; excluir a conta apaga o celular, o PIN e as entradas da lista que apontam para a conta |

## 4. Regras de negócio

### Número de celular

- **RN-227.** O número tem exatamente 11 dígitos depois de tirar espaços, parênteses, hífens e um
  `+55` ou `55` inicial. Menos ou mais dígitos é recusado.
- **RN-228.** Os dois primeiros dígitos são um DDD válido da lista da Anatel (67 DDDs: 11 a 19; 21,
  22, 24, 27 e 28; 31 a 35, 37 e 38; 41 a 49; 51 e 53 a 55; 61 a 69; 71, 73 a 75, 77 e 79; 81 a 89;
  91 a 99). Nenhum DDD começa com 0, então 0 no início é recusado já ao digitar.
- **RN-229.** O terceiro dígito é sempre 9 (o nono dígito). Isso garante que o número é de celular.
- **RN-230.** A tela mostra o número como `(DD) 9XXXX-XXXX` e o banco guarda só os 11 dígitos, `DD9XXXXXXXX`.
- **RN-231.** Mensagens de erro: "Digite o DDD e o número, com 11 dígitos." / "Esse DDD não existe.
  Confira os dois primeiros números." / "Celular começa com 9 depois do DDD."

### Lista do grupo

- **RN-232.** A lista tem no máximo o limite de pessoas do grupo (200). Número repetido na mesma
  lista é ignorado, com o aviso "Esse número já está na lista".
- **RN-233.** A lista é vista só por quem organiza. Ninguém mais do grupo vê os números.
- **RN-234.** Desligar "Entrar pelo celular" esconde a opção do convite, mas guarda a lista. Quem já
  entrou continua no grupo.
- **RN-235.** Remover um número de quem já entrou não tira a pessoa do grupo. Para isso, há
  "Liberar o número de novo" (RF-234), que pede confirmação: "{nome} sai do grupo e o número volta
  para a lista. Se o sorteio já foi feito, ele precisa ser refeito."
- **RN-236.** Depois do sorteio, liberar um número segue a regra de saída de participante da spec
  0001 (o sorteio volta para refazer). A tela avisa antes.

### Conta de convidado e PIN

- **RN-237.** O PIN tem 6 dígitos. São recusados: todos iguais (`111111`), sequências (`123456`,
  `654321`) e os 6 últimos dígitos do próprio celular. O PIN é guardado só como hash bcrypt
  (`crypt` do pgcrypto, custo 10).
- **RN-238.** Nome: de 2 a 40 caracteres, as mesmas regras do apelido da spec 0001.
- **RN-239.** Tentativas: 5 PINs errados para o mesmo número bloqueiam esse número por 15 minutos;
  30 tentativas por IP por hora em qualquer número. A mensagem nunca diz se o número existe ou se o
  erro foi no PIN: "Não deu para entrar com esse celular e PIN."
- **RN-240.** No primeiro acesso, número fora da lista e número que já é de outra pessoa recebem a
  mesma resposta: "Esse número não está na lista deste grupo. Fale com quem organiza."
- **RN-241.** "Esqueci meu PIN" mostra: "Peça para quem organiza o grupo zerar o seu PIN." (RF-235).
- **RN-242.** A conta de convidado pode baixar os dados e excluir a conta (LGPD). Excluir segue a
  regra de exclusão da spec 0001.

### Celular no cadastro padrão e juntar contas

- **RN-243.** Toda conta completa sem celular cai na tela "Qual é o seu celular?" ao entrar. Só
  Sair, Política de privacidade, Termos e Excluir a conta funcionam antes disso.
- **RN-244.** Um número pertence a no máximo uma conta. Duas contas completas nunca se juntam.
- **RN-245.** Juntar as contas exige o PIN da conta de convidado. A conta com Google fica, e a de
  convidado é apagada depois de mover grupos, listas, porta, pares, mensagens, avisos e crianças do
  Amigos Kids. O par do sorteio é movido dentro do banco, por função, e nunca passa pelo app.
- **RN-246.** Se as duas contas estão no mesmo grupo, a junção para e explica: "Você está duas
  vezes no grupo {nome}. Peça para quem organiza liberar o seu número nesse grupo e tente de novo."
- **RN-247.** "Este número ainda é seu?" com "Não": a conta de convidado fica como está (pode ser de
  quem tem o número agora) e a pessoa informa outro número.
- **RN-248.** Quando todo número da lista já entrou e a pessoa está no grupo, com o grupo aberto
  e pelo menos 3 pessoas no sorteio, quem organiza recebe o aviso `todos_entraram`: "Todo mundo
  da sua lista de celulares já entrou em {grupo}. Está na hora de fazer o sorteio." Sai uma vez
  por tamanho da lista (chave única `todos:{grupo}:{números}`), tanto quando o último entra
  quanto quando o último que faltava é tirado da lista. Pedido do dono em 18/12/2026.

## 5. Telas e rotas

Todas em `lib/rotas.ts`, sem query string.

| Rota | Tela | Estados |
| --- | --- | --- |
| `/convite/[codigo]` | Já existe. Ganha o botão "Entrar com o celular" abaixo do Google (RF-236) | Com a opção desligada ou logado: sem o botão |
| `/convite/[codigo]/celular` | Campo do celular com máscara `(00) 00000-0000` e teclado numérico | Vazio, erro de formato (RN-231), número fora da lista (RN-240), bloqueado (RN-239) |
| `/convite/[codigo]/celular/primeiro-acesso` | "Como você quer ser chamado?", "Crie um PIN de 6 números" e "Repita o PIN" | Carregando, erro por campo, PIN fraco (RN-237) |
| `/convite/[codigo]/celular/pin` | "Digite o seu PIN" e "Esqueci meu PIN" | Erro genérico (RN-239), bloqueado |
| `/organizar/[id]/celulares` | Interruptor, campo para adicionar, lista com estado por número, ⋮ com Remover, Liberar o número de novo e Zerar o PIN | Vazio, lista, confirmação em janela |
| `/meu-celular` | "Qual é o seu celular?" (RN-243) e, quando é o caso, "Este número ainda é seu?" e o PIN da conta de convidado | Vazio, número de outra conta (RF-244), mesmo grupo (RN-246) |
| `/minha-conta` | Ganha "Celular" com Trocar e, na conta de convidado, "Completar a conta com Google" | Convidado: nome e foto sem edição, com a explicação |

O passo seguinte ao número vai para a rota certa pelo servidor, sem dizer na tela se o número já foi
usado: as duas rotas parecem iguais para quem tenta adivinhar (RN-240).

## 6. Modelo de dados

Tudo novo com RLS e sem grant para `anon` e `authenticated`: só o servidor lê e grava (via 2 da spec
0001), depois de conferir a sessão. Casos em `tests/rls/celulares.test.ts`.

```sql
-- Celular de cada conta, um por conta e um dono por número.
create table public.celulares (
  usuario_id uuid primary key references public.perfis (id) on delete cascade,
  numero text not null unique check (numero ~ '^[1-9][0-9]9[0-9]{8}$'),
  pin_hash text,                 -- só na conta de convidado; null na conta completa
  pin_erros smallint not null default 0,
  bloqueado_ate timestamptz,
  criado_em timestamptz not null default now()
);

-- Lista de números de um grupo, vista só por quem organiza.
create table public.grupo_celulares (
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  numero text not null check (numero ~ '^[1-9][0-9]9[0-9]{8}$'),
  usuario_id uuid references public.perfis (id) on delete set null,  -- quem entrou com ele
  criado_em timestamptz not null default now(),
  primary key (grupo_id, numero)
);

alter table public.grupos add column entrar_pelo_celular boolean not null default false;
```

- `perfis` ganha `conta_de_convidado boolean not null default false` (expandir; o código antigo não
  lê a coluna).
- A validação do DDD (RN-228) fica no servidor (`lib/celular.ts`, com teste unitário) e numa função
  `privado.ddd_valido(text)` usada no `check`.
- A junção de contas (RN-245) é a função `privado.juntar_contas(origem uuid, destino uuid)`,
  `security definer`, chamada só pelo servidor, numa transação, com `search_path` fixo.
- Retenção: a lista do grupo é apagada junto com os outros dados do grupo encerrado (prazo da spec
  0001). O celular da conta sai quando a conta sai.
- Migrações: `20261218000010_celulares` (expandir). Compatível com a versão anterior do código.

## 7. Segurança e privacidade

- **Quem vê o número.** O dono da conta, em Minha conta. Quem organiza vê os números da lista do
  próprio grupo. Ninguém mais: nem os outros participantes, nem o administrador do site, nem avisos,
  logs ou exportações de terceiros.
- **Enumeração.** As respostas de RN-239 e RN-240 não dizem se o número existe, se está em outra
  lista ou se já foi usado, e os limites de tentativa valem por número e por IP.
- **Força do PIN.** 6 dígitos têm 1 milhão de combinações. Com 5 erros por 15 minutos, adivinhar um
  PIN leva anos. O hash é bcrypt e nunca sai do banco.
- **Sessão.** Sempre pelo Supabase Auth. O link mágico do servidor usa um e-mail interno que não
  existe (`<uuid>@celular.invalid`), nunca é enviado e vale uma vez.
- **Regras que não mudam.** Ninguém vê quem tirou quem; mensagem anônima não tem autor; nenhuma rota
  recebe nome de grupo; tudo grátis.
- **LGPD.** O celular passa a ser coletado de todos para identificar a mesma pessoa entre convites.
  A Política de privacidade ganha essa finalidade, a retenção e o direito de troca e exclusão.

## 8. Como a sessão é aberta (a confirmar no protótipo)

1. O servidor confere número, lista e PIN.
2. Primeiro acesso: `auth.admin.createUser` com o e-mail interno, `email_confirm: true` e
   `app_metadata.conta_de_convidado = true`.
3. `auth.admin.generateLink({ type: 'magiclink', email })` devolve o `hashed_token`.
4. O cliente de servidor chama `auth.verifyOtp({ token_hash, type: 'magiclink' })` e grava os
   cookies da sessão.
5. Completar a conta: `auth.linkIdentity({ provider: 'google' })`, que exige ligar
   `enable_manual_linking` no Supabase (local e produção).

As funções existem no `@supabase/auth-js` instalado (`GoTrueAdminApi.generateLink`,
`GoTrueClient.verifyOtp` com `token_hash`, `GoTrueClient.linkIdentity`). O que falta provar é o fluxo
ponta a ponta: P1 na seção 10.

## 9. Critérios de aceite e casos de teste

### 9.1 Casos

| ID | Caso |
| --- | --- |
| CT-222 | Organizador liga a opção, cola 3 números (um inválido) e vê 2 na lista e o erro do terceiro |
| CT-223 | Convite com a opção desligada não mostra "Entrar com o celular"; a página inicial e `/entrar` nunca mostram |
| CT-224 | Primeiro acesso com número da lista: nome, PIN, entra no grupo; o organizador vê "Entrou como {nome}" |
| CT-225 | Número fora da lista e número já usado recebem a mesma mensagem |
| CT-226 | Segundo acesso em outro navegador: número e PIN entram na mesma conta |
| CT-227 | Conta de convidado não vê Criar grupo nem a engrenagem Organizar, e as ações respondem recusa no servidor |
| CT-228 | Completar a conta com Google mantém grupos, lista, porta e mensagens |
| CT-229 | Conta com Google sem celular cai em "Qual é o seu celular?" e só sai dela informando um número válido |
| CT-230 | Celular de conta de convidado, "Sim" e PIN certo: contas juntas, a de convidado some |
| CT-231 | Mesmo cenário com as duas contas no mesmo grupo: a junção para com a mensagem de RN-246 |
| CT-232 | Liberar o número de novo tira a pessoa do grupo e o número volta para "Ainda não entrou" |
| CT-233 | Zerar o PIN: o próximo acesso pede PIN novo e a conta é a mesma |
| CT-234 | O último número da lista entra: quem organiza recebe um aviso só de que é hora do sorteio (RN-248) |
| CT-INT-018 | `lib/celular.ts`: 11 dígitos, DDD da lista, 0 inicial, nono dígito, máscara e normalização de `+55` |

### 9.2 Segurança

| ID | Caso |
| --- | --- |
| CT-SEC-207 | `celulares` e `grupo_celulares` sem leitura e sem escrita para `anon` e `authenticated` |
| CT-SEC-208 | 5 PINs errados bloqueiam o número por 15 minutos; a 31ª tentativa do IP na hora é recusada |
| CT-SEC-209 | Participante comum, administrador e outro organizador não veem os números da lista de um grupo |
| CT-SEC-210 | Juntar contas sem o PIN certo não move nada |
| CT-SEC-211 | Ação de criar grupo, organizar e editar perfil chamada direto por conta de convidado é recusada |
| CT-SEC-212 | Depois de juntar as contas, o par do sorteio continua visível só para a pessoa, pela leitura de `lib/dados/segredo.ts` |
| CT-MIG-013 | A migração aplica sobre a versão anterior e o código anterior continua funcionando |

**Risco que sobra até a seção 12:** quem tiver o link e souber um número da lista pode entrar antes
da pessoa certa. O organizador vê o nome e desfaz com "Liberar o número de novo". Depois do primeiro
acesso, ninguém entra sem o PIN.

## 10. Questões em aberto

- **P1.** Provar no ambiente local o fluxo da seção 8, antes de qualquer tela. Se não fechar, volto
  com outra proposta antes de seguir.
- **P2. Decidido.** O celular é obrigatório para todos com conta completa, inclusive quem já usa o
  site: o pedido aparece no próximo acesso (pedido do dono).

## 11. Plano em fatias

1. **Fatia 1:** `lib/celular.ts` com testes, migração, tabelas, RLS e casos de RLS.
2. **Fatia 2:** organizador liga a opção e cuida da lista (RF-232 a RF-235).
3. **Fatia 3:** entrar pelo celular, conta de convidado e PIN (RF-236 a RF-240), depois de P1.
4. **Fatia 4:** completar a conta com Google (RF-241).
5. **Fatia 5:** celular obrigatório no cadastro padrão, troca de número e juntar contas (RF-242 a
   RF-246).

Cada fatia sai com typecheck, lint, testes unitários, RLS e E2E, documentação e CHANGELOG.

## 12. Depois: verificação pelo WhatsApp

Quando o dono ligar a verificação pelo WhatsApp (a pessoa envia um código do próprio celular para o
número do site), ela entra no primeiro acesso e na junção de contas, e o número passa a ser guardado
com o DDI. O PIN continua como segundo fator ou sai, decisão do dono naquela hora. Isso é outra spec.

## Aprovação

| | |
| --- | --- |
| **Dono** | Aprovado em 17/12/2026 |

Decisões do dono na conversa de 17/12/2026: a dinâmica da seção 1; os ajustes recomendados (lista
oficial de DDDs, o que a conta de convidado pode fazer, uma vaga por grupo, celular obrigatório);
só Brasil, sem escolha de país e sem DDI até a verificação pelo WhatsApp; e o PIN pessoal como
proteção provisória (D3), aprovado com o risco de 9.2 entendido.
