// Lớp WASI tối thiểu, đủ cho mockup.wasm: tham số, đọc/ghi tệp, stdin/stdout. Thay node:wasi vì module đó làm Node 22 bị sập.
import { openSync, closeSync, readSync, writeSync, fstatSync, constants as C } from 'node:fs';
import { join } from 'node:path';
import { randomFillSync } from 'node:crypto';
const OK = 0, BADF = 8, INVAL = 28, NOENT = 44, IO = 29, nap = new Int32Array(new SharedArrayBuffer(4));
class Exit extends Error { constructor(code) { super('exit ' + code); this.code = code; } }

export function runWasi(module, args, dirs) {
  let mem; const dv = () => new DataView(mem.buffer), u8 = (p, n) => new Uint8Array(mem.buffer, p, n);
  const fds = new Map([[0, { fd: 0 }], [1, { fd: 1 }], [2, { fd: 2 }]]); let nextFd = 3;
  for (const [name, path] of Object.entries(dirs)) fds.set(nextFd++, { dir: path, name: Buffer.from(name) });
  const argv = args.map((a) => Buffer.from(a + '\0'));
  const retry = (f) => { for (;;) try { return f(); } catch (e) { if (e.code === 'EOF') return 0; if (e.code !== 'EAGAIN') throw e; Atomics.wait(nap, 0, 0, 1); } };
  const each = (iovs, n, out, f) => { const d = dv(); let total = 0; for (let i = 0; i < n; i++) { const p = d.getUint32(iovs + i * 8, true), len = d.getUint32(iovs + i * 8 + 4, true); if (!len) continue; const k = f(u8(p, len)); total += k; if (k < len) break; } d.setUint32(out, total, true); return OK; };
  const guard = (f) => { try { return f(); } catch (e) { return e.code === 'ENOENT' ? NOENT : IO; } };
  const stat = (d, p, s) => { u8(p, 64).fill(0); d.setUint8(p + 16, s.isFile() ? 4 : s.isDirectory() ? 3 : 2); d.setBigUint64(p + 24, 1n, true); d.setBigUint64(p + 32, BigInt(s.size), true); };
  const api = {
    args_sizes_get(n, size) { const d = dv(); d.setUint32(n, argv.length, true); d.setUint32(size, argv.reduce((a, b) => a + b.length, 0), true); return OK; },
    args_get(ptrs, buf) { const d = dv(); argv.forEach((a, i) => { d.setUint32(ptrs + i * 4, buf, true); u8(buf, a.length).set(a); buf += a.length; }); return OK; },
    environ_sizes_get(n, size) { const d = dv(); d.setUint32(n, 0, true); d.setUint32(size, 0, true); return OK; },
    environ_get: () => OK, sched_yield: () => OK,
    clock_time_get(_id, _p, out) { dv().setBigUint64(out, _id === 0 ? BigInt(Date.now()) * 1000000n : process.hrtime.bigint(), true); return OK; },
    random_get(p, n) { randomFillSync(u8(p, n)); return OK; },
    proc_exit(code) { throw new Exit(code); },
    fd_prestat_get(fd, p) { const f = fds.get(fd); if (!f?.dir) return BADF; const d = dv(); d.setUint32(p, 0, true); d.setUint32(p + 4, f.name.length, true); return OK; },
    fd_prestat_dir_name(fd, p, n) { const f = fds.get(fd); if (!f?.dir) return BADF; u8(p, n).set(f.name.subarray(0, n)); return OK; },
    fd_fdstat_get(fd, p) { const f = fds.get(fd); if (!f) return BADF; u8(p, 24).fill(0); const d = dv(); d.setUint8(p, f.dir ? 3 : fd < 3 ? 2 : 4); d.setBigUint64(p + 8, 0x1fffffffn, true); d.setBigUint64(p + 16, 0x1fffffffn, true); return OK; },
    fd_filestat_get(fd, p) { const f = fds.get(fd); if (f?.fd === undefined) return BADF; return guard(() => { stat(dv(), p, fstatSync(f.fd)); return OK; }); },
    fd_close(fd) { const f = fds.get(fd); if (!f) return BADF; if (f.file) closeSync(f.fd); fds.delete(fd); return OK; },
    fd_read(fd, iovs, n, out) { const f = fds.get(fd); if (f?.fd === undefined) return BADF; return guard(() => each(iovs, n, out, (b) => { const k = retry(() => readSync(f.fd, b, 0, b.length, f.file ? f.pos : null)); if (f.file) f.pos += k; return k; })); },
    fd_write(fd, iovs, n, out) { const f = fds.get(fd); if (f?.fd === undefined) return BADF; return guard(() => each(iovs, n, out, (b) => { const k = retry(() => writeSync(f.fd, b, 0, b.length, f.file ? f.pos : null)); if (f.file) f.pos += k; return k; })); },
    fd_seek(fd, off, whence, out) { const f = fds.get(fd); if (!f?.file) return BADF; if (whence > 2) return INVAL; f.pos = [0, f.pos, fstatSync(f.fd).size][whence] + Number(off); dv().setBigUint64(out, BigInt(f.pos), true); return OK; },
    path_open(dir, _df, p, n, oflags, rights, _inh, _ff, out) {
      const f = fds.get(dir); if (!f?.dir) return BADF;
      return guard(() => {
        const wr = (rights & 64n) !== 0n, rd = (rights & 2n) !== 0n;
        const flags = (wr ? (rd ? C.O_RDWR : C.O_WRONLY) : C.O_RDONLY) | (oflags & 1 ? C.O_CREAT : 0) | (oflags & 4 ? C.O_EXCL : 0) | (oflags & 8 ? C.O_TRUNC : 0);
        const fd = openSync(join(f.dir, Buffer.from(u8(p, n)).toString()), flags, 0o644);
        fds.set(nextFd, { fd, file: true, pos: 0 }); dv().setUint32(out, nextFd++, true); return OK;
      });
    },
  };
  const imports = {};
  for (const { module: m, name } of WebAssembly.Module.imports(module)) (imports[m] ??= {})[name] = api[name] ?? (() => { throw new Error('Chưa hỗ trợ WASI: ' + name); });
  const inst = new WebAssembly.Instance(module, imports); mem = inst.exports.memory;
  try { inst.exports._start(); return 0; } catch (e) { if (e instanceof Exit) return e.code; throw e; }
}
