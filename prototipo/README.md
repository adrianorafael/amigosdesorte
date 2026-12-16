# Protótipo de design: Amigos de Sorte (direção 12, Calendário do Advento)

Telas estáticas para validar o design antes do desenvolvimento (Next.js na Vercel, login com Google, Meta/Facebook e Microsoft).
O protótipo usa o vocabulário da opção 12:
- fundo verde profundo e fonte slab dourada (Alfa Slab One + Albert Sans);
- portinhas numeradas: a vermelha é "hoje" e a branca grande é a troca;
- botões dourados;
- folha branca que sobe;
- linhas finas e caixinha de lembrete menta.

Cada tela tem versão de celular (390px) e de computador (1280px) em `telas/`. As folhas `celular-1.png` e `celular-2.png` juntam as telas de celular.

| Tela | O que mostra |
|---|---|
| 01-inicio | Landing com o calendário de portas e o campo para digitar o código do convite. |
| 02-entrar | Login social (Google, Facebook, Microsoft) com o grupo do convite em destaque. Não pede senha nem CPF. |
| 03-cadastro | Completar o cadastro (nome completo e apelido). Ao concluir, a pessoa entra no grupo automaticamente. |
| 04-convite | Página pública do link `/g/CODIGO`. Mostra só o nome, a capa (como porta), a descrição e o número de participantes, em portinhas cheias ou vazias. Tem `noindex`. |
| 05-meus-grupos | Mostra os vários grupos da pessoa, a porta aberta do dia, o campo de código e os natais passados usados como modelo. |
| 06-criar-grupo | Formulário com:<br>- nome e descrição;<br>- capa: 5 artes de porta ou uma foto;<br>- limite de 3 a 200 pessoas;<br>- dia da troca (opcional);<br>- valor e local;<br>- regras;<br>- prévia pública. |
| 07-grupo | Página do grupo, só para quem participa:<br>- **"Fazer o sorteio agora"** (só o organizador vê, com opção de desfazer e sortear de novo);<br>- o código em portinhas e o link;<br>- a lista de participantes (o organizador pode remover alguém);<br>- a lista de desejos da pessoa;<br>- o mural do grupo. |
| 08-revelacao | A porta aberta com o nome de quem a pessoa tirou, a lista de desejos dessa pessoa e o atalho para as mensagens anônimas. |
| 09-mensagens | Mensagens anônimas nos dois sentidos: para quem você tirou e de quem te tirou. |

## Dinâmica (a do amigosecreto.com.br, com as customizações)

1. O organizador cria o grupo.
2. Ele manda o link ou o código.
3. A pessoa faz login social, completa o cadastro e entra direto, sem aprovação. Ela pode estar em vários grupos.
4. Cada um escreve a sua lista de desejos e conversa no mural.
5. O organizador faz o sorteio quando quiser, com no mínimo 3 pessoas. Dá pra refazer.
6. Cada um abre a própria porta e pode mandar mensagens anônimas.
7. Os presentes são trocados no dia combinado.
8. No ano seguinte, dá pra copiar o grupo.

Privacidade:
- O que é público: nome do grupo, capa, descrição e contagem de participantes.
- Os grupos não podem ser pesquisados. Para entrar, é preciso ter o link ou o código.
- O código tem 8 caracteres aleatórios de um alfabeto sem caracteres ambíguos (sem 0/O nem 1/I), e o organizador pode gerar um novo.
