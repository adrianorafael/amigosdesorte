# Instruções para agentes

Leia antes de mudar qualquer coisa neste repositório.

## O projeto

Amigos de Sorte: amigo secreto de fim de ano. Next.js 16 (App Router), React 19,
TypeScript estrito, Tailwind 4, Supabase (Postgres com RLS, Auth, Storage privado), Vercel.
A spec aprovada é [`specs/0001-amigos-de-sorte.md`](specs/0001-amigos-de-sorte.md).
A documentação do Next.js que vale para esta versão está em `node_modules/next/dist/docs/`.

## Regras que não se negociam

1. **Tudo é grátis.** Nada de pagamento, plano, anúncio ou recurso que se libera pagando.
2. **Ninguém vê quem tirou quem**, nem a organizadora, nem o administrador. A leitura do par
   fica em `lib/dados/segredo.ts` e na política `atribuicoes_select_quem_tira`. Nenhuma
   tela, ação, log, aviso ou exportação entrega par alheio.
3. **Mensagem anônima não tem autor.** A resposta sai só de `lib/dados/mensagens-anonimas.ts`,
   com texto, data e `minha`. Nunca id, nome ou apelido do outro lado.
4. **Ninguém pesquisa grupos.** Nenhuma rota ou consulta recebe nome de grupo.
5. **SQL só parametrizado**, com o template do `postgres` (`sql\`... ${valor}\``). Nunca
   concatenação.
6. **Toda tabela nova tem RLS** e grants mínimos, e ganha caso em `tests/rls/`.
7. **O usuário vem da sessão** (`exigirSessao`, `exigirMembro`, `exigirOrganizador`,
   `exigirPapel`), nunca de formulário ou URL.
8. **Arquivo `'use server'` exporta só ações.** Função auxiliar exportada vira endpoint
   público: ela vai para `lib/` com `import 'server-only'`.
9. **Rotas em português, kebab-case**, todas em `lib/rotas.ts`. Navegação sem query string.
10. **Texto da interface em pt-BR, sem travessão**, no tom da spec (seção 2.9).
11. **Migração compatível com a versão anterior** do código (expandir, migrar, contrair).
    Nunca aplicada no build. Em produção, quem aplica é o dono, depois do backup.
12. **Nenhum segredo no repositório**, nenhuma atribuição de IA em commit ou arquivo.

## Antes de commitar

```bash
npm run typecheck && npm run lint && npm test
```

```bash
npm run test:rls
```

```bash
npm run test:e2e
```

Os hooks de `pre-commit` rodam os scanners de `scripts/scan/`. Mudança de comportamento
atualiza a documentação no mesmo commit (README, CHANGELOG, `docs/`, roteiro de QA).
