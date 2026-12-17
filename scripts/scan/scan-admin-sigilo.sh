#!/usr/bin/env bash
# scan-admin-sigilo.sh: a administração nunca lê o sorteio, desejos nem mensagens anônimas.
#
# Spec 0003, seção 6.2 e CT-205. Falha se algum arquivo de lib/admin/, lib/dados/admin/ ou
# actions/admin-*.ts citar a tabela de pares, a de desejos ou a de mensagens anônimas, ou
# importar lib/dados/segredo.ts ou lib/dados/mensagens-anonimas.ts.
#
# USO
#   bash scripts/scan/scan-admin-sigilo.sh [raiz]
# SAÍDA
#   0  nada encontrado
#   1  há arquivo da administração tocando no sigilo
set -euo pipefail
raiz="${1:-.}"
cd "$raiz"
alvos=()
for d in lib/admin lib/dados/admin; do [ -d "$d" ] && alvos+=("$d"); done
for f in actions/admin-*.ts; do [ -f "$f" ] && alvos+=("$f"); done
[ ${#alvos[@]} -eq 0 ] && exit 0
padrao="public\.atribuicoes|from public\.desejos|public\.desejos|public\.mensagens_anonimas|lib/dados/segredo|lib/dados/mensagens-anonimas|\batribuicoes\b"
if grep -rnE "$padrao" "${alvos[@]}"; then
  echo "scan-admin-sigilo: a administração não pode ler pares, desejos nem mensagens anônimas (spec 0003, 6.2)." >&2
  exit 1
fi
exit 0
