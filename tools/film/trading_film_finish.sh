#!/bin/bash
# 트레이딩 대표 영상(입체판) 마감 — 프레임 → H.264 1080p + AV1(프레임에서 바로, 재인코딩 손실 없이), 썸네일 → 포스터 JPEG, AVIF 짝, 사이트 빌드
# 사용: bash tools/film/trading_film_finish.sh <프레임 폴더> <썸네일 16:9 PNG> <썸네일 4:5 PNG>
# 색: PNG(sRGB) → BT.709 로 바꾸고 표시(태그 없는 영상은 브라우저가 색을 어긋나게 읽을 수 있다). 공유 PC: 스레드 4.
set -euo pipefail
F="$1"; WIDE="$2"; TALL="$3"
OUT=public/media
VF="scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
TAG=(-colorspace bt709 -color_primaries bt709 -color_trc bt709)
n=$(ls "$F" | wc -l); echo "프레임 $n 장"
ffmpeg -v error -y -framerate 30 -i "$F/%04d.png" -vf "$VF" "${TAG[@]}" -c:v libx264 -preset slow -crf 20 -profile:v high -threads 4 -g 60 -movflags +faststart -an "$OUT/trading-film.mp4"
ffmpeg -v error -y -framerate 30 -i "$F/%04d.png" -vf "$VF" "${TAG[@]}" -c:v libsvtav1 -preset 5 -crf 30 -g 120 -svtav1-params lp=4 -movflags +faststart -an "$OUT/trading-film.av1.mp4"
ffmpeg -v error -y -i "$WIDE" -q:v 2 "$OUT/trading-film.jpg"
ffmpeg -v error -y -i "$TALL" -q:v 2 "$OUT/trading-film-tall.jpg"
for f in trading-film.mp4 trading-film.av1.mp4 trading-film.jpg trading-film-tall.jpg; do
  printf '%-24s %6s KB  %s\n' "$f" "$(( $(stat -c %s "$OUT/$f") / 1024 ))" "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames -of csv=p=0 "$OUT/$f")"
done
npm run media
npm run build
