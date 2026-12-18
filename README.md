# Amigos de Sorte

Site gratuito para montar o amigo secreto (ou amigo oculto) de fim de ano. Quem organiza
cria o grupo, manda o link no WhatsApp e faz o sorteio pelo celular. Cada pessoa descobre só o
nome que tirou: nem quem organiza vê os pares.

Tudo é de graça, para todo mundo, sem anúncio e sem plano pago.

**Versão:** 0.2.0 · **Spec:** [`specs/0001-amigos-de-sorte.md`](specs/0001-amigos-de-sorte.md)

## O que o site faz

- Login com Google; quem chega por um convite entra no grupo sozinho ao terminar o cadastro.
  Facebook e Microsoft estão ocultos por ora: para ligar, ative o provedor no Supabase e
  acrescente `'facebook'` ou `'azure'` em `PROVEDORES_ATIVOS` (`lib/provedores.ts`).
- Entrar pelo celular (spec 0004), opcional por grupo: quem organiza cadastra os celulares e
  manda o mesmo link; quem está na lista entra com o número e um PIN de 6 números, numa conta
  de convidado que participa mas não cria nem organiza grupos até completar a conta com o
  Google.
- Grupo de 3 a 200 pessoas, com capa (arte ou foto), descrição, data, valor e local.
- Convite por código de 8 caracteres, aleatório e não sequencial. Ninguém pesquisa grupos:
  só entra quem tem o link ou o código.
- Fora do grupo, só aparecem nome, capa, descrição e número de participantes.
- Lista de desejos, mural do grupo como feed (post fixado, negrito, itálico, emoji,
  @ para marcar quem é do grupo, curtidas e comentários) e casais
  que não se tiram.
- Sorteio feito pela organizadora, que pode refazer ou desfazer.
- Mensagens anônimas nos dois sentidos entre quem tirou e quem foi tirado.
- Mensagens privadas com nome entre pessoas do mesmo grupo, antes e depois do sorteio, com
  bloqueio e denúncia. Para quem a pessoa tirou, a conversa abre anônima por padrão.
- Chat sem tela própria: tudo fica na janela do balão (painel no canto do computador, tela
  cheia pelo botão flutuante no celular). Os endereços antigos de mensagens redirecionam e
  abrem a janela na conversa certa.
- Amigos Kids: quem organiza liga um amigo secreto só das crianças dentro do grupo, e cada
  responsável cadastra as crianças da casa (primeiro nome e idade, com aceite), divide o
  cuidado com mais uma pessoa do grupo e escreve a lista de desejos de cada criança. As
  crianças são sorteadas entre si, à parte dos adultos; irmãos não se tiram (salvo se quem
  organiza ligar "Irmãos podem se tirar"), e só os responsáveis de cada criança veem quem
  ela tirou.
- Avisos dentro do site, lembretes automáticos e texto pronto para o WhatsApp.
- Avisos no navegador (Web Push), só para quem liga: um convite discreto aparece depois de
  abrir os avisos, as mensagens ou de entrar num grupo, e Minha conta tem o interruptor por
  aparelho. A notificação diz só o grupo e que tem novidade, nunca o texto da mensagem, quem
  escreveu uma mensagem anônima ou quem a pessoa tirou. No iPhone, só com o site na tela de
  início.
- Fale conosco: pedidos sobre a conta, pedidos da LGPD (com prazo de 15 dias), denúncias e
  outros assuntos, cada um com número de atendimento. Sem login, só conta e LGPD.
- Bandeira de denunciar ao lado de posts, comentários, grupo, desejos, apelidos e capa.
- Administração para uma equipe de até 3 pessoas além do dono: painel, busca de uma conta
  só por e-mail exato ou id (com motivo e auditoria), restringir, suspender, banir e
  encerrar sessões, e a fila de atendimentos. Ninguém da administração vê quem tirou quem
  nem quem escreveu uma mensagem anônima.
- Perfil de cada pessoa na turma, com a lista só para quem a tirou e já viu quem tirou, e
  avatar com as iniciais ou um de 32 desenhos de objetos, nunca foto.
- "O que avisar": para cada tipo de aviso, uma caixa para o sino do site e outra para a
  notificação no celular ou no computador.
- Copiar o grupo do ano passado; exportar os próprios dados; excluir a conta.
- Página do grupo enxuta, com o próximo passo de cada um, e subpáginas para o mural, para
  chamar a turma e, para a organizadora, para organizar o grupo.
