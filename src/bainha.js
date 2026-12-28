// A parte de baixo da t-shirt: um anel de tecido (massa-mola, Verlet) preso ao tronco, com colisão na anca e nas coxas.
// Simula no referencial da personagem. As duas primeiras filas seguem o corpo; as outras caem, enchem e batem ao vento.
import * as T from 'three';
import { clamp } from './util.js';
const LADOS = ['Left', 'Right'], CA = 32, CY = 11, Y0 = .87, DY = .016;
export class Bainha {
  constructor(rig, data) {
    const b = data.bainha, NC = this.NC = b.nc, NR = this.NR = b.nr, N = this.N = NC * NR, PR = this.PR = 2, rest = this.rest = Float32Array.from(data.get(b.pos)), si = data.get(b.si), sw = data.get(b.sw); this.rig = rig; this.I = rig.ix;
    this.p = new Float32Array(N * 3); this.o = new Float32Array(N * 3); this.n = new Float32Array(N * 3); this.tgt = new Float32Array(N * 3); this.out = new Float32Array(NC * 3);
    this.pin = Array.from({ length: PR * NC }, (_, i) => [0, 1, 2, 3].map((m) => [si[i * 4 + m], sw[i * 4 + m]]).filter((e) => e[1] > 0));
    const C = [], id = (r, c) => r * NC + ((c + NC) % NC), liga = (a, c, k) => C.push([a, c, Math.hypot(rest[a * 3] - rest[c * 3], rest[a * 3 + 1] - rest[c * 3 + 1], rest[a * 3 + 2] - rest[c * 3 + 2]), k]);
    for (let r = 1; r < NR; r++) for (let c = 0; c < NC; c++) { liga(id(r - 1, c), id(r, c), 1); if (r >= PR) { liga(id(r, c), id(r, c + 1), 1); liga(id(r, c), id(r, c + 2), .12); } liga(id(r - 1, c), id(r, c + 1), .4); liga(id(r - 1, c + 1), id(r, c), .4); if (r > 1) liga(id(r - 2, c), id(r, c), .30); }
    this.ca = Uint16Array.from(C, (q) => q[0]); this.cb = Uint16Array.from(C, (q) => q[1]); this.cl = Float32Array.from(C, (q) => q[2]); this.ck = Float32Array.from(C, (q) => q[3]);
    this.solta = new Float32Array(N); for (let i = PR * NC; i < N; i++) this.solta[i] = (rest[((PR - 1) * NC + i % NC) * 3 + 1] - rest[i * 3 + 1]) * 1.05;
    // geometria: mais uma coluna, para a pintura dar a volta, e mais uma fila em cima, metida por dentro da camisola, que tapa a costura
    const G = NC + 1, R = NR + 1, g = this.geo = new T.BufferGeometry(), F = [], uv = new Float32Array(G * R * 2); for (let r = 0; r < R; r++) for (let c = 0; c < G; c++) { const i = r * G + c; uv[i * 2] = b.uv[0] + (b.uv[1] - b.uv[0]) * c / NC; uv[i * 2 + 1] = b.v[Math.max(r - 1, 0)]; if (r < R - 1 && c < NC) F.push(i, i + G, i + 1, i + 1, i + G, i + G + 1); }
    g.setAttribute('position', this.aP = new T.BufferAttribute(new Float32Array(G * R * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', this.aN = new T.BufferAttribute(new Float32Array(G * R * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(F); g.boundingSphere = new T.Sphere(new T.Vector3(), 9);
    this.medeCinta(data); this.t = 0; this.first = true; this.v = new T.Vector3(); this.u = new T.Vector3(); this.caps = [];
  }
  /** a forma das calças à volta da anca, em repouso: raio máximo por ângulo e altura, medido na própria malha */
  medeCinta({ get, corpo: M }) {
    const P = get(M.pos), m = get(M.mat), I = get(M.idx), R = this.cinta = new Float32Array(CA * CY), at = (i, k) => P[i * 4 + k] / 32767 + (k === 1 ? .9 : 0), K = 6;
    for (let f = 0; f < I.length; f += 3) { const a = I[f], b = I[f + 1], c = I[f + 2]; if (m[a] !== 2 || Math.max(at(a, 1), at(b, 1), at(c, 1)) < Y0 - .02) continue; for (let i = 0; i <= K; i++) for (let j = 0; j <= K - i; j++) { const u = i / K, v = j / K, w = 1 - u - v, x = at(a, 0) * u + at(b, 0) * v + at(c, 0) * w, y = at(a, 1) * u + at(b, 1) * v + at(c, 1) * w, z = at(a, 2) * u + at(b, 2) * v + at(c, 2) * w, ky = Math.round((y - Y0) / DY); if (ky < 0 || ky >= CY) continue; const e = ky * CA + ((Math.round(Math.atan2(x, z) / Math.PI / 2 * CA) + CA) % CA); R[e] = Math.max(R[e], Math.hypot(x, z)); } }
    const S = R.slice(); for (let y = 0; y < CY; y++) for (let a = 0; a < CA; a++) { let s = 0; for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) if (y + k >= 0 && y + k < CY) s = Math.max(s, S[(y + k) * CA + (a + i + CA) % CA]); R[y * CA + a] = (s + S[y * CA + a] * 2) / 3 + .0045; }
  }
  capsulas() {
    const { rig, I, caps } = this; let k = 0; const poe = (a, b, r0, r1, min) => { const C = caps[k] ||= new Float32Array(17); k++; const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = x * x + y * y + z * z, r = Math.max(r0, r1) + Math.sqrt(l) * .5; C.set([a[0], a[1], a[2], r0, r1, min, x, y, z, 1 / l, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r * r]); };
    for (const s of LADOS) { const q = rig.P[I[s + 'UpLeg']], j = rig.P[I[s + 'Leg']]; poe([q.x, q.y, q.z], [j.x, j.y, j.z], .114, .090, 2); } caps.length = k; return caps;
  }
  /** as duas filas de cima: a mesma conta da placa gráfica (quaterniões duais misturados com a soma simples), para a costura não abrir */
  prende() {
    const { p, o, rest, pin, v, u } = this, D = this.rig.dq, Q = this.Q8 ||= new Float32Array(8); for (let i = 0; i < pin.length; i++) {
      v.fromArray(rest, i * 3); let x = 0, y = 0, z = 0, k0 = 0; Q.fill(0); const r = pin[i][0][0] * 12; for (const [b, w0] of pin[i]) { const w = w0 / 255, d = b * 12; this.rig.xf(b, v, u); x += u.x * w; y += u.y * w; z += u.z * w; k0 += w * D[d + 10]; const g = D[d] * D[r] + D[d + 1] * D[r + 1] + D[d + 2] * D[r + 2] + D[d + 3] * D[r + 3] < 0 ? -w : w; for (let j = 0; j < 8; j++) Q[j] += D[d + j] * g; }
      const l = 1 / (Math.hypot(Q[0], Q[1], Q[2], Q[3]) || 1); for (let j = 0; j < 8; j++) Q[j] *= l; const [a, b, c, w, A, B, C, W] = Q, tx = b * v.z - c * v.y + w * v.x, ty = c * v.x - a * v.z + w * v.y, tz = a * v.y - b * v.x + w * v.z, X = v.x + 2 * (b * tz - c * ty) + 2 * (w * A - W * a + b * C - c * B), Y = v.y + 2 * (c * tx - a * tz) + 2 * (w * B - W * b + c * A - a * C), Z = v.z + 2 * (a * ty - b * tx) + 2 * (w * C - W * c + a * B - b * A), k = i * 3;
      p[k] = o[k] = x + (X - x) * k0; p[k + 1] = o[k + 1] = y + (Y - y) * k0; p[k + 2] = o[k + 2] = z + (Z - z) * k0;
    }
  }
  repouso(d) { const { rest, v, u } = this, h = this.I.Hips; for (let i = 0; i < this.N; i++) { this.rig.xf(h, v.fromArray(rest, i * 3), u); u.toArray(d, i * 3); } }
  normais() {
    const { p, n, NC, NR } = this; for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) { const a = (r * NC + (c + 1) % NC) * 3, b = (r * NC + (c + NC - 1) % NC) * 3, e = (Math.min(r + 1, NR - 1) * NC + c) * 3, f = (Math.max(r - 1, 0) * NC + c) * 3, ux = p[a] - p[b], uy = p[a + 1] - p[b + 1], uz = p[a + 2] - p[b + 2], vx = p[f] - p[e], vy = p[f + 1] - p[e + 1], vz = p[f + 2] - p[e + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), k = (r * NC + c) * 3; n[k] = x * l; n[k + 1] = y * l; n[k + 2] = z * l; }
  }
  /** wind: ar relativo; acc: pseudo-aceleração; floor: altura do chão no referencial local (ou -99) */
  step(dt, wind, acc, floor) {
    if (this.first || !Number.isFinite(this.p[this.N * 3 - 1])) { this.repouso(this.p); this.o.set(this.p); this.first = false; } const { p, o, n, N, NC, PR, ca, cb, cl, ck, solta, out, rest, tgt, v, u } = this, G0 = this.rig.G[0], sub = 2, h = Math.min(dt, 1 / 30) / sub, wl = Math.hypot(wind.x, wind.y, wind.z), pre = PR * NC, anc = pre - NC, caps = this.capsulas(), W = this.parede, F = this.cinta, H = this.rig.mats.subarray(this.I.Hips * 12, this.I.Hips * 12 + 12);
    this.prende(); this.repouso(tgt); for (let c = 0; c < NC; c++) v.set(rest[(anc + c) * 3], 0, rest[(anc + c) * 3 + 2] * 1.4).normalize().applyQuaternion(G0).toArray(out, c * 3); const cima = u.set(0, 1, 0).applyQuaternion(G0), Ux = cima.x, Uy = cima.y, Uz = cima.z;
    const calma = 1 - Math.exp(-h * (1.2 + 5 * clamp(1.2 - wl / 7)));
    for (let s = 0; s < sub; s++) {
      this.t += h; const t = this.t, kn = 1 - Math.exp(-h * (6 + wl * .7)), kt = 1 - Math.exp(-h * .8), am = Math.exp(-h * 1.6), g2 = h * h, f = wl * (.20 + .012 * wl); if (s === 0) this.normais();
      for (let i = pre; i < N; i++) {
        const k = i * 3, c = i % NC, r = (i / NC) | 0; let vx = (p[k] - o[k]) / h * am, vy = (p[k + 1] - o[k + 1]) / h * am, vz = (p[k + 2] - o[k + 2]) / h * am; const a = t * (9 + wl * .8) - r * .8, wx = wind.x + f * Math.sin(a + c * .9), wy = wind.y + f * .7 * Math.sin(a * 1.13 + c * 1.3 + 1.7), wz = wind.z + f * Math.cos(a * .91 + c * .7);
        const rx = wx - vx, ry = wy - vy, rz = wz - vz, d = (rx * n[k] + ry * n[k + 1] + rz * n[k + 2]) * kn; vx += n[k] * d + rx * kt; vy += n[k + 1] * d + ry * kt; vz += n[k + 2] * d + rz * kt; o[k] = p[k]; o[k + 1] = p[k + 1]; o[k + 2] = p[k + 2];
        p[k] += vx * h + acc.x * g2; p[k + 1] += vy * h + (acc.y - 9.8) * g2; p[k + 2] += vz * h + acc.z * g2; p[k] += (tgt[k] - p[k]) * calma; p[k + 1] += (tgt[k + 1] - p[k + 1]) * calma; p[k + 2] += (tgt[k + 2] - p[k + 2]) * calma;
      }
      for (let it = 0; it < 4; it++) {
        for (let q = 0; q < ca.length; q++) { const a = ca[q], b = cb[q], A = a * 3, B = b * 3, wa = a < pre ? 0 : 1, wb = b < pre ? 0 : 1; if (!(wa + wb)) continue; const x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, m = (d - cl[q]) / d / (wa + wb) * ck[q]; p[A] += x * m * wa; p[A + 1] += y * m * wa; p[A + 2] += z * m * wa; p[B] -= x * m * wb; p[B + 1] -= y * m * wb; p[B + 2] -= z * m * wb; }
        for (let i = pre; i < N; i++) {
          const k = i * 3, a = (anc + i % NC) * 3, m = solta[i]; { const x = p[k] - p[a], y = p[k + 1] - p[a + 1], z = p[k + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z); if (d > m) { const q = m / d; p[k] = p[a] + x * q; p[k + 1] = p[a + 1] + y * q; p[k + 2] = p[a + 2] + z * q; } const s_ = (p[k] - p[a]) * Ux + (p[k + 1] - p[a + 1]) * Uy + (p[k + 2] - p[a + 2]) * Uz + .55 * m; /* a camisola sobe com o vento, mas não acima do umbigo */ if (s_ > 0) { p[k] -= Ux * s_; p[k + 1] -= Uy * s_; p[k + 2] -= Uz * s_; } }
          if (it & 1) { const r = (i / NC) | 0; { // anca: passa ao referencial de repouso e empurra para fora da ganga
              const dx = p[k] - H[3], dy = p[k + 1] - H[7], dz = p[k + 2] - H[11], x = H[0] * dx + H[4] * dy + H[8] * dz, y = H[1] * dx + H[5] * dy + H[9] * dz, z = H[2] * dx + H[6] * dy + H[10] * dz, fy = (y - Y0) / DY; if (fy > -1 && fy < CY) { const q = Math.sqrt(x * x + z * z) || 1e-4, yy = clamp(fy, 0, CY - 1.001), iy = yy | 0, ty = yy - iy, fa = (Math.atan2(x, z) / Math.PI / 2 + 1) * CA, ia = fa | 0, ta = fa - ia, a0 = ia % CA, a1 = (ia + 1) % CA, o0 = iy * CA, o1 = o0 + CA, Z = (F[o0 + a0] * (1 - ta) + F[o0 + a1] * ta) * (1 - ty) + (F[o1 + a0] * (1 - ta) + F[o1 + a1] * ta) * ty; if (q < Z) { const e = (Z - q) / q, X = x * e, W_ = z * e; p[k] += H[0] * X + H[2] * W_; p[k + 1] += H[4] * X + H[6] * W_; p[k + 2] += H[8] * X + H[10] * W_; } } }
            for (let c = 0; c < caps.length; c++) { const C = caps[c]; if (r < C[5]) continue; const mx = p[k] - C[10], my = p[k + 1] - C[11], mz = p[k + 2] - C[12]; if (mx * mx + my * my + mz * mz > C[13]) continue; const bx = p[k] - C[0], by = p[k + 1] - C[1], bz = p[k + 2] - C[2], q = clamp((bx * C[6] + by * C[7] + bz * C[8]) * C[9]), x = bx - C[6] * q, y = by - C[7] * q, z = bz - C[8] * q, R = C[3] + (C[4] - C[3]) * q, d = x * x + y * y + z * z; if (d < R * R) { const l = Math.sqrt(d) || 1e-5, w = (i % NC) * 3; if (x * out[w] + y * out[w + 1] + z * out[w + 2] < -.2 * l) { const e = (R - l) * .5 + l * .35; p[k] += out[w] * e; p[k + 1] += out[w + 1] * e; p[k + 2] += out[w + 2] * e; } else { const e = (R - l) / l; p[k] += x * e; p[k + 1] += y * e; p[k + 2] += z * e; } } }
            if (W) { const d = p[k] * W.x + p[k + 1] * W.y + p[k + 2] * W.z + W.w; if (d < .03) { p[k] += W.x * (.03 - d); p[k + 1] += W.y * (.03 - d); p[k + 2] += W.z * (.03 - d); } } if (p[k + 1] < floor && !(this.bordo && p[k] * this.bordo.x + p[k + 2] * this.bordo.z > this.bordo.w)) p[k + 1] = floor; }
        }
      }
    }
    this.normais(); const P = this.aP.array, Q = this.aN.array, G = NC + 1; for (let c = 0; c < G; c++) { const a = c % NC * 3, b = c * 3, d = a + NC * 3; for (let k = 0; k < 3; k++) { P[b + k] = p[a + k] + (p[a + k] - p[d + k]) * .8 - n[a + k] * .004; Q[b + k] = n[a + k]; } } for (let r = 0; r < this.NR; r++) for (let c = 0; c < G; c++) { const a = (r * NC + c % NC) * 3, b = ((r + 1) * G + c) * 3; P[b] = p[a]; P[b + 1] = p[a + 1]; P[b + 2] = p[a + 2]; Q[b] = n[a]; Q[b + 1] = n[a + 1]; Q[b + 2] = n[a + 2]; } this.aP.needsUpdate = true; this.aN.needsUpdate = true;
  }
}
