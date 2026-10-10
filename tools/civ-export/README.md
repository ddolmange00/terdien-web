# civ-export — 문명 게임 복셀 모델 추출

게임(`orca/Autonomous-Civilization-`)의 모델은 파일이 아니라 코드(`civ-client/src/models.rs`·`building_design.rs`)가 만든다.
이 도구는 그 코드의 **사본**을 그대로 돌려 메시를 `public/scenes/civ/models.json` + `models.bin.gz`로 쓴다. 게임 저장소는 읽기만 한다.

준비(작업 폴더는 임시 폴더, 끝나면 삭제):
1. `vendor/civ-game` ← 게임의 `crates/civ-game` 복사(`target`·`src/bin`·`tests` 제외). `Cargo.toml`은 workspace 상속을 풀어 `name/version/edition=2024` + `serde = { version = "1", features = ["derive"] }`로 바꾼다.
2. `src/models.rs`·`src/building_design.rs`·`src/voxel.rs` ← 게임 `crates/civ-client/src/`에서 복사. `voxel.rs`는 `use bevy…` 줄과 `MeshBuf::append`·`append_rot`·`into_mesh`(bevy 의존)를 지운다.
3. 이 폴더의 `Cargo.toml`·`src/main.rs`를 넣고 `cargo build --release` → `civ-export.exe <출력폴더>`.
4. 출력의 `civ-models.json` → `models.json`, `civ-models.bin` → gzip -9 → `models.bin.gz`.

위치는 0.025 단위 i16, 법선 i8, 색 sRGB u8, 인덱스 u16/u32(4바이트 정렬). 형식은 `src/scenes/civilization.ts`의 `mkGeo`가 읽는다.
지구 고도 `earth.bin.gz` = 게임 `crates/civ-game/assets/earth_720x360_i16.bin`(NOAA ETOPO1, 퍼블릭 도메인) gzip.
