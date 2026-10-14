#!/bin/bash
# 제품 화면 영상(uifilm) 대체 영상 마감 — 프레임 → H.264 1080p + AV1. 대체 영상은 장면 코드를 못 받을 때만 나온다(실시간이 기본).
# 프레임 = tools/film/uifilm/<이름>.html 을 render_chunks.sh 로 그린 것(사이트 재생기를 그대로 묶은 쪽 → 실시간과 같은 화면).
# 사용: bash tools/film/uifilm/finish.sh <프레임 폴더> <미디어 이름(예: labor-film)>
# 색: PNG(sRGB) → BT.709 로 바꾸고 표시. 공유 PC: 스레드 4. 파일 하나 25 MiB 이하(npm run check).
set -euo pipefail
F="$1"; NAME="$2"; OUT=public/media
VF="scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
TAG=(-colorspace bt709 -color_primaries bt709 -color_trc bt709)
echo "프레임 $(ls "$F" | wc -l) 장"
ffmpeg -v error -y -framerate 30 -i "$F/%04d.png" -vf "$VF" "${TAG[@]}" -c:v libx264 -preset slow -crf "${CRF:-20}" -tune stillimage -profile:v high -threads 4 -g 60 -movflags +faststart -an "$OUT/$NAME.mp4"
ffmpeg -v error -y -framerate 30 -i "$F/%04d.png" -vf "$VF" "${TAG[@]}" -c:v libsvtav1 -preset 5 -crf 32 -g 120 -svtav1-params lp=4 -movflags +faststart -an "$OUT/$NAME.av1.mp4"
for f in "$NAME.mp4" "$NAME.av1.mp4"; do
  printf '%-28s %6s KB  %s\n' "$f" "$(( $(stat -c %s "$OUT/$f") / 1024 ))" "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames -of csv=p=0 "$OUT/$f")"
done
