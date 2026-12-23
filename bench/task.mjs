// Một lượt đo: node task.mjs <biến thể> <cảnh> <first|swap> <số khung> <thư mục tạm> <mp4 ra>
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '..'), A = join(root, 'assets');
export const SHOTS = { gs1: [1080, 1920, 150], gs2: [1080, 1080, 180], gs3: [1920, 1080, 240] };
const CW = 720, CH = 1526, FF = process.env.FFMPEG ?? 'ffmpeg';
const [variant, id, mode, nArg, work, out] = process.argv.slice(2);
const [w, h, max] = SHOTS[id], n = Math.min(+nArg || max, max), clip = join(A, mode === 'swap' ? 'clip_b.mp4' : 'clip_a.mp4');
const native = process.env.MOCKUP_BIN ?? join(root, 'bin/mockup'), wasm = process.env.MOCKUP_WASM ?? join(root, 'bin/mockup.wasm');
const phases = {}; let mark = performance.now();
const phase = (k) => { const t = performance.now(); phases[k] = +((t - mark) / 1000).toFixed(2); mark = t; };
const q = (s) => `'${String(s).replaceAll("'", "'\\''")}'`;
const sh = (cmd) => new Promise((ok, no) => spawn('bash', ['-o', 'pipefail', '-c', cmd], { stdio: ['ignore', 'inherit', 'inherit'] }).on('exit', (c, s) => (c === 0 ? ok() : no(new Error(`${c ?? s}: ${cmd}`)))));
const decode = (fmt) => [FF, '-v', 'error', '-i', clip, '-frames:v', n, '-f', 'rawvideo', '-pix_fmt', fmt, '-'];
const encode = (fmt, flip) => [FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', fmt, '-s', `${w}x${h}`, '-r', '30', '-i', '-', '-vf', (flip ? 'vflip,' : '') + 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out];
const line = (a) => a.map(q).join(' ');
mkdirSync(work, { recursive: true });

async function three(body) {
  const sink = body ? spawn(native, ['pack', id, A, join(work, 'cache'), String(n)], { stdio: ['pipe', 'inherit', 'inherit'] }) : spawn(encode('rgba', true)[0], encode('rgba', true).slice(1).map(String), { stdio: ['pipe', 'inherit', 'inherit'] });
  const src = body ? null : spawn(decode('rgba')[0], decode('rgba').slice(1).map(String), { stdio: ['ignore', 'pipe', 'inherit'] });
  const size = CW * CH * 4;
  const next = async () => { const parts = []; let left = size; while (left) { const c = src.stdout.read(Math.min(left, src.stdout.readableLength || left)); if (c) { parts.push(c); left -= c.length; } else { if (src.stdout.readableEnded) throw new Error('clip hết khung'); await new Promise((r) => { const done = () => { src.stdout.off('readable', done); src.stdout.off('end', done); r(); }; src.stdout.once('readable', done); src.stdout.once('end', done); }); } } return parts; };
  let finish; const done = new Promise((r) => (finish = r));
  const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.png': 'image/png' };
  const srv = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (req.method === 'POST') {
      if (p === '/done') { let s = ''; for await (const c of req) s += c; res.end(); return finish(JSON.parse(s)); }
      for await (const c of req) if (!sink.stdin.write(c)) await new Promise((r) => sink.stdin.once('drain', r));
      return res.end();
    }
    if (p.startsWith('/clip/')) { const b = await next(); res.writeHead(200, { 'content-length': size }); for (const c of b) res.write(c); return res.end(); }
    const mods = [join(here, 'node_modules'), join(root, 'node_modules')].find((d) => existsSync(join(d, 'three')));
    const file = p.startsWith('/three/') ? join(mods, p) : p.startsWith('/assets/') ? join(root, p) : p.startsWith('/web/') ? join(here, p) : join(here, 'web/index.html');
    if (p.includes('..') || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[file.slice(file.lastIndexOf('.'))] ?? 'application/octet-stream' }); createReadStream(file).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${srv.address().port}/?id=${id}&w=${w}&h=${h}&n=${n}&cw=${CW}&ch=${CH}&body=${+body}`;
  const chrome = spawn(process.env.CHROME, ['--headless', '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${join(work, 'chrome')}`, url], { stdio: 'ignore' });
  const r = await Promise.race([done, new Promise((ok) => chrome.on('exit', (c) => ok({ error: 'Chromium thoát ' + c })))]);
  if (r.error) { chrome.kill('SIGKILL'); throw new Error(r.error); }
  if (!/swiftshader/i.test(r.renderer)) throw new Error('Không phải SwiftShader: ' + r.renderer);
  process.env.RENDERER = `${r.renderer} · MSAA ${r.samples}x`;
  sink.stdin.end(); await new Promise((ok, no) => (sink.exitCode === null ? sink.on('exit', (c) => (c === 0 ? ok() : no(new Error('sink ' + c)))) : ok()));
  chrome.kill('SIGTERM'); srv.closeAllConnections(); srv.close();
}
async function mine(kind) {
  const p = kind === 'wasm' ? availableParallelism() : 1, W = (...a) => [process.execPath, join(here, 'wasm.mjs'), wasm, A, work, ...a], cache = join(work, 'cache');
  if (mode === 'first') { await sh(line(kind === 'wasm' ? W('body', id, 'cache', n, p) : [native, 'body', id, A, cache, n, 0, 1])); phase('body'); }
  await sh(`${line(decode('rgb24'))} | ${line(kind === 'wasm' ? W('comp', id, 'cache', n, CW, CH, p) : [native, 'comp', id, A, cache, n, CW, CH, 1])} | ${line(encode('rgb24'))}`); phase('comp');
}
try {
  if (variant === 'three') { await three(false); phase('render'); }
  else if (variant === 'threecache') { await three(true); phase('body'); await sh(`${line(decode('rgb24'))} | ${line([native, 'comp', id, A, join(work, 'cache'), n, CW, CH, 1])} | ${line(encode('rgb24'))}`); phase('comp'); }
  else if (variant === 'remotion') { const a = ['remotion', 'render', join(here, 'remotion/build'), 'gs1', out, `--browser-executable=${process.env.CHROME}`, '--gl=swangle', '--codec=h264', '--crf=18', '--x264-preset=veryfast', `--frames=0-${n - 1}`, '--log=error', '--timeout=120000']; await sh(`cd ${q(join(here, 'remotion'))} && npx ${line(a)}`); phase('render'); }
  else await mine(variant);
  console.log('RESULT ' + JSON.stringify({ phases, renderer: process.env.RENDERER }));
  process.exit(0);
} catch (e) { console.error(e); process.exit(1); }
