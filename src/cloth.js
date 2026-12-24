// Tecido solto: malha massa-mola (Verlet) presa ao corpo, com colisão nos membros. Simula no referencial da personagem.
// Coat são as abas dos sobretudos, presas à cintura; Capa é a do herói, presa aos ombros.
import * as T from 'three';
import { clamp } from './util.js';
/** cápsula do corpo entre dois ossos, com raios e linha do tecido a partir da qual conta */
const cap = (P, I, a, b, r0, r1, ext = 0, min = 0, fora = 0, d) => { const A = P[I[a]], B = P[I[b]], C = [A.x, A.y, A.z, B.x + (B.x - A.x) * ext, B.y + (B.y - A.y) * ext, B.z + (B.z - A.z) * ext, r0, r1]; if (d) for (let i = 0; i < 6; i += 3) { C[i] += d.x; C[i + 1] += d.y; C[i + 2] += d.z; } const x = C[3] - C[0], y = C[4] - C[1], z = C[5] - C[2], l = x * x + y * y + z * z, r = Math.max(r0, r1) + Math.sqrt(l) * .5; C.push(x, y, z, 1 / l, (C[0] + C[3]) / 2, (C[1] + C[4]) / 2, (C[2] + C[5]) / 2, r * r, min, fora); return C; };
export class Coat {
  PR = 2; teto = -.22; osso = 'Hips';
  capsulas() { const P = this.rig.P, I = this.I, C = []; for (const s of ['Left', 'Right']) { C.push(cap(P, I, s + 'UpLeg', s + 'Leg', .120, .096, 0, 0, 1), cap(P, I, s + 'Leg', s + 'Foot', .096, .070, 0, 0, 1)); } C.push(cap(P, I, 'LeftUpLeg', 'RightUpLeg', .124, .124, 0, 0, 0, this.v.set(0, .02, .028).applyQuaternion(this.rig.G[0]))); for (const s of ['Left', 'Right']) C.push(cap(P, I, s + 'Arm', s + 'ForeArm', .06, .05, 0, 5), cap(P, I, s + 'ForeArm', s + 'Hand', .055, .05, .5, 5)); return C; }
  foras() { const { out, rest, NC } = this, H0 = this.v; for (let c = 0; c < NC; c++) H0.set(rest[(NC + c) * 3], 0, (rest[(NC + c) * 3 + 2] - .02) * 1.35).normalize().applyQuaternion(this.rig.G[0]).toArray(out, c * 3); }
  constructor(rig, data, len = .70, abre = 1, racha = 9, prega = .05) {
    this.rig = rig; const r = data.ring, n = r.n, rp = data.get(r.pos), si = data.get(r.si), sw = data.get(r.sw), half = (n - 1) / 2;
    // racha atrás: a coluna central é duplicada
    const cols = []; for (let i = 0; i < n; i++) { cols.push(i); if (i === half) cols.push(i); } const NC = this.NC = cols.length, NR = this.NR = 17, L = this.L = len, slit = this.slit = racha; this.mid = half;
    const N = this.N = NC * NR; this.p = new Float32Array(N * 3); this.o = new Float32Array(N * 3); this.nr = new Float32Array(N * 3); this.rest = new Float32Array(N * 3); this.tgt = new Float32Array(N * 3); this.out = new Float32Array(NC * 3); const w = [r.y + .02, r.y - .01];
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { const c = cols[i], a = Math.min(j, 1), k = (a * n + c) * 3, t = Math.max(0, j - 1) / (NR - 2), x = rp[k], z = rp[k + 2] - r.cz, l = Math.hypot(x, z), f = 1 + (.06 * t + .085 * t * t) * abre / l + prega * Math.sin(c * 1.35) * t * .22 / l, q = (j * NC + i) * 3; const ov = (i === half ? -.03 : i === half + 1 ? .03 : 0) * (j >= slit ? Math.min(1, (j - slit + 1) / 4) : 0); this.rest[q] = x * f + ov; this.rest[q + 1] = j < 2 ? w[j] : w[1] - L * t; this.rest[q + 2] = z * f + r.cz; }
    this.pin = []; for (let j = 0; j < 2; j++) for (let i = 0; i < NC; i++) { const k = (j * n + cols[i]) * 4; this.pin.push([0, 1, 2, 3].map((m) => [si[k + m], sw[k + m]]).filter((e) => e[1] > .01)); }
    const C = []; const add = (a, b, k) => { const x = this.rest, d = Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]); C.push([a, b, d, k]); }; const id = (i, j) => j * NC + i, split = (i, j) => i === half && j >= slit;
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC; i++) { add(id(i, j - 1), id(i, j), 1); if (i < NC - 1 && !split(i, j)) { if (i === half) C.push([id(i, j), id(i + 1, j), 0, 1]); else { add(id(i, j), id(i + 1, j), 1); add(id(i, j - 1), id(i + 1, j), .35); add(id(i + 1, j - 1), id(i, j), .35); } } if (j > 1) add(id(i, j - 2), id(i, j), .28); if (i < NC - 2 && i !== half && i !== half - 1) add(id(i, j), id(i + 2, j), .10); }
    this.ca = new Uint16Array(C.map((c) => c[0])); this.cb = new Uint16Array(C.map((c) => c[1])); this.cl = new Float32Array(C.map((c) => c[2])); this.ck = new Float32Array(C.map((c) => c[3]));
    this.tether = new Float32Array(N); for (let j = 2; j < NR; j++) this.tether.fill((L * (j - 1) / (NR - 2)) * 1.035, j * NC, (j + 1) * NC);
    // geometria: exterior + interior partilham vértices; o shader vira a normal
    const idx = []; for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC - 1; i++) { if (i === half && (j >= slit || true)) continue; const a = id(i, j), b = a + 1, c = a + NC, d = c + 1; idx.push(a, c, b, b, c, d); } this.quads = idx;
    const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', this.aP = new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', this.aN = new T.BufferAttribute(this.nr, 3).setUsage(T.DynamicDrawUsage));
    const uv = new Float32Array(N * 2); for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { uv[(j * NC + i) * 2] = cols[i] / (n - 1); uv[(j * NC + i) * 2 + 1] = j / (NR - 1); } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3(), 9);
    this.t = 0; this.first = true; this.v = new T.Vector3(); this.u = new T.Vector3(); this.I = rig.ix;
  }
  nasce(rig) { this.t = 0; this.first = true; this.v = new T.Vector3(); this.u = new T.Vector3(); this.I = rig.ix; }
  pinAll() { const { p, o, rest, pin } = this, a = this.v, b = this.u; for (let i = 0; i < pin.length; i++) { a.fromArray(rest, i * 3); let x = 0, y = 0, z = 0, s = 0; for (const [bn, w] of pin[i]) { this.rig.xf(bn, a, b); x += b.x * w; y += b.y * w; z += b.z * w; s += w; } p[i * 3] = o[i * 3] = x / s; p[i * 3 + 1] = o[i * 3 + 1] = y / s; p[i * 3 + 2] = o[i * 3 + 2] = z / s; } }
  reset() { const { p, o, rest } = this, a = this.v, b = this.u; for (let i = 0; i < this.N; i++) { a.fromArray(rest, i * 3); this.rig.xf(this.I[this.osso], a, b); b.toArray(p, i * 3); b.toArray(o, i * 3); } this.first = false; }
  normals() {
    const { p, nr, quads: q } = this; nr.fill(0); for (let k = 0; k < q.length; k += 3) { const a = q[k] * 3, b = q[k + 1] * 3, c = q[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; nr[a] += x; nr[a + 1] += y; nr[a + 2] += z; nr[b] += x; nr[b + 1] += y; nr[b + 2] += z; nr[c] += x; nr[c + 1] += y; nr[c + 2] += z; }
    for (let j = 0; j < this.slit; j++) { const a = (j * this.NC + this.mid) * 3, b = a + 3; for (let k = 0; k < 3; k++) nr[a + k] = nr[b + k] = nr[a + k] + nr[b + k]; }
    for (let i = 0; i < nr.length; i += 3) { const l = 1 / (Math.hypot(nr[i], nr[i + 1], nr[i + 2]) || 1); nr[i] *= l; nr[i + 1] *= l; nr[i + 2] *= l; }
  }
  /** wind: velocidade do ar relativa; acc: pseudo-aceleração; floor: altura do chão no referencial local (ou -99) */
  step(dt, wind, acc, floor) {
    if (this.first) this.reset(); const { p, o, nr, N, NC, ca, cb, cl, ck, tether } = this, I = this.I, P = this.rig.P, sub = 2, h = Math.min(dt, 1 / 30) / sub, wl = Math.hypot(wind.x, wind.y, wind.z);
    const caps = this.capsulas(), PR = this.PR, teto = this.teto, iO = I[this.osso]; void P;
    const bu = this.u.set(0, 1, 0).applyQuaternion(this.rig.G[0]), Ux = bu.x, Uy = bu.y, Uz = bu.z; this.pinAll(); this.foras(); const { out, rest } = this, H0 = this.v; const calm = 1 - Math.exp(-h * 3.2 * clamp(1.25 - wl / 6)); const tgt = this.tgt; if (calm > 0) for (let i = NC * PR; i < N; i++) { H0.fromArray(rest, i * 3); this.rig.xf(iO, H0, this.u); this.u.toArray(tgt, i * 3); }
    for (let s = 0; s < sub; s++) {
      this.t += h; const t = this.t, kn = 1 - Math.exp(-h * (5.5 + wl * .55)), kt = 1 - Math.exp(-h * .9), dmp = Math.exp(-h * 1.1), g2 = h * h, amp = .16 + .02 * wl;
      if (s === 0) this.normals();
      for (let i = NC * PR; i < N; i++) {
        const k = i * 3, c = i % NC, r = (i / NC) | 0; let vx = (p[k] - o[k]) / h * dmp, vy = (p[k + 1] - o[k + 1]) / h * dmp, vz = (p[k + 2] - o[k + 2]) / h * dmp;
        const f = wl * amp, a = t * (7 + wl * .55) - r * .62, wx = wind.x + f * Math.sin(a + c * .41) + .25 * Math.sin(t * 1.7 + c * .2), wy = wind.y + f * .7 * Math.sin(a * 1.13 + c * .57 + 1.7), wz = wind.z + f * Math.cos(a * .91 + c * .33) + .25 * Math.cos(t * 1.3 + c * .3);
        const rx = wx - vx, ry = wy - vy, rz = wz - vz, d = (rx * nr[k] + ry * nr[k + 1] + rz * nr[k + 2]) * kn; vx += nr[k] * d + rx * kt; vy += nr[k + 1] * d + ry * kt; vz += nr[k + 2] * d + rz * kt;
        o[k] = p[k]; o[k + 1] = p[k + 1]; o[k + 2] = p[k + 2]; p[k] += vx * h + acc.x * g2; p[k + 1] += vy * h + (acc.y - 9.8) * g2; p[k + 2] += vz * h + acc.z * g2;
        if (calm > 0) { const m = calm; p[k] += (tgt[k] - p[k]) * m; p[k + 1] += (tgt[k + 1] - p[k + 1]) * m; p[k + 2] += (tgt[k + 2] - p[k + 2]) * m; }
      }
      const pinned = NC * PR, anc = pinned - NC; for (let it = 0; it < 5; it++) {
        for (let q = 0; q < ca.length; q++) { const a = ca[q], b = cb[q], A = a * 3, B = b * 3, wa = a < pinned ? 0 : 1, wb = b < pinned ? 0 : 1; if (!(wa + wb)) continue; const x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, m = (d - cl[q]) / d / (wa + wb) * ck[q]; p[A] += x * m * wa; p[A + 1] += y * m * wa; p[A + 2] += z * m * wa; p[B] -= x * m * wb; p[B + 1] -= y * m * wb; p[B + 2] -= z * m * wb; }
        for (let i = pinned; i < N; i++) { const k = i * 3, a = (anc + (i % NC)) * 3, x = p[k] - p[a], y = p[k + 1] - p[a + 1], z = p[k + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z), m = tether[i]; if (d > m) { const f = m / d; p[k] = p[a] + x * f; p[k + 1] = p[a + 1] + y * f; p[k + 2] = p[a + 2] + z * f; } const u = (p[k] - p[a]) * Ux + (p[k + 1] - p[a + 1]) * Uy + (p[k + 2] - p[a + 2]) * Uz, lim = teto * m; if (teto && u > lim) { const e = u - lim; p[k] -= Ux * e; p[k + 1] -= Uy * e; p[k + 2] -= Uz * e; } }
        if (it === 2 || it === 4) for (let i = pinned; i < N; i++) { const k = i * 3; for (let c = 0; c < caps.length; c++) { const C = caps[c]; if (i < NC * C[16]) continue; const mx = p[k] - C[12], my = p[k + 1] - C[13], mz = p[k + 2] - C[14]; if (mx * mx + my * my + mz * mz > C[15]) continue; const ax = C[8], ay = C[9], az = C[10], bx = p[k] - C[0], by = p[k + 1] - C[1], bz = p[k + 2] - C[2], u = clamp((bx * ax + by * ay + bz * az) * C[11]), x = bx - ax * u, y = by - ay * u, z = bz - az * u, r = C[6] + (C[7] - C[6]) * u, d = x * x + y * y + z * z; if (d < r * r) { const l = Math.sqrt(d) || 1e-5, w = (i % NC) * 3; if (C[17] && (x * out[w] + y * out[w + 1] + z * out[w + 2]) < -.3 * l) { const m = (r - l) * .5 + l * .35; p[k] += out[w] * m; p[k + 1] += out[w + 1] * m; p[k + 2] += out[w + 2] * m; } else { const f = (r - l) / l; p[k] += x * f; p[k + 1] += y * f; p[k + 2] += z * f; } } } { const W = this.parede; if (W) { const d = p[k] * W.x + p[k + 1] * W.y + p[k + 2] * W.z + W.w; if (d < .035) { p[k] += W.x * (.035 - d); p[k + 1] += W.y * (.035 - d); p[k + 2] += W.z * (.035 - d); } } } if (p[k + 1] < floor && !(this.bordo && p[k] * this.bordo.x + p[k + 2] * this.bordo.z > this.bordo.w)) { p[k + 1] = floor; o[k] += (p[k] - o[k]) * .5; o[k + 2] += (p[k + 2] - o[k + 2]) * .5; } }
      }
    }
    for (let j = 0; j < this.slit; j++) { const a = (j * NC + this.mid) * 3; for (let k = 0; k < 3; k++) p[a + k] = p[a + 3 + k] = (p[a + k] + p[a + 3 + k]) / 2; }
    this.normals(); this.aP.needsUpdate = true; this.aN.needsUpdate = true;
  }
}
/** capa: presa à linha que vai de um fecho ao outro por trás do pescoço, passa por cima dos ombros e cai nas costas */
export class Capa extends Coat {
  PR = 3; teto = 0; osso = 'Spine2'; livre = true; // as três primeiras linhas assentam nos ombros e movem-se com eles
  constructor(rig, data) { super(rig, data, .3); this.refaz(rig, data.capa, data); }
  refaz(rig, d, data) {
    const NC = this.NC = d.n, NR = this.NR = d.r, N = this.N = NC * NR, si = data.get(d.si), sw = data.get(d.sw); for (const k of ['p', 'o', 'nr', 'rest', 'tgt']) this[k] = new Float32Array(N * 3); this.out = new Float32Array(NC * 3); this.rest.set(data.get(d.rest)); this.slit = 0; this.mid = -9;
    this.pin = []; for (let i = 0; i < NC * this.PR; i++) this.pin.push([0, 1, 2, 3].map((m) => [si[i * 4 + m], sw[i * 4 + m]]).filter((e) => e[1] > .01));
    const C = [], x = this.rest, D = (a, b) => Math.hypot(x[a * 3] - x[b * 3], x[a * 3 + 1] - x[b * 3 + 1], x[a * 3 + 2] - x[b * 3 + 2]), add = (a, b, k, f = 1) => C.push([a, b, D(a, b) * f, k]), id = (i, j) => j * NC + i;
    for (let j = 1; j < NR; j++) for (let i = 0; i < NC; i++) { add(id(i, j - 1), id(i, j), 1); if (i < NC - 1) { add(id(i, j), id(i + 1, j), 1, 1 + .09 * Math.min(1, j / 6)); add(id(i, j - 1), id(i + 1, j), .3); add(id(i + 1, j - 1), id(i, j), .3); } if (j > 1) add(id(i, j - 2), id(i, j), i < 2 || i > NC - 3 ? .7 : .30); if (j > 3) add(id(i, j - 4), id(i, j), .10); if (i < NC - 2) add(id(i, j), id(i + 2, j), .30); if (i < NC - 5 && j > 3) add(id(i, j), id(i + 5, j), .16); if (i < 1 && j > 3) { add(id(0, j), id(NC >> 1, j), .10); add(id(NC >> 1, j), id(NC - 1, j), .10); } }
    this.ca = new Uint16Array(C.map((c) => c[0])); this.cb = new Uint16Array(C.map((c) => c[1])); this.cl = new Float32Array(C.map((c) => c[2])); this.ck = new Float32Array(C.map((c) => c[3])); this.tether = new Float32Array(N); for (let i = 0; i < NC; i++) { let l = 0; for (let j = this.PR; j < NR; j++) { l += D(id(i, j - 1), id(i, j)); this.tether[id(i, j)] = l * 1.03; } }
    const idx = []; for (let j = 0; j < NR - 1; j++) for (let i = 0; i < NC - 1; i++) { const a = id(i, j), b = a + 1, c = a + NC, e = c + 1; idx.push(a, c, b, b, c, e); } this.quads = idx; const g = this.geo = new T.BufferGeometry(), uv = new Float32Array(N * 2); for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) { uv[id(i, j) * 2] = i / (NC - 1); uv[id(i, j) * 2 + 1] = j / (NR - 1); }
    g.setAttribute('position', this.aP = new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', this.aN = new T.BufferAttribute(this.nr, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3(), 9); this.nasce(rig);
  }
  capsulas() { const P = this.rig.P, I = this.I, C = []; for (const s of ['Left', 'Right']) C.push(cap(P, I, s + 'UpLeg', s + 'Arm', .118, .070, 0, 2, 1), cap(P, I, s + 'UpLeg', s + 'Leg', .100, .075, 0, 4, 1), cap(P, I, s + 'Leg', s + 'Foot', .078, .055, 0, 6, 1), cap(P, I, s + 'Arm', s + 'ForeArm', .064, .052, 0, 1), cap(P, I, s + 'ForeArm', s + 'Hand', .052, .045, .5, 3)); C.push(cap(P, I, 'LeftArm', 'RightArm', .066, .066, 0, 1, 0), cap(P, I, 'Neck', 'Head', .062, .10, .8, 1, 0)); return C; }
  foras() { const { out, rest, NC, NR } = this, H0 = this.v, o = (NR - 6) * NC; for (let c = 0; c < NC; c++) H0.set(rest[(o + c) * 3] * .5, 0, rest[(o + c) * 3 + 2] - .02).normalize().applyQuaternion(this.rig.G[this.I.Spine1]).toArray(out, c * 3); }
}
