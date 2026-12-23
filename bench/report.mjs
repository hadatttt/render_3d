// node report.mjs <thư mục kết quả...>  → bảng Markdown (trung vị, khoảng dao động, tỷ lệ theo từng cặp)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.jsonl') ? [p] : []; });
const all = process.argv.slice(2).flatMap(files), load = (re) => all.filter((f) => re.test(f)).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const rows = load(/runs-/), env = load(/env\.jsonl/), good = rows.filter((r) => r.ok);
const med = (a) => { a = [...a].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const span = (a, u = '') => (a.length ? `${med(a).toFixed(1)}${u} (${Math.min(...a).toFixed(1)}–${Math.max(...a).toFixed(1)})` : '–');
const name = { three: 'Three.js + SwiftShader', threecache: 'Three.js có lưu thân máy', native: 'Rust native ARM64', wasm: 'Rust WASM SIMD', remotion: 'Three.js qua Remotion' }, m = { first: 'video đầu', swap: 'thay clip' };
console.log(`Máy: ${[...new Set(env.map((e) => `${e.arch}, ${e.cpu}, ${e.machine_cpus} nhân, giới hạn: ${e.prefix || 'không'}`))].join('; ')}\n`);
for (const s of [...new Set(good.map((r) => r.scene))].sort()) {
  console.log(`### ${s.toUpperCase()}\n\n| Cách làm | Lượt | Thời gian đến MP4 (s) | Nhanh hơn Three.js | CPU (s) | RAM đỉnh (MB) | Đĩa tạm (MB) | Các bước |\n|---|---|---|---|---|---|---|---|`);
  const base = new Map(good.filter((r) => r.scene === s && r.variant === 'three').map((r) => [r.pair, r]));
  for (const v of Object.keys(name)) for (const k of ['first', 'swap']) {
    const g = good.filter((r) => r.scene === s && r.variant === v && r.mode === k); if (!g.length) continue;
    const ratio = g.filter((r) => base.has(r.pair)).map((r) => base.get(r.pair).wall_s / r.wall_s), ph = Object.keys(g[0].phases).map((p) => `${p} ${med(g.map((r) => r.phases[p])).toFixed(1)}`).join(', ');
    console.log(`| ${name[v]}, ${m[k]} | ${g.length} | ${span(g.map((r) => r.wall_s))} | ${v === 'three' ? '1' : span(ratio, 'x')} | ${span(g.map((r) => r.cpu_s))} | ${span(g.map((r) => r.ram_mb))} | ${med(g.map((r) => r.disk_mb)).toFixed(0)} | ${ph} |`);
  }
  console.log('');
}
const fail = rows.filter((r) => !r.ok); console.log(fail.length ? `Lượt lỗi: ${fail.map((r) => r.key).join(', ')}` : 'Không có lượt lỗi.');
console.log(`Trình vẽ: ${[...new Set(good.map((r) => r.renderer).filter(Boolean))].join('; ')}`);
