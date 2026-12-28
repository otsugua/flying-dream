// Esqueleto e poses. As poses são rotações locais relativas a uma pose em T canónica.
import * as T from 'three';
import { clamp, lerp } from './util.js';
const V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
export function parse(bytes) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), n = new DataView(buf).getUint32(0, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const A = { '<f4': Float32Array, '|i1': Int8Array, '|u1': Uint8Array, '<u2': Uint16Array, '<i2': Int16Array };
  j.get = ([o, len, t]) => new A[t](buf, 4 + n + o, len); return j;
}
const frame = (d, h) => { const x = d.clone().normalize(), z = h.clone().addScaledVector(x, -h.dot(x)).normalize(), y = V().crossVectors(z, x); return new T.Matrix4().makeBasis(x, y, z); };
export const between = (d0, h0, d1, h1) => Q().setFromRotationMatrix(frame(d1, h1).multiply(frame(d0, h0).transpose()));
const eul = (e) => Q().setFromEuler(new T.Euler(e[0], e[1], e[2], 'YXZ'));

// Mãos: 5 dedos × [raiz, meio, ponta, abertura]; no polegar [oposição, base, meio, ponta]. Radianos sobre a mão estendida.
const DEDOS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
export const HANDS = Object.fromEntries(Object.entries({
  solta: [.38, .10, .22, .24, .24, .38, .20, .03, .36, .48, .25, .0, .44, .56, .29, -.03, .46, .56, .29, -.09],   // relaxada, pendente
  aberta: [.10, -.16, .02, .04, .02, .08, .05, .15, -.03, .10, .06, .02, .0, .12, .07, -.10, .02, .14, .08, -.25], // travar: dedos afastados
  asa: [.22, -.02, .10, .10, .02, .14, .08, .07, .13, .22, .12, .0, .19, .27, .14, -.045, .12, .24, .12, -.15],     // planar: dedos longos, em leque suave
  seta: [.66, .30, .22, .14, .10, .13, .07, -.10, .12, .15, .08, .0, .15, .17, .09, .09, .19, .20, .11, .17],       // rápido: juntos, a cortar o ar
  danca: [.34, .02, .16, .16, .04, .20, .14, .06, .26, .36, .20, .0, .34, .42, .22, -.04, .20, .34, .18, -.15],     // pairar: mão de bailarino
  punho: [.80, .12, .52, .86, 1.36, 1.66, .92, -.01, 1.42, 1.70, .92, .0, 1.46, 1.68, .90, .015, 1.48, 1.60, .88, .03],
  corrida: [.80, .24, .42, .45, .82, 1.12, .58, .0, .92, 1.20, .62, .0, .98, 1.22, .62, .0, 1.0, 1.16, .60, -.03],
  apoio: [.16, -.10, .10, .06, -.12, .30, .16, .12, -.10, .34, .18, .02, -.06, .34, .18, -.08, .0, .32, .16, -.20],  // palma no chão / contra o ar
}).map(([k, v]) => [k, new Float32Array(v)]));
export const mao = (c) => { if (c instanceof Float32Array) return c; if (typeof c === 'string') return HANDS[c]; const o = new Float32Array(20); for (let i = 0; i < c.length; i += 2) { const h = HANDS[c[i]]; for (let k = 0; k < 20; k++) o[k] += h[k] * c[i + 1]; } return o; };

