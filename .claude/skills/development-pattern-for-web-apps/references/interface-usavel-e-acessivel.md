# Interface usável, acessível e rápida: o usuário não lê manual

> Regra **R21**: toda tela passa por quatro perguntas antes de ser entregue. É usável (as
> dez heurísticas de Nielsen)? A organização visual diz o que está junto e o que é mais
> importante (Gestalt)? Funciona sem mouse, sem cor e com leitor de tela (WCAG 2.2, nível
> AA)? E carrega dentro do orçamento (Core Web Vitals)? O **designer de UX** responde às
> três primeiras na spec e na revisão, e aponta no código os riscos da quarta; o **QA**
> prova as três primeiras no preview e mede a quarta.

A R8 diz **como** a interface é construída (componentes, Server Components, tokens do
Tailwind). A R17 diz **como o texto** é escrito. Esta referência diz se a tela **serve** a
quem usa. Um agente gera tela bonita com facilidade; tela que a pessoa entende na primeira
vez, que funciona no teclado e que abre rápido num celular de entrada é outra coisa.

| Falha | Como acontece | O custo |
| --- | --- | --- |
| Tela bonita e confusa | Ação principal com o mesmo peso de cinco secundárias | O usuário procura, desiste, abre chamado de suporte |
| Só com mouse | `div` com `onClick`, modal que não devolve o foco nem fecha com Esc, ícone sem rótulo | Quem usa teclado ou leitor de tela não consegue usar o app |
| Lento no celular | Imagem sem tamanho, fonte que pisca, JavaScript desnecessário | A página que parecia rápida no notebook leva cinco segundos no 4G |

---

## 1. Usabilidade: as dez heurísticas, como pergunta de revisão

