// Ossos soltos: capuz, cordões e rabo de cavalo. Cada um é um pêndulo preso ao osso de cima, com peso, vento e uma mola para a posição de repouso.
import * as T from 'three';
const V = () => new T.Vector3();
// [ossos, rigidez, amortecimento, resistência ao ar, lado do tronco onde encostam: 1 peito, -1 costas]
const CADEIAS = [[['Capuz'], 620, 18, .22, 0], [['CordaoL1', 'CordaoL2'], 26, 3.2, .42, 1], [['CordaoR1', 'CordaoR2'], 26, 3.2, .42, 1], [['Rabo1', 'Rabo2', 'Rabo3', 'Rabo4'], 27, 3.0, .6, -1]];
export class Soltos {
  constructor(rig, data) {
    this.rig = rig; const I = rig.ix; this.nos = []; for (const [nomes, k, c, ar, lado] of CADEIAS) for (const [n, nome] of nomes.entries()) { const i = I[nome], h = rig.head[i], t = V().fromArray(data.bones[i].t), d = t.clone().sub(h), l = Math.max(.02, d.length()); this.nos.push({ i, pai: data.bones[i].p, d, l, rz: t.z, k: k * (1 - n * .16), c, ar, lado, cab: nome.startsWith('Rabo'), p: V(), o: V() }); }
    this.S2 = I.Spine2; this.H = I.Head; this.hc = V().copy(rig.head[I.Rabo1]).add(V(0, -.02, .085)).sub(rig.head[I.Head]); this.hw = V(); this.first = true; this.a = V(); this.b = V(); this.c = V(); this.q = new T.Quaternion(); this.qi = new T.Quaternion(); this.t = 0;
  }
  /** vento relativo e pseudo-aceleração, no referencial da personagem (eixos do mundo) */
  step(dt, w, acc) {
    const { rig, a, b, c, q, qi, S2 } = this, sub = 2, h = Math.min(dt, 1 / 30) / sub, wl = w.length(); this.t += dt; qi.copy(rig.R[S2]).conjugate(); const hS = rig.head[S2], pS = rig.P[S2], hw = this.hw.copy(this.hc).applyQuaternion(rig.R[this.H]).add(rig.P[this.H]);
    for (const n of this.nos) {
      const Rp = rig.R[n.pai], H = a.copy(rig.head[n.i]).sub(rig.head[n.pai]).applyQuaternion(Rp).add(rig.P[n.pai]), alvo = b.copy(n.d).applyQuaternion(Rp).add(H); if (this.first) { n.p.copy(alvo); n.o.copy(alvo); }
      for (let s = 0; s < sub; s++) {
        const e = Math.exp(-n.c * h), vx = (n.p.x - n.o.x) / h * e, vy = (n.p.y - n.o.y) / h * e, vz = (n.p.z - n.o.z) / h * e, kd = 1 - Math.exp(-h * n.ar * (2 + wl * .32)), tr = wl * .22, f = this.t * (9 + wl * .5) + n.i * 1.9; n.o.copy(n.p);
        const ax = (alvo.x - n.p.x) * n.k + acc.x, ay = (alvo.y - n.p.y) * n.k + acc.y - 9.8 * .55, az = (alvo.z - n.p.z) * n.k + acc.z; n.p.x += (vx + (w.x + tr * Math.sin(f) - vx) * kd + ax * h) * h; n.p.y += (vy + (w.y + tr * .6 * Math.sin(f * 1.3 + 1) - vy) * kd + ay * h) * h; n.p.z += (vz + (w.z + tr * Math.cos(f * .9) - vz) * kd + az * h) * h;
        for (let m = 0; m < 2; m++) { c.copy(n.p).sub(H); c.multiplyScalar(n.l / Math.max(1e-4, c.length())); n.p.copy(H).add(c); if (n.cab) { c.copy(n.p).sub(hw); const r = c.length(); if (r < .118) n.p.copy(hw).addScaledVector(c, .118 / Math.max(r, 1e-4)); } // o cabelo contorna a cabeça; tudo encosta ao peito ou às costas em vez de os atravessar
          c.copy(n.p).sub(pS).applyQuaternion(qi).add(hS); const z = n.rz + n.lado * -.006; if (Math.abs(c.x) < .22 && (c.z - z) * n.lado < 0 && c.y < hS.y + .20) { c.z = z; n.p.copy(c.sub(hS).applyQuaternion(rig.R[S2]).add(pS)); } }
      }
      const d0 = b.sub(H).normalize(), d1 = c.copy(n.p).sub(H).normalize(); rig.R[n.i].copy(Rp).premultiply(q.setFromUnitVectors(d0, d1)); rig.poeOsso(n.i);
    } this.first = false;
  }
}