export class Rig {
  constructor(data) {
    this.B = data.bones; this.n = this.B.length; this.ix = Object.fromEntries(this.B.map((b, i) => [b.n, i])); this.head = this.B.map((b) => V(...b.h)); const I = this.ix;
    // correção da pose de repouso (A) para a pose em T
    this.C = this.B.map(() => Q()); const child = { Arm: 'ForeArm', ForeArm: 'Hand', UpLeg: 'Leg', Leg: 'Foot' };
    for (const s of ['Left', 'Right']) { const x = s === 'Left' ? 1 : -1;
      for (const [k, c] of Object.entries(child)) { const d = this.head[I[s + c]].clone().sub(this.head[I[s + k]]).normalize(); this.C[I[s + k]].setFromUnitVectors(d, k.includes('Leg') ? V(0, -1, 0) : V(x, 0, 0)); }
      const h = this.C[I[s + 'ForeArm']], mid = this.head[I[s + 'HandMiddle1']].clone().sub(this.head[I[s + 'Hand']]).normalize(); this.C[I[s + 'Hand']].setFromUnitVectors(mid, V(x, 0, 0)); void h;
      for (const b of this.B) if (b.n.startsWith(s + 'Hand') && b.n !== s + 'Hand') this.C[I[b.n]].copy(this.C[I[s + 'Hand']]); }
    // eixos reais dos dedos: a palma fica exatamente virada para baixo na pose em T
    this.fing = []; this.isF = this.B.map((b) => /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(b.n));
    for (const [si, s] of ['Left', 'Right'].entries()) { const x = si ? -1 : 1, H = I[s + 'Hand'], at = (n) => this.head[I[s + 'Hand' + n]].clone().sub(this.head[H]).applyQuaternion(this.C[H]); const n = V().crossVectors(at('Index1'), at('Pinky1')).multiplyScalar(-x); const roll = Math.atan2(n.z, -n.y); const fix = Q().setFromAxisAngle(V(1, 0, 0), roll); this.C[H].premultiply(fix); for (const b of this.B) if (b.n.startsWith(s + 'Hand') && b.n !== s + 'Hand') this.C[I[b.n]].copy(this.C[H]);
      const pn = V(0, -1, 0); DEDOS.forEach((d, k) => { const j = [1, 2, 3].map((q) => I[s + 'Hand' + d + q]), dir = at(d + 2).sub(at(d + 1)).normalize(); let ax; if (k === 0) { const pad = V(0, -.55, -.83); pad.addScaledVector(dir, -pad.dot(dir)).normalize(); ax = V().crossVectors(dir, pad).normalize(); } else { dir.y = 0; dir.normalize(); ax = V().crossVectors(dir, pn).normalize(); if (k > 2) ax.applyAxisAngle(V(0, 1, 0), x * (k - 2) * -.05); } this.fing.push({ si, k, j, ax, op: V(1, 0, 0), sp: V(0, -x, 0) }); }); }
    this.leg = this.head[I.LeftUpLeg].y - this.head[I.LeftFoot].y; this.hip = this.head[0].y;
    this.cur = this.B.map(() => Q()); this.G = this.B.map(() => Q()); this.R = this.B.map(() => Q()); this.P = this.B.map(() => V()); this.mats = new Float32Array(this.n * 12); this.dq = new Float32Array(this.n * 12); this.act = new Float32Array(this.n); this.B.forEach((b, i) => { this.dq[i * 12 + 10] = /Shoulder|Spine2|Neck/.test(b.n) ? .15 : /(Left|Right)Arm$/.test(b.n) ? .35 : /UpLeg|Hips/.test(b.n) ? .4 : 1; }); this.tmp = this.B.map(() => Q());
    this.clips = {}; for (const k in data.clips) this.clips[k] = this.clip(data.clips[k], data); for (const k of ['walk', 'jog', 'run', 'sprint']) this.clips[k].stride = this.passo(this.clips[k]);
    for (const k of ['trava', 'arranca']) this.clips[k].espelho = this.clips[k].frames.map((f) => this.espelho(f));
  }
  clip(c, data) {
    const q = data.get(c.q), hip = data.get(c.hip), nb = c.bones.length, frames = []; let my = 0; for (let f = 0; f < c.n; f++) my += hip[f * 3 + 1] / c.n;
    for (let f = 0; f < c.n; f++) { const G = this.B.map(() => null); for (let b = 0; b < nb; b++) { const o = (f * nb + b) * 4; G[c.bones[b]] = new T.Quaternion(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize(); } this.arrumaMaos(G); const L = this.toLocal(G); frames.push(L); }
    // fase 0 = coxa esquerda mais à frente
    let best = 0, bv = -9; const t = V(); for (let f = 0; f < c.n; f++) { t.set(0, -1, 0).applyQuaternion(frames[f][0]).set(0, -1, 0).applyQuaternion(frames[f][this.ix.LeftUpLeg]); if (t.z > bv) { bv = t.z; best = f; } }
    return { n: c.n, frames, yaw: c.yaw, v: c.v, off: best / c.n, dur: c.dur, stride: c.speed * this.leg * c.dur, hip: Array.from({ length: c.n }, (_, f) => [hip[f * 3] * this.leg, (hip[f * 3 + 1] - my) * this.leg, hip[f * 3 + 2] * this.leg]) };
  }
  arrumaMaos(G) { // a captura não tem mãos fiáveis: antebraço e pulso seguem o plano do cotovelo, palma virada para o corpo
    const I = this.ix, v = V(); for (const s of ['Left', 'Right']) { const x = s === 'Left' ? 1 : -1, d0 = V(x, 0, 0), a = d0.clone().applyQuaternion(G[I[s + 'Arm']]), f = d0.clone().applyQuaternion(G[I[s + 'ForeArm']]), hn = v.crossVectors(a, f).clone(); if (hn.length() < .12) hn.copy(V(0, -x, 0).applyQuaternion(G[I[s + 'ForeArm']])); hn.normalize(); const pal = V(-x, -.12, -.28 - .35 * Math.max(0, f.z)), el = between(d0, V(0, -x, 0), f, hn), pl = between(d0, V(0, -1, 0), f, pal); G[I[s + 'ForeArm']] = el.slerp(pl, .5); const h = f.clone(); h.x -= x * .05; h.z += .06; G[I[s + 'Hand']] = between(d0, V(0, -1, 0), h.normalize(), pal); }
  }
  toLocal(G) { // globais → locais; ossos em falta herdam
    const L = this.B.map(() => Q()), g = []; this.B.forEach((b, i) => { const p = b.p >= 0 ? g[b.p] : Q(); if (G[i]) { g[i] = G[i].clone(); L[i].copy(p).invert().multiply(G[i]); } else g[i] = p.clone(); }); return L;
  }
  /** escreve os dedos em `cur` a partir de 40 valores (esquerda, direita) */
  dedos(h) {
    const q = this.qa ||= Q(), w = this.qb ||= Q(); for (const f of this.fing) { const o = f.si * 20 + f.k * 4, a = h[o], b = h[o + 1], c = h[o + 2], d = h[o + 3], cur = this.cur;
      if (f.k === 0) { cur[f.j[0]].setFromAxisAngle(f.op, a * .9).multiply(q.setFromAxisAngle(f.ax, b)); cur[f.j[1]].setFromAxisAngle(f.ax, c); cur[f.j[2]].setFromAxisAngle(f.ax, d); }
      else { const e = d * (1 - Math.min(1, Math.max(0, a) * .75)); cur[f.j[0]].setFromAxisAngle(f.sp, e).multiply(w.setFromAxisAngle(f.ax, a)); cur[f.j[1]].setFromAxisAngle(f.ax, b); cur[f.j[2]].setFromAxisAngle(f.ax, c); } }
  }
  espelho(L) { const o = L.map(() => Q()); this.B.forEach((b, i) => { const n = b.n.startsWith('Left') ? 'Right' + b.n.slice(4) : b.n.startsWith('Right') ? 'Left' + b.n.slice(5) : b.n, q = L[i]; o[this.ix[n]].set(q.x, -q.y, -q.z, q.w); }); if (!L.hand) return o; o.hand = new Float32Array(40); o.hand.set(L.hand.subarray(20), 0); o.hand.set(L.hand.subarray(0, 20), 20); return o; }
  /** pose por direções no espaço do corpo. Membros: {a: braço, f: antebraço, p: palma, c: dedos} e {t: coxa, s: canela, k: ponta do pé} */
  pose(o) {
    const G = this.B.map(() => null), I = this.ix, sp = o.spine || [0, 0, 0]; const h = eul(o.hips || [0, 0, 0]); G[0] = h; const s3 = eul(sp.map((v) => v / 3));
    G[I.Spine] = h.clone().multiply(s3); G[I.Spine1] = G[I.Spine].clone().multiply(s3); G[I.Spine2] = G[I.Spine1].clone().multiply(s3); G[I.Neck] = G[I.Spine2].clone().multiply(eul((o.head || [0, 0, 0]).map((v) => v * .4))); G[I.Head] = G[I.Neck].clone().multiply(eul((o.head || [0, 0, 0]).map((v) => v * .6)));
    const hand = new Float32Array(40); for (const s of ['Left', 'Right']) {
      const x = s === 'Left' ? 1 : -1, m = s === 'Right' && !o.R ? -1 : 1, A = s === 'Left' ? o.L : (o.R || o.L), v = (a, k = m) => V(a[0] * k, a[1], a[2]).normalize();
      const d0 = V(x, 0, 0), h0 = V(0, -x, 0), d = v(A.a), e = v(A.f || A.a); let hn = V().crossVectors(d, e); if (hn.length() < .06) hn = V().crossVectors(d, A.e ? v(A.e) : V(0, 0, 1)); if (hn.length() < .06) hn = h0.clone(); hn.normalize();
      const lift = clamp(d.y, -.3, 1) * .42; G[I[s + 'Shoulder']] = G[I.Spine2].clone().multiply(Q().setFromAxisAngle(V(0, 0, x), Math.max(lift, -.05))).multiply(Q().setFromAxisAngle(V(0, x, 0), -d.z * .22));
      G[I[s + 'Arm']] = between(d0, h0, d, hn); G[I[s + 'ForeArm']] = between(d0, h0, e, hn); const hd = v(A.h || A.f || A.a); G[I[s + 'Hand']] = A.p ? between(d0, V(0, -1, 0), hd, v(A.p)) : between(d0, h0, hd, hn);
      if (A.p) { const f = G[I[s + 'ForeArm']], w = G[I[s + 'Hand']]; const alt = between(d0, V(0, -1, 0), e, v(A.p)); f.slerp(alt, .45); void w; } hand.set(mao(A.c || 'solta'), s === 'Left' ? 0 : 20);
      const Lg = s === 'Left' ? o.LL : (o.RL || o.LL), ml = s === 'Right' && !o.RL ? -1 : 1, t = v(Lg.t, ml), sh = v(Lg.s || Lg.t, ml); let kn = V().crossVectors(t, sh); if (kn.length() < .06) kn = V(1, 0, 0); kn.normalize(); if (kn.x < 0) kn.negate(); const l0 = V(0, -1, 0), k0 = V(1, 0, 0);
      G[I[s + 'UpLeg']] = between(l0, k0, t, kn); G[I[s + 'Leg']] = between(l0, k0, sh, kn); G[I[s + 'Foot']] = G[I[s + 'Leg']].clone().multiply(Q().setFromAxisAngle(k0, Lg.k ?? .1)); G[I[s + 'ToeBase']] = G[I[s + 'Foot']].clone().multiply(Q().setFromAxisAngle(k0, Lg.b ?? 0));
    }
    const L = this.toLocal(G); L.hand = hand; return L;
  }
  sample(clip, ph, out) { ph = (ph + clip.off) % 1; if (ph < 0) ph += 1; const f = ph * clip.n, a = f | 0, b = (a + 1) % clip.n, t = f - a; for (let i = 0; i < this.n; i++) out[i].copy(clip.frames[a % clip.n][i]).slerp(clip.frames[b][i], t); const h = clip.hip[a % clip.n], k = clip.hip[b]; (this.hipS ||= [0, 0, 0]).forEach((_, i) => { this.hipS[i] = lerp(h[i], k[i], t); }); return this.hipS; }
  /** um gesto de uma só vez, u de 0 a 1; devolve o rumo da anca (rad) nesse instante, já espelhado */
  gesto(clip, u, esp, out) { const F = esp ? clip.espelho : clip.frames, f = clamp(u) * (clip.n - 1), a = Math.min(clip.n - 2, f | 0), t = f - a; for (let i = 0; i < this.n; i++) out[i].copy(F[a][i]).slerp(F[a + 1][i], t); return lerp(clip.yaw[a], clip.yaw[a + 1], t) * (esp ? -1 : 1); }
  /** cinemática direta a partir de `cur`, com raiz (posição da anca, rotação) */
  solve(rootP, rootQ) {
    const { B, G, R, P, C, head, cur, mats } = this, v = V(), m = mats; for (let i = 0; i < this.n; i++) {
      const p = B[i].p; if (p < 0) { G[i].copy(rootQ).multiply(cur[i]); P[i].copy(rootP); } else { G[i].copy(G[p]).multiply(cur[i]); P[i].copy(head[i]).sub(head[p]).applyQuaternion(R[p]).add(P[p]); }
      R[i].copy(G[i]).multiply(C[i]); const q = R[i], x = q.x, y = q.y, z = q.z, w = q.w, o = i * 12, h = head[i], t = P[i];
      const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), k = 2 * (y * z + w * x), l = 1 - 2 * (x * x + y * y);
      m[o] = a; m[o + 1] = b; m[o + 2] = c; m[o + 3] = t.x - (a * h.x + b * h.y + c * h.z); m[o + 4] = d; m[o + 5] = e; m[o + 6] = f; m[o + 7] = t.y - (d * h.x + e * h.y + f * h.z); m[o + 8] = g; m[o + 9] = k; m[o + 10] = l; m[o + 11] = t.z - (g * h.x + k * h.y + l * h.z);
    } void v;
  }
  /** posição de um osso solto cuja rotação já está em R */
  poeOsso(i) { const p = this.B[i].p, h = this.head[i], t = this.P[i].copy(h).sub(this.head[p]).applyQuaternion(this.R[p]).add(this.P[p]), q = this.R[i], x = q.x, y = q.y, z = q.z, w = q.w, o = i * 12, m = this.mats; this.G[i].copy(q); const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), k = 2 * (y * z + w * x), l = 1 - 2 * (x * x + y * y); m[o] = a; m[o + 1] = b; m[o + 2] = c; m[o + 3] = t.x - (a * h.x + b * h.y + c * h.z); m[o + 4] = d; m[o + 5] = e; m[o + 6] = f; m[o + 7] = t.y - (d * h.x + e * h.y + f * h.z); m[o + 8] = g; m[o + 9] = k; m[o + 10] = l; m[o + 11] = t.z - (g * h.x + k * h.y + l * h.z); }
  /** quaterniões duais para o shader: a pele roda à volta das articulações sem perder volume */
  duais() {
    const { R, mats: m, dq: d } = this; for (let i = 0; i < this.n; i++) { const q = R[i], o = i * 12, x = m[o + 3], y = m[o + 7], z = m[o + 11]; d[o] = q.x; d[o + 1] = q.y; d[o + 2] = q.z; d[o + 3] = q.w; d[o + 4] = .5 * (x * q.w + y * q.z - z * q.y); d[o + 5] = .5 * (y * q.w + z * q.x - x * q.z); d[o + 6] = .5 * (z * q.w + x * q.y - y * q.x); d[o + 7] = -.5 * (x * q.x + y * q.y + z * q.z); }
  }
  passo(clip) { // metros por ciclo que deixam o pé apoiado parado no chão
    const I = V(), q = Q(), S = this.B.map(() => Q()), z = [], n = 80; const keep = this.cur.map((c) => c.clone()); for (let f = 0; f <= n; f++) { this.sample(clip, f / n, S); this.cur.forEach((c, i) => c.copy(S[i])); this.solve(I, q); z.push(['Left', 'Right'].map((s) => { const p = this.P[this.ix[s + 'ToeBase']]; return [p.y, p.z]; })); } this.cur.forEach((c, i) => c.copy(keep[i]));
    const v = []; for (let f = 1; f <= n; f++) for (const s of [0, 1]) { const o = 1 - s; if (z[f][s][0] < z[f][o][0] - .02 && z[f - 1][s][0] < z[f - 1][o][0] - .02) { const d = (z[f - 1][s][1] - z[f][s][1]) * n; if (d > 0) v.push(d); } } v.sort((a, b) => a - b); return v.length ? v[v.length >> 1] : clip.stride;
  }
  /** leva o tornozelo a `T` dobrando anca e joelho no plano em que já estão; `S` desloca a raiz */
  perna(s, T, S, w = 1, m = ['UpLeg', 'Leg', 'Foot']) {
    const { G, P, cur, ix, B } = this, u = ix[s + m[0]], l = ix[s + m[1]], f = ix[s + m[2]], H = P[u].clone().add(S), K = P[l].clone().add(S), A = P[f].clone().add(S), t = A.clone().lerp(T, w), l1 = K.distanceTo(H), l2 = A.distanceTo(K), D = t.sub(H), mx = l1 + l2, d0 = A.distanceTo(H), s0 = Math.max(d0, mx * .975); let d = D.length(); if (d > s0) { const g = mx * .9995 - s0, n = s0 + (g > 1e-5 ? g * (1 - Math.exp(-(d - s0) / g)) : 0); D.multiplyScalar(n / d); d = n; } /* limite suave: o joelho nunca estala */ const dir = D.clone().divideScalar(d), o = A.clone().sub(H).normalize(), k = K.clone().sub(H), b = k.clone().addScaledVector(o, -k.dot(o)), fw = V(0, 0, 1).applyQuaternion(G[ix.Hips]); b.addScaledVector(fw, Math.max(0, .05 - b.length())); b.addScaledVector(dir, -b.dot(dir)).normalize();
    const a = clamp((l1 * l1 + d * d - l2 * l2) / (2 * d), -l1, l1), e = Math.sqrt(Math.max(0, l1 * l1 - a * a)), K2 = H.clone().addScaledVector(dir, a).addScaledVector(b, e), E = H.clone().add(D), gu = Q().setFromUnitVectors(k.normalize(), K2.clone().sub(H).normalize()).multiply(G[u]), gl = Q().setFromUnitVectors(A.clone().sub(K).normalize(), E.sub(K2).normalize()).multiply(G[l]);
    cur[u].copy(G[B[u].p]).invert().multiply(gu); cur[l].copy(gu).invert().multiply(gl); cur[f].copy(gl).invert().multiply(G[f]);
  }
  xf(bone, p, out) { const o = bone * 12, m = this.mats; return out.set(m[o] * p.x + m[o + 1] * p.y + m[o + 2] * p.z + m[o + 3], m[o + 4] * p.x + m[o + 5] * p.y + m[o + 6] * p.z + m[o + 7], m[o + 8] * p.x + m[o + 9] * p.y + m[o + 10] * p.z + m[o + 11]); }
}
export function makePoses(r) {
  const P = {};
  P.stand = r.pose({ spine: [.02, 0, 0], head: [-.02, 0, 0], L: { a: [.17, -1, -.03], f: [.08, -1, .16], h: [.03, -1, .22], p: [-1, 0, -.25], c: 'solta' }, R: { a: [-.19, -1, .0], f: [-.09, -1, .20], h: [-.03, -1, .24], p: [1, 0, -.25], c: 'solta' }, LL: { t: [.10, -1, .02], s: [.055, -1, -.03], k: 0 } });
  // pairar: braços a flutuar em arco, cotovelos soltos, pulsos caídos e dedos longos
  P.hover = r.pose({ spine: [-.09, .05, .05], head: [.07, -.05, -.04], L: { a: [.74, -1, -.06], f: [.50, -.86, .46], h: [.66, -.80, .20], p: [-.42, -.75, .12], c: 'danca' }, R: { a: [-.50, -1, -.26], f: [-.36, -1, .16], h: [-.54, -1, .02], p: [.5, -.7, .10], c: 'danca' }, LL: { t: [.13, -1, .66], s: [.05, -1, -.52], k: .88 }, RL: { t: [-.09, -1, -.08], s: [-.06, -1, -.32], k: 1.06 } });
  // 2 e 4 da folha: braços abertos para trás, peito aberto, um joelho dobrado
  P.glide = r.pose({ spine: [-.26, .03, .0], head: [-.42, -.02, 0], L: { a: [.80, -.64, -.40], f: [.66, -.86, -.12], h: [.80, -.84, -.30], p: [.12, -.42, -1], c: 'asa' }, R: { a: [-.72, -.74, -.44], f: [-.58, -.94, -.14], h: [-.72, -.92, -.30], p: [-.10, -.40, -1], c: 'asa' }, LL: { t: [.10, -1, .02], s: [.07, -1, -.14], k: 1.02 }, RL: { t: [-.13, -1, .34], s: [-.08, -1, -.52], k: .98 } });
  P.fast = r.pose({ spine: [-.20, 0, 0], head: [-.62, 0, 0], L: { a: [.40, -1, -.36], f: [.25, -1, -.18], h: [.22, -1, -.26], p: [-.55, .1, -.95], c: 'seta' }, R: { a: [-.38, -1, -.40], f: [-.23, -1, -.24], h: [-.20, -1, -.30], p: [.55, .1, -.95], c: 'seta' }, LL: { t: [.055, -1, -.02], s: [.035, -1, -.07], k: 1.16 }, RL: { t: [-.055, -1, .05], s: [-.035, -1, -.16], k: 1.16 } });
  // 1: punho à frente
  P.boost = r.pose({ spine: [-.16, -.18, .05], head: [-.62, .1, 0], L: { a: [.42, -1, -.34], f: [.30, -1, -.02], p: [-.9, 0, -.5], c: 'punho' }, R: { a: [-.20, 1, .20], f: [.02, 1, .08], h: [.03, 1, .06], p: [.1, .1, 1], c: 'punho' }, LL: { t: [.07, -1, .0], s: [.05, -1, -.08], k: 1.16 }, RL: { t: [-.11, -1, .40], s: [-.07, -1, -.52], k: 1.10 } });
  P.brake = r.pose({ spine: [.10, .05, 0], head: [.14, -.05, 0], L: { a: [1, -.10, .10], f: [.80, .36, .50], h: [.62, .60, .38], p: [.12, -.25, 1], c: 'aberta' }, R: { a: [-1, -.24, .16], f: [-.86, .18, .52], h: [-.68, .46, .40], p: [-.12, -.25, 1], c: 'aberta' }, LL: { t: [.22, -1, .56], s: [.12, -1, -.10], k: .25 }, RL: { t: [-.18, -1, .24], s: [-.10, -1, -.36], k: .5 } });
  P.down = r.pose({ spine: [.02, 0, .03], head: [.26, 0, -.02], L: { a: [1, -.34, -.10], f: [.92, -.24, .26], h: [1, .10, .20], p: [.08, -1, .12], c: 'aberta' }, R: { a: [-1, -.46, -.06], f: [-.92, -.34, .28], h: [-1, .02, .24], p: [-.08, -1, .12], c: ['aberta', .6, 'asa', .4] }, LL: { t: [.11, -1, .18], s: [.07, -1, -.24], k: .62 }, RL: { t: [-.10, -1, .44], s: [-.06, -1, -.44], k: .55 } });
  P.up = r.pose({ spine: [-.12, .10, -.06], head: [-.44, .05, .03], L: { a: [.34, -1, -.16], f: [.30, -1, .10], h: [.36, -1, .0], p: [-.7, -.2, -.6], c: 'danca' }, R: { a: [-.24, 1, .26], f: [-.06, 1, .12], h: [-.04, 1, .10], p: [.3, .1, 1], c: 'seta' }, LL: { t: [.06, -1, -.06], s: [.04, -1, -.16], k: 1.16 }, RL: { t: [-.09, -1, .40], s: [-.05, -1, -.52], k: 1.08 } });
  // procurar o chão antes de aterrar
  P.reach = r.pose({ spine: [.08, 0, 0], head: [.40, 0, 0], L: { a: [.80, -.80, -.06], f: [.66, -.90, .30], h: [.80, -.62, .30], p: [.0, -1, .10], c: 'apoio' }, R: { a: [-.74, -.88, .0], f: [-.60, -1, .32], h: [-.74, -.74, .34], p: [.0, -1, .10], c: 'apoio' }, LL: { t: [.12, -1, .28], s: [.07, -1, -.10], k: .30 }, RL: { t: [-.12, -1, .06], s: [-.07, -1, -.20], k: .52 } });
  P.crouch = r.pose({ hips: [.42, 0, 0], spine: [.30, 0, 0], head: [-.42, 0, 0], L: { a: [.45, -1, -.62], f: [.34, -1, .02], h: [.34, -1, -.22], p: [-.6, -.1, -1], c: ['aberta', .5, 'solta', .5] }, LL: { t: [.26, -.62, .78], s: [.06, -1, -.52], k: -.42 } });
  P.kneel = r.pose({ hips: [.40, 0, 0], spine: [.42, 0, 0], head: [-.40, 0, 0], L: { a: [.9, -.35, -.55], f: [.8, -.42, -.25], h: [.9, -.2, -.3], p: [0, -1, 0], c: 'aberta' }, R: { a: [-.22, -1, .42], f: [-.06, -1, .26], p: [0, -.2, 1], c: 'punho' }, LL: { t: [.34, -.18, .95], s: [.05, -1, -.16], k: .05 }, RL: { t: [-.22, -.98, .12], s: [-.05, -.12, -1], k: .15, b: -.5 } });
  P.soft = r.pose({ hips: [.16, 0, 0], spine: [.14, 0, 0], head: [-.14, 0, 0], L: { a: [.62, -1, -.26], f: [.50, -1, .16], h: [.72, -.9, .14], p: [-.2, -1, .05], c: 'apoio' }, R: { a: [-.54, -1, -.20], f: [-.44, -1, .22], h: [-.64, -.95, .20], p: [.2, -1, .05], c: ['apoio', .6, 'solta', .4] }, LL: { t: [.16, -.9, .46], s: [.05, -1, -.36], k: -.16 }, RL: { t: [-.16, -.95, .30], s: [-.05, -1, -.30], k: -.10 } });
  // inverter o sentido no ar: peito aberto a travar, ombros já virados para o novo rumo, pernas levadas pela inércia
  P.vira = r.pose({ spine: [.02, .44, -.10], head: [.06, .42, 0], L: { a: [.95, -.30, -.22], f: [.92, .10, .10], h: [.80, .42, .10], p: [.10, -.45, .9], c: 'aberta' }, R: { a: [-.62, -.52, .58], f: [-.16, -.18, 1], h: [-.06, .22, 1], p: [.25, -.7, .6], c: ['aberta', .7, 'solta', .3] }, LL: { t: [.10, -.78, .62], s: [.06, -1, -.06], k: .52 }, RL: { t: [-.18, -.60, .78], s: [-.10, -1, -.34], k: .62 } });
  // ao volante: costas no banco, pernas esticadas para os pedais, braços em frente (as mãos vão depois para o volante)
  P.festas = r.pose({ hips: [.30, 0, 0], spine: [.42, 0, 0], head: [-.12, 0, 0], L: { a: [.20, -1, .30], f: [-.20, -.40, 1], h: [-.2, -.35, 1], p: [0, -1, .1], c: 'solta' }, R: { a: [-.16, -.7, .75], f: [.10, -.35, 1], h: [.05, -.3, 1], p: [0, -1, 0], c: 'solta' }, LL: { t: [.20, -.10, .97], s: [.03, -1, -.10], k: .05 }, RL: { t: [-.18, -.97, .16], s: [-.04, -.14, -1], k: .15, b: -.5 } });
  P.festasB = r.pose({ hips: [.62, 0, 0], spine: [.80, -.10, 0], head: [-.42, 0, 0], L: { a: [.20, -1, .30], f: [-.20, -.40, 1], h: [-.2, -.35, 1], p: [0, -1, .1], c: 'solta' }, R: { a: [-.16, -.7, .75], f: [.10, -.35, 1], h: [.05, -.3, 1], p: [0, -1, 0], c: 'solta' }, LL: { t: [.20, -.10, .97], s: [.03, -1, -.10], k: .05 }, RL: { t: [-.18, -.97, .16], s: [-.04, -.14, -1], k: .15, b: -.5 } });
  P.conduz = r.pose({ hips: [-.20, 0, 0], spine: [.10, 0, 0], head: [.10, 0, 0], L: { a: [.24, -.55, .60], f: [-.08, .30, 1], h: [-.1, .2, 1], p: [-1, 0, 0], c: 'punho' }, R: { a: [-.24, -.55, .60], f: [.08, .30, 1], h: [.1, .2, 1], p: [1, 0, 0], c: 'punho' }, LL: { t: [.16, .16, .97], s: [.02, -.62, .78], k: .1 }, RL: { t: [-.10, .13, .98], s: [-.02, -.58, .81], k: .1 } });
  // sentado na beira: mãos no parapeito, pernas para fora
  P.senta = r.pose({ hips: [-.06, 0, 0], spine: [.16, .02, 0], head: [.02, 0, 0], L: { a: [.50, -1, -.42], f: [.02, -1, .32], h: [.12, -.16, .9], p: [0, -1, -.15], c: 'apoio' }, R: { a: [-.48, -1, -.46], f: [-.02, -1, .30], h: [-.16, -.16, .9], p: [0, -1, -.15], c: 'apoio' }, LL: { t: [.13, -.16, .97], s: [.05, -1, .02], k: .45 }, RL: { t: [-.15, -.20, .96], s: [-.03, -1, -.14], k: .60 } });
  // queda de costas: tudo solto, o ar empurra braços e pernas para a frente do corpo
  P.queda = r.pose({ spine: [.14, .03, 0], head: [-.16, .04, 0], L: { a: [.80, .10, .62], f: [.46, .34, .82], h: [.30, .55, .78], p: [-.5, -.5, .5], c: 'solta' }, R: { a: [-.86, -.16, .56], f: [-.54, .20, .84], h: [-.34, .46, .82], p: [.5, -.5, .5], c: 'solta' }, LL: { t: [.16, -.82, .56], s: [.10, -.96, .10], k: .75 }, RL: { t: [-.14, -.94, .36], s: [-.10, -.98, -.14], k: .85 } });
  for (const k of ['hover', 'glide', 'boost', 'down', 'up', 'vira']) P[k + 'M'] = r.espelho(P[k]);
  return P;
}
/** uma volta de quatro tempos a dançar: 1 balanço com os antebraços, 2 mão no ar, 3 os dois braços em cima. f de 0 a 1 */
export function danca(rig, tipo, f) {
  const b = f * 4, dn = .5 + .5 * Math.cos(b * 6.2832), sw = Math.sin(b * Math.PI), s2 = Math.sin(b * Math.PI + .7), e = tipo === 3 ? .7 : 1, kb = .13 + .30 * dn, perna = (x, l) => { const lv = Math.max(0, l) * .34 * e, z = kb * .85 + lv, sz = -kb * .85 - lv * 1.25; return { t: [x * (.15 + .03 * dn), -1, z], s: [x * .10, -1, sz], k: Math.atan(sz) + lv * .8 }; };
  const o = { hips: [.03, .20 * sw * e, .07 * sw], spine: [.07 + .08 * dn, -.34 * sw * e, -.10 * sw], head: [(tipo === 3 ? -.18 : .02) + .13 * dn, .14 * sw, .05 * sw], LL: perna(1, -sw), RL: perna(-1, sw) };
  if (tipo === 1) { o.L = { a: [.46, -1, .02 + .22 * s2], f: [.10, .10 + .42 * s2, 1], p: [-.6, -.6, 0] }; o.R = { a: [-.46, -1, .02 - .22 * s2], f: [-.10, .10 - .42 * s2, 1], p: [.6, -.6, 0] }; }
  else if (tipo === 2) { o.L = { a: [.40, -1, .10 + .12 * sw], f: [-.05, .02 + .20 * dn, 1], p: [-.5, -.7, 0] }; o.R = { a: [-.50, .55, .42 - .12 * dn], f: [-.10 + .16 * sw, 1, .10 + .50 * dn], p: [.1, -.3, 1] }; }
  else { o.L = { a: [.62 + .16 * sw, .62, .16], f: [.12 + .42 * sw, 1, .14 + .14 * dn], p: [0, -.1, 1] }; o.R = { a: [-.62 + .16 * sw, .62, .16], f: [-.12 + .42 * sw, 1, .14 + .14 * dn], p: [0, -.1, 1] }; }
  return rig.pose(o);
}
