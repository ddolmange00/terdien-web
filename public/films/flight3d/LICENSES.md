# 비행 대표 장면(flight3d) 자산 출처·라이선스

확인 일자: 2026-10-13. 장면 코드 = `src/films/flight3d/`, 자산 만드는 도구 = `tools/flight3d/`.

## terrain-h.bin.gz · terrain-far.bin.gz · terrain.json — 고도
- 출처: Copernicus DEM GLO-30(타일 N37E128·N36E128, AWS Open Data `copernicus-dem-30m`) + 바깥 고리(사방 200 km)는 같은 자료의 COG 축소판. 56 × 44 km 구역을 27.5 m 격자로 다시 뽑고 0.5 m 단위로 양자화·차분 압축(가공물).
- 라이선스: "Licence for the use of the Copernicus WorldDEM-30"(ESA Mission-specific Annex, GLO-30 Public). 일반 공중 무료, 복제·배포·공중 전달·가공 허용(제4조), 상업 이용 제한 없음.
- **필수 표기(가공물, 제6조 b)** — 사이트 크레딧에 그대로:
  > produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
- **필수 문장(제6조 c)**:
  > The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- 제6조 d: Copernicus·ESA 가 이 사이트를 공식 보증하는 것처럼 보이게 하지 않는다.

## terrain-c.webp — 지형 색(위성)
- 출처: Sentinel-2 L2A `S2C_MSIL2A_20251028T021821_N0511_R003_T52SDG`, 밴드 B04·B03·B02(10 m) — AWS Open Data `sentinel-cogs` 에서 구역 창만 읽어 13.75 m 로 다시 뽑음, 구름·그늘 칸은 같은 덮개 종류의 중앙값 색으로 메움(가공물).
- 라이선스: Copernicus Sentinel 자료 이용 약관(Legal Notice on the use of Copernicus Sentinel Data and Service Information) — 무료·전 세계·상업 이용 허용, 출처 표기.
- **필수 표기**: "Contains modified Copernicus Sentinel data 2025"
- Sentinel-2 cloudless(EOX, 연도별 CC BY-NC-SA)는 쓰지 않았다.

## terrain-lc.bin.gz — 땅 덮개(나무·밭·마을·물 자리)
- 출처: ESA WorldCover 10 m 2021 v200(타일 N36E126). 13.75 m 격자 가장 가까운 칸, 8가지로 줄임(가공물).
- 라이선스: CC BY 4.0. **표기**: "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium" — 바꾼 점: 구역 자르기·다시 뽑기·분류 합치기.

## h225.glb — 헬기(Airbus H225 형태)
- 직접 제작: `tools/flight3d/h225_shape.py`(형상, 순수 numpy) + `build_h225.py`(도장·창·패널 선 질감, glTF 쓰기). 외부 3D 모델·텍스처 없음. Hunyuan3D 등 생성 모델 미사용.
- 치수·형태 참고: 3면도 "EC 225 Line Drawing"(Jetijones, Wikimedia Commons, **CC BY 3.0**) — 동체 단면·로터 위치를 재고, **창 배치는 3면도의 검은 창 면을 옆·앞·위로 동체에 투영해 질감으로 썼다(가공 사용)**. 표기: "Window layout from 'EC 225 Line Drawing' by Jetijones, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/), projected onto a self-made 3D model". 공개 사진은 비율 확인용으로만 보고 파일은 남기지 않았다.
- 도장: 흰색 + 회색 띠, 기관 표기·로고·등록 부호 없음(실제 운용 기관을 흉내 내지 않는다).

## base.glb — 기지 헬기장·능선 헬기장(가상 시설)
- 직접 제작: `tools/flight3d/build_base.py` — 콘크리트 에이프런(줄눈·표식은 ICAO 헬리포트 표식 배치를 따름), 격납고, 운항동, 투광등, 풍향기, 유조차, 울타리(철망 질감 직접 그림). 외부 자산 없음.
- 실제 시설이 아니다. 자리(강 동쪽 들)는 가상으로 고른 곳이다.

## route.json — 경로·시각표
- 직접 계산: `tools/flight3d/plan_route.py`. 지명(솔내골·큰골·북쪽 능선·서쪽 고개·바람재·큰봉·갈림골·물돌이·안골·너른들·동쪽 고개)은 모두 가상이고 실제 지명과 무관하다. 해·달 위치 = NOAA·Meeus 공식(2026-10-13 KST).
- 비행 기록·시각은 시연용 가짜 자료다(실제 비행 기록 아님). 구역은 실제 근무지·기지와 무관한 강원 산간(D-12).

## 글꼴
- B612(Airbus·Intactile, **SIL OFL 1.1**) — `public/fonts/b612/OFL.txt`. 앱과 같은 숫자 글꼴.
- Pretendard(SIL OFL 1.1) — 사이트 공용.
