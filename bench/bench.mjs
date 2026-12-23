// node bench.mjs --scenes gs1,gs2,gs2c,gs3 --pairs 5 --frames 0 --variants three,threecache,native,wasm --out results
import { spawn, execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { cpus, totalmem, arch, availableParallelism } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const opt = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => s.trim().split(/\s+/)));
const list = (k, d) => (opt[k] ?? d).split(',').filter(Boolean), scenes = list('scenes', 'gs1,gs2,gs2c,gs3'), pairs = +(opt.pairs ?? 5), first = +(opt.start ?? 0), frames = opt.frames ?? '0', out = resolve(opt.out ?? 'results');
const PREFIX = (process.env.TASK_PREFIX ?? '').split(' ').filter(Boolean), TICK = 200, HZ = 100;
mkdirSync(out, { recursive: true });
const log = join(out, `runs-${scenes.join('_')}-${first}.jsonl`);
const done = existsSync(log) ? new Set(readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((r) => r.ok).map((r) => r.key)) : new Set();
const read = (p) => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };
const du = (d) => { let s = 0; try { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); try { s += e.isDirectory() ? du(p) : statSync(p).size; } catch {} } } catch {} return s; };

function sampler(pid, work) { // CPU, RAM (PSS) của cả cây tiến trình
  const cpu = new Map(); let ram = 0, disk = 0, k = 0;
  const tick = () => {
    const kids = new Map(), st = new Map();
    for (const e of readdirSync('/proc')) { if (!/^\d+$/.test(e)) continue; const s = read(`/proc/${e}/stat`); if (!s) continue; const f = s.slice(s.lastIndexOf(')') + 2).split(' '); st.set(+e, f); (kids.get(+f[1]) ?? kids.set(+f[1], []).get(+f[1])).push(+e); }
    let sum = 0; const stack = [pid];
    while (stack.length) { const p = stack.pop(), f = st.get(p); if (!f) continue; stack.push(...(kids.get(p) ?? [])); cpu.set(p + ':' + f[19], (+f[11] + +f[12]) / HZ); sum += +(read(`/proc/${p}/smaps_rollup`).match(/^Pss:\s+(\d+)/m)?.[1] ?? 0); }
    ram = Math.max(ram, sum / 1024); if (k++ % 3 === 0) disk = Math.max(disk, du(work) / 1e6);
  };
  const t = setInterval(tick, TICK); tick();
  return () => { clearInterval(t); tick(); return { cpu_s: +[...cpu.values()].reduce((a, b) => a + b, 0).toFixed(2), ram_mb: Math.round(ram), disk_mb: Math.round(Math.max(disk, du(work) / 1e6)) }; };
}
function run(variant, scene, mode, pair, work) {
  const key = [scene, pair, variant, mode].join('/'), mp4 = join(out, 'video', `${scene}-${variant}-${mode}.mp4`); mkdirSync(dirname(mp4), { recursive: true });
  return new Promise((ok) => {
    const a = [...PREFIX, process.execPath, join(here, 'task.mjs'), variant, scene, mode, frames, work, mp4], t = performance.now();
    const p = spawn(a[0], a.slice(1), { stdio: ['ignore', 'pipe', 'inherit'] }), stop = sampler(p.pid, work); let s = '';
    p.stdout.on('data', (d) => (s += d));
    p.on('close', (code) => {
      const wall_s = +((performance.now() - t) / 1000).toFixed(2), m = stop(), r = s.match(/^RESULT (.*)$/m);
      const row = { key, scene, pair, variant, mode, ok: code === 0 && !!r, wall_s, ...m, ...(r ? JSON.parse(r[1]) : {}) };
      if (row.ok) row.video_frames = +execFileSync(process.env.FFPROBE ?? 'ffprobe', ['-v', 'error', '-count_packets', '-select_streams', 'v', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', mp4]).toString().trim().replace(',', '');
      appendFileSync(log, JSON.stringify(row) + '\n'); console.log(key, row.ok ? `${wall_s}s cpu ${m.cpu_s}s ram ${m.ram_mb}MB đĩa ${m.disk_mb}MB` : 'LỖI', JSON.stringify(row.phases ?? s.slice(-300))); ok(row);
    });
  });
}
appendFileSync(join(out, 'env.jsonl'), JSON.stringify({ arch: arch(), cpu: (() => { try { return execFileSync('lscpu').toString().match(/^Model name:\s*(.*)$/m)[1]; } catch { return cpus()[0]?.model; } })(), machine_cpus: cpus().length, bench_cpus: availableParallelism(), ram_mb: Math.round(totalmem() / 1e6), prefix: PREFIX.join(' '), node: process.version, scenes, frames }) + '\n');
let bad = 0;
for (let pair = first; pair < first + pairs; pair++) for (const scene of scenes) {
  let v = list('variants', 'three,threecache,native,wasm').filter((x) => x !== 'remotion' || scene === 'gs1');
  const k = pair % v.length; v = [...v.slice(k), ...v.slice(0, k)]; if (pair % 2) v.reverse(); // đảo thứ tự giữa các lượt
  for (const variant of v) {
    const work = join(process.env.WORK ?? '/tmp', `mockup-bench-${process.pid}`), modes = variant === 'native' || variant === 'wasm' ? ['first', 'swap'] : ['first'];
    if (modes.every((m) => done.has([scene, pair, variant, m].join('/')))) continue;
    for (const m of modes) { const r = await run(variant, scene, m, pair, work); if (!r.ok) { bad++; break; } }
    rmSync(work, { recursive: true, force: true });
  }
}
process.exit(bad ? 1 : 0);
