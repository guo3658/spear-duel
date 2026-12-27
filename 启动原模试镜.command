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
storage="$HOME/.local/bin/codex-storage"
if [[ -n "${1:-}" ]];then
  dir=$1
else
  root="$("$storage" root)"
  dir="$root/downloads/models/spear-duel/people-jelQkHUF"
fi
[[ -f "$dir/30017_w_Vivian_Free/30017_w_Vivian.fbx" ]] || { echo '请连接保存原模的移动硬盘，或指定素材目录。'; exit 1; }
if [[ -x "$storage" ]];then
 exec "$storage" run "$NODE_BIN" scripts/studio.mjs "$dir"
fi
exec "$NODE_BIN" scripts/studio.mjs "$dir"
