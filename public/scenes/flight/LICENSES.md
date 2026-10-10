# 비행 장면 자산 출처·라이선스

확인 일자: 2026-10-10

## heli.glb — 헬기 3D 모델
- 출처: 직접 제작(Blender 5.2 스크립트로 모델링, 외부 모델·텍스처 미사용). 특정 실제 기종을 본뜨지 않은 범용 경헬기 형태.
- 라이선스: TERDIEN 소유. 표기 의무 없음.
- 기관 표기·도색·로고 없음(흰색·회색).

## terrain-height-512.u16 — 고도 (원본 terrain-height.png 1024² 16비트를 512² Uint16 raw 로 줄임)
- 출처: Copernicus DEM GLO-30 (타일 `Copernicus_DSM_COG_10_N46_00_E011_00_DEM`, AWS Open Data `copernicus-dem-30m`). 30km 정사각 구역을 잘라 1024×1024로 다시 샘플링하고 16비트로 양자화(가공물).
- 라이선스: "Licence for the use of the Copernicus WorldDEM-30" (ESA Mission-specific Annex, `CSCDA_ESA_Mission-specific_Annex_31_Oct_22_latest.pdf`, COP-DEM-GLO-30-F Full, Free & Open). 일반 공중에 무료, 복제·배포·공중 전달·가공 허용(제4조), 상업 이용 제한 조항 없음.
- **필수 표기(가공물, 제6조 b)** — 사이트 크레딧에 그대로 넣는다:
  > produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
- **필수 문장(제6조 c)** — 같은 크레딧/고지에:
  > The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- 제6조 d: Copernicus·ESA가 이 사이트를 공식 보증하는 것처럼 보이게 하지 않는다.
- 근거 원문: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM (User Obligations 절), https://s3.waw3-1.cloudferro.com/swift/v1/portal_uploads_prod/CSCDA_ESA_Mission-specific_Annex_31_Oct_22_latest.pdf (GLO-30 licence 제3~6조)

## terrain-color.webp — 지형 질감
- 출처: 직접 생성(고도·경사·노이즈로 색을 정하는 절차적 질감). 위성 영상 미사용 — Sentinel-2 cloudless 등은 연도별 라이선스가 달라(2016판 외 CC BY-NC-SA) 상업 포트폴리오에서 피했다.
- 고도 데이터에서 파생했으므로 위 Copernicus 표기에 포함된다.
- 방향성 음영은 굽지 않았다(장면에서 해 방향이 돌기 때문). 가벼운 오목부 어둡게(AO)만 있음.

## 지명·경로
- `meta.json`의 체크포인트 이름(이륙장 H, 솔내골, 바람재, 큰골 마을, 착륙장 H2)은 가상. 실제 지역 이름·좌표는 화면에 쓰지 않는다. 실제 구역(유럽 알프스 일부)은 한국과 무관해 실제 근무지·기지를 특정할 수 없다.
