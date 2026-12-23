// Chạy mockup.wasm bằng Node. Bước body chia khung hình cho nhiều tiến trình.
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runWasi } from './wasi.mjs';
const [wasm, assets, work, cmd, id, cache, frames, ...rest] = process.argv.slice(2);
if (cmd === 'body' && rest.length === 1) {
  const n = +rest[0];
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2, -1), String(k), String(n)], { stdio: 'inherit' }).on('exit', (c, s) => (c === 0 ? ok() : no(new Error('body ' + (c ?? s))))))));
} else {
  const code = runWasi(new WebAssembly.Module(readFileSync(wasm)), ['mockup', cmd, id, '/a', '/w/' + cache, frames, ...rest], { '/a': assets, '/w': work });
  if (code) process.exit(code);
}
