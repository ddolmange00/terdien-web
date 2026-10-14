#!/bin/bash
# HTML 영상 렌더(motion-video render.mjs) — 공유 PC 규칙: 여유 메모리 4 GB 이상일 때만 시작(아니면 30초마다 확인, 최대 20분),
# 07:20~09:00(stockbot Shadow 재시작 창)에는 시작하지 않는다, 워커 1개(Chrome 300~500 MB).
# 사용: bash tools/film/render_html.sh <page.html> <초> <fps> [render.mjs 옵션...]
set -u
R="$HOME/.claude/skills/motion-video/scripts/render.mjs"
for i in $(seq 1 40); do
  hm=$(date +%H%M)
  free=$(powershell -NoProfile -Command "[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)")
  if [ "$hm" -ge 0720 ] && [ "$hm" -lt 0900 ]; then echo "$(date +%T) 07:20~09:00 조용한 창 — 기다림"; sleep 30; continue; fi
  if awk "BEGIN{exit !($free >= 4.0)}"; then echo "$(date +%T) free $free GB — 렌더 시작"; exec node "$R" "$@" --workers 1; fi
  echo "$(date +%T) free $free GB < 4 GB — 기다림"; sleep 30
done
echo "20분 기다려도 여유 메모리가 4 GB 미만 — 렌더 안 함"; exit 2
