// Cảnh Three.js, phải khớp với core/src/scene.rs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const smooth = (x) => { x = Math.min(Math.max(x, 0), 1); return x * x * (3 - 2 * x); };
function orbit(id, f) {
  const t = f / 30;
  if (id === 'gs1') { const e = 1 - (1 - Math.min(t / 1.8, 1)) ** 3; return [-62 + 82 * e - 3.125 * Math.max(t - 1.8, 0), 6, 4.1 - 0.85 * e, 0, 0]; }
  if (id.startsWith('gs2')) return [t * 60, 4, 3.6, 0, 0];
  const z = smooth((t - 2.5) / 2);
  return [-38 + 16 * smooth(t / 2.5) + 6 * z, 5 - 2 * z, 3.9 - 2.5 * z, 0.12 * z, 0.38 * z];
}

export async function createScene({ id, w, h, base, canvas, screen = true }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.toneMapping = THREE.NoToneMapping;
  const gl = renderer.getContext(); const info = gl.getExtension('WEBGL_debug_renderer_info');
  const scene = new THREE.Scene();
  const [hdr, bg, gltf] = await Promise.all([new RGBELoader().loadAsync(`${base}/env_y.hdr`), new THREE.TextureLoader().loadAsync(`${base}/bg_${id}.png`), new GLTFLoader().loadAsync(`${base}/${id === 'gs2c' ? 'phone_clay' : 'phone_real'}.glb`)]);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = new THREE.PMREMGenerator(renderer).fromEquirectangular(hdr).texture;
  bg.colorSpace = THREE.SRGBColorSpace; scene.background = bg; scene.add(gltf.scene);
  let mat; gltf.scene.traverse((o) => { if (o.isMesh && o.material.name === 'screen') mat = o.material; });
  const camera = new THREE.PerspectiveCamera(32, w / h, 0.05, 50);
  let tex;
  return {
    gl, renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown', samples: gl.getParameter(gl.SAMPLES),
    /** source: Uint8Array RGBA (kèm cw, ch) hoặc ảnh/canvas */
    draw(f, source, cw, ch) {
      if (screen && source) {
        if (!tex) {
          tex = source instanceof Uint8Array ? new THREE.DataTexture(source, cw, ch) : new THREE.Texture(source);
          tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 8;
          mat.emissive.set(0xffffff); mat.emissiveMap = tex; mat.needsUpdate = true;
        }
        if (source instanceof Uint8Array) tex.image.data = source; else tex.image = source;
        tex.needsUpdate = true;
      }
      let [az, el, r, tx, ty] = orbit(id, f); az *= Math.PI / 180; el *= Math.PI / 180;
      camera.position.set(tx + r * Math.sin(az) * Math.cos(el), ty + r * Math.sin(el), r * Math.cos(az) * Math.cos(el));
      camera.lookAt(tx, ty, 0); renderer.render(scene, camera);
    },
  };
}
