#!/bin/bash
# 긴 HTML 렌더를 조각(기본 80장)으로 — 공유 PC 약속: 조각마다 여유 메모리 4 GB 이상일 때만 시작, 도는 동안 3 GB 밑으로 내려가면
# 끊고(그린 장은 남김) 다시 기다린다. 07:20~09:00·21:50~23:00(stockbot 재시작·미장 개장 앞뒤, D-23)에는 조각을 시작하지 않는다.
# 워커 1. 이미 있는 장은 건너뛴다(이어 그리기).
# 사용: bash tools/film/render_chunks.sh <page.html> <초> <fps> <WxH> <출력 폴더> [조각 크기=80]
#   → <출력 폴더>/frames/0000.png … (motion-video render.mjs 와 같은 이름)
set -u
PAGE="$1"; SECS="$2"; FPS="$3"; SIZE="$4"; OUT="$5"; CH="${6:-80}"
R="$HOME/.claude/skills/motion-video/scripts/render.mjs"
N=$(awk "BEGIN{printf \"%d\", $SECS * $FPS + 0.5}")
free_gb() { powershell -NoProfile -Command "[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)"; }
mkdir -p "$OUT/frames"
echo "$(date +%T) 전체 $N 장, 조각 $CH 장"
last=-1; same=0; killed=0
while :; do
  a=-1
  for ((i = 0; i < N; i++)); do [ -s "$(printf '%s/frames/%04d.png' "$OUT" $i)" ] || { a=$i; break; }; done
  [ $a -lt 0 ] && { echo "$(date +%T) 모든 장 완료"; exit 0; }
  if [ $a -eq $last ] && [ $killed -eq 0 ]; then same=$((same + 1)); elif [ $a -ne $last ]; then same=0; last=$a; fi
  killed=0
  [ $same -ge 3 ] && { echo "$(date +%T) 장 $a 에서 세 번 연달아 멈춤 — 그만둠(chunk.log 확인)"; tail -5 "$OUT/chunk.log"; exit 3; }
  b=$((a + CH - 1)); [ $b -ge $N ] && b=$((N - 1))
  # 시작 문: 시간대·여유 메모리
  while :; do
    hm=$(date +%H%M); f=$(free_gb)
    if { [ "$hm" -ge 0720 ] && [ "$hm" -lt 0900 ]; } || { [ "$hm" -ge 2150 ] && [ "$hm" -lt 2300 ]; }; then echo "$(date +%T) 조용한 시간대 — 기다림"; sleep 60; continue; fi
    awk "BEGIN{exit !($f >= 4.0)}" && break
    echo "$(date +%T) free $f GB < 4 — 기다림"; sleep 30
  done
  echo "$(date +%T) free $f GB — 조각 $a-$b"
  node "$R" "$PAGE" "$SECS" "$FPS" --size "$SIZE" --range "$a-$b" --workers 1 --timeout 180000 --out "$OUT" > "$OUT/chunk.log" 2>&1 &
  pid=$!; wpid=$(cat /proc/$pid/winpid 2>/dev/null || echo "")
  while kill -0 $pid 2>/dev/null; do
    sleep 5
    f=$(free_gb)
    if awk "BEGIN{exit !($f < 3.0)}"; then
      echo "$(date +%T) free $f GB < 3 — 조각을 끊음(그린 장은 남김)"
      [ -n "$wpid" ] && taskkill //F //T //PID "$wpid" > /dev/null 2>&1; kill $pid 2>/dev/null; killed=1
      sleep 5
    fi
  done
  tail -1 "$OUT/chunk.log"
done
