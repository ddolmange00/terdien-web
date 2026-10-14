#!/bin/bash
# 공유 PC 규칙(plan/screens.md D-23)을 지키며 블렌더 헤드리스 렌더 한 번을 돌린다.
#  - 시작 전 여유 메모리 6 GB 미만이면 시작하지 않는다(종료 코드 2) — stockbot·crypto 세션 합의(2026-10-12)
#  - 21:50~23:00(미장 개장 앞뒤)에는 시작하지 않는다
#  - 이 렌더만 2초마다 재고, 2.5 GB를 넘거나 PC 여유가 3 GB 밑으로 내려가면 그 프로세스만 멈춘다(tools/film/memwatch.ps1)
#  - 기준 바꾸기: MIN_FREE_GB=… LIMIT_GB=… FLOOR_GB=… bash tools/film/render_guarded.sh …
#  - 끝나면 최고 사용량을 찍는다 → stockbot·crypto 세션에 시작·끝을 알리는 것은 사람(또는 세션)이 한다
# 사용: bash tools/film/render_guarded.sh tools/film/algae_lookdev.py -- --data <index> --dem data/film/copernicus_glo30_N36E127.tif --out <png> --cam rev --pct 100 --samples 128 --density 0.065 --exposure 0.5
set -u
SCRIPT="$1"; shift
[ "${1:-}" = "--" ] && shift
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BLENDER="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
MIN_FREE="${MIN_FREE_GB:-6.0}"; LIMIT="${LIMIT_GB:-2.5}"; FLOOR="${FLOOR_GB:-3.0}"
LOG="$(mktemp -t filmmem.XXXXXX)"
WINLOG="$(cygpath -w "$LOG" 2>/dev/null || echo "$LOG")"
free=$(powershell -NoProfile -Command "[math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1MB,1)")
echo "$(date +%T) free $free GB — $(basename "$SCRIPT")"
awk "BEGIN{exit !($free >= $MIN_FREE)}" || { echo "여유 $MIN_FREE GB 미만 — 시작 안 함"; rm -f "$LOG"; exit 2; }
hm=$(date +%H%M); [ "$hm" -ge 2150 ] && [ "$hm" -lt 2300 ] && { echo "21:50~23:00 — 시작 안 함"; rm -f "$LOG"; exit 2; }
powershell -NoProfile -ExecutionPolicy Bypass -File "$ROOT/tools/film/memwatch.ps1" -Log "$WINLOG" -Match "$(basename "$SCRIPT")" -LimitGB "$LIMIT" -FloorGB "$FLOOR" &
WATCH=$!
cd "$ROOT" && "$BLENDER" -b --factory-startup -P "$SCRIPT" -- "$@" 2>&1 | grep -v "DeprecationWarning\|use_nodes = True\|^Fra:"
kill "$WATCH" 2>/dev/null
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { \$_.CommandLine -like '*memwatch.ps1*' -and \$_.CommandLine -like '*$(basename "$LOG")*' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force }"
echo "$(date +%T) 끝, 최고 $(sort -n "$LOG" | tail -1) GB"
rm -f "$LOG"
