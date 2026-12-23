//! mockup body <canh> <thu_muc_assets> <bo_dem> <so_khung> <phan> <so_phan>
//! mockup comp <canh> <thu_muc_assets> <bo_dem> <so_khung> <rong_clip> <cao_clip> <so_phan>   (rgb24 vao/ra)
//! mockup pack <canh> <thu_muc_assets> <bo_dem> <so_khung>                                   (rgba lat doc vao)
mod comp;
mod pack;
mod scene;
use jolteon_cpu::{env::BakedEnv, postfx::resolve_to_rgba8, realtime::*};
use jolteon_ir::{Camera, EnvPreset, ToneMapper};
use std::{fs::File, io::{BufReader, BufWriter, Read, Write}};

fn load_bg(dir: &str, id: &str) -> Vec<u8> {
    let (_, _, d) = jolteon_cpu::loaders::decode_image_rgba(&std::fs::read(format!("{dir}/bg_{id}.png")).unwrap()).unwrap();
    d.chunks_exact(4).flat_map(|c| [c[0], c[1], c[2]]).collect()
}
fn part(path: &str, i: usize) -> String { format!("{path}.{i}") }

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let sh = scene::shot(&a[2]);
    let (w, h, dir) = (sh.w, sh.h, a[3].as_str());
    let frames = a[5].parse::<usize>().unwrap().min(sh.frames);
    let bg = load_bg(dir, sh.id);
    let base = Camera::default();
    match a[1].as_str() {
        "body" => {
            let (k, m): (usize, usize) = (a[6].parse().unwrap(), a[7].parse().unwrap());
            let mut s = jolteon_dsl::Session::new();
            s.load_bytes("phone", "glb", &std::fs::read(format!("{dir}/{}.glb", scene::model(sh.id))).unwrap()).unwrap();
            s.scene.env.preset = EnvPreset::Hdri(jolteon_cpu::env::load_env_image("env.hdr", &std::fs::read(format!("{dir}/env_z.hdr")).unwrap()).unwrap());
            let mut cfg = s.config;
            cfg.width = w as u32; cfg.height = h as u32; cfg.transparent_bg = true; cfg.auto_exposure = false; cfg.exposure_ev = 0.0;
            cfg.ssilvb_enabled = false; // Three.js khong co bong khuat, tat de hai ben tinh nhu nhau
            cfg.tonemap = ToneMapper::from_str_opt("standard").unwrap();
            let bvh = jolteon_bvh::SceneBvh::build(&s.scene, false, 0);
            let env = BakedEnv::build(&s.scene.env);
            let mut o = BufWriter::with_capacity(1 << 20, File::create(part(&a[4], k)).unwrap());
            let mut rgb = vec![0u8; w * h * 3];
            for f in (k..frames).step_by(m) {
                s.scene.camera = scene::camera(&base, sh.id, f);
                let buf = render_realtime_frame(&s.scene, &bvh, &env, &cfg, &mut TemporalHistory::new(), false);
                let mut px = resolve_to_rgba8(&buf, cfg.tonemap, 0.0, false, true);
                drop(buf);
                for (p, b) in px.chunks_exact_mut(4).zip(bg.chunks_exact(3)) {
                    let al = p[3] as u32;
                    for c in 0..3 { p[c] = ((p[c] as u32 * al + b[c] as u32 * (255 - al) + 127) / 255) as u8; }
                    p[3] = 255;
                }
                apply_fxaa_rgba8(&mut px, w as u32, h as u32);
                for (q, p) in rgb.chunks_exact_mut(3).zip(px.chunks_exact(4)) { q.copy_from_slice(&p[..3]); }
                pack::write_frame(&mut o, &rgb, &bg, w, h, 0);
            }
            o.flush().unwrap();
        }
        "pack" => {
            let mut o = BufWriter::with_capacity(1 << 20, File::create(part(&a[4], 0)).unwrap());
            let mut i = std::io::stdin().lock();
            let (mut raw, mut rgb) = (vec![0u8; w * h * 4], vec![0u8; w * h * 3]);
            for _ in 0..frames {
                i.read_exact(&mut raw).expect("thieu khung hinh tu Three.js");
                for (q, p) in rgb.chunks_exact_mut(w * 3).zip(raw.chunks_exact(w * 4).rev()) { for (q, p) in q.chunks_exact_mut(3).zip(p.chunks_exact(4)) { q.copy_from_slice(&p[..3]); } }
                pack::write_frame(&mut o, &rgb, &bg, w, h, 2);
            }
            o.flush().unwrap();
        }
        "comp" => {
            let (cw, ch, m): (usize, usize, usize) = (a[6].parse().unwrap(), a[7].parse().unwrap(), a[8].parse().unwrap());
            let lut = comp::Lut::new();
            let mut parts: Vec<_> = (0..m).map(|i| BufReader::with_capacity(1 << 20, File::open(part(&a[4], i)).unwrap())).collect();
            let (mut i, mut o) = (std::io::stdin().lock(), std::io::stdout().lock());
            let (mut clip, mut next, mut px, mut buf) = (vec![0u8; cw * ch * 3], vec![0u8; cw * ch * 3], bg.clone(), Vec::new());
            for f in 0..frames {
                if i.read_exact(&mut next).is_ok() { std::mem::swap(&mut clip, &mut next); }
                px.copy_from_slice(&bg);
                pack::read_frame(&mut parts[f % m], &mut px, w, &mut buf);
                comp::composite(&mut px, w, h, &scene::camera(&base, sh.id, f), &clip, cw, ch, &lut);
                o.write_all(&px).unwrap();
            }
        }
        c => panic!("lenh khong hop le: {c}"),
    }
}
