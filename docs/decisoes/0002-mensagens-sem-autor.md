# 0002. Mensagens anônimas sem coluna de autor

**Status:** aceita · **Data:** 2026-12-16

## Contexto

Quem foi tirado não pode descobrir quem o tirou, nem por erro de tela, nem lendo a API.

## Decisão

`mensagens_anonimas` guarda só o sorteio, quem é o presenteado e o sentido
(`de_quem_tirou` ou `de_quem_recebe`). Quem escreveu se deduz no servidor pelo par, que só
quem tirou consegue ler. O texto fica cifrado com AES-256-GCM. A tela recebe só texto, data
e `minha`.

## Consequências

- Uma resposta da API nunca traz o autor, porque ele não está na linha.
- Trocar `CHAVE_CIFRA_MENSAGENS` torna as mensagens antigas ilegíveis.
- A denúncia copia só o texto.
