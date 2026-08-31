#!/usr/bin/env bash
# AI-assisted Essenzia TikTok ad: AI scenes + product + voiceover + motion
set -euo pipefail

OUT="/opt/cursor/artifacts/tiktok"
ASSETS="/opt/cursor/artifacts/assets"
TUB="/tmp/essenzia-tub.png"
VOICE="/tmp/essenzia-voice.mp3"
FONT_BOLD="/usr/share/fonts/truetype/macos/Inter-Bold.ttf"
FONT_REG="/usr/share/fonts/truetype/macos/Inter-Medium.ttf"
mkdir -p "$OUT"

# AI voiceover
/home/ubuntu/.local/bin/edge-tts \
  --voice en-US-GuyNeural \
  --rate +8% \
  --text "Stop stacking three different amino powders. Essenzia Amino Complex. All nine essential amino acids. One scoop. Orange flavor. Transparent label. Fifty servings. Shop Essenzia. Link in bio." \
  --write-media "$VOICE"

make_scene() {
  local idx="$1" bg="$2" duration="$3" hook="$4" sub="$5"
  local seg="/tmp/essenzia-seg-${idx}.mp4"
  local hook_e sub_e
  hook_e=$(printf '%s' "$hook" | sed "s/'/'\\\\''/g; s/:/\\\\:/g")
  sub_e=$(printf '%s' "$sub" | sed "s/'/'\\\\''/g; s/:/\\\\:/g")

  ffmpeg -y -loop 1 -i "$bg" -loop 1 -i "$TUB" \
    -filter_complex "
      [0:v]scale=1200:2134,crop=1080:1920,zoompan=z='min(zoom+0.0008,1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=$((${duration}*30)):s=1080x1920:fps=30,format=yuv420p[bg];
      [1:v]scale=820:-1:flags=lanczos,format=rgba[prod];
      [bg][prod]overlay=(W-w)/2:(H-h)/2+120:format=auto,
      drawbox=x=0:y=0:w=iw:h=ih:color=black@0.45:t=fill,
      drawtext=fontfile=${FONT_BOLD}:text='ESSENZIA':fontcolor=0x3DF2FF:fontsize=40:x=56:y=64,
      drawtext=fontfile=${FONT_BOLD}:text='${hook_e}':fontcolor=0x3DF2FF:fontsize=64:x=(w-text_w)/2:y=190:line_spacing=8,
      drawtext=fontfile=${FONT_REG}:text='${sub_e}':fontcolor=0x9AA3B5:fontsize=34:x=(w-text_w)/2:y=360" \
    -t "$duration" -r 30 -an -c:v libx264 -preset veryfast -crf 21 -pix_fmt yuv420p "$seg"
  echo "$seg"
}

S1=$(make_scene 1 "$ASSETS/essenzia-ai-scene-gym.png" 5 \
  "Stop stacking amino powders." "One tub · one formula · zero noise")
S2=$(make_scene 2 "$ASSETS/essenzia-ai-scene-orange.png" 6 \
  "All 9 EAAs. One scoop." "10g per serving · transparent label")
S3=$(make_scene 3 "$ASSETS/essenzia-ai-scene-gym.png" 5 \
  "Orange only. 50 servings." "Essenzia Amino Complex · €29.99")

LIST="/tmp/essenzia-concat.txt"
printf "file '%s'\nfile '%s'\nfile '%s'\n" "$S1" "$S2" "$S3" > "$LIST"

ffmpeg -y -f concat -safe 0 -i "$LIST" -c copy /tmp/essenzia-visual.mp4

ffmpeg -y -i /tmp/essenzia-visual.mp4 -i "$VOICE" \
  -filter_complex "[1:a]volume=1.15,apad=whole_dur=16[a]" \
  -map 0:v:0 -map "[a]" -c:v copy -c:a aac -b:a 192k -t 16 \
  -movflags +faststart "$OUT/ai-ad-essenzia-amino-complex.mp4"

# CTA overlay on final 3 seconds
ffmpeg -y -i "$OUT/ai-ad-essenzia-amino-complex.mp4" \
  -vf "drawtext=fontfile=${FONT_REG}:text='youressenzia.myshopify.com':fontcolor=0x050507:fontsize=30:x=(w-text_w)/2:y=h-120:enable='gte(t,13)':box=1:boxcolor=0x3DF2FF:boxborderw=14" \
  -c:a copy -c:v libx264 -preset veryfast -crf 21 -movflags +faststart \
  "$OUT/ai-ad-essenzia-amino-complex-final.mp4"

mv "$OUT/ai-ad-essenzia-amino-complex-final.mp4" "$OUT/ai-ad-essenzia-amino-complex.mp4"
rm -f "$S1" "$S2" "$S3" "$LIST" /tmp/essenzia-visual.mp4 "$VOICE"

ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$OUT/ai-ad-essenzia-amino-complex.mp4"
echo "Created $OUT/ai-ad-essenzia-amino-complex.mp4"
