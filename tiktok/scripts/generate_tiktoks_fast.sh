#!/usr/bin/env bash
set -euo pipefail

OUT="/opt/cursor/artifacts/tiktok"
TUB="/tmp/essenzia-tub.png"
SIDE="/tmp/essenzia-side.png"
FONT_BOLD="/usr/share/fonts/truetype/macos/Inter-Bold.ttf"
FONT_REG="/usr/share/fonts/truetype/macos/Inter-Medium.ttf"
mkdir -p "$OUT"

esc() {
  printf '%s' "$1" | sed "s/'/'\\\\''/g; s/:/\\\\:/g"
}

make_video() {
  local name="$1" duration="$2" product="$3" hook="$4" sub="$5"
  local out="$OUT/${name}.mp4"
  local hook_e sub_e
  hook_e=$(esc "$hook")
  sub_e=$(esc "$sub")

  ffmpeg -y -loop 1 -i "$product" \
    -f lavfi -i "color=c=0x050507:s=1080x1920:d=${duration}" \
    -filter_complex "
      [0:v]scale=820:-1:flags=lanczos,format=rgba[prod];
      [1:v][prod]overlay=(W-w)/2:(H-h)/2+100:format=auto,scale=1080:1920:flags=lanczos[vp];
      [vp]drawtext=fontfile=${FONT_BOLD}:text='ESSENZIA':fontcolor=0x3DF2FF:fontsize=40:x=60:y=70,
      drawtext=fontfile=${FONT_BOLD}:text='${hook_e}':fontcolor=0x3DF2FF:fontsize=62:x=(w-text_w)/2:y=240:line_spacing=10,
      drawtext=fontfile=${FONT_REG}:text='${sub_e}':fontcolor=0x9AA3B5:fontsize=36:x=(w-text_w)/2:y=760,
      drawtext=fontfile=${FONT_REG}:text='youressenzia.myshopify.com':fontcolor=0x050507:fontsize=32:x=(w-text_w)/2:y=h-125:box=1:boxcolor=0x3DF2FF:boxborderw=16" \
    -t "$duration" -r 30 -c:v libx264 -preset veryfast -crf 22 -pix_fmt yuv420p -movflags +faststart "$out"

  echo "Created $out ($(du -h "$out" | cut -f1))"
}

make_video "01-one-formula-zero-noise" 18 "$TUB" \
  "One tub. One flavor. Zero noise." \
  "Essenzia Amino Complex · Orange · 50 servings"

make_video "02-stopped-stacking" 18 "$TUB" \
  "I stopped stacking 3 amino powders." \
  "All 9 EAAs · one scoop · no proprietary blends"

make_video "03-whats-inside" 18 "$SIDE" \
  "What's actually in your EAA tub?" \
  "9 EAAs · 10g per serving · 0 proprietary blends"

make_video "04-orange-only" 15 "$TUB" \
  "Orange only." \
  "Decision fatigue is not a supplement category"

make_video "05-gym-bag-essential" 16 "$TUB" \
  "The only powder in my gym bag." \
  "EAAs > BCAAs when you want the full profile"

echo "Done — $(ls "$OUT"/*.mp4 | wc -l) videos in $OUT"
