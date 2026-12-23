// Textura 3D repetível: R perlin-worley, G worley fino, B grão, A nuvem suave de baixa frequência
import * as T from 'three';
import { hash2 } from './util.js';
export function makeNoise(N = 64) {
  const out = new Uint8Array(N * N * N * 4), H = (x, y, z, s) => hash2(x + z * 131, y - z * 57, s);
  const worley = (cells, s) => {
    const C = cells, P = new Float32Array(C * C * C * 3); for (let z = 0, i = 0; z < C; z++) for (let y = 0; y < C; y++) for (let x = 0; x < C; x++, i += 3) { P[i] = H(x, y, z, s); P[i + 1] = H(x, y, z, s + 1); P[i + 2] = H(x, y, z, s + 2); }
    const W = new Float32Array(N * N * N), k = C / N;
    for (let z = 0, o = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      const px = x * k, py = y * k, pz = z * k, ix = px | 0, iy = py | 0, iz = pz | 0; let m = 9;
      for (let c = -1; c < 2; c++) { const zz = iz + c, wz = (zz + C) % C; for (let b = -1; b < 2; b++) { const yy = iy + b, wy = (yy + C) % C; for (let a = -1; a < 2; a++) { const xx = ix + a, i = (((wz * C) + wy) * C + ((xx + C) % C)) * 3; const dx = xx + P[i] - px, dy = yy + P[i + 1] - py, dz = zz + P[i + 2] - pz, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } } }
      W[o] = 1 - Math.min(Math.sqrt(m), 1);
    } return W;
  };
  const value = (cells, s) => {
    const C = cells, V = new Float32Array(C * C * C); for (let i = 0; i < V.length; i++) V[i] = hash2(i, 77, s); const W = new Float32Array(N * N * N), k = C / N, f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const ax = []; for (let i = 0; i < N; i++) { const p = i * k, a = p | 0; ax.push([a, (a + 1) % C, f(p - a)]); }
    for (let z = 0, o = 0; z < N; z++) { const [z0, z1, fz] = ax[z]; for (let y = 0; y < N; y++) { const [y0, y1, fy] = ax[y], a = (z0 * C + y0) * C, b = (z0 * C + y1) * C, c = (z1 * C + y0) * C, d = (z1 * C + y1) * C;
      for (let x = 0; x < N; x++, o++) { const [x0, x1, fx] = ax[x]; const p = V[a + x0] + (V[a + x1] - V[a + x0]) * fx, q = V[b + x0] + (V[b + x1] - V[b + x0]) * fx, r = V[c + x0] + (V[c + x1] - V[c + x0]) * fx, s2 = V[d + x0] + (V[d + x1] - V[d + x0]) * fx; const u = p + (q - p) * fy, v = r + (s2 - r) * fy; W[o] = u + (v - u) * fz; } } }
    return W;
  };
  const v4 = value(4, 1), v8 = value(8, 2), v16 = value(16, 3), v32 = value(32, 4), w4 = worley(4, 10), w8 = worley(8, 20), w16 = worley(16, 30);
  for (let i = 0, o = 0; i < v4.length; i++, o += 4) {
    const fbm = v4[i] * .5 + v8[i] * .27 + v16[i] * .15 + v32[i] * .08, wf = w4[i] * .6 + w8[i] * .28 + w16[i] * .12;
    const pw = fbm * .55 + wf * .62; // 0..~1.1
    out[o] = Math.max(0, Math.min(255, (pw - .28) * 1.75 * 255)); out[o + 1] = Math.min(255, (w8[i] * .58 + w16[i] * .42) * 1.15 * 255);
    out[o + 2] = v32[i] * 255; out[o + 3] = Math.max(0, Math.min(255, ((fbm - .5) * 1.7 + .5) * 255));
  }
  const t = new T.Data3DTexture(out, N, N, N); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
  t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
