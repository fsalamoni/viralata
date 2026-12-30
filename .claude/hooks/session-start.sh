#!/bin/bash
# Instala dependências (raiz + functions) nas sessões em nuvem do Claude Code.
# Só reinstala quando package.json/package-lock.json (ou este script) mudam.
set -euo pipefail

[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}"

install_if_changed() { # $1 = diretório do pacote
  local hashes="$1/node_modules/.session-start.sha256"
  sha256sum --check --status "$hashes" 2>/dev/null && return 0
  rm -f "$hashes"
  # npm ci (e não install) para nunca alterar o package-lock.json
  npm --prefix "$1" ci --no-audit --no-fund
  sha256sum .claude/hooks/session-start.sh "$1/package.json" "$1/package-lock.json" > "$hashes"
}

install_if_changed .
install_if_changed functions
