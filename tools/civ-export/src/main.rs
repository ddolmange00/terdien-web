//! 문명 게임의 절차 복셀 모델을 그대로 메시로 뽑아 웹 장면용 바이너리로 쓴다(게임 코드 사본을 읽기 전용으로 사용).
#![allow(dead_code, unused_imports)]
mod voxel;
mod models;
use civ_game::architecture::Region;
use civ_game::defs::{BuildingKind as B, UnitKind};
use civ_game::terrain::{ResKind, TreeKind};
use models::*;
use std::io::Write;
use voxel::{MeshBuf, Rgb, Vox, VS};

fn lin2srgb(c: f32) -> u8 { let c = c.clamp(0.0, 1.0); let s = if c <= 0.0031308 { c * 12.92 } else { 1.055 * c.powf(1.0 / 2.4) - 0.055 }; (s * 255.0).round() as u8 }

struct Out { bin: Vec<u8>, json: Vec<String> }
impl Out {
    fn pad(&mut self) { while self.bin.len() % 4 != 0 { self.bin.push(0); } }
    fn mesh(&mut self, m: &MeshBuf) -> String {
        if m.idx.is_empty() { return "null".into(); }
        self.pad(); let off = self.bin.len(); let nv = m.pos.len();
        let (mut mn, mut mx) = ([f32::MAX; 3], [f32::MIN; 3]);
        // 위치: 0.025 단위 정수(복셀 격자 0.2·0.15 의 중심 정렬 좌표가 전부 이 배수)
        for p in &m.pos { for k in 0..3 { let q = (p[k] / 0.025).round(); assert!((q * 0.025 - p[k]).abs() < 1e-4, "격자 밖 좌표 {}", p[k]); self.bin.extend_from_slice(&(q as i16).to_le_bytes()); mn[k] = mn[k].min(p[k]); mx[k] = mx[k].max(p[k]); } }
        self.pad();
        for n in &m.nrm { for k in 0..3 { self.bin.push((n[k] * 127.0).round() as i8 as u8); } }
        self.pad();
        for c in &m.col { self.bin.extend_from_slice(&[lin2srgb(c[0]), lin2srgb(c[1]), lin2srgb(c[2])]); }
        self.pad();
        let wide = nv > 65535;
        for &i in &m.idx { if wide { self.bin.extend_from_slice(&i.to_le_bytes()); } else { self.bin.extend_from_slice(&(i as u16).to_le_bytes()); } }
        format!("{{\"off\":{off},\"nv\":{nv},\"ni\":{},\"wide\":{wide},\"min\":[{:.3},{:.3},{:.3}],\"max\":[{:.3},{:.3},{:.3}]}}", m.idx.len(), mn[0], mn[1], mn[2], mx[0], mx[1], mx[2])
    }
    fn add(&mut self, name: &str, v: &Vox, team: Rgb, scale: f32) {
        let (a, b) = mesh_vox(v, team, 7, scale);
        let sa = self.mesh(&a); let sb = self.mesh(&b);
        self.json.push(format!("\"{name}\":{{\"solid\":{sa},\"glow\":{sb}}}"));
    }
}