- Navegação com jeito de aplicativo: avançar desliza da direita, voltar desliza da
  esquerda, o cabeçalho fica parado e uma barra fina no topo mostra que a página está
  chegando. Com "reduzir movimento" ligado, nada se mexe.

### Páginas do grupo

| Rota | O que mostra | Quem abre |
| --- | --- | --- |
| `/grupos/{id}` | Início: contagem, dados da troca, seu próximo passo e o resumo. Abas: Início, Minha lista, Quem tirei, Mural, Turma | Membro |
| `/grupos/{id}/mural` | Feed do grupo: posts com negrito, itálico, emoji e @, 20 por vez, curtidas e comentários, e o post fixado por quem organiza no topo | Membro |
| `/grupos/{id}/participantes/{pessoa}` | Perfil na turma: avatar, apelido, nome, situação da lista, mandar mensagem e denunciar o apelido. A lista de desejos só para a própria pessoa e para quem a tirou, depois de abrir a porta | Membro (pessoa de fora do grupo, ou que saiu, dá 404) |
| `/grupos/{id}/chamar-a-turma` | Link e código do convite, prontos para mandar no WhatsApp | Membro |
| `/grupos/{id}/organizacao` | Sorteio, dados do grupo, Amigos Kids, encerrar e excluir | Organizadora (os demais recebem 404) |
| `/grupos/{id}/organizacao/celulares` | Entrar pelo celular: a opção, a lista de números e quem entrou com cada um | Organizadora (os demais recebem 404) |
| `/grupos/{id}/amigos-kids` | Crianças do Amigos Kids, com nome, idade e responsáveis | Membro, com o Amigos Kids ligado |
| `/grupos/{id}/amigos-kids/cadastrar-crianca` | Cadastro de uma criança, com o aceite do responsável | Membro, com o Amigos Kids ligado |
| `/grupos/{id}/amigos-kids/{criancaId}` | Perfil da criança: avatar, nome, idade e "Filho(a) de"; para os responsáveis, também a ficha e o avatar | Membros, com o Amigos Kids ligado |
| `/grupos/{id}/amigos-kids/{criancaId}/editar` | Editar e tirar a criança, dividir o cuidado com outra pessoa do grupo e deixar de cuidar | Responsáveis pela criança |
| `/grupos/{id}/amigos-kids/{criancaId}/lista-de-desejos` | Lista de desejos da criança, até 20 itens | Responsáveis pela criança (os outros recebem 404) |
| `/grupos/{id}/amigos-kids/{criancaId}/quem-tirou` | Quem a criança tirou, revelado no toque | Responsáveis pela criança (os demais recebem 404) |
| `/grupos/{id}/amigos-kids/quem-nao-se-tira` | Irmãos ("da mesma casa") e pares marcados que não se tiram; quem organiza marca e tira pares antes do sorteio | Membro, com o Amigos Kids ligado |
| `/grupos/{id}/amigos-kids/organizacao` | Sortear as crianças, desfazer, sortear de novo, "Irmãos podem se tirar" e tirar criança | Quem organiza o Amigos Kids ou o grupo (os demais recebem 404) |

### Entrar pelo celular (spec 0004)

| Rota | O que mostra | Quem abre |
| --- | --- | --- |
| `/convite/{codigo}/celular` | O número do celular | Quem não está logado, só no convite de um grupo com a opção ligada (os outros recebem 404) |
| `/convite/{codigo}/celular/primeiro-acesso` | Nome, PIN e aceite; ou só o PIN novo, depois de zerado | Quem passou pelo número |
| `/convite/{codigo}/celular/pin` | O PIN e "Esqueci meu PIN" | Quem passou pelo número |
| `/meu-celular` | "Qual é o seu celular?" para a conta completa sem número, "Este número ainda é seu?" e a troca de número | Quem está logado com conta completa |
| `/minha-conta/nao-deu-certo` | O Google não ligou na conta de convidado, e a conta continua como estava | Quem está logado |

### Administração de usuários (spec 0003, seção 15)

| Rota | O que mostra | Quem abre |
| --- | --- | --- |
| `/administracao/usuarios` | Todas as contas: contato, último login, estado e grupos, com busca pela pessoa e filtro por estado | Administrador (os outros recebem 404) |
| `/administracao/usuarios/{id}` | Ficha da conta e as ações Suspender, Reativar, Bloquear, Desbloquear, Encerrar as sessões e Banir | Administrador |
| `/conta-bloqueada` | Aviso de conta bloqueada (ou encerrada), com o Fale conosco e Sair; `/conta-suspensa` redireciona para cá | Quem está com a conta bloqueada |

### Administração de grupos (spec 0003, seção 16)

