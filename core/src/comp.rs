//! Buoc 2: chieu clip len vung man hinh phang, cong them phan chieu kinh da co trong than may.
use crate::scene::{ISLAND, SH, SR, SW, Y0};
use jolteon_ir::{Camera, Vec3};

pub struct Lut { lin: Vec<f32>, enc: Vec<u8> }
impl Lut {
    pub fn new() -> Self {
        let l = |v: f32| if v <= 0.04045 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) };
        let e = |v: f32| if v <= 0.0031308 { v * 12.92 } else { 1.055 * v.powf(1.0 / 2.4) - 0.055 };
        Lut { lin: (0..=1024).map(|i| l(i as f32 / 1024.0)).collect(), enc: (0..=16384).map(|i| (e(i as f32 / 16384.0) * 255.0 + 0.5) as u8).collect() }
    }
}

struct Level<'a> { w: usize, h: usize, d: &'a [u8] }

fn half(w: usize, h: usize, s: &[u8]) -> (usize, usize, Vec<u8>) {
    let (nw, nh) = (w / 2, h / 2);
    let mut d = vec![0u8; nw * nh * 3];
    for (y, row) in d.chunks_exact_mut(nw * 3).enumerate() {
        let a = &s[y * 2 * w * 3..][..nw * 6];
        let b = &s[(y * 2 + 1) * w * 3..][..nw * 6];
        for ((o, p), q) in row.chunks_exact_mut(3).zip(a.chunks_exact(6)).zip(b.chunks_exact(6)) {
            for c in 0..3 { o[c] = ((p[c] as u32 + p[c + 3] as u32 + q[c] as u32 + q[c + 3] as u32 + 2) >> 2) as u8; }
        }
    }
    (nw, nh, d)
}

#[inline(always)]
fn bilinear(m: &Level, u: f32, v: f32) -> [f32; 3] {
    let x = (u * m.w as f32 - 0.5).clamp(0.0, m.w as f32 - 1.001);
    let y = (v * m.h as f32 - 0.5).clamp(0.0, m.h as f32 - 1.001);
    let (i, j) = (x as usize, y as usize);
    let (a, b) = (x - i as f32, y - j as f32);
    let o = (j * m.w + i) * 3;
    let p = &m.d[o..o + 6];
    let q = &m.d[o + m.w * 3..o + m.w * 3 + 6];
    let (w0, w1, w2, w3) = ((1.0 - a) * (1.0 - b), a * (1.0 - b), (1.0 - a) * b, a * b);
    [0, 1, 2].map(|c| p[c] as f32 * w0 + p[c + 3] as f32 * w1 + q[c] as f32 * w2 + q[c + 3] as f32 * w3)
}

struct View { o: Vec3, f: Vec3, r: Vec3, u: Vec3, hw: f32, hh: f32, w: f32, h: f32 }
impl View {
    #[inline(always)]
    fn plane(&self, x: f32, y: f32) -> (f32, f32) {
        let a = (x / self.w * 2.0 - 1.0) * self.hw;
        let b = (1.0 - y / self.h * 2.0) * self.hh;
        let s = (Y0 - self.o.y) / (self.f.y + self.r.y * a + self.u.y * b);
        (self.o.x + (self.f.x + self.r.x * a + self.u.x * b) * s, self.o.z + (self.f.z + self.r.z * a + self.u.z * b) * s)
    }
    fn project(&self, x: f32, z: f32) -> Option<(f32, f32)> {
        let p = Vec3::new(x, Y0, z) - self.o;
        let d = p.dot(self.f);
        (d > 0.05).then(|| ((p.dot(self.r) / d / self.hw + 1.0) * 0.5 * self.w, (1.0 - p.dot(self.u) / d / self.hh) * 0.5 * self.h))
    }
}

/// So mau doc theo truc dai va muc mipmap (loc di huong toi da 8x).
#[inline(always)]
fn footprint(dx: (f32, f32), dy: (f32, f32), cw: f32, ch: f32) -> ((f32, f32), usize, f32) {
    let len = |d: (f32, f32)| ((d.0 / SW * cw).powi(2) + (d.1 / SH * ch).powi(2)).sqrt();
    let (a, b) = (len(dx), len(dy));
    let (major, hi, lo) = if a > b { (dx, a, b) } else { (dy, b, a) };
    let n = (hi / lo.max(1.0)).ceil().clamp(1.0, 8.0);
    (major, n as usize, (hi / n).max(lo).max(1.0).log2().min(3.0))
}

