#!/bin/bash
# 트레이딩 대표 영상 마감 — 블렌더 프레임(PNG, 24fps) → 빛 번짐·비네팅·고운 입자(썸네일과 같은 질감) → 끝에서 실제 데스크 고해상도 캡처로 교차 → H.264
# 색 섞기는 RGB 에서(YUV 에서 screen 하면 보라로 뜬다 — 2026-10-12 실측).
# 사용: bash tools/film/trading_finish.sh <프레임 폴더> <출력 mp4> [실제 화면 png]
set -eu
IN="$1"; OUT="$2"; REAL="${3:-data/film/trading/coin-still2.png}"
TMP="$(mktemp -d -t trfin.XXXXXX)"
# 1) 질감: 밝은 곳만 뽑아 넓게 흐려 screen(빛 번짐) · 가장자리 어둡게 · 고운 입자
ffmpeg -hide_banner -loglevel error -y -framerate 24 -i "$IN/%04d.png" -filter_complex \
  "[0:v]format=gbrp,split[a][b];[b]curves=all='0/0 0.62/0 1/1',gblur=sigma=22[g];[a][g]blend=all_mode=screen:all_opacity=0.5,vignette=angle=PI/5:mode=forward,noise=alls=3:allf=t,format=yuv420p" \
  -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p "$TMP/graded.mp4"
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/graded.mp4")
# 2) 끝: 마지막 0.9초 동안 렌더 속 유리판 → 실제 화면 캡처(같은 구도, 화면을 채움)로 교차하고 0.8초 머문다
ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 24 -t 1.7 -i "$REAL" -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,format=yuv420p" -c:v libx264 -crf 16 -pix_fmt yuv420p "$TMP/real.mp4"
OFF=$(awk "BEGIN{print $DUR - 0.9}")
ffmpeg -hide_banner -loglevel error -y -i "$TMP/graded.mp4" -i "$TMP/real.mp4" -filter_complex "[0][1]xfade=transition=fade:duration=0.9:offset=$OFF,format=yuv420p" \
  -c:v libx264 -preset slow -crf 20 -profile:v high -pix_fmt yuv420p -movflags +faststart -an "$OUT"
rm -rf "$TMP"
echo "WROTE $OUT $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT")s $(du -k "$OUT" | cut -f1)KB"
