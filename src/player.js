// Controlador: voar, pairar, aterrar, andar. Tudo com molas e amortecimento para o movimento nunca saltar.
import * as T from 'three';
import { clamp, lerp, smooth, damp, wrapPi } from './util.js';
import { sdf, floorAt } from './city.js';
import { makePoses } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), Y = V(0, 1, 0);
export class Player {
  constructor(body, ev) {
    Object.assign(this, body); this.ev = ev; this.poses = makePoses(this.rig); this.pos = V(0, 142.4, -16); this.vel = V(); this.mode = 'ground'; this.yaw = 0; this.speed = 0;
    this.stand = this.rig.hip; this.feet = 141.6; this.t = 0; this.phase = 0; this.theta = 0; this.bank = 0; this.lean = V(); this.wBoost = 0; this.wBrake = 0; this.wDown = 0; this.wUp = 0; this.landT = 0; this.landDur = 0; this.hard = 0; this.crouch = 0; this.takeT = -1; this.air = 0; this.lookYaw = 0; this.lookPitch = 0; this.roll = 0; this.rollV = 0; this.rollT = 0; this.boosting = false; this.gait = 0; this.runW = 0; this.lift = 0; this.wind = V(); this.acc = V(); this.pv = V(); this.rootQ = new T.Quaternion(); this.rootP = V(); this.qT = new T.Quaternion(); this.sw = this.rig.cur.map(() => new T.Quaternion()); this.tgt = this.rig.cur.map(() => new T.Quaternion()); this.dirS = V(0, 0, 1); this.near = 30; this.coyote = 0; this.stepSide = 0;
    this.pos.y = this.feet + this.stand; for (let i = 0; i < this.rig.n; i++) this.rig.cur[i].copy(this.poses.look[i]);
  }
  update(dt, I, cy, cp) {
    this.t += dt; const pv = this.pv.copy(this.vel); this.boosting = false;
    if (this.mode === 'ground') this.ground(dt, I, cy); else this.fly(dt, I, cy, cp);
    this.speed = this.vel.length(); this.acc.copy(this.vel).sub(pv).divideScalar(Math.max(dt, 1e-3));
    this.animate(dt, I, cy, cp);
  }
  // ---------------------------------------------------------------- voo
  fly(dt, I, cy, cp) {
    const v = this.vel, n = V(), sp0 = v.length(), f = V(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp)), r = V(-Math.cos(cy), 0, Math.sin(cy)), mag = Math.min(1, Math.hypot(I.mx, I.my)), boost = I.boost && (mag > .2 || !I.touch);
    const w = V().addScaledVector(f, boost && mag < .2 ? 1 : I.my).addScaledVector(r, I.mx); if (w.length() > 1) w.normalize(); this.air += dt;
    this.boosting = boost; if (boost && !this.wasB) this.ev('boost'); this.wasB = boost;
    const dy = w.length() > .01 ? w.y / w.length() : 0, max = (boost ? 82 : 27) * (1 + .5 * Math.max(0, -dy) - .16 * Math.max(0, dy)); w.multiplyScalar(max); const uy = I.up - I.down; w.y += uy * (boost ? 34 : 15); if (w.length() > max && w.length() > 1) w.multiplyScalar(Math.max(max, 15) / w.length());
    const tl = w.length(), decel = sp0 - tl; this.braking = damp(6, dt) * ((tl < 3 && sp0 > 7 ? clamp(sp0 / 30) : 0) - (this.braking || 0)) + (this.braking || 0);
    if (tl > .4) {
      const s = lerp(sp0, tl, damp(tl > sp0 ? (boost ? 1.25 : 1.7) : .85, dt)); if (sp0 > 1.2) { const d = V().copy(v).divideScalar(sp0), e = w.clone().divideScalar(tl), a = d.angleTo(e), k = damp(lerp(4.6, 2.5, clamp(sp0 / 80)), dt); if (a > 3.0) d.lerp(r, .05); if (a > 1e-3) { const ax = V().crossVectors(d, e); if (ax.lengthSq() > 1e-8) d.applyAxisAngle(ax.normalize(), a * k); } v.copy(d.multiplyScalar(s * (1 - .25 * smooth(1.2, 3, a) * k * 4))); } else v.lerp(w, damp(3.2, dt));
    } else { v.multiplyScalar(Math.exp(-dt * lerp(1.9, 1.0, clamp(sp0 / 60)))); if (sp0 < .6) v.multiplyScalar(Math.exp(-dt * 2)); } void decel;
    // desvio suave: ao aproximar-se de uma fachada a velocidade é encaminhada para a tangente
    const sp = v.length(); if (sp > 6) { const la = clamp(sp * .22, 2, 16), d = sdf(this.pos.x + v.x / sp * la, this.pos.y + v.y / sp * la, this.pos.z + v.z / sp * la, n), vn = v.dot(n); if (d < 5 && vn < 0 && !(n.y > .7 && (uy < 0 || dy < -.35))) { const k = damp(9 * (1 - d / 5) + 1, dt); v.addScaledVector(n, -vn * k * 1.05); if (Math.abs(n.y) < .5) { const hd = clamp(-vn / sp); v.y += sp * hd * hd * Math.min(1, k * 1.6) * (dy < -.4 || uy < 0 ? -1 : 1); } const s2 = v.length(); if (s2 > 1) v.multiplyScalar(lerp(1, sp / s2, .8)); } }
    if (this.pos.y > 1500) v.y = Math.min(v.y, (1600 - this.pos.y) * .2);
    // integração com colisão
    const steps = Math.max(1, Math.ceil(v.length() * dt / .4)), upr = Math.cos(this.theta) > 0 ? Math.cos(this.theta) : 0, clr = lerp(.51, this.stand, upr); let hit = 0;
    for (let i = 0; i < steps; i++) {
      this.pos.addScaledVector(v, dt / steps); const d = sdf(this.pos.x, this.pos.y, this.pos.z, n, 30); if (i === steps - 1) this.near = d;
      if (d < .5) { this.pos.addScaledVector(n, .5 - d); const vn = v.dot(n); if (vn < 0) { hit = Math.max(hit, -vn); if (n.y > .7) this.touch = -vn; v.addScaledVector(n, -vn * 1.02); } }
      const fl = floorAt(this.pos.x, this.pos.z, this.pos.y - .15, .15), gap = this.pos.y - clr - fl;
      if (gap <= 0.02) { const dir = v.length() > .1 ? v.y / v.length() : 0, vy = v.y; const land = (uy < 0 || (vy <= .4 && v.length() < 9) || dir < -.42 || this.touch > 12) && !(I.up > .1) && this.air > .25; this.touch = 0; if (land) { this.pos.y = fl + clr; this.land(fl, vy, sp0); return; } this.pos.y = fl + clr; if (v.y < 0) v.y = 0; }
    }
    if (hit > 9) this.ev('hit', clamp(hit / 50)); this.touch = 0;
  }
  land(fl, vy, sp) {
    this.mode = 'ground'; this.feet = fl; this.hard = sp > 30 || vy < -20 ? 1 : 0; const h = Math.hypot(this.vel.x, this.vel.z); this.landDur = this.hard ? 1.15 : .5; this.landT = this.landDur; this.vel.y = 0; const m = this.hard ? Math.min(h, 7) : Math.min(h, 5); if (h > .1) { this.vel.multiplyScalar(m / h); this.vel.y = 0; } this.lift = 0; this.takeT = -1; this.ev('land', this.hard ? 1 : clamp((-vy + 2) / 18, .15, .6)); this.air = 0; this.snapY = this.pos.y - fl;
  }
  // ---------------------------------------------------------------- chão
  ground(dt, I, cy) {
    const v = this.vel, mag = Math.min(1, Math.hypot(I.mx, I.my)); if (this.landT > 0) this.landT -= dt;
    const lock = this.hard && this.landT > .35 ? 0 : 1, ma = mag < .08 ? 0 : mag; let sp = ma === 0 ? 0 : ma < .6 ? lerp(.8, 1.5, ma / .6) : lerp(1.5, 4.6, (ma - .6) / .4); if (I.boost && ma) sp = 7.6; sp *= lock * (this.takeT >= 0 ? .4 : 1);
    if (ma) { const a = cy + Math.atan2(-I.mx, I.my); this.want = a; this.yaw += wrapPi(a - this.yaw) * damp(lerp(9, 6, clamp(sp / 7)), dt) * lock; }
    const fx = Math.sin(this.yaw) * sp, fz = Math.cos(this.yaw) * sp, k = damp(sp > .1 ? 7 : 9, dt); v.x += (fx - v.x) * k; v.z += (fz - v.z) * k; v.y = 0; if (Math.hypot(v.x, v.z) < .03) v.x = v.z = 0;
    this.pos.x += v.x * dt; this.pos.z += v.z * dt; const n = V(); for (let i = 0; i < 2; i++) { const d = sdf(this.pos.x, this.feet + 1.05, this.pos.z, n, 8); if (d < .3 && Math.abs(n.y) < .5) { this.pos.x += n.x * (.3 - d); this.pos.z += n.z * (.3 - d); } }
    const fl = floorAt(this.pos.x, this.pos.z, this.feet + .78, .06); if (fl < this.feet - .8) { this.go(.8, 1.05); this.stepOff = 1; return; }
    this.feet += (fl - this.feet) * damp(16, dt); this.pos.y = this.feet + this.stand;
    if (I.up > .5 && this.takeT < 0 && lock) { this.takeT = 0; } if (this.takeT >= 0) { this.takeT += dt; if (this.takeT > .17) { this.go(I.boost ? 34 : 11, 1.5); this.ev('takeoff', I.boost ? 1 : .4); } }
  }
  go(vy, k) { this.mode = 'air'; this.vel.x *= k; this.vel.z *= k; this.vel.y = vy; this.air = 0; this.takeT = -1; this.landT = 0; }
  // ---------------------------------------------------------------- animação
  mix(pose, w) { if (w <= 0) return; const q = this.tgt; if (w >= 1) for (let i = 0; i < q.length; i++) q[i].copy(pose[i]); else for (let i = 0; i < q.length; i++) q[i].slerp(pose[i], w); }
  animate(dt, I, cy, cp) {
    const v = this.vel, sp = this.speed, P = this.poses, rig = this.rig, h = Math.hypot(v.x, v.z), air = this.mode === 'air', t = this.t; let kq = 9, lift = 0;
    // rumo
    let bank = 0, theta = 0; const oy = this.yaw;
    if (air) {
      const a = h > 1.2 ? Math.atan2(v.x, v.z) : cy, look = smooth(.5, 4, h); this.yaw += wrapPi((h > 1.2 ? cy + wrapPi(a - cy) * look : cy) - this.yaw) * damp(h > 1.2 ? 6 : (I.look ? 2.2 : .8), dt);
      const dir = sp > .5 ? Math.acos(clamp(v.y / sp, -1, 1)) : 0, L = smooth(5, 34, h + Math.max(0, Math.abs(v.y) - 18)), slow = clamp(h / 12) * .34; theta = lerp(slow, dir, L * .96); if (this.braking > .02) theta = lerp(theta, -.30, clamp(this.braking * 1.5) * (1 - L * .35));
      const yr = wrapPi(this.yaw - oy) / Math.max(dt, 1e-3); bank = clamp(-yr * lerp(.10, .85, clamp(sp / 45)), -1.15, 1.15) + clamp(I.mx, -1, 1) * .14 * clamp(sp / 10);
    }
    this.theta += (theta - this.theta) * damp(air ? 4.2 : 11, dt); this.bank += (bank - this.bank) * damp(4.5, dt); if (!air) { this.braking = 0; const yr = wrapPi(this.yaw - oy) / Math.max(dt, 1e-3); this.bank = lerp(this.bank, clamp(-yr * .045 * h * .4, -.2, .2), damp(6, dt)); }
    if (I.roll && air && !this.rollT) { this.rollT = I.roll; this.roll = 0; this.ev('roll'); const r = V(-Math.cos(cy), 0, Math.sin(cy)); v.addScaledVector(r, I.roll * 9); } if (this.rollT) { this.roll += dt / .72; if (this.roll >= 1) { this.roll = 0; this.rollT = 0; } }
    // pesos
    const d1 = damp(4, dt), d2 = damp(5.5, dt); this.wBoost += ((this.boosting && sp > 30 ? 1 : 0) - this.wBoost) * damp(this.boosting ? 3.2 : 2.2, dt); this.wDown += ((air && v.y < -2.5 && sp < 24 && this.theta < .9 ? clamp(-v.y / 9) : 0) - this.wDown) * d2; this.wUp += ((air && v.y > 2.5 && this.theta < .9 ? clamp(v.y / 10) : 0) - this.wUp) * d1;
    if (air) {
      this.mix(P.hover, 1); this.mix(P.down, this.wDown * (1 - smooth(8, 24, h))); this.mix(P.up, this.wUp); this.mix(P.glide, smooth(4, 15, h) * (1 - this.wUp * .6)); this.mix(P.fast, smooth(27, 48, sp) * .92 + (v.y < -14 ? .3 : 0) * smooth(14, 30, sp)); this.mix(P.boost, this.wBoost); this.mix(P.brake, clamp(this.braking * 1.6)); if (this.near < 6 && I.down > .1) this.mix(P.down, .5);
      kq = 6.5;
    } else {
      this.mix(h < .05 && this.t < 9999 ? P.look : P.stand, 1); const w = smooth(.15, .9, h), rn = smooth(2.1, 3.8, h), A = rig.clips.walk, B = rig.clips.run, str = lerp(A.stride * clamp(h / 1.35, .62, 1.25), B.stride * clamp(h / 3.6, .8, 1.75), rn); const op = this.phase; this.phase = (this.phase + h * dt / str) % 1; if (w > .3 && (op < .5) !== (this.phase < .5)) this.ev('step', rn);
      if (w > 0) { const ya = rig.sample(A, this.phase, this.sw); this.mix(this.sw, w); if (rn > 0) { const yb = rig.sample(B, this.phase, this.sw); this.mix(this.sw, w * rn); lift = lerp(0, yb * 1.05, rn) + ya * 0; } this.runW = rn; } else { this.phase = .2; this.runW = 0; }
      const c = this.takeT >= 0 ? smooth(0, .15, this.takeT) : 0; if (this.landT > 0) { const u = this.landT / this.landDur; this.mix(this.hard ? P.kneel : P.soft, this.hard ? smooth(0, .45, u) : smooth(0, .8, u) * .9 * (1 - w * .6)); } this.mix(P.crouch, c * .9); kq = lerp(12, 30, w); if (this.landT > 0) kq = 18; if (c) kq = 22; this.lean.set(clamp(h * .022, 0, .16), 0, 0);
    }
    // camadas procedurais: respiração, deriva, flexão nas curvas, olhar
    const T_ = this.tgt, ix = rig.ix, e = new T.Euler(), q = new T.Quaternion(), add = (b, x, y, z) => { T_[ix[b]].multiply(q.setFromEuler(e.set(x, y, z))); }; const br = Math.sin(t * 1.55), hv = air ? 1 - smooth(4, 16, sp) : 0, fl = air ? smooth(18, 60, sp) : 0;
    add('Spine2', br * .012, 0, 0); if (hv > 0) { const s = Math.sin(t * .9), c = Math.cos(t * .73); add('LeftArm', 0, s * .05 * hv, c * .06 * hv); add('RightArm', 0, -c * .05 * hv, s * .06 * hv); add('LeftUpLeg', s * .07 * hv, 0, 0); add('RightUpLeg', c * .08 * hv, 0, 0); add('LeftLeg', (1 + c) * .06 * hv, 0, 0); add('RightLeg', (1 - s) * .06 * hv, 0, 0); }
    if (air) { const b = this.bank; add('Spine', 0, 0, b * .10); add('Spine1', 0, b * .10, b * .10); add('LeftUpLeg', 0, 0, b * .10); add('RightUpLeg', 0, 0, b * .10); add('LeftArm', 0, 0, -b * .22); add('RightArm', 0, 0, -b * .22); if (fl > 0) { const n = Math.sin(t * 23) * .008 * fl, m = Math.sin(t * 17 + 1) * .010 * fl; add('LeftLeg', n, 0, 0); add('RightLeg', m, 0, 0); add('LeftForeArm', 0, m, 0); } }
    const ly = clamp(wrapPi(cy - this.yaw), -1.1, 1.1) * (air ? .35 * (1 - fl) : h < .3 ? .5 : .3), lp = air ? 0 : clamp(-cp, -.5, .4) * .6; this.lookYaw += (ly - this.lookYaw) * damp(3.5, dt); this.lookPitch += (lp - this.lookPitch) * damp(3.5, dt); add('Neck', this.lookPitch * .4, this.lookYaw * .4, 0); add('Head', this.lookPitch * .6, this.lookYaw * .6, -this.bank * .1);
    const k = damp(kq, dt); for (let i = 0; i < rig.n; i++) rig.cur[i].slerp(T_[i], k);
    // raiz: rumo → inclinação lateral em torno do eixo do movimento → inclinação do corpo
    const Q = this.rootQ, L = air ? smooth(.5, 1.2, this.theta) : 0; const ax = V(0, 0, 1).lerp(V(0, Math.cos(this.theta), Math.sin(this.theta)), L).normalize(); Q.setFromAxisAngle(Y, this.yaw).multiply(q.setFromAxisAngle(ax, this.bank)).multiply(this.qT.setFromAxisAngle(X, this.theta + (air ? 0 : this.lean.x))); if (this.rollT) { const u = this.roll, s = u * u * (3 - 2 * u); Q.multiply(this.qT.setFromAxisAngle(L > .5 ? Y : V(0, 0, 1), s * 6.2832 * this.rollT * (L > .5 ? 1 : 1))); }
    this.rootP.set(0, air ? Math.sin(t * 1.25) * .07 * hv : 0, 0); rig.solve(this.rootP, Q);
    if (!air) { // assenta os pés na superfície
      let m = 9; const a = V(), b = V(); for (const s of ['Left', 'Right']) { const F = ix[s + 'Foot'], O = ix[s + 'ToeBase'], hf = rig.head[F], ht = rig.head[O]; m = Math.min(m, rig.xf(F, a.set(hf.x, .0, hf.z - .055), b).y, rig.xf(O, a.set(ht.x, .0, ht.z), b).y, rig.xf(O, a.set(ht.x, .012, ht.z + .07), b).y); const K = ix[s + 'Leg']; m = Math.min(m, rig.P[K].y - .055); }
      const want = -m - this.stand + Math.max(0, lift) * this.runW; this.lift = lerp(this.lift, want, damp(this.landT > this.landDur - .12 ? 22 : 40, dt)); this.rootP.y = this.lift; rig.solve(this.rootP, Q);
    } else this.lift = 0;
    // casaco
    const wn = this.wind.set(Math.sin(t * .23) * .8 + .5, .25, Math.cos(t * .19) * .7 - 1.5); wn.x -= v.x; wn.y -= v.y; wn.z -= v.z; const wl = wn.length(), c = wl > .01 ? (wl / (1 + wl / 24)) / wl : 0; wn.multiplyScalar(c); { const bu = V(0, 1, 0).applyQuaternion(Q), u = wn.dot(bu); if (u > 2.6) wn.addScaledVector(bu, 2.6 + (u - 2.6) * .12 - u); } const ac = V().copy(this.acc).multiplyScalar(-.35); if (ac.length() > 22) ac.setLength(22); this.coat.step(dt, wn, ac, air ? -99 : this.feet - this.pos.y + .02);
    this.group.position.copy(this.pos);
  }
}
