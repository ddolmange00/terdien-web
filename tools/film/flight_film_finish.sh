#!/bin/bash
# 비행 대표 장면(입체·실시간) 대체 영상 마감 — 프레임 → H.264 1080p + AV1, 사이트 미디어 갱신·빌드
# 대체 영상 = WebGL2 가 없거나 동작 줄이기일 때만 나온다. 프레임 = tools/film/flight3d/live.html(사이트 실시간 재생기를 그대로 묶은 쪽)을 렌더한 것.
# 사용: bash tools/film/flight_film_finish.sh <프레임 폴더>   (포스터·세로 썸네일은 thumb-wide.html·thumb-tall.html 로 따로 굽는다)
# 색: PNG(sRGB) → BT.709 로 바꾸고 표시. 공유 PC: 스레드 4. 파일 하나 25 MiB 이하(npm run check).
set -euo pipefail
F="$1"
OUT=public/media
VF="scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
TAG=(-colorspace bt709 -color_primaries bt709 -color_trc bt709)
n=$(ls "$F" | wc -l); echo "프레임 $n 장"
ffmpeg -v error -y -framerate 30 -i "$F/%04d.png" -vf "$VF" "${TAG[@]}" -c:v libx264 -preset slow -crf "${CRF:-22}" -profile:v high -threads 4 -g 60 -movflags +faststart -an "$OUT/flight-film.mp4"
ffmpeg -v error -y -framerate 30 -i "$F/%04d.png" -vf "$VF" "${TAG[@]}" -c:v libsvtav1 -preset 5 -crf 32 -g 120 -svtav1-params lp=4 -movflags +faststart -an "$OUT/flight-film.av1.mp4"
for f in flight-film.mp4 flight-film.av1.mp4 flight-film.jpg flight-film-tall.jpg; do
  printf '%-24s %6s KB  %s\n' "$f" "$(( $(stat -c %s "$OUT/$f") / 1024 ))" "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,nb_frames -of csv=p=0 "$OUT/$f")"
done
npm run media
npm run build
