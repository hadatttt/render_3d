//! Nen khong mat du lieu cho bo dem than may: hieu voi pixel ben trai, goi bit theo nhom 16 byte.
use std::io::{Read, Write};

fn encode(row: &[u8], out: &mut Vec<u8>) {
    let mut z = [0u8; 16];
    for (g, chunk) in row.chunks(16).enumerate() {
        let mut max = 0u8;
        for (i, &v) in chunk.iter().enumerate() {
            let k = g * 16 + i;
            let d = v.wrapping_sub(if k >= 3 { row[k - 3] } else { 0 }) as i8;
            z[i] = ((d << 1) ^ (d >> 7)) as u8;
            max |= z[i];
        }
        z[chunk.len()..].fill(0);
        let bits = 8 - max.leading_zeros();
        out.push(bits as u8);
        let mut acc = 0u128;
        for (i, &v) in z.iter().enumerate() { acc |= (v as u128) << (i as u32 * bits); }
        out.extend_from_slice(&acc.to_le_bytes()[..bits as usize * 2]);
    }
}

fn decode(src: &[u8], pos: &mut usize, row: &mut [u8]) {
    let n = row.len();
    let mut k = 0;
    while k < n {
        let bits = src[*pos] as usize;
        let mut b = [0u8; 16];
        b[..bits * 2].copy_from_slice(&src[*pos + 1..*pos + 1 + bits * 2]);
        *pos += 1 + bits * 2;
        let mut acc = u128::from_le_bytes(b);
        let mask = (1u32 << bits) as u128 - 1;
        for _ in 0..16.min(n - k) {
            let z = (acc & mask) as u8;
            acc >>= bits;
            let d = (z >> 1) ^ (z & 1).wrapping_neg();
            row[k] = d.wrapping_add(if k >= 3 { row[k - 3] } else { 0 });
            k += 1;
        }
    }
}

/// Ghi vung khac nen. `tol` la do lech so voi nen duoc coi la nen.
pub fn write_frame(o: &mut impl Write, rgb: &[u8], bg: &[u8], w: usize, h: usize, tol: u8) -> usize {
    let differs = |x: usize, y: usize| { let i = (y * w + x) * 3; (0..3).any(|c| rgb[i + c].abs_diff(bg[i + c]) > tol) };
    let (mut x0, mut x1, mut y0, mut y1) = (w, 0, h, 0);
    for y in 0..h {
        if let Some(a) = (0..w).find(|&x| differs(x, y)) {
            let b = (0..w).rev().find(|&x| differs(x, y)).unwrap();
            x0 = x0.min(a); x1 = x1.max(b + 1); y0 = y0.min(y); y1 = y + 1;
        }
    }
    if x1 == 0 { x0 = 0; y0 = 0; y1 = 0; }
    let mut buf = Vec::with_capacity((x1 - x0) * (y1 - y0) + 1024);
    for y in y0..y1 { encode(&rgb[(y * w + x0) * 3..(y * w + x1) * 3], &mut buf); }
    for v in [x0, x1, y0, y1, buf.len()] { o.write_all(&(v as u32).to_le_bytes()).unwrap(); }
    o.write_all(&buf).unwrap();
    buf.len() + 20
}

pub fn read_frame(i: &mut impl Read, px: &mut [u8], w: usize, buf: &mut Vec<u8>) {
    let mut h = [0u8; 20];
    i.read_exact(&mut h).expect("bo dem than may bi thieu khung hinh");
    let v: Vec<usize> = h.chunks(4).map(|b| u32::from_le_bytes(b.try_into().unwrap()) as usize).collect();
    buf.resize(v[4], 0);
    i.read_exact(buf).unwrap();
    let mut pos = 0;
    for y in v[2]..v[3] { decode(buf, &mut pos, &mut px[(y * w + v[0]) * 3..(y * w + v[1]) * 3]); }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn round_trip() {
        let (w, h) = (53, 31);
        let bg = vec![9u8; w * h * 3];
        let mut p = bg.clone();
        let mut s = 7u32;
        for y in 4..29 { for x in 3..50 { for c in 0..3 { s = s.wrapping_mul(1103515245).wrapping_add(12345); p[(y * w + x) * 3 + c] = if y % 2 == 0 { (s >> 16) as u8 } else { x as u8 }; } } }
        for img in [&p, &bg] {
            let mut o = Vec::new();
            write_frame(&mut o, img, &bg, w, h, 0);
            let mut q = bg.clone();
            read_frame(&mut o.as_slice(), &mut q, w, &mut Vec::new());
            assert!(&q == img);
        }
    }
}
