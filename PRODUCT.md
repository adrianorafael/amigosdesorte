# Amigos de Sorte: briefing de produto e design

Contexto para a skill Impeccable (e para qualquer pessoa que for desenhar o site).

## O que é

O Amigos de Sorte é um site gratuito para organizar o sorteio do **amigo secreto** (ou **amigo oculto**, como se diz em Minas e no Rio) de Natal e de fim de ano.

Ele substitui o pote com papelzinhos. Uma pessoa cria o grupo e manda um link. Cada participante entra pelo celular, escreve o que gostaria de ganhar e, no dia do sorteio, descobre só o nome que tirou. Ninguém tira o próprio nome, ninguém vê os pares dos outros, nem o organizador.

Em uma frase: **o papelzinho do pote, só que no celular e sem ninguém trapacear.**

## Quem usa

- **O organizador.** Normalmente é a pessoa da família ou do escritório que "sempre organiza", muitas vezes uma mulher entre 30 e 55 anos. Ela quer resolver rápido, sem cobrar ninguém no grupo do WhatsApp e sem ficar responsável se algo der errado. É ela quem escolhe o site, então a página inicial fala com ela.
- **Os participantes.** Vão da avó de 78 anos ao sobrinho de 14. Não criaram conta, chegaram por um link no WhatsApp e querem só três coisas: confirmar o nome, escrever a lista de desejos e ver quem tiraram.
- **Grupos de trabalho.** RH ou um colega organizando o amigo secreto da firma, com 10 a 60 pessoas, valor fechado e data antes do recesso.

## Onde e quando é usado (cena física)

Fim de novembro a 24 de dezembro. O organizador está no sofá, à noite, com o celular na mão e o grupo da família aberto no WhatsApp. Os participantes abrem o link no meio do dia, entre outras mensagens, muitas vezes com internet de celular e tela pequena. No dia da festa, o site pode aparecer numa TV ou num celular passado de mão em mão para a revelação.

Consequências para o design:
- **Pensar primeiro no celular.** A maioria dos acessos vem do link no WhatsApp.
- **Fundo claro por padrão** (uso durante o dia, leitura rápida). Pode ter momentos escuros, como a revelação.
- Letra grande e contraste alto, porque a avó também vai usar.

## As tarefas principais, em ordem de importância

1. Organizador: criar o grupo (nome, valor, data da troca, regras) em menos de 3 minutos.
2. Organizador: compartilhar o link no WhatsApp.
3. Participante: entrar sem senha, confirmar o nome e escrever a lista de desejos.
4. Participante: descobrir quem tirou. **Esse é o momento mágico do produto** e precisa de emoção, suspense e uma pequena celebração.
5. Participante: ver a lista de desejos de quem tirou e as sugestões dentro do valor.
6. Organizador: acompanhar quem já confirmou (sem ver os pares), refazer o sorteio se alguém desistir.

## Problemas reais que o produto resolve

- Alguém tira o próprio nome e tem que sortear tudo de novo.
- Casal que se tira (dá pra proibir).
- Repetir o mesmo par do ano passado.
- Gente que esquece quem tirou.
- Presente errado ("tamanho P? ele usa G").
- Gente que mora longe e não está no dia do sorteio presencial.
- O constrangimento de falar de valor.

## Personalidade e tom

- **Três palavras:** caloroso, brincalhão, confiável.
- Fala como uma pessoa da família que é boa de organizar: informal, brasileira, com humor leve ("sem o primo que tira o próprio nome").
- Usa "você" e frases curtas. Nada de jargão de tecnologia ("plataforma", "solução", "IA", "algoritmo") nem de marketing ("revolucione", "experiência única").
- É confiável no que importa: o sorteio é justo e o segredo é guardado. Isso se mostra com detalhes concretos, não com selos genéricos.

## Direção visual

- **Deve parecer:** um objeto de festa de fim de ano feito com carinho, como uma etiqueta de presente, um bilhetinho dobrado ou uma raspadinha. Nada de produto de tecnologia.
- **Não deve parecer:** uma startup de SaaS, um app de IA, um site de loteria de verdade, nem um cartão de Natal genérico com Papai Noel de clip-art.
- O Natal aparece com sutileza (cores, papel, fita), não com excesso de neve, sino e gorro em tudo.
- A sorte é o tema da marca: trevo, bilhete premiado, sorteio, "tirar" um nome.
- Direções já exploradas em `designs/`. A **Raspadinha** (opção 9) e o **Bilhetinho** (opção 7) são as candidatas mais fortes.

### Anti-referências (evitar)

- Hero centralizado com etiqueta pequena acima do título, texto em gradiente e mockup de app.
- Fundo escuro com neon e brilho, vidro fosco e confete por todo lado.
- Grade de três cards iguais com ícone, título e texto.
- Emojis no lugar de ícones.
- Fontes de sempre: Inter, Poppins, Montserrat, Playfair Display, Space Grotesk, DM Sans.

## Conteúdo real para usar nos layouts

- Nomes brasileiros comuns e de família: Tia Rosa, Vó Dirce, Marcelo, Juliana, Rafael.
- Grupos: "Natal da família Souza", "Amigo secreto da firma", "Turma da faculdade".
- Valores: R$ 50, R$ 80, R$ 100, R$ 150.
- Datas: troca em 19/12 (firma), 24/12 (família).
- Desejos realistas: meia de lã, caneca térmica, livro "Torto Arado", vinho tinto, kit de chás, algo pra churrasqueira.

## Restrições

- Português do Brasil. O site usa tanto "amigo secreto" quanto "amigo oculto" (importa para SEO; as duas expressões são buscadas).
- Acessibilidade WCAG AA: texto de no mínimo 16px, contraste 4.5:1 e alvos de toque de 44px.
- Funcionar bem num Android simples com 4G fraco: página leve, poucas fontes, sem animações pesadas.
- Gratuito para grupos pequenos. Talvez um plano pago para empresas no futuro.
- A revelação tem que respeitar quem prefere menos movimento (`prefers-reduced-motion`).
