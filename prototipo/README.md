# Protótipo de design: Amigos de Sorte (direção "Carta lacrada")

São telas estáticas em HTML e CSS, responsivas: celular primeiro, layout de computador a partir de 900px.
Abra qualquer `.html` no navegador. As capturas estão em `telas/`.

| Tela | Arquivo | Quem vê |
|---|---|---|
| 1. Início | `01-inicio.html` | Qualquer pessoa |
| 2. Entrar (Google, Facebook/Meta, Microsoft) | `02-entrar.html` | Qualquer pessoa |
| 3. Completar cadastro | `03-cadastro.html` | Quem acabou de entrar pela primeira vez |
| 4. Convite público do grupo | `04-convite.html` | Quem tem o link ou o código |
| 5. Meus grupos | `05-meus-grupos.html` | Usuário logado |
| 6. Criar grupo | `06-criar-grupo.html` | Usuário logado |
| 7. Página do grupo | `07-grupo.html` | Só participantes (com o painel de convite para o organizador) |
| 8. Revelação (carta) | `08-revelacao.html` | Só o próprio participante |

## Regras de produto que o design já assume

- **Entrada pelo link:** abrir o link ou digitar o código leva à página pública (4). Ao clicar em "Entrar no grupo", a pessoa faz login (2), completa o cadastro se for a primeira vez (3) e **entra no grupo automaticamente** ao concluir. Não há aprovação manual.
- **Vários grupos por pessoa:** a tela "Meus grupos" (5) lista todos e destaca a carta que chegou.
- **Limite do grupo:** o organizador escolhe de 3 a 200 pessoas (6). Quando o grupo enche, o link para de aceitar gente nova.
- **Grupos privados:** não existe busca nem lista pública de grupos. Só se entra com o link ou o código.
- **Código do grupo:** 8 caracteres aleatórios sem os caracteres ambíguos (0/O, 1/I/L), mostrados como `K7QM-4XZP`. O link usa o mesmo código: `/g/K7QM4XZP`. O organizador pode gerar um código novo, e o antigo para de funcionar.
- **Dados públicos (página 4):** apenas nome, capa, descrição e número de participantes. Participantes, datas, valor, local e listas de desejos só aparecem para quem está no grupo.
- **Capas:** 5 ilustrações próprias e a opção de enviar uma foto.
- **Sorteio automático** na data e hora escolhidas, com regras opcionais (casais não se tiram, evitar o par do ano passado, organizador participa ou não).
- **Cartas anônimas:** mensagens para quem você tirou, sem se identificar.
- **Cadastro mínimo:** nome completo, como quer aparecer no grupo e aceite dos termos. Sem CPF, telefone ou endereço.

## Sistema visual

- Cores em OKLCH: azul-correio (`--blue`), papel (`--paper`), lacre vermelho (`--wax`) e tinta (`--ink`). Ver `estilo.css`.
- Tipografia: Bodoni Moda para os títulos, Libre Franklin para o texto e Homemade Apple só nos trechos manuscritos da carta.
- Alvos de toque de no mínimo 44px, texto de no mínimo 16px no corpo e contraste AA.
