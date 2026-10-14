---
# 사실 출처: terdiengame.com 운영(공개 주소), 대표작 = BZZKILL 3D(/bzzkill3d/, v1.0 2026-10-12 — 2026-10-14 저장소 확인). 화면 = timingila 저장소 dist/kits/bzzkill3d-*(피 관련 글자 구간 제외, D-22)
slug: terdiengame
title: "TERDIEN GAME"
oneLiner: "설치 없이 바로 하는 웹 게임 사이트 — 대표작 BZZKILL 3D"
category: game
status: "운영 중"
featured: true
order: 5
year: 2026
role: "기획 · 개발 · 운영"
stack: [JavaScript, three.js, Cloudflare Workers]
facts:
  - ["주소", "terdiengame.com"]
  - ["대표작", "BZZKILL 3D · 모기 사냥 v1.0"]
  - ["기기", "PC·휴대폰 브라우저에서 바로"]
media: { t: video, src: /media/game3d-wide.mp4, poster: /media/game3d-wide.jpg, tall: { src: /media/game3d-tall.mp4, poster: /media/game3d-tall.jpg } }
real: true
label: "실제 플레이 · BZZKILL 3D"
lead: "terdiengame.com은 설치나 가입 없이 브라우저에서 바로 즐기는 게임 사이트입니다. 대표작 BZZKILL 3D는 새벽 3시, 집 안을 돌며 모기를 잡아 아침 6시까지 버티는 1인칭 게임으로, PC와 휴대폰에서 모두 실행됩니다."
over:
  - ["문제", "설치와 가입이 필요한 게임은 링크 하나로 공유하기 어렵습니다."]
  - ["접근", "빌드 도구 없이 three.js와 ES 모듈만으로 만들고, 실제 3D 스캔 모델과 직접 합성한 사운드로 공간을 채웠습니다. 휴대폰에서도 1인칭 조작이 편하도록 가상 스틱과 자이로 조준을 따로 연구해 넣었습니다."]
  - ["지금", "terdiengame.com에서 운영 중이며, BZZKILL 3D v1.0을 2026년 10월 12일에 출시했습니다."]
nums:
  - ["1,278 → 94", "최대 드로우콜", "인스턴싱 적용 · 모기 51마리에서 60 fps"]
  - ["0", "사운드 파일", "모든 소리를 Web Audio로 실시간 합성"]
  - ["34", "CC0 3D 스캔 모델", "Poly Haven · 방마다 나눠 불러오기"]
  - ["10", "사이트 지원 언어", "게임은 한국어 · 영어"]
caps:
  - { t: "하룻밤의 생존", d: "웨이브마다 게임 속 시계가 18분씩 흐르고, 10웨이브를 버티면 새벽 6시가 됩니다. 3·5·7·9·10웨이브에는 보스 네 종이 등장합니다." }
  - { t: "모기 AI", d: "모기가 방에 들어와 돌아다니고, 벽에 앉았다가 다가와 물고, 도망칩니다. 맞은 부위에 따라 나는 모습이 달라지며, 모기는 네 종입니다." }
  - { t: "탐색과 장비", d: "집 안팎을 뒤져 일곱 가지 아이템을 다섯 단계 희귀도로 얻고, 장비는 다음 밤으로 이어집니다." }
  - { t: "소리로 찾는 모기", d: "사운드 파일 없이 모든 소리를 합성하고, 모기마다 3D 위치(HRTF)를 적용해 소리만으로 방향을 찾을 수 있습니다." }
  - { t: "휴대폰 1인칭 조작", d: "어디서든 잡히는 이동 스틱, 손가락 움직임만큼 도는 시점, 선택해서 쓰는 자이로 조준을 지원합니다." }
  - { t: "가벼운 렌더링", d: "인스턴싱으로 드로우콜을 줄이고, 휴대폰용으로 소품 352개의 메시를 21개로 합쳤습니다." }
arch:
  flow: "게임 허브 → 게임(브라우저) → 통계 API"
  layers:
    - k: "사이트"
      items:
        - ["게임 허브", "terdiengame.com · 10개 언어 · Cloudflare Workers"]
    - k: "게임"
      items:
        - ["BZZKILL 3D", "three.js r170 · WebGL2 · ES 모듈 18개 · 빌드 단계 없음"]
        - ["에셋", "Blender → glTF 자동 내보내기 · CC0 스캔 모델 34개"]
    - k: "서버"
      items:
        - ["통계 API", "Workers + D1 · 플레이 통계"]
        - ["남용 방지", "서명 토큰(6시간) · IP별 요청 한도 · 요청 크기 제한"]
spec:
  - ["역할", "기획 · 개발 · 운영"]
  - ["기간", "2026년 10월 · v1.0 출시"]
  - ["기술", "three.js · Web Audio · Cloudflare Workers · D1 · Blender"]
  - ["기기", "PC·휴대폰 브라우저에서 바로"]
  - ["자산", "Poly Haven CC0 스캔 모델"]
feat:
  - { img: /media/game3d-shot1.jpg, t: "새벽 3시, 내 방", d: "불 꺼진 방에서 모기를 찾아 쏘는 1인칭 게임입니다. 보스 모기는 맞을 때마다 새끼 모기를 낳습니다.", label: "실제 플레이 화면" }
  - { img: /media/game3d-shot2.jpg, t: "방 밖으로", d: "무대는 방을 넘어 옥상과 편의점 앞 골목까지 넓어집니다.", label: "실제 플레이 화면" }
  - { img: /media/game3d-shot3.jpg, t: "가방과 무기", d: "무기 슬롯·상점·능력치를 관리하고, 처치할수록 무기 레벨이 오릅니다.", label: "실제 플레이 화면" }
  - { img: /media/game3d-shot4.jpg, t: "아침이 오면", d: "새벽 6시까지 버티면 그날 밤의 기록이 나오고, 다음 밤으로 넘어갑니다.", label: "실제 플레이 화면" }
link: { href: "https://terdiengame.com", label: "terdiengame.com" }
---