pub fn composite(px: &mut [u8], w: usize, h: usize, cam: &Camera, clip: &[u8], cw: usize, ch: usize, lut: &Lut) {
    let (r, u, f) = cam.basis();
    let hh = (cam.fov_y_deg * 0.5).to_radians().tan();
    let v = View { o: cam.pos, f, r, u, hw: hh * w as f32 / h as f32, hh, w: w as f32, h: h as f32 };
    if v.o.y >= Y0 - 1e-3 { return; }
    let (mut x0, mut x1, mut y0, mut y1) = (0.0f32, w as f32, 0.0f32, h as f32);
    let corners = [(-0.5, -0.5), (0.5, -0.5), (-0.5, 0.5), (0.5, 0.5)].map(|(a, b)| v.project(a * SW, b * SH));
    if corners.iter().all(|c| c.is_some()) {
        let c = corners.map(|c| c.unwrap());
        let fold = |g: fn(f32, f32) -> f32, k: usize| c.iter().map(|p| if k == 0 { p.0 } else { p.1 }).reduce(g).unwrap();
        x0 = x0.max(fold(f32::min, 0) - 1.0); x1 = x1.min(fold(f32::max, 0) + 2.0);
        y0 = y0.max(fold(f32::min, 1) - 1.0); y1 = y1.min(fold(f32::max, 1) + 2.0);
    }
    if x1 - x0 < 2.0 || y1 - y0 < 2.0 { return; }
    let (x0, x1, y0, y1) = (x0 as usize, x1 as usize, y0 as usize, y1 as usize);
    let deriv = |x: f32, y: f32| { let p = v.plane(x, y); let a = v.plane(x + 1.0, y); let b = v.plane(x, y + 1.0); (p, (a.0 - p.0, a.1 - p.1), (b.0 - p.0, b.1 - p.1)) };
    let mut lod = 0.0f32;
    for (x, y) in [(x0, y0), (x1, y0), (x0, y1), (x1, y1)] { let (_, a, b) = deriv(x as f32, y as f32); lod = lod.max(footprint(a, b, cw as f32, ch as f32).2); }
    let mut store: Vec<(usize, usize, Vec<u8>)> = Vec::new();
    for _ in 0..lod.ceil() as usize { let n = match store.last() { Some((a, b, d)) => half(*a, *b, d), None => half(cw, ch, clip) }; store.push(n); }
    let mut lv = vec![Level { w: cw, h: ch, d: clip }];
    lv.extend(store.iter().map(|(w, h, d)| Level { w: *w, h: *h, d }));
    let top = (lv.len() - 1) as f32;

    let rows = |y_start: usize, part: &mut [u8]| {
        for (j, line) in part.chunks_mut(w * 3).enumerate() {
            let y = (y_start + j) as f32 + 0.5;
            for x in x0..x1 {
                let ((a, b), dx, dy) = deriv(x as f32 + 0.5, y);
                let (qx, qz) = (a.abs() - SW / 2.0 + SR, b.abs() - SH / 2.0 + SR);
                let mut cov = 1.0;
                if qx.max(qz) > SR - 0.02 || (qx > 0.0 && qz > 0.0) {
                    let sd = (qx.max(0.0).powi(2) + qz.max(0.0).powi(2)).sqrt() + qx.max(qz).min(0.0) - SR;
                    let g = if qx > 0.0 && qz > 0.0 { let n = (qx * qx + qz * qz).sqrt(); (qx / n * a.signum(), qz / n * b.signum()) } else if qx > qz { (1.0, 0.0) } else { (0.0, 1.0) };
                    let foot = ((dx.0 * g.0 + dx.1 * g.1).powi(2) + (dy.0 * g.0 + dy.1 * g.1).powi(2)).sqrt();
                    cov = (0.5 - sd / foot).clamp(0.0, 1.0);
                    if cov <= 0.0 { continue; }
                }
                // Dynamic Island nam cao hon man hinh mot chut nen tinh tren mat phang rieng.
                let (iw, ih, iz, iy) = ISLAND;
                let t = (iy - v.o.y) / (Y0 - v.o.y);
                let (ia, ib) = (v.o.x + (a - v.o.x) * t, v.o.z + (b - v.o.z) * t - iz);
                if ib.abs() < ih * 1.5 && ia.abs() < iw * 1.2 {
                    let ex = (ia.abs() - iw + ih).max(0.0);
                    let d = (ex * ex + ib * ib).sqrt();
                    let g = (ex / d.max(1e-6) * ia.signum(), ib / d.max(1e-6));
                    let foot = ((dx.0 * g.0 + dx.1 * g.1).powi(2) + (dy.0 * g.0 + dy.1 * g.1).powi(2)).sqrt();
                    cov *= (0.5 + (d - ih) / foot).clamp(0.0, 1.0);
                    if cov <= 0.0 { continue; }
                }
                let (major, n, l) = footprint(dx, dy, cw as f32, ch as f32);
                let l = l.min(top);
                let (l0, lf) = (l as usize, l.fract());
                let mut s = [0f32; 3];
                for i in 0..n {
                    let t = (i as f32 + 0.5) / n as f32 - 0.5;
                    let (uu, vv) = ((a + major.0 * t) / SW + 0.5, 0.5 - (b + major.1 * t) / SH);
                    let c0 = bilinear(&lv[l0], uu, vv);
                    if lf > 0.01 { let c1 = bilinear(&lv[l0 + 1], uu, vv); for c in 0..3 { s[c] += c0[c] + (c1[c] - c0[c]) * lf; } } else { for c in 0..3 { s[c] += c0[c]; } }
                }
                let k = 1024.0 / 255.0;
                for c in 0..3 {
                    let e = lut.lin[(line[x * 3 + c] as f32 * k) as usize] + cov * lut.lin[(s[c] / n as f32 * k + 0.5) as usize];
                    line[x * 3 + c] = lut.enc[(e.min(1.0) * 16384.0) as usize];
                }
            }
        }
    };
    let area = &mut px[y0 * w * 3..y1 * w * 3];
    #[cfg(target_arch = "wasm32")]
    rows(y0, area);
    #[cfg(not(target_arch = "wasm32"))]
    {
        let n = std::thread::available_parallelism().map_or(1, |n| n.get());
        let size = (y1 - y0).div_ceil(n);
        std::thread::scope(|s| { for (k, part) in area.chunks_mut(size * w * 3).enumerate() { let rows = &rows; s.spawn(move || rows(y0 + k * size, part)); } });
    }
}
