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
const between = (d0, h0, d1, h1) => Q().setFromRotationMatrix(frame(d1, h1).multiply(frame(d0, h0).transpose()));
const eul = (e) => Q().setFromEuler(new T.Euler(e[0], e[1], e[2], 'YXZ'));

export class Rig {
  constructor(data) {
    this.B = data.bones; this.n = this.B.length; this.ix = Object.fromEntries(this.B.map((b, i) => [b.n, i])); this.head = this.B.map((b) => V(...b.h)); const I = this.ix;
    // correção da pose de repouso (A) para a pose em T
    this.C = this.B.map(() => Q()); const child = { Arm: 'ForeArm', ForeArm: 'Hand', UpLeg: 'Leg', Leg: 'Foot' };
    for (const s of ['Left', 'Right']) { const x = s === 'Left' ? 1 : -1;
      for (const [k, c] of Object.entries(child)) { const d = this.head[I[s + c]].clone().sub(this.head[I[s + k]]).normalize(); this.C[I[s + k]].setFromUnitVectors(d, k.includes('Leg') ? V(0, -1, 0) : V(x, 0, 0)); }
      const h = this.C[I[s + 'ForeArm']], mid = this.head[I[s + 'HandMiddle1']].clone().sub(this.head[I[s + 'Hand']]).normalize(); this.C[I[s + 'Hand']].setFromUnitVectors(mid, V(x, 0, 0)); void h;
      for (const b of this.B) if (b.n.startsWith(s + 'Hand') && b.n !== s + 'Hand') this.C[I[b.n]].copy(this.C[I[s + 'Hand']]); }
    this.leg = this.head[I.LeftUpLeg].y - this.head[I.LeftFoot].y; this.hip = this.head[0].y;
    this.cur = this.B.map(() => Q()); this.G = this.B.map(() => Q()); this.R = this.B.map(() => Q()); this.P = this.B.map(() => V()); this.mats = new Float32Array(this.n * 12); this.tmp = this.B.map(() => Q());
    this.clips = {}; for (const k in data.clips) this.clips[k] = this.clip(data.clips[k], data);
  }
  clip(c, data) {
    const q = data.get(c.q), hip = data.get(c.hip), nb = c.bones.length, frames = []; let my = 0; for (let f = 0; f < c.n; f++) my += hip[f * 3 + 1] / c.n;
    for (let f = 0; f < c.n; f++) { const G = this.B.map(() => null); for (let b = 0; b < nb; b++) { const o = (f * nb + b) * 4; G[c.bones[b]] = new T.Quaternion(q[o], q[o + 1], q[o + 2], q[o + 3]).normalize(); } frames.push(this.toLocal(G, .5)); }
    // fase 0 = coxa esquerda mais à frente
    let best = 0, bv = -9; const t = V(); for (let f = 0; f < c.n; f++) { t.set(0, -1, 0).applyQuaternion(frames[f][0]).set(0, -1, 0).applyQuaternion(frames[f][this.ix.LeftUpLeg]); if (t.z > bv) { bv = t.z; best = f; } }
    return { n: c.n, frames, off: best / c.n, dur: c.dur, stride: c.speed * this.leg * c.dur, hipY: Array.from({ length: c.n }, (_, f) => (hip[f * 3 + 1] - my) * this.leg) };
  }
  toLocal(G, curl = .35) { // globais → locais; ossos em falta herdam
    const L = this.B.map(() => Q()), g = []; this.B.forEach((b, i) => { const p = b.p >= 0 ? g[b.p] : Q(); if (G[i]) { g[i] = G[i].clone(); L[i].copy(p).invert().multiply(G[i]); } else { this.finger(b.n, L[i], typeof curl === 'number' ? curl : curl[b.n.startsWith('Left') ? 0 : 1]); g[i] = p.clone().multiply(L[i]); } }); return L;
  }
  finger(n, q, c) { const m = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)(\d)$/.exec(n); if (!m) return; const s = m[1] === 'Left' ? 1 : -1, k = +m[3]; if (m[2] === 'Thumb') q.setFromAxisAngle(V(0, -s, .4 * s).normalize(), (k === 1 ? .1 : .35) * c + (k === 1 ? 0 : .12) * c); else { const e = { Index: .85, Middle: .95, Ring: 1.05, Pinky: 1.12 }[m[2]]; q.setFromAxisAngle(V(0, 0, -s), c * e * (k === 1 ? 1.15 : 1.35)); } }
  /** pose por direções no espaço do corpo. Membros: {a: braço, f: antebraço, p: palma, c: dedos} e {t: coxa, s: canela, k: ponta do pé} */
  pose(o) {
    const G = this.B.map(() => null), I = this.ix, sp = o.spine || [0, 0, 0]; const h = eul(o.hips || [0, 0, 0]); G[0] = h; const s3 = eul(sp.map((v) => v / 3));
    G[I.Spine] = h.clone().multiply(s3); G[I.Spine1] = G[I.Spine].clone().multiply(s3); G[I.Spine2] = G[I.Spine1].clone().multiply(s3); G[I.Neck] = G[I.Spine2].clone().multiply(eul((o.head || [0, 0, 0]).map((v) => v * .4))); G[I.Head] = G[I.Neck].clone().multiply(eul((o.head || [0, 0, 0]).map((v) => v * .6)));
    const curl = []; for (const s of ['Left', 'Right']) {
      const x = s === 'Left' ? 1 : -1, m = s === 'Right' && !o.R ? -1 : 1, A = s === 'Left' ? o.L : (o.R || o.L), v = (a, k = m) => V(a[0] * k, a[1], a[2]).normalize();
      const d0 = V(x, 0, 0), h0 = V(0, -x, 0), d = v(A.a), e = v(A.f || A.a); let hn = V().crossVectors(d, e); if (hn.length() < .06) hn = V().crossVectors(d, A.e ? v(A.e) : V(0, 0, 1)); if (hn.length() < .06) hn = h0.clone(); hn.normalize();
      const lift = clamp(d.y, -.3, 1) * .42; G[I[s + 'Shoulder']] = G[I.Spine2].clone().multiply(Q().setFromAxisAngle(V(0, 0, x), Math.max(lift, -.05))).multiply(Q().setFromAxisAngle(V(0, x, 0), -d.z * .22));
      G[I[s + 'Arm']] = between(d0, h0, d, hn); G[I[s + 'ForeArm']] = between(d0, h0, e, hn); const hd = v(A.h || A.f || A.a); G[I[s + 'Hand']] = A.p ? between(d0, V(0, -1, 0), hd, v(A.p)) : between(d0, h0, hd, hn);
      if (A.p) { const f = G[I[s + 'ForeArm']], w = G[I[s + 'Hand']]; const alt = between(d0, V(0, -1, 0), e, v(A.p)); f.slerp(alt, .45); void w; } curl.push(A.c ?? .35);
      const Lg = s === 'Left' ? o.LL : (o.RL || o.LL), ml = s === 'Right' && !o.RL ? -1 : 1, t = v(Lg.t, ml), sh = v(Lg.s || Lg.t, ml); let kn = V().crossVectors(t, sh); if (kn.length() < .06) kn = V(1, 0, 0); kn.normalize(); if (kn.x < 0) kn.negate(); const l0 = V(0, -1, 0), k0 = V(1, 0, 0);
      G[I[s + 'UpLeg']] = between(l0, k0, t, kn); G[I[s + 'Leg']] = between(l0, k0, sh, kn); G[I[s + 'Foot']] = G[I[s + 'Leg']].clone().multiply(Q().setFromAxisAngle(k0, Lg.k ?? .1)); G[I[s + 'ToeBase']] = G[I[s + 'Foot']].clone().multiply(Q().setFromAxisAngle(k0, Lg.b ?? 0));
    }
    return this.toLocal(G, curl);
  }
  sample(clip, ph, out) { ph = (ph + clip.off) % 1; if (ph < 0) ph += 1; const f = ph * clip.n, a = f | 0, b = (a + 1) % clip.n, t = f - a; for (let i = 0; i < this.n; i++) out[i].copy(clip.frames[a % clip.n][i]).slerp(clip.frames[b][i], t); return lerp(clip.hipY[a % clip.n], clip.hipY[b], t); }
  /** cinemática direta a partir de `cur`, com raiz (posição da anca, rotação) */
  solve(rootP, rootQ) {
    const { B, G, R, P, C, head, cur, mats } = this, v = V(), m = mats; for (let i = 0; i < this.n; i++) {
      const p = B[i].p; if (p < 0) { G[i].copy(rootQ).multiply(cur[i]); P[i].copy(rootP); } else { G[i].copy(G[p]).multiply(cur[i]); P[i].copy(head[i]).sub(head[p]).applyQuaternion(R[p]).add(P[p]); }
      R[i].copy(G[i]).multiply(C[i]); const q = R[i], x = q.x, y = q.y, z = q.z, w = q.w, o = i * 12, h = head[i], t = P[i];
      const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - w * z), c = 2 * (x * z + w * y), d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x), g = 2 * (x * z - w * y), k = 2 * (y * z + w * x), l = 1 - 2 * (x * x + y * y);
      m[o] = a; m[o + 1] = b; m[o + 2] = c; m[o + 3] = t.x - (a * h.x + b * h.y + c * h.z); m[o + 4] = d; m[o + 5] = e; m[o + 6] = f; m[o + 7] = t.y - (d * h.x + e * h.y + f * h.z); m[o + 8] = g; m[o + 9] = k; m[o + 10] = l; m[o + 11] = t.z - (g * h.x + k * h.y + l * h.z);
    } void v;
  }
  xf(bone, p, out) { const o = bone * 12, m = this.mats; return out.set(m[o] * p.x + m[o + 1] * p.y + m[o + 2] * p.z + m[o + 3], m[o + 4] * p.x + m[o + 5] * p.y + m[o + 6] * p.z + m[o + 7], m[o + 8] * p.x + m[o + 9] * p.y + m[o + 10] * p.z + m[o + 11]); }
}
export function makePoses(r) {
  const P = {};
  P.stand = r.pose({ spine: [.02, 0, 0], head: [-.02, 0, 0], L: { a: [.16, -1, -.02], f: [.07, -1, .14], p: [-1, 0, .05], c: .42 }, LL: { t: [.10, -1, .02], s: [.055, -1, -.03], k: 0 } });
  P.hover = r.pose({ spine: [-.07, 0, 0], head: [.10, 0, 0], L: { a: [.62, -1, -.16], f: [.46, -1, .20], p: [-.35, -.8, .1], c: .22 }, LL: { t: [.09, -1, .30], s: [.05, -1, -.42], k: .62 }, RL: { t: [-.09, -1, .06], s: [-.05, -1, -.16], k: .78 } });
  // 2 e 4 da folha: braços abertos para trás, peito aberto, um joelho dobrado
  P.glide = r.pose({ spine: [-.26, 0, 0], head: [-.42, 0, 0], L: { a: [.78, -.62, -.42], f: [.62, -.86, -.16], p: [.1, -.35, -1], c: .16 }, LL: { t: [.10, -1, .02], s: [.07, -1, -.14], k: .95 }, RL: { t: [-.13, -1, .34], s: [-.08, -1, -.52], k: .9 } });
  P.fast = r.pose({ spine: [-.20, 0, 0], head: [-.62, 0, 0], L: { a: [.40, -1, -.36], f: [.24, -1, -.20], p: [-.7, 0, -.8], c: .5 }, LL: { t: [.055, -1, -.02], s: [.035, -1, -.07], k: 1.12 }, RL: { t: [-.055, -1, .05], s: [-.035, -1, -.16], k: 1.12 } });
  // 1: punho à frente
  P.boost = r.pose({ spine: [-.16, -.18, .05], head: [-.62, .1, 0], L: { a: [.42, -1, -.34], f: [.30, -1, -.02], p: [-.9, 0, -.5], c: 1.25 }, R: { a: [-.20, 1, .20], f: [.02, 1, .08], p: [.1, .1, 1], c: 1.35 }, LL: { t: [.07, -1, .0], s: [.05, -1, -.08], k: 1.12 }, RL: { t: [-.12, -1, .55], s: [-.07, -.8, -.85], k: 1.0 } });
  P.brake = r.pose({ spine: [.10, 0, 0], head: [.14, 0, 0], L: { a: [1, -.12, .10], f: [.84, .34, .42], p: [.1, .15, 1], c: .12 }, LL: { t: [.22, -1, .52], s: [.12, -1, -.10], k: .25 }, RL: { t: [-.18, -1, .26], s: [-.10, -1, -.32], k: .45 } });
  P.down = r.pose({ spine: [.02, 0, 0], head: [.26, 0, 0], L: { a: [1, -.35, -.10], f: [1, -.18, .22], p: [0, -1, .1], c: .14 }, LL: { t: [.11, -1, .18], s: [.07, -1, -.24], k: .55 }, RL: { t: [-.10, -1, .42], s: [-.06, -1, -.42], k: .5 } });
  P.up = r.pose({ spine: [-.12, 0, 0], head: [-.38, 0, 0], L: { a: [.34, -1, -.16], f: [.24, -1, -.02], p: [-1, 0, -.2], c: .35 }, LL: { t: [.06, -1, .0], s: [.04, -1, -.08], k: 1.1 }, RL: { t: [-.09, -1, .30], s: [-.05, -1, -.40], k: 1.0 } });
  P.crouch = r.pose({ hips: [.42, 0, 0], spine: [.30, 0, 0], head: [-.42, 0, 0], L: { a: [.45, -1, -.62], f: [.34, -1, .05], p: [-1, 0, -.1], c: .7 }, LL: { t: [.26, -.62, .78], s: [.06, -1, -.52], k: -.42 } });
  P.kneel = r.pose({ hips: [.40, 0, 0], spine: [.42, 0, 0], head: [-.40, 0, 0], L: { a: [.9, -.35, -.55], f: [.8, -.42, -.25], p: [0, -1, 0], c: .6 }, R: { a: [-.22, -1, .42], f: [-.06, -1, .26], p: [0, -.2, 1], c: 1.3 }, LL: { t: [.34, -.18, .95], s: [.05, -1, -.16], k: .05 }, RL: { t: [-.22, -.98, .12], s: [-.05, -.12, -1], k: .15, b: -.5 } });
  P.soft = r.pose({ hips: [.18, 0, 0], spine: [.16, 0, 0], head: [-.16, 0, 0], L: { a: [.62, -1, -.30], f: [.50, -1, .12], p: [-.4, -.8, 0], c: .3 }, LL: { t: [.16, -.9, .46], s: [.05, -1, -.36], k: -.16 }, RL: { t: [-.16, -.95, .30], s: [-.05, -1, -.30], k: -.10 } });
  P.look = r.pose({ spine: [-.03, 0, 0], head: [.10, 0, 0], L: { a: [.17, -1, -.05], f: [.09, -1, .12], p: [-1, 0, 0], c: .5 }, LL: { t: [.12, -1, .03], s: [.06, -1, -.03], k: 0 } });
  return P;
}
