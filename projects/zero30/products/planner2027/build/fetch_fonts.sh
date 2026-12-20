#!/usr/bin/env bash
# Pretendard TTF (SIL Open Font License 1.1) -> ./fonts  (font files are not committed)
set -e
cd "$(dirname "$0")"
mkdir -p fonts
if [ ! -f fonts/Pretendard-Bold.ttf ]; then
  tmp=$(mktemp -d)
  curl -sfL -o "$tmp/p.zip" https://github.com/orioncactus/pretendard/releases/download/v1.3.9/Pretendard-1.3.9.zip
  for w in Regular Medium SemiBold Bold; do
    unzip -q -o -j "$tmp/p.zip" "public/static/alternative/Pretendard-$w.ttf" -d fonts
  done
  rm -rf "$tmp"
fi
[ -f fonts/OFL.txt ] || curl -sfL -o fonts/OFL.txt https://raw.githubusercontent.com/orioncactus/pretendard/main/LICENSE
ls fonts
