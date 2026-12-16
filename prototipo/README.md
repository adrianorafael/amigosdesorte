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
| 06-criar-grupo | Formulário com:<br>- nome e descrição;<br>- capa: 5 artes de porta ou uma foto;<br>- limite de 3 a 200 pessoas;<br>- datas escolhidas no calendário de dezembro;<br>- valor e local;<br>- regras;<br>- prévia pública. |
| 07-grupo | Página do grupo, só para quem participa:<br>- contagem até o sorteio;<br>- o código em portinhas e o link (só o organizador vê), com WhatsApp e geração de código novo;<br>- a lista de participantes;<br>- a lista de desejos da pessoa. |
| 08-revelacao | A porta do dia aberta com o nome de quem a pessoa tirou, a lista de desejos e um recado anônimo. |

Privacidade:
- O que é público: nome do grupo, capa, descrição e contagem de participantes.
- Os grupos não podem ser pesquisados. Para entrar, é preciso ter o link ou o código.
- O código tem 8 caracteres aleatórios de um alfabeto sem caracteres ambíguos (sem 0/O nem 1/I), e o organizador pode gerar um novo.