Nomes de [nngroup.com/articles/ten-usability-heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
(revisada em 2024-01-30, lida em 2026-11-27). Cada uma vira uma pergunta concreta para o
stack:

| # | Heurística | Pergunta de revisão neste stack |
| --- | --- | --- |
| 1 | Visibilidade do estado do sistema | Toda ação tem retorno em até um segundo? `useFormStatus` desabilita o botão e mostra "Salvando"; `loading.tsx` existe |
| 2 | Correspondência com o mundo real | O vocabulário é o do domínio (R17), as datas e valores no formato brasileiro (`Intl`)? |
| 3 | Controle e liberdade | Dá para cancelar, voltar e desfazer? Exclusão pede confirmação ou permite desfazer |
| 4 | Consistência e padrões | O mesmo componente para a mesma ação em toda tela? Botão primário sempre no mesmo lugar |
| 5 | Prevenção de erros | O campo restringe antes de errar (`type`, `inputMode`, máscara, opção em vez de texto livre)? |
| 6 | Reconhecer em vez de lembrar | Opções visíveis, valores recentes sugeridos, filtro ativo exibido |
| 7 | Flexibilidade e eficiência | Atalho para quem usa muito (busca, `Enter` envia, ação em lote) sem atrapalhar quem usa pouco |
| 8 | Estética e minimalismo | Cada elemento na tela serve à tarefa? O que não serve sai ou vai para um nível abaixo |
| 9 | Reconhecer, diagnosticar e se recuperar de erros | A mensagem diz o que houve e o que fazer, perto do campo, sem detalhe técnico (R7, R17) |
| 10 | Ajuda e documentação | O estado vazio explica o próximo passo; a ajuda está onde a dúvida surge |

---

## 2. Gestalt: a organização visual é informação

Os princípios da Gestalt descrevem como a percepção agrupa elementos antes de qualquer
leitura. Em interface, eles decidem se a pessoa entende o que pertence a quê.

| Princípio | O que a percepção faz | Aplicação com Tailwind |
| --- | --- | --- |
| **Proximidade** | Elementos próximos são lidos como grupo | Rótulo colado ao campo (`gap-1.5`), campos de um grupo com `gap-4`, grupos separados por `gap-8` ou mais. O espaço entre grupos é sempre maior que o espaço dentro deles |
| **Semelhança** | O que tem a mesma aparência tem a mesma função | Uma variante de botão por papel (primário, secundário, perigo) via `cva`; link nunca parece botão e vice-versa |
| **Região comum** | O que está dentro da mesma borda ou fundo é um grupo | Cartão (`rounded-lg border p-6`) para cada unidade de conteúdo; não aninhar cartão em cartão |
| **Figura e fundo** | Um elemento se destaca e o resto recua | Modal com fundo escurecido; uma ação primária por tela, com contraste maior que as demais |
| **Continuidade** | O olho segue linhas e alinhamentos | Um eixo de alinhamento à esquerda por coluna; formulário em uma coluna; tabela com colunas numéricas alinhadas à direita (`tabular-nums`) |
| **Fechamento** | A mente completa formas incompletas | Indicador de etapas e barra de progresso não precisam de moldura total para serem lidos |
| **Hierarquia (ponto focal)** | O maior contraste é visto primeiro | Uma escala tipográfica nos tokens; um `<h1>` por página; o título da tarefa é o que mais pesa |

A pergunta de revisão: **apertando os olhos até o texto virar borrão, os grupos e a ação
principal continuam visíveis?** Se não, a organização está no texto, não no layout.

---

## 3. Acessibilidade: WCAG 2.2, nível AA

A [WCAG 2.2](https://www.w3.org/TR/WCAG22/) é Recomendação do W3C desde outubro de 2023;
a edição atual é de 12 de dezembro de 2024 (lida em 2026-11-27). Nível **AA** é o mínimo deste padrão em todo nível de segurança. A
seção de acessibilidade em [stack-nextjs-vercel.md](stack-nextjs-vercel.md) §5 já traz o
básico (rótulo, foco visível, contraste, `aria-label`, títulos, modal); somam-se a ela:

| Critério | O que exige | Como cumprir |
| --- | --- | --- |
| 1.4.3 Contraste mínimo | 4,5:1 em texto normal, 3:1 em texto grande | Pares de cor dos tokens conferidos uma vez, nos dois temas |
| 1.4.11 Contraste de não texto | 3:1 em bordas de campo, ícones e estado de foco | `border-gray-500` ou mais escuro em campo sobre branco (cerca de 4,8:1 no Tailwind 4.3.3; o `gray-400` dá cerca de 2,6:1 e reprova); anel de foco com contraste |
| 2.4.11 Foco não encoberto (mínimo) | O elemento focado não fica totalmente escondido | Cabeçalho `sticky` com `scroll-padding-top` no `html` |
| 2.5.8 Tamanho do alvo (mínimo) | Alvo de toque de pelo menos 24 por 24 px CSS, salvo exceções | `min-h-6 min-w-6` no mínimo; em ação principal no celular, `min-h-11` |
| 3.3.8 Autenticação acessível (mínimo) | Login sem teste cognitivo obrigatório | Permitir colar senha e gerenciador de senhas (`autoComplete="current-password"`); link mágico do Supabase Auth como alternativa |
| 1.4.1 Uso de cor | Cor nunca é o único sinal | Erro com ícone e texto, não só borda vermelha |
| 2.1.1 Teclado | Tudo funciona por teclado | Só elementos interativos nativos recebem ação: `<button>`, `<a href>`, `<input>`, `<select>`, `<textarea>`, `<summary>`. Nunca `div onClick` |

```tsx
{/* ❌ clicável só com mouse, invisível para leitor de tela */}
<div onClick={excluir} className="text-red-600">🗑</div>

{/* ✅ botão de verdade, com nome acessível e alvo de toque */}
<button type="button" onClick={excluir} aria-label="Excluir chamado"
  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-red-700 focus-visible:ring-2">
  <IconeLixeira aria-hidden="true" />
</button>
```

**Movimento**: animação respeita `motion-safe:`/`motion-reduce:` do Tailwind, que seguem o
`prefers-reduced-motion` do sistema.

A revisão automatizada desta seção é a skill `web-design-guidelines` da Vercel
([skills-do-ecossistema.md](skills-do-ecossistema.md)), que aponta `arquivo:linha`. Ela é
rede, não garantia: o QA testa com teclado e leitor de tela no roteiro (`CT-UI-nnn`, R11).

---

## 4. Os quatro estados e o formulário

Os quatro estados de toda tela (carregando, vazio, erro, sucesso) estão em
[stack-nextjs-vercel.md](stack-nextjs-vercel.md) §6, e aparecem na spec. Para formulário,
que é onde a maior parte dos apps pessoais vive:

- **Uma coluna**, na ordem em que a pessoa pensa a informação.
- **Rótulo acima do campo**, sempre visível; `placeholder` é exemplo, não rótulo.
- **Obrigatório marcado** no rótulo, ou opcional marcado, o que for minoria.
- **Erro no campo**, ao sair do campo ou ao enviar, nunca a cada tecla; a lista de erros no
  topo leva o foco ao primeiro.
- **`autoComplete` e `inputMode` corretos** (`email`, `tel`, `postal-code`, `numeric`).
- **O que foi digitado sobrevive ao erro**: a Server Action devolve os valores junto da
  validação.

---

## 5. Orçamento de desempenho

Os limites de "bom" dos Core Web Vitals valem para o percentil 75 das **visitas reais**,
separando celular e computador ([web.dev/articles/vitals](https://web.dev/articles/vitals),
lida em 2026-11-27):

| Métrica | Bom | O que mais derruba neste stack |
| --- | --- | --- |
| **LCP** (maior conteúdo visível) | até 2,5 s | Imagem principal sem tamanho, ou não marcada para carregar com prioridade conforme a API do `next/image` da versão do projeto; busca de dados em cascata (R20 §4) |
| **INP** (resposta à interação) | até 200 ms | Componente cliente grande demais; trabalho pesado no evento de clique |
| **CLS** (estabilidade do layout) | até 0,1 | Imagem e anúncio sem dimensão; fonte sem `next/font`; banner que entra depois |

O que dá para medir, e quando (ferramentas conferidas em `docs/tool-reference.md` do
repositório `ChromeDevTools/chrome-devtools-mcp`, commit `597b029`, lido em 2026-11-28):

| Momento | Quem | O que se mede | Com o quê |
| --- | --- | --- | --- |
| Fase 4, no código | Designer de UX | **Riscos** de LCP e CLS: imagem principal com tamanho e prioridade, fonte com `next/font`, nada que entra depois sem espaço reservado | Leitura do diff e da tela em `npm run dev` |
| Fase 5, no preview | QA | **LCP e CLS em laboratório**, modo celular | `performance_start_trace` do Chrome DevTools MCP |
| Depois do deploy | Release | **INP** e o **percentil 75** de LCP, INP e CLS | Speed Insights da Vercel; o `vercel-optimize` investiga as rotas que as métricas apontam |

- A medida de laboratório é um **indicador**: uma carga, uma máquina, uma rede. Ela pega a
  regressão grosseira antes do deploy; não é o percentil 75.
- **INP não se mede antes do deploy**: ele exige interação de gente de verdade, e o
  percentil 75 exige visitas. Não declare os dois "dentro do orçamento" no preview.
- `lighthouse_audit` do Chrome DevTools MCP cobre acessibilidade, SEO e boas práticas, e
  **exclui desempenho**: serve de evidência para a §3, não para esta seção.
- LCP ou CLS de laboratório fora do limite é defeito com caso de teste, não "melhoria
  futura". INP ou percentil 75 fora do limite, depois do deploy, vira spec (R3).

---

## 6. Checklist do designer de UX

- [ ] As telas da spec descrevem os quatro estados e a ação principal de cada uma
- [ ] As dez heurísticas percorridas como perguntas; o que falhou virou ajuste ou caso de teste
- [ ] Teste do olho apertado: grupos e ação principal visíveis sem ler o texto
- [ ] Espaço entre grupos maior que espaço dentro do grupo; uma variante de componente por papel
- [ ] WCAG 2.2 AA: contraste de texto e de não texto, foco visível e não encoberto, alvo de 24 px ou mais, teclado, cor nunca sozinha, login que aceita colar senha
- [ ] `web-design-guidelines` rodada sobre os arquivos de interface do diff
- [ ] Formulário em uma coluna, rótulo visível, erro no campo, valores preservados
- [ ] Riscos de LCP e CLS conferidos no código: imagem principal com tamanho e prioridade, fonte com `next/font`, nada que entra depois sem espaço reservado. A medição é do QA (§5)
- [ ] Texto revisado pela R17 (`bash scripts/scan/scan-linguagem.sh`)