fn main() {
    let out_dir = std::env::args().nth(1).expect("출력 폴더");
    let mut o = Out { bin: Vec::new(), json: Vec::new() };
    let amber = Rgb::hex(0xD08A3C); let blue = Rgb::hex(0x4F7FD0);
    // 주민(부위별) — 보기 3종 + 두 나라 병사
    for (tag, kind, var, team) in [("v0", UnitKind::Villager, 0u32, amber), ("v1", UnitKind::Villager, 101, amber), ("v2", UnitKind::Villager, 207, amber), ("v3", UnitKind::Villager, 4, blue),
                                    ("wa", UnitKind::Warrior, 1, amber), ("wb", UnitKind::Warrior, 2, blue), ("sa", UnitKind::Swordsman, 3, amber), ("sb", UnitKind::Swordsman, 4, blue)] {
        let look = humanoid_look(kind, var);
        for (pn, p) in [("head", Part::Head), ("body", Part::Body), ("arm", Part::ArmL), ("leg", Part::LegL)] {
            o.add(&format!("{tag}_{pn}"), &humanoid_part(p, look), team, US);
        }
    }
    for (n, t, tier) in [("axe", Tool::Axe, 0u8), ("axe1", Tool::Axe, 1), ("hammer", Tool::Hammer, 1), ("pick", Tool::Pick, 1), ("sword", Tool::Sword, 2), ("club", Tool::Club, 0), ("bag", Tool::Bag, 0)] { o.add(&format!("tool_{n}"), &tool_vox(t, tier), amber, US); }
    o.add("shield", &shield_vox(), amber, US);
    for (n, k) in [("oak", TreeKind::Oak), ("pine", TreeKind::Pine), ("birch", TreeKind::Birch)] {
        for var in 0..2u32 { o.add(&format!("tree_{n}{var}"), &tree(k, var, 1), amber, VS); }
        o.add(&format!("stump_{n}"), &stump(k, 0), amber, VS);
    }
    o.add("rock0", &rock(ResKind::Rock, 0), amber, VS); o.add("rock1", &rock(ResKind::Rock, 1), amber, VS);
    o.add("berry", &berry_bush(0), amber, VS);
    for st in 0..4u8 { o.add(&format!("crops{st}"), &crops(st, false, 9), amber, VS); }
    for (i, fr) in [0.25f32, 0.55, 0.85].iter().enumerate() { o.add(&format!("scaffold{i}"), &scaffold(10, 9, *fr), amber, VS); }
    for (style, level) in [(0u8, 1u8), (0, 3), (1, 1), (1, 2), (2, 2), (2, 3), (3, 2), (4, 3), (5, 3)] {
        o.add(&format!("house_s{style}_l{level}"), &styled_building(B::House, level, style, Region::Temperate, 0), amber, VS);
    }
    for (style, level) in [(0u8, 1u8), (1, 2), (2, 2)] { o.add(&format!("houseB_s{style}_l{level}"), &styled_building(B::House, level, style, Region::Temperate, 0), blue, VS); }
    let era = |k: B| civ_game::era_buildings::entry(k).map(|e| e.era as u8).unwrap_or(0);
    let list: &[(&str, B, u8)] = &[
        ("townhall1", B::TownHall, 1), ("townhall2", B::TownHall, 2), ("townhall3", B::TownHall, 3),
        ("campfire", B::Campfire, 1), ("storehouse", B::Storehouse, 1), ("farm", B::Farm, 1), ("well", B::Well, 1), ("granary", B::Granary, 1),
        ("lumbercamp", B::LumberCamp, 1), ("blacksmith", B::Blacksmith, 1), ("kiln", B::Kiln, 1), ("library", B::Library, 1), ("temple", B::Temple, 1),
        ("market", B::Market, 1), ("watchtower", B::WatchTower, 1), ("windmill", B::Windmill, 1), ("castle", B::Castle, 1), ("university", B::University, 1),
        ("factory", B::Factory, 1), ("highrise", B::Highrise, 1), ("launchpad", B::LaunchPad, 1), ("shipyard", B::SpaceShipyard, 1), ("oceanboat", B::OceanBoat, 1),
    ];
    for (n, k, lv) in list { o.add(n, &styled_building(*k, *lv, 0, Region::Temperate, era(*k)), amber, VS); }
    for (n, k, lv) in [("townhallB2", B::TownHall, 2u8), ("watchtowerB", B::WatchTower, 1)] { o.add(n, &styled_building(k, lv, 0, Region::Temperate, era(k)), blue, VS); }
    std::fs::create_dir_all(&out_dir).unwrap();
    std::fs::write(format!("{out_dir}/civ-models.bin"), &o.bin).unwrap();
    let mut f = std::fs::File::create(format!("{out_dir}/civ-models.json")).unwrap();
    write!(f, "{{\"vs\":{VS},\"us\":{US},\"models\":{{{}}}}}", o.json.join(",")).unwrap();
    eprintln!("모델 {}개, {} 바이트", o.json.len(), o.bin.len());
}
