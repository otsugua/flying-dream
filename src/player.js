// Controlador: voar, pairar, aterrar, andar. Tudo com molas e amortecimento para o movimento nunca saltar.
import * as T from 'three';
import { clamp, lerp, smooth, damp, wrapPi } from './util.js';
import { sdf, floorAt } from './city.js';
import { makePoses, mao } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), X = V(1, 0, 0), Y = V(0, 1, 0);
// oscilador amortecido, solução exata: estável com qualquer passo de tempo
const coef = (w, z, dt) => { const e = Math.exp(-z * w * dt), d = w * Math.sqrt(1 - z * z); return [e * Math.cos(d * dt), e * Math.sin(d * dt) / d, z * w, w * w]; };
const osc = (o, t, k) => { const x = o[0] - t, v = o[1], b = v + k[2] * x; o[0] = t + x * k[0] + b * k[1]; o[1] = v * k[0] - (k[2] * v + k[3] * x) * k[1]; return o[0]; };
const nz = (t, s) => Math.sin(t + s * 1.7) * .5 + Math.sin(t * .618 + s * 4.1) * .35 + Math.sin(t * 1.73 + s * 2.3) * .15; // ruído lento
// grupos de ossos: [frequência no ar, amortecimento]. O tronco conduz; membros, mãos e pés chegam depois.
const GR = { Spine: [12, .92], Neck: [9.5, .9], Shoulder: [10.5, .85], Arm: [8.6, .74], ForeArm: [7.6, .68], Hand: [7, .60], UpLeg: [8.4, .78], Leg: [7.2, .70], Foot: [6.4, .62], ToeBase: [9, .8] };
const grupo = (n) => /Spine|Hips/.test(n) ? 'Spine' : /Neck|Head/.test(n) ? 'Neck' : n.replace(/^(Left|Right)/, '');
export class Player {
  constructor(body, ev) {
    Object.assign(this, body); this.ev = ev; this.poses = makePoses(this.rig); this.pos = V(0, 142.4, -16); this.vel = V(); this.mode = 'ground'; this.yaw = 0; this.speed = 0;
    this.stand = this.rig.hip; this.feet = 141.6; this.t = 0; this.phase = 0; this.theta = 0; this.bank = 0; this.lean = V(); this.wBoost = 0; this.wBrake = 0; this.wDown = 0; this.wUp = 0; this.landT = 0; this.landDur = 0; this.hard = 0; this.crouch = 0; this.takeT = -1; this.air = 0; this.lookYaw = 0; this.lookPitch = 0; this.roll = 0; this.rollV = 0; this.rollT = 0; this.boosting = false; this.gait = 0; this.runW = 0; this.lift = 0; this.wind = V(); this.acc = V(); this.pv = V(); this.rootQ = new T.Quaternion(); this.rootP = V(); this.qT = new T.Quaternion(); this.sw = this.rig.cur.map(() => new T.Quaternion()); this.tgt = this.rig.cur.map(() => new T.Quaternion()); this.dirS = V(0, 0, 1); this.near = 30; this.coyote = 0; this.stepSide = 0;
    this.pos.y = this.feet + this.stand; const n = this.rig.n; this.sq = this.tgt.map((_, i) => this.poses.stand[i].clone()); this.sv = this.tgt.map(() => V()); this.gr = this.rig.B.map((b, i) => (this.rig.isF[i] ? null : grupo(b.n))); void n;
    this.hT = new Float32Array(40); this.hx = Array.from({ length: 40 }, (_, i) => [this.poses.stand.hand[i], 0]); this.pend = [[0, 0], [0, 0], [0, 0]]; this.cmp = [0, 0]; this.cmpT = 0; this.lx = [0, 0]; this.yr = 0; this.wWalk = 0; this.wReach = 0; this.aw = 0; this.sd = 0; this.bS = 0; this.eff = 0; this.brP = 0; this.vp = [0, 0]; this.hp = [V(), V()]; this.pes = [0, 1].map(() => ({ on: false, x: 0, z: 0, ox: 0, oz: 0, oy: 0, st: 0, fx: 0, fz: 0 })); this.blT = 2; this.bl = 0; this.sac = [0, 0, 0]; this.ia = V(); this.iq = new T.Quaternion();
  }
  roupa(i) { this.coat = this.vestir(i); }
  update(dt, I, cy, cp) {
    this.t += dt; const pv = this.pv.copy(this.vel); this.boosting = false;
    if (this.mode === 'ground') this.ground(dt, I, cy); else this.fly(dt, I, cy, cp);
    this.speed = this.vel.length(); this.acc.copy(this.vel).sub(pv).divideScalar(Math.max(dt, 1e-3));
    this.animate(dt, I, cy, cp);
  }
  // ---------------------------------------------------------------- voo
  fly(dt, I, cy, cp) {
    const v = this.vel, n = V(), sp0 = v.length(), f = V(Math.sin(cy) * Math.cos(cp), Math.sin(cp), Math.cos(cy) * Math.cos(cp)), r = V(-Math.cos(cy), 0, Math.sin(cy)), mag = Math.min(1, Math.hypot(I.mx, I.my)), gas = I.boost && (mag > .2 || !I.touch) ? I.gas || 1 : 0, boost = gas > .35, trava = I.brake || 0; this.gas = gas;
    const w = V().addScaledVector(f, gas > 0 && mag < .2 ? 1 : I.my).addScaledVector(r, I.mx); if (w.length() > 1) w.normalize(); this.air += dt;
    this.boosting = boost; this.gasS = (this.gasS || 0) + (gas - (this.gasS || 0)) * damp(4, dt); { const s = gas - this.gasS; if (s > .30 && gas > .4 && !this.wasB) { this.ev('boost', clamp(s * 1.15)); this.wasB = true; } if (gas < .25) this.wasB = false; } // só há arranque se o gatilho for apertado depressa
    const dy = w.length() > .01 ? w.y / w.length() : 0, max = (gas > 0 ? lerp(lerp(4, 27, clamp(mag / .5)), 82, Math.pow(gas, 1.35)) : 27) * (1 - trava) * (1 + .5 * Math.max(0, -dy) - .16 * Math.max(0, dy)); w.multiplyScalar(max); const uy = I.up - I.down; w.y += uy * lerp(15, 34, gas) * (1 - .6 * trava); if (w.length() > max && w.length() > 1) w.multiplyScalar(Math.max(max, 15 * (1 - .6 * trava)) / w.length());
    const tl = w.length(), decel = sp0 - tl; this.braking = damp(6, dt) * (Math.max(tl < 3 && sp0 > 7 ? clamp(sp0 / 30) : 0, trava * clamp(sp0 / 26)) - (this.braking || 0)) + (this.braking || 0);
    if (tl > .4) {
      const s = lerp(sp0, tl, damp(tl > sp0 ? lerp(1.7, 1.25, gas) : .85 + trava * 1.5, dt)); if (sp0 > 1.2) { const d = V().copy(v).divideScalar(sp0), e = w.clone().divideScalar(tl), a = d.angleTo(e), k = damp(lerp(4.6, 2.5, clamp(sp0 / 80)), dt); if (a > 3.0) d.lerp(r, .05); if (a > 1e-3) { const ax = V().crossVectors(d, e); if (ax.lengthSq() > 1e-8) d.applyAxisAngle(ax.normalize(), a * k); } v.copy(d.multiplyScalar(s * (1 - .25 * smooth(1.2, 3, a) * k * 4))); } else v.lerp(w, damp(3.2, dt));
    } else { v.multiplyScalar(Math.exp(-dt * (lerp(1.9, 1.0, clamp(sp0 / 60)) + trava * 1.4))); if (sp0 < .6) v.multiplyScalar(Math.exp(-dt * 2)); } void decel;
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
    this.mode = 'ground'; this.feet = fl; this.hard = sp > 30 || vy < -20 ? 1 : 0; const h = Math.hypot(this.vel.x, this.vel.z); this.landDur = this.hard ? 1.15 : .5; this.landT = this.landDur; this.vel.y = 0; const m = this.hard ? Math.min(h, 7) : Math.min(h, 5); if (h > .1) { this.vel.multiplyScalar(m / h); this.vel.y = 0; } this.lift = 0; this.takeT = -1; this.ev('land', this.hard ? 1 : clamp((-vy + 2) / 18, .15, .6)); this.air = 0; this.cmpT = this.hard ? 0 : clamp(-vy * .032 + .09, .10, .30); for (const p of this.pes) p.on = false;
  }
  // ---------------------------------------------------------------- chão
  ground(dt, I, cy) {
    const v = this.vel, mag = Math.min(1, Math.hypot(I.mx, I.my)); if (this.landT > 0) this.landT -= dt;
    const lock = this.hard && this.landT > .35 ? 0 : 1, ma = mag < .08 ? 0 : mag; let sp = ma === 0 ? 0 : ma < .6 ? lerp(.8, 1.5, ma / .6) : lerp(1.5, 4.6, (ma - .6) / .4); { const g = I.boost ? I.gas || 1 : 0; if (g && ma) sp = lerp(sp, 7.6, g); sp *= 1 - .75 * (I.brake || 0); } sp *= lock * (this.takeT >= 0 ? .4 : 1);
    if (ma) { const a = cy + Math.atan2(-I.mx, I.my); this.want = a; this.yaw += wrapPi(a - this.yaw) * damp(lerp(9, 6, clamp(sp / 7)), dt) * lock; }
    const fx = Math.sin(this.yaw) * sp, fz = Math.cos(this.yaw) * sp, k = damp(sp > .1 ? 7 : 9, dt); v.x += (fx - v.x) * k; v.z += (fz - v.z) * k; v.y = 0; if (Math.hypot(v.x, v.z) < .03) v.x = v.z = 0;
    this.pos.x += v.x * dt; this.pos.z += v.z * dt; const n = V(); for (let i = 0; i < 2; i++) { const d = sdf(this.pos.x, this.feet + 1.05, this.pos.z, n, 8); if (d < .3 && Math.abs(n.y) < .5) { this.pos.x += n.x * (.3 - d); this.pos.z += n.z * (.3 - d); } }
    const fl = floorAt(this.pos.x, this.pos.z, this.feet + .78, .06); if (fl < this.feet - .8) { this.go(.8, 1.05); this.stepOff = 1; return; }
    this.feet += (fl - this.feet) * damp(16, dt); this.pos.y = this.feet + this.stand;
    if (I.up > .5 && this.takeT < 0 && lock) { this.takeT = 0; } if (this.takeT >= 0) { this.takeT += dt; if (this.takeT > .17) { const g = I.boost ? I.gas || 1 : 0; this.go(lerp(11, 34, g), 1.5); this.ev('takeoff', lerp(.4, 1, g)); } }
  }
  go(vy, k) { this.mode = 'air'; this.vel.x *= k; this.vel.z *= k; this.vel.y = vy; this.air = 0; this.takeT = -1; this.landT = 0; }
  // ---------------------------------------------------------------- animação
  mix(pose, w) {
    if (w <= 0) return; const q = this.tgt, F = this.rig.isF; for (let i = 0; i < q.length; i++) if (!F[i]) { if (w >= 1) q[i].copy(pose[i]); else q[i].slerp(pose[i], w); }
    if (pose.hand) { const h = this.hT, k = Math.min(1, w); for (let i = 0; i < 40; i++) h[i] += (pose.hand[i] - h[i]) * k; }
  }
  animate(dt, I, cy, cp) {
    const v = this.vel, sp = this.speed, P = this.poses, rig = this.rig, h = Math.hypot(v.x, v.z), air = this.mode === 'air', t = this.t, ix = rig.ix; let kq = 1, lift = 0;
    // ---- rumo, inclinação e rotação
    let bank = 0, theta = 0; const oy = this.yaw;
    if (air) {
      const a = h > 1.2 ? Math.atan2(v.x, v.z) : cy, look = smooth(.5, 4, h); this.yaw += wrapPi((h > 1.2 ? cy + wrapPi(a - cy) * look : cy) - this.yaw) * damp(h > 1.2 ? 6 : (I.look ? 2.2 : .8), dt);
      const dir = sp > .5 ? Math.acos(clamp(v.y / sp, -1, 1)) : 0, L = smooth(5, 34, h + Math.max(0, Math.abs(v.y) - 18)), slow = clamp(h / 12) * .34; theta = lerp(slow, dir, L * .96); if (this.braking > .02) theta = lerp(theta, -.30, clamp(this.braking * 1.5) * (1 - L * .35));
      const yr = wrapPi(this.yaw - oy) / Math.max(dt, 1e-3); bank = clamp(-yr * lerp(.10, .85, clamp(sp / 45)), -1.15, 1.15) + clamp(I.mx, -1, 1) * .14 * clamp(sp / 10);
    }
    const yr = wrapPi(this.yaw - oy) / Math.max(dt, 1e-3); this.yr += (yr - this.yr) * damp(7, dt);
    this.theta += (theta - this.theta) * damp(air ? 4.2 : 11, dt); this.bank += (bank - this.bank) * damp(4.5, dt); if (!air) { this.braking = 0; this.bank = lerp(this.bank, clamp(-yr * .045 * h * .4, -.2, .2), damp(6, dt)); }
    if (I.roll && air && !this.rollT) { this.rollT = I.roll; this.roll = 0; this.ev('roll'); const r = V(-Math.cos(cy), 0, Math.sin(cy)); v.addScaledVector(r, I.roll * 9); } if (this.rollT) { this.roll += dt / .72; if (this.roll >= 1) { this.roll = 0; this.rollT = 0; } }
    // ---- escolha das poses
    const d1 = damp(4, dt), d2 = damp(5.5, dt), bst = this.boosting && sp > 30; if (bst && !this.wasBst && this.wBoost < .15) this.bS = Math.abs(I.mx) > .3 ? (I.mx < 0 ? 1 : 0) : 1 - this.bS; this.wasBst = bst;
    this.wBoost += ((bst ? 1 : 0) - this.wBoost) * damp(this.boosting ? 3.2 : 2.2, dt); this.wDown += ((air && v.y < -2.5 && sp < 24 && this.theta < .9 ? clamp(-v.y / 9) : 0) - this.wDown) * d2; this.wUp += ((air && v.y > 2.5 && this.theta < .9 ? clamp(v.y / 10) : 0) - this.wUp) * d1;
    { let g = 0; if (air && v.y < -.8 && this.theta < .85 && sp < 26) { const gap = this.pos.y - this.stand - floorAt(this.pos.x, this.pos.z, this.pos.y - .15, .15); g = 1 - smooth(1.2, 2.5 - v.y * .45, gap); } this.wReach += (g - this.wReach) * d2; }
    this.sd += ((nz(t * .21, 3) > (this.sd > .5 ? -.12 : .12) ? 1 : 0) - this.sd) * damp(1.1, dt); const sd = smooth(0, 1, this.sd); // troca devagar a perna dobrada, como quem se ajeita
    let ri = null, wI = 0; const aw = this.aw += ((air ? 1 : 0) - this.aw) * damp(air ? 7 : 11, dt), root = this.rootP.set(0, 0, 0), fl = smooth(18, 60, sp) * aw, hv = (1 - smooth(4, 16, sp)) * aw;
    if (air) {
      const G = smooth(4, 15, h) * (1 - this.wUp * .6), D = this.wDown * (1 - smooth(8, 24, h)); this.mix(P.hover, 1); this.mix(P.hoverM, sd); this.mix(P.down, D * (1 - sd)); this.mix(P.downM, D * sd); this.mix(P.up, this.wUp * (1 - sd * .5)); this.mix(P.upM, this.wUp * sd * .5); this.mix(P.glide, G); this.mix(P.glideM, G * sd); this.mix(P.fast, smooth(27, 48, sp) * .92 + (v.y < -14 ? .3 : 0) * smooth(14, 30, sp)); this.mix(this.bS ? P.boostM : P.boost, this.wBoost); this.mix(P.brake, clamp(this.braking * 1.6)); this.mix(P.reach, this.wReach * .92); this.wWalk = 0;
      kq = 1 + .25 * fl;
    } else {
      const A = rig.clips.walk, B = rig.clips.run, w = this.wWalk += (smooth(.15, .8, h) - this.wWalk) * damp(h > .5 ? 9 : 7, dt), rn = smooth(2.1, 3.8, h), str = lerp(A.stride * clamp((h / 1.45) ** .55, .6, 1.25), B.stride * clamp((h / 3.6) ** .6, .8, 1.6), rn);
      this.mix(P.stand, 1); if (w < .999) { // parado: pessoa real à espera, com mudança de peso
        ri = rig.sample(rig.clips.idle, t / rig.clips.idle.dur, this.sw).slice(); this.mix(this.sw, .92); const f = smooth(.15, .42, nz(t * .16, 9)); if (f > 0) { const r2 = rig.sample(rig.clips.wait, t / rig.clips.wait.dur, this.sw); this.mix(this.sw, f * .8); ri = ri.map((x, i) => lerp(x, r2[i], f * .8)); } for (const b of ['Neck', 'Head']) this.tgt[ix[b]].slerp(P.stand[ix[b]], .78); wI = 1 - w; }
      const op = this.phase; if (w > .02) { this.phase = (this.phase + h * dt / str) % 1; if (w > .3 && (op < .5) !== (this.phase < .5)) this.ev('step', rn);
        const ya = rig.sample(A, this.phase, this.sw).slice(); this.mix(this.sw, w); if (rn > 0) { const yb = rig.sample(B, this.phase, this.sw); this.mix(this.sw, w * rn); lift = yb[1] * 1.05 * rn; const H = mao('corrida'), T_ = this.hT; for (let i = 0; i < 40; i++) T_[i] += (H[i % 20] - T_[i]) * rn * w; } root.x += ya[0] * w * (1 - rn); this.runW = rn * w; } else { this.phase = .2; this.runW = 0; }
      if (ri) { root.x += ri[0] * wI * .92; root.z += ri[2] * wI * .92; }
      const c = this.takeT >= 0 ? smooth(0, .15, this.takeT) : 0; this.wKneel = 0; if (this.landT > 0) { const u = this.landT / this.landDur; if (this.hard) { this.wKneel = smooth(0, .45, u); this.mix(P.kneel, this.wKneel); } else this.mix(P.soft, smooth(0, .8, u) * .8 * (1 - w * .6)); } this.mix(P.crouch, c * .9);
      kq = lerp(1.35, 4.6, w); if (this.landT > 0) kq = Math.max(kq, this.hard ? 2.3 : 2); if (c) kq = 2.9;
      const fw = this.acc.x * Math.sin(this.yaw) + this.acc.z * Math.cos(this.yaw); this.lean.x = osc(this.lx, clamp(h * .020, 0, .15) + clamp(fw * .011, -.13, .13), coef(9, .7, dt)); if (this.landT > 0 && this.hard) this.lean.x *= .3;
    }
    // ---- molas: cada osso persegue a pose ao seu ritmo
    const K = {}; for (const k in GR) { const [w, z] = GR[k]; K[k] = coef(Math.min(46, w * kq * (air || kq < 3 || !/Arm|Hand|Shoulder/.test(k) ? 1 : .8)), kq > 2.5 ? Math.max(z, .9) : z, dt); }
    const T_ = this.tgt, cur = rig.cur, q = new T.Quaternion(), e = new T.Euler(), qi = this.iq; for (let i = 0; i < rig.n; i++) { const g = this.gr[i]; if (!g) continue; const s = this.sq[i], vv = this.sv[i], k = K[g]; q.copy(T_[i]).conjugate().multiply(s); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const sn = Math.hypot(q.x, q.y, q.z), an = 2 * Math.atan2(sn, q.w), m = sn > 1e-6 ? an / sn : 2;
      let n2 = 0; const o = [q.x * m, q.y * m, q.z * m], u = [vv.x, vv.y, vv.z]; for (let j = 0; j < 3; j++) { const x = o[j], y = u[j], b = y + k[2] * x; o[j] = x * k[0] + b * k[1]; u[j] = y * k[0] - (k[2] * y + k[3] * x) * k[1]; n2 += o[j] * o[j]; } vv.set(u[0], u[1], u[2]); const a = Math.sqrt(n2), f = a > 1e-6 ? Math.sin(a / 2) / a : .5; s.copy(T_[i]).multiply(q.set(o[0] * f, o[1] * f, o[2] * f, Math.cos(a / 2))).normalize(); cur[i].copy(s); }
    // ---- camadas: peso, ondas, vento, respiração, olhar
    const add = (b, x, y, z) => { cur[ix[b]].multiply(q.setFromEuler(e.set(x, y, z))); }, pre = (b, x, y, z) => { cur[ix[b]].premultiply(q.setFromEuler(e.set(x, y, z))); };
    // inércia: pernas e braços pendem do corpo e balançam contra a aceleração
    const ac = this.ia.copy(this.acc); if (ac.length() > 34) ac.setLength(34); ac.applyQuaternion(qi.copy(this.rootQ).conjugate()); const kp = coef(6.2, .40, dt), px = osc(this.pend[0], ac.x * lerp(.35, 1, aw), kp) * .0115, py = osc(this.pend[1], ac.y, kp) * .006, pz = osc(this.pend[2], ac.z * lerp(.35, 1, aw), kp) * .0115, pa = lerp(.6 * (1 - this.wWalk), 1, aw);
    if (aw > .01) { for (const [s, k] of [['Left', aw], ['Right', .86 * aw]]) { pre(s + 'UpLeg', pz * k, 0, -px * k); pre(s + 'Leg', Math.max(-.05, pz * .8 + py * .6) * k, 0, -px * .35 * aw); } pre('Spine1', -pz * .22 * aw, 0, px * .20 * aw); }
    pre('LeftArm', pz * .75 * pa, 0, (-px * .7 - py * .8) * pa); pre('RightArm', pz * .75 * pa, 0, (-px * .7 + py * .8) * pa);
    // respiração, mais funda depois do esforço
    this.eff += (clamp((air ? (this.boosting ? .8 : fl * .3) : this.runW)) - this.eff) * damp(this.eff < .5 ? .5 : .25, dt); this.brP += dt * (1.45 + 1.9 * this.eff); const br = Math.sin(this.brP) + .25 * Math.sin(this.brP * 2 - .6), bk = 1 + 1.3 * this.eff; add('Spine2', -br * .011 * bk, 0, 0); add('Spine', br * .005 * bk, 0, 0); pre('LeftShoulder', 0, 0, br * .013 * bk); pre('RightShoulder', 0, 0, -br * .013 * bk);
    if (hv > .01) { // pairar: uma onda lenta do ombro até aos dedos, e pernas que pedalam no ar
      const w = t * 1.25, k = hv * (1 - clamp(this.braking * 1.2)), A = (p, l) => Math.sin(w + p - l), n = (s) => nz(t * .55, s) * k;
      for (const [s, x, p] of [['Left', 1, 0], ['Right', -1, .55]]) { pre(s + 'Arm', n(p + 2) * .06, 0, x * (A(p, 0) * .085 * k + n(p + 5) * .05)); pre(s + 'ForeArm', 0, x * n(p + 7) * .10, x * A(p, .75) * .10 * k); pre(s + 'Hand', 0, x * n(p + 8) * .08, x * A(p, 1.5) * .20 * k); const c = t * .82 + p * 3.4; pre(s + 'UpLeg', Math.sin(c) * .11 * k, 0, x * n(p + 11) * .03); add(s + 'Leg', (.5 + .5 * Math.sin(c - 1.1)) * .17 * k, 0, 0); add(s + 'Foot', Math.sin(c - 1.9) * .13 * k, 0, 0); }
      add('Spine1', n(21) * .025, n(22) * .05, n(23) * .03); root.y += Math.sin(w - .5) * .07 * k; root.x += n(25) * .05;
    }
    if (aw > .01) { // curvas: o lado de dentro abre, o de fora recolhe; e o ar a tremer à velocidade
      const b = this.bank * aw, L = smooth(.5, 1.2, this.theta) * aw, g = smooth(5, 16, sp) * aw; add('Spine', 0, 0, b * .10); add('Spine1', 0, b * .13, b * .10); pre('LeftUpLeg', 0, 0, b * .10); pre('RightUpLeg', 0, 0, b * .10); pre('LeftArm', 0, 0, -b * (b < 0 ? .30 : .16)); pre('RightArm', 0, 0, -b * (b > 0 ? .30 : .16)); const tw = clamp(this.yr * .10, -.2, .2) * L; pre('LeftHand', 0, 0, tw); pre('RightHand', 0, 0, tw);
      if (g > 0) for (const [s, x, p] of [['Left', 1, 1], ['Right', -1, 4]]) { const n = (k) => nz(t * (1.1 + 1.4 * fl), p + k) * g; pre(s + 'Arm', n(1) * .035, 0, x * n(2) * .05); add(s + 'ForeArm', 0, n(3) * .05, 0); pre(s + 'Hand', n(4) * .06, 0, n(5) * .09 + Math.sin(t * 27 + p) * .018 * fl); pre(s + 'UpLeg', n(6) * .035, 0, n(7) * .012); add(s + 'Leg', Math.abs(n(8)) * .06 + Math.sin(t * 21 + p) * .009 * fl, 0, 0); add(s + 'Foot', n(9) * .07 + Math.sin(t * 25 + p * 2) * .016 * fl, 0, 0); }
      add('Head', 0, 0, b * lerp(-.10, .20, L));
    }
    { const k = (1 - this.wWalk * .5) * (1 - aw); pre('LeftArm', 0, 0, .05 * k); pre('RightArm', 0, 0, -.05 * k); }
    // o pulso cede à resistência do ar quando a mão se move
    for (const [i, s] of ['Left', 'Right'].entries()) pre(s + 'Hand', 0, 0, (i ? -1 : 1) * clamp(this.vp[i] * .10, -.32, .32));
    // olhar: primeiro os olhos, depois a cabeça
    const still_ = !air && h < .1, wy = wrapPi(cy - this.yaw), gl = still_ && Math.abs(wy) < .25 ? nz(t * .33, 31) * .34 * smooth(.1, .4, Math.abs(nz(t * .19, 37))) : 0, ly = clamp(wy, -1.1, 1.1) * (air ? .35 * (1 - fl) : h < .3 ? .5 : .3) + clamp(this.yr * .16, -.35, .35) * (1 - fl * .6) + gl, lp = (air ? 0 : clamp(-cp, -.5, .4) * .6) + (still_ ? nz(t * .27, 41) * .05 : 0); this.lookYaw += (ly - this.lookYaw) * damp(3.5, dt); this.lookPitch += (lp - this.lookPitch) * damp(3.5, dt); add('Neck', this.lookPitch * .4, this.lookYaw * .4, 0); add('Head', this.lookPitch * .6, this.lookYaw * .6, 0);
    if ((this.sac[2] -= dt) < 0) { this.sac[0] = (Math.random() - .5) * .20; this.sac[1] = (Math.random() - .5) * .10; this.sac[2] = .5 + Math.random() * 2.2; } const fc = this.face; { const g = fc.uGaze.value, k = damp(26, dt); g.x += (clamp((ly - this.lookYaw) * 1.3 + this.sac[0], -.42, .42) - g.x) * k; g.y += (clamp((lp - this.lookPitch) * 1.2 + this.sac[1] - aw * .12 * smooth(.6, 1.3, this.theta), -.22, .25) - g.y) * k; }
    if ((this.blT -= dt) < 0) { this.bl = 1; this.blT = Math.random() < .18 ? .28 : 1.8 + Math.random() * 3.6; } this.bl = Math.max(0, this.bl - dt / .17); fc.uBlink.value = Math.max(Math.sin(Math.PI * this.bl) ** .7, .34 * fl, .10); 
    // ---- dedos
    const dx = this.hx, hT = this.hT, wv = t * 1.25, kf = [10, 11.5, 10.5, 9.6, 8.8].map((w) => coef(w * (air ? 1 : 1.2), .68, dt)); for (let i = 0; i < 40; i++) { const f = (i % 20) >> 2, j = i & 3, s = i < 20 ? 0 : 1, l = f * .32 + j * .38 + s * .55 + 1.9; let y = hT[i]; if (j < 3) y += nz(t * .8 - l, s * 13 + f * 2.1) * (f ? .075 : .05) * (1 - this.wWalk * .5) + Math.sin(wv - l) * .085 * hv * (f ? 1 : .4) + Math.sin(t * 29 + f * 1.9 + s) * .022 * fl * (1 - this.wBoost * .9) + clamp(this.vp[s] * (j ? .07 : .11), -.3, .3) * (f ? 1 : .3); else if (f) y += nz(t * .6, s * 7 + f) * .025; osc(dx[i], y, kf[f]); }
    const hv40 = this.h40 ||= new Float32Array(40); for (let i = 0; i < 40; i++) hv40[i] = dx[i][0]; rig.dedos(hv40);
    // ---- raiz: rumo → inclinação lateral em torno do eixo do movimento → inclinação do corpo
    const Q = this.rootQ, L = air ? smooth(.5, 1.2, this.theta) : 0; const ax = V(0, 0, 1).lerp(V(0, Math.cos(this.theta), Math.sin(this.theta)), L).normalize(); Q.setFromAxisAngle(Y, this.yaw).multiply(q.setFromAxisAngle(ax, this.bank)).multiply(this.qT.setFromAxisAngle(X, this.theta + (air ? 0 : this.lean.x))); if (this.rollT) { const u = this.roll, s = u * u * (3 - 2 * u); Q.multiply(this.qT.setFromAxisAngle(L > .5 ? Y : V(0, 0, 1), s * 6.2832 * this.rollT)); }
    { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), x = root.x, z = root.z; root.x = x * c + z * s; root.z = -x * s + z * c; } this.cmpT *= Math.exp(-5.5 * dt); const cmp = osc(this.cmp, this.cmpT, coef(13, .72, dt)); rig.solve(root, Q);
    if (!air) { // assenta os pés na superfície
      let m = 9; const a = V(), b = V(); for (const s of ['Left', 'Right']) { const F = ix[s + 'Foot'], O = ix[s + 'ToeBase'], hf = rig.head[F], ht = rig.head[O]; m = Math.min(m, rig.xf(F, a.set(hf.x, .0, hf.z - .055), b).y, rig.xf(O, a.set(ht.x, .0, ht.z), b).y, rig.xf(O, a.set(ht.x, .012, ht.z + .07), b).y); const K = ix[s + 'Leg']; m = Math.min(m, rig.P[K].y - .055); }
      const want = -m - this.stand + Math.max(0, lift); this.lift = lerp(this.lift, want, damp(this.landT > this.landDur - .12 ? 22 : 40, dt)); root.y = this.lift; rig.solve(root, Q);
      this.planta(dt, h, cmp, root, Q);
    } else { this.lift *= Math.exp(-9 * dt); root.y += this.lift; rig.solve(root, Q); if (this.pes.some((p) => Math.abs(p.ox) + Math.abs(p.oz) + Math.abs(p.oy) > .002)) this.planta(dt, h, 0, root, Q, 1); }
    // velocidade de cada mão ao longo da normal da palma, para o pulso e os dedos no quadro seguinte
    for (const [i, s] of ['Left', 'Right'].entries()) { const k = ix[s + 'Hand'], d = V().copy(rig.P[k]).sub(this.hp[i]).divideScalar(Math.max(dt, 1e-3)); this.hp[i].copy(rig.P[k]); const n = V(0, -1, 0).applyQuaternion(rig.G[k]); this.vp[i] += (clamp(-d.dot(n), -4, 4) - this.vp[i]) * damp(14, dt); }
    // ---- casaco e cabelo
    const wn = this.wind.set(Math.sin(t * .23) * .8 + .5, .25, Math.cos(t * .19) * .7 - 1.5); wn.x -= v.x; wn.y -= v.y; wn.z -= v.z; const wl = wn.length(), c = wl > .01 ? (wl / (1 + wl / 24)) / wl : 0; wn.multiplyScalar(c); { const k = .0015 * (fc.assenta ?? 1); fc.uHairW.value.set(wn.x * k, wn.y * k, wn.z * k, fl); } { const bu = V(0, 1, 0).applyQuaternion(Q), u = wn.dot(bu); if (u > 2.6) wn.addScaledVector(bu, 2.6 + (u - 2.6) * .12 - u); } const cc = V().copy(this.acc).multiplyScalar(-.35); if (cc.length() > 22) cc.setLength(22); this.coat.step(dt, wn, cc, air ? -99 : this.feet - this.pos.y + .02);
    this.group.position.copy(this.pos);
  }
  /** pés presos ao chão enquanto apoiam; parado, dá um passo se o apoio ficar longe; o embate dobra os joelhos */
  planta(dt, h, cmp, root, Q, ar) {
    const rig = this.rig, ix = rig.ix, gy = this.feet - this.pos.y, idle = !ar && h < .08, wk = 1 - (ar ? 0 : this.wKneel || 0); if (wk < .02) { for (const p of this.pes) { p.on = false; p.ox = p.oz = p.oy = p.st = 0; } return; }
    const S = V(0, -clamp(cmp, -.05, .30) * wk, 0), A = [V(), V()]; for (const [i, s] of ['Left', 'Right'].entries()) {
      const p = this.pes[i], o = this.pes[1 - i], pv = p.px === undefined ? 9 : 0, toe = rig.P[ix[s + 'ToeBase']], wx = toe.x + this.pos.x, wz = toe.z + this.pos.z, hg = toe.y - gy - rig.head[ix[s + 'ToeBase']].y; let up = 0; const vf = pv || Math.hypot(wx - p.px, wz - p.pz) / Math.max(dt, 1e-3); p.px = wx; p.pz = wz; if (ar) { p.on = false; p.st = 0; }
      if (p.st > 0) { p.st = Math.max(0, p.st - dt / .30); const u = 1 - p.st, e = u * u * (3 - 2 * u); p.x = lerp(p.fx, wx, e); p.z = lerp(p.fz, wz, e); up = Math.sin(Math.PI * u) * .055; if (!idle) { p.st = 0; p.on = false; } }
      else if (!ar && (idle || (hg < .035 && (p.on || vf < .25 + h * .25)))) { if (!p.on) { p.on = true; p.x = wx + p.ox; p.z = wz + p.oz; } const d = Math.hypot(p.x - wx, p.z - wz); if (idle ? d > .085 && o.st === 0 : d > .20) { if (idle) { p.st = 1; p.fx = p.x; p.fz = p.z; } else p.on = false; } } else p.on = false;
      if (p.on) { p.ox = p.x - wx; p.oz = p.z - wz; } else { const k = Math.exp(-11 * dt); p.ox *= k; p.oz *= k; }
      A[i].copy(rig.P[ix[s + 'Foot']]); A[i].x += p.ox; A[i].z += p.oz; p.oy += ((p.st > 0 ? up : idle ? -clamp(hg, 0, .05) * (1 - this.wWalk) : 0) - p.oy) * damp(p.st > 0 ? 40 : 14, dt); A[i].y += p.oy;
    }
    rig.perna('Left', A[0], S, wk); rig.perna('Right', A[1], S, wk); root.add(S); rig.solve(root, Q);
  }
}
