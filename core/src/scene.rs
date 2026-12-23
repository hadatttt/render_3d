//! Ba canh mau. Phai khop voi bench/web/scene.mjs.
use jolteon_ir::{Camera, Vec3};

pub const FPS: f32 = 30.0;
/// Kich thuoc man hinh trong mo hinh (truc Z huong len, mat truoc huong -Y).
pub const SW: f32 = 0.666366;
pub const SH: f32 = 1.44;
pub const SR: f32 = 0.08747;
pub const Y0: f32 = -0.058674;
/// Dynamic Island: (nua rong, nua cao, tam z, mat phang y).
pub const ISLAND: (f32, f32, f32, f32) = (0.0971, 0.0283, 0.6742, -0.05998);

#[derive(Clone, Copy)]
pub struct Shot { pub id: &'static str, pub w: usize, pub h: usize, pub frames: usize }

pub fn shot(id: &str) -> Shot {
    match id {
        "gs1" => Shot { id: "gs1", w: 1080, h: 1920, frames: 150 },
        "gs2" => Shot { id: "gs2", w: 1080, h: 1080, frames: 180 },
        "gs2c" => Shot { id: "gs2c", w: 1080, h: 1080, frames: 180 },
        "gs3" => Shot { id: "gs3", w: 1920, h: 1080, frames: 240 },
        _ => panic!("canh khong hop le: {id}"),
    }
}

/// GS-2 do ca hai loai vo.
pub fn model(id: &str) -> &'static str { if id == "gs2c" { "phone_clay" } else { "phone_real" } }

fn smooth(x: f32) -> f32 { let x = x.clamp(0.0, 1.0); x * x * (3.0 - 2.0 * x) }

/// (goc ngang, goc dung, khoang cach, tam nhin x, tam nhin z)
fn orbit(id: &str, f: usize) -> (f32, f32, f32, f32, f32) {
    let t = f as f32 / FPS;
    match id {
        "gs1" => {
            let e = 1.0 - (1.0 - (t / 1.8).min(1.0)).powi(3);
            (-62.0 + 82.0 * e - 3.125 * (t - 1.8).max(0.0), 6.0, 4.1 - 0.85 * e, 0.0, 0.0)
        }
        "gs2" | "gs2c" => (t * 60.0, 4.0, 3.6, 0.0, 0.0),
        _ => {
            let z = smooth((t - 2.5) / 2.0);
            (-38.0 + 16.0 * smooth(t / 2.5) + 6.0 * z, 5.0 - 2.0 * z, 3.9 - 2.5 * z, 0.12 * z, 0.38 * z)
        }
    }
}

pub fn camera(base: &Camera, id: &str, f: usize) -> Camera {
    let (az, el, r, tx, tz) = orbit(id, f);
    let (az, el) = (az.to_radians(), el.to_radians());
    let mut c = base.clone();
    c.target = Vec3::new(tx, 0.0, tz);
    c.pos = c.target + Vec3::new(r * az.sin() * el.cos(), -r * az.cos() * el.cos(), r * el.sin());
    c.fov_y_deg = 32.0;
    c
}