| Rota | O que mostra | Quem abre |
| --- | --- | --- |
| `/administracao/grupos` | Todos os grupos: quem organiza, pessoas, crianças, estado, situação e data, com filtro por estado e situação e sem busca por nome | Administrador (os outros recebem 404) |
| `/administracao/grupos/{id}` | Ficha do grupo e as ações Bloquear, Desbloquear, Suspender e Reativar | Administrador |
| `/administracao/grupos/{id}/auditoria` | Todas as ações do grupo, com filtro por tipo, pessoa e período | Administrador |
| `/administracao/grupos/{id}/ver-como-organizador` | O grupo como quem organiza vê, só para leitura: Início, e as subpáginas `turma`, `mural`, `mural/antes-de/{post}`, `organizar`, `organizar/casais`, `organizar/convite`, `organizar/celulares` e `amigos-kids`. Sem chat, Quem tirei, listas ou pares; nenhum botão age | Administrador |
| `/aviso-do-grupo/{id}` | Aviso de grupo bloqueado ou suspenso, com o Fale conosco | Membro do grupo |

Todas as rotas ficam em [`lib/rotas.ts`](lib/rotas.ts).

## Stack

Next.js 16 (App Router) com React 19 e TypeScript, Tailwind CSS 4, Supabase (Postgres com
RLS em toda tabela, Auth e Storage privado) e Vercel. Detalhes em
[`docs/arquitetura.md`](docs/arquitetura.md).

## Rodar na sua máquina

Precisa de Node.js 22 ou mais novo e do Docker (para o Supabase local).

```bash
npm install
```

```bash
npx supabase start
```

```bash
cp .env.example .env.local
```

Preencha o `.env.local` com o que o `supabase start` mostrou (URL, chaves e banco) e gere os
segredos com `openssl rand -hex 32`. Para usar a tela de login de teste, ponha
`LOGIN_DE_TESTE="ligado"` e uma senha em `SENHA_USUARIOS_DE_TESTE`.

Os avisos no navegador são opcionais. Para ligá-los, gere um par de chaves VAPID com
`npx web-push generate-vapid-keys` e preencha `VAPID_PUBLIC_KEY` (ou
`NEXT_PUBLIC_VAPID_PUBLIC_KEY`), `VAPID_PRIVATE_KEY` (secreta) e `VAPID_SUBJECT`
(`mailto:` ou `https://`). Sem as três, o recurso fica desligado e a tela não oferece. Use
um par por ambiente e não troque o de produção à toa: trocar a chave desliga os avisos de
todo mundo até cada pessoa ligar de novo.

```bash
npx supabase db reset
```

```bash
npm run db:seed -- --com-exemplos
```

```bash
npm run dev
```

Abra `http://localhost:3000/entrar-de-teste` e entre como `ana@example.com`. Os usuários de
teste estão em [`qa/dados-de-teste.md`](qa/dados-de-teste.md).

No projeto ligado à Vercel, o caminho curto é `vercel env pull .env.local`,
`npm run db:migrate` e `npm run db:seed`.

## Testes

| Comando | O que roda |
| --- | --- |
| `npm test` | Unitários: sorteio, código do convite, cifra, datas |
| `npm run test:rls` | RLS no Supabase local: quem vê o quê |
| `npm run test:e2e` | Fluxo completo no navegador (Playwright) |
| `npm run typecheck` e `npm run lint` | TypeScript e ESLint |
| `npm run scan` | Segredos, SQL concatenado, texto e documentação |

O roteiro manual para o Claude Cowork está em [`qa/roteiro-de-testes.md`](qa/roteiro-de-testes.md).

## Documentação

- [`docs/arquitetura.md`](docs/arquitetura.md): camadas, pastas e os três caminhos até o banco
- [`docs/banco-de-dados.md`](docs/banco-de-dados.md): tabelas, quem lê e quem escreve, migrações
- [`docs/api.md`](docs/api.md): Server Actions e Route Handlers
- [`docs/seguranca.md`](docs/seguranca.md): nível N3, sigilo do sorteio, backup, como reportar falha
- [`docs/manutencao.md`](docs/manutencao.md): onde mudar cada limite, tarefa diária, deploy e volta
- [`docs/configuracao-inicial-cowork.md`](docs/configuracao-inicial-cowork.md): primeira configuração da Vercel, do Supabase e dos logins
- [`docs/squad.md`](docs/squad.md): como o trabalho foi feito e revisado
- [`docs/decisoes/`](docs/decisoes/): as decisões de arquitetura

## Licença

Todos os direitos reservados ao dono do projeto.
