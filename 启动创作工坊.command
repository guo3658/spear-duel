#!/bin/zsh
set -eu
cd "${0:A:h}"
NODE_BIN="$(command -v node || true)"
if [[ -z "$NODE_BIN" ]]; then
  for candidate in /opt/homebrew/bin/node /usr/local/bin/node /Applications/ChatGPT.app/Contents/Resources/node; do
    if [[ -x "$candidate" ]]; then NODE_BIN="$candidate"; break; fi
  done
fi
if [[ -z "$NODE_BIN" ]]; then
  echo '需要 Node.js 20 或更新版本。安装后请重新打开本文件。'
  read -r '?按回车退出'
  exit 1
fi
if [[ -x "$HOME/.local/bin/codex-storage" ]]; then
  exec "$HOME/.local/bin/codex-storage" run "$NODE_BIN" dist/server.cjs --editor
fi
exec "$NODE_BIN" dist/server.cjs --editor
