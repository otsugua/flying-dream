// Conduzir: qualquer carro parado pode ser levado. A física é de brincar: agarra, derrapa, salta nas rampas, bate sem partir nada e ninguém se magoa
import * as T from 'three';
import { clamp, lerp, damp, smooth, wrapPi } from './util.js'; import { sdf, floorAt, perto, piso, modo, PX, PZ } from './city.js';
import { CARROS, NC, IT, levados } from './mobilia.js'; import { solidos } from './transito.js'; import { lugar } from './cabina.js'; import { U } from './moods.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), nr = V(), CO = Math.cos, SI = Math.sin;
// [velocidade máxima em m/s, aceleração, aderência lateral, motor: 0 quatro cilindros, 1 V8, 2 V12, 3 elétrico, 4 diesel]
const CL = { super: [68, 12.5, 18.5, 2], desp: [54, 10.5, 15, 1], antigo: [38, 5.4, 10, 0], forte: [40, 6.4, 10.5, 1], neon: [62, 12, 18, 3] };
const ES = { hipercarro: [76, 15, 20, 2], lâmina: [72, 14.5, 20, 3], casulo: [33, 6.6, 12, 3], blindado: [46, 8.5, 13, 3], musculado: [56, 12, 11, 1], clássico: [42, 6, 9.5, 1], citadino: [31, 5, 12, 0], camião: [29, 3.6, 8.5, 4], carrinha: [36, 5, 10, 4], autocarro: [23, 2.7, 8, 4], jipe: [38, 6.4, 11, 4] };
export const espec = (t) => { const c = CARROS[t]; return ES[c.n] || CL[c.cl] || [42, 6.4, 12, 0]; };
export const NOME = { berlina: 'Berlina', utilitário: 'Utilitário', 'familiar alto': 'Familiar alto', carrinha: 'Carrinha', táxi: 'Táxi', autocarro: 'Autocarro', coupé: 'Coupé', supercarro: 'Supercarro', hipercarro: 'Hipercarro', clássico: 'Clássico', descapotável: 'Descapotável', picape: 'Picape', jipe: 'Jipe', citadino: 'Citadino', camião: 'Camião', musculado: 'Musculado', lâmina: 'Lâmina', casulo: 'Casulo', blindado: 'Blindado' };
const LEVES = new Set([IT.CAIXOTE, IT.BOCA, IT.BANCO, IT.BICIS, IT.PARQUIMETRO, IT.JORNAIS, IT.CORREIO, IT.FLOREIRA, IT.PILARETE, 4, 5, 6, 7, 11]);
let nId = 0;
export class Conduz {
  constructor(o) { Object.assign(this, o); this.L = []; this.voam = []; this.marcas = []; this.mi = 0; this.rua.soltos = this.L; this.rua.cond = this; this.pl.cz = this; this.tG = 0; }
  limpa() { const pl = this.pl; this.inp.volante = 0; if (pl.mode === 'drive') { this.snd.motor = null; this.ui.conduz(null); this.rua.interior(null); pl.mode = 'air'; pl.vel.set(0, 0, 0); } pl.volante = null; this.L.length = 0; this.voam.length = 0; this.marcas.length = 0; levados.clear(); }
  /** um carro que deixa de estar arrumado ou no trânsito e passa a ter física */
  cria(t, cor, x, y, z, yaw, an = 0) {
    const C = CARROS[t], k = { id: 'S' + nId++, solto: 1, t, C, E: espec(t), cor, an, x, y, z, yaw, px: x, py: y, pz: z, pyaw: yaw, vx: 0, vy: 0, vz: 0, w: 0, v: 0, dir: 0, pit: 0, rol: 0, arf: 0, va: 0, vr: 0, roda: 0, trava: 0, al: 0, desl: 0, chao: 1, para: 0, vel: V(), idade: 0, m: C.L * C.hw * (t === NC['camião'] || t === 5 ? 1.7 : 1) }; k.S = solidos(k); for (const s of k.S) s.R0 = s.R; this.L.push(k); return k;
  }
  /** tira um carro arrumado do quarteirão */
  desprende(c, bl) { levados.add(c.id); c.fora = 1; for (const s of bl.sol) if (s.car === c.id) s.R = -1e9; this.rua.falta = true; const v = this.rua.vivos.get(c.id), k = this.cria(c.t, c.s, c.x, c.y, c.z, c.yaw); if (v) { k.al = v.al; this.rua.vivos.delete(c.id); } return k; }
  doTransito(c) { const L = this.rua.tr.L, i = L.indexOf(c); if (i < 0) return null; L[i] = L[L.length - 1]; L.pop(); if (this.pl.carro === c) this.pl.carro = null; const k = this.cria(c.t, c.cor, c.x, c.y, c.z, c.yaw, 1); k.vx = SI(c.yaw) * c.v; k.vz = CO(c.yaw) * c.v; k.roda = c.roda; k.luz = 1; return k; }
  /** o carro a que se pode chegar com a mão */
  perto() {
    const p = this.pl.pos, y = this.pl.feet; let b = null, bd = 1.25; const ve = (c, f) => { if (Math.abs(c.x - p.x) + Math.abs(c.z - p.z) > 11 || y < c.y - .8) return; const C = CARROS[c.t]; if (y > c.y + C.top + .35) return; const dx = p.x - c.x, dz = p.z - c.z, co = CO(c.yaw), s = SI(c.yaw), d = Math.hypot(Math.max(0, Math.abs(dx * co - dz * s) - C.hw), Math.max(0, Math.abs(dx * s + dz * co) - C.L / 2)); if (d < bd) { bd = d; b = f; } };
    for (const c of this.L) if (c.v < 2) ve(c, () => c); for (const c of this.rua.tr.L) if (c.v < 1.2 && !c.mal && !c.em && !c.par && !c.arco) ve(c, () => this.doTransito(c));
    for (const m of this.rua.bl) if (Math.abs(m.x + PX / 2 - p.x) < PX && Math.abs(m.z + PZ / 2 - p.z) < PZ) for (const c of m.car) if (!c.fora) ve(c, () => this.desprende(c, m)); return b;
  }
  entra(f) {
    const k = f?.(); if (!k) return; const pl = this.pl; this.inp.volante = 1; pl.volante = k; pl.mode = 'drive'; pl.giro = null; pl.dan = 0; pl.carro = null; pl.landT = 0; pl.takeT = -1; k.an = 1; k.luz = 1; k.al = 0; k.L = lugar(k.t); k.ent = 0; k.de = pl.pos.clone(); k.vx *= .2; k.vz *= .2; this.snd.motores?.(); this.snd.play('portaCarro', .8); this.ui.conduz(k, NOME[k.C.n]); this.rua.interior(k); this.inp.shake(.2, 80); this.tG = 0;
  }
  sai() {
    const pl = this.pl, k = pl.volante; if (!k) return; const L = k.L, co = CO(k.yaw), s = SI(k.yaw), v = Math.hypot(k.vx, k.vz); pl.volante = null; this.inp.volante = 0; this.snd.motor = null; this.ui.conduz(null); this.rua.interior(null); this.snd.play('portaCarro', .7); k.para = 1; k.ent = 0;
    if (v < 2.6 && !k.agua && k.chao) for (const [a, b] of [[1, L.z], [-1, L.z], [0, -k.C.L / 2 - .7], [0, k.C.L / 2 + .7]]) { const lx = a * (k.C.hw + .62), x = k.x + lx * co + b * s, z = k.z - lx * s + b * co, y = floorAt(x, z, k.y + .7, .1); if (Math.abs(y - k.y) > .8 || sdf(x, y + 1.05, z, nr, 3) < .32) continue; pl.mode = 'ground'; pl.feet = y; pl.pos.set(x, y + pl.stand, z); pl.vel.set(0, 0, 0); pl.yaw = k.yaw + (a ? a * .4 : 0); for (const q of pl.pes) q.on = false; k.vx = k.vz = 0; return; }
    // em andamento salta-se para o ar, com o balanço do carro
    pl.pos.set(k.x, k.y + k.C.top + 1.3, k.z); pl.vel.set(k.vx * .85, 9 + v * .10, k.vz * .85); pl.mode = 'air'; pl.air = 0; pl.cai = 0; this.ev('takeoff', .7);
  }
  // ---------------------------------------------------------------- física de um carro
  passo(k, dt, u) {
    const { C, E } = k, s = SI(k.yaw), c = CO(k.yaw), wb = C.zf - C.zt, T_ = this.tempo; let vf = k.vx * s + k.vz * c, vl = k.vx * c - k.vz * s; const molha = clamp(T_?.molha || 0), neve = clamp(T_?.neve || 0), G = E[2] * (1 - .26 * molha) * (1 - .42 * neve), av = Math.abs(vf); let ac = 0;
    if (k.chao) {
      if (u.gas > 0) { const h = vf < -.3 ? 16 : E[1] * (1 - Math.min(1, (vf / E[0]) ** 2)) * (1 - .35 * neve); ac += u.gas * h; } if (u.trava > 0) ac += vf > .5 ? -u.trava * 17 * (1 - .4 * neve) : -u.trava * E[1] * .55 * Math.max(0, 1 - (vf / 9.5) ** 2);
      if (u.mao) ac -= Math.sign(vf) * Math.min(5.5, av / dt); if (!u.gas && !u.trava) ac -= Math.sign(vf) * Math.min(av / dt, (u.solta ? 4.2 : 1.1) + av * .035); ac -= clamp(k.pit, -.3, .3) * 8; if (u.solta && av < .5) ac = -vf / dt * .5;
      k.dir += (u.vol - k.dir) * damp(Math.abs(u.vol) > Math.abs(k.dir) ? lerp(9, 5.5, smooth(0, 40, av)) : 11, dt);
      const mk = Math.abs(vf) * Math.tan(.58) / wb, mg = G * (u.mao ? 1.75 : 1.10) / Math.max(av, 5), wT = -k.dir * Math.min(mk, mg) * Math.sign(vf || 1); k.w += (wT - k.w) * damp(u.mao ? 5.5 : 9, dt);
      vf += ac * dt; const g = G * (u.mao ? .26 : 1 - (E[3] === 1 || E[3] === 2 ? .30 : .12) * u.gas * smooth(.3, 1, Math.abs(k.dir))), q = -vl * (1 - Math.exp(-11 * dt)); vl += clamp(q, -g * dt, g * dt); k.desl = smooth(1.6, 6.5, Math.abs(vl)) + (u.mao && av > 4 ? .3 : 0) + (u.trava > .85 && vf > 9 ? .35 : 0); if (u.gas > .8 && av < 5 && E[1] > 10) k.desl = Math.max(k.desl, .5);
    } else { k.w *= Math.exp(-.5 * dt); k.desl = 0; }
    k.vx = s * vf + c * vl; k.vz = c * vf - s * vl; k.v = vf; k.ac = ac; k.yaw = wrapPi(k.yaw + k.w * dt); k.roda = (k.roda + vf * dt / C.rr) % 6.2832; if (k.roda < 0) k.roda += 6.2832; k.trava = clamp(k.trava + ((u.trava > .1 && vf > .3 || u.mao || av < .15 && !u.gas) ? 7 : -6) * dt);
    // anda em pedaços curtos e encosta o que encontrar
    const vv = Math.hypot(k.vx, k.vz), n = Math.max(1, Math.ceil(vv * dt / .45)), h = dt / n; for (const q of k.S) q.R = -1e9; let bate = 0; const nc = Math.max(2, Math.ceil(C.L / (1.7 * C.hw))), hp = Math.max(1, C.hw + .14);
    for (let i = 0; i < n; i++) {
      k.x += k.vx * h; k.z += k.vz * h; for (let j = 0; j < nc; j++) {
        const lz = lerp(-1, 1, j / (nc - 1)) * (C.L / 2 - C.hw * .92), sy = SI(k.yaw), cy = CO(k.yaw), x = k.x + sy * lz, z = k.z + cy * lz; const d = sdf(x, k.y + hp + lz * k.pit, z, nr, 3), S = perto.s; if (d >= C.hw) continue; let nx = nr.x, nz = nr.z, l = Math.hypot(nx, nz), fundo = C.hw - d; if (!S && nr.y > .7) continue;
        if (S?.it && LEVES.has(S.it.t)) { this.derruba(S, k, vv); continue; } if (l < .35) { nx = -k.vx; nz = -k.vz; l = Math.hypot(nx, nz); if (l < .3) continue; fundo = Math.min(fundo, .12); } nx /= l; nz /= l; let o = S?.mv && S.mv !== k ? S.mv : null; const rx = x - k.x - nx * C.hw, rz = z - k.z - nz * C.hw, wx = k.w * rz, wz = -k.w * rx; // velocidade do ponto de contacto
        const vo = o ? o.solto ? [o.vx, o.vz] : [o.vel.x, o.vel.z] : [0, 0], vn = (k.vx + wx - vo[0]) * nx + (k.vz + wz - vo[1]) * nz; k.x += nx * fundo; k.z += nz * fundo; if (vn >= 0) continue; const f = -vn;
        if (S?.car && f > 2.2) { const b = this.rua.bl.find((b) => b.sol.includes(S)), c0 = b?.car.find((q) => q.id === S.car); if (c0 && !c0.fora) { o = this.desprende(c0, b); for (const q of o.S) q.R = -1e9; if (o.t !== 5) o.al = 5.2; this.snd.play('alarme', .7, { x: o.x, y: 1, z: o.z }); } } else if (o && o.C && !o.solto && f > 5 && !o.em) { const a = this.doTransito(o); if (a) { o = a; o.al = 6; o.para = 1; } }
        const M = o?.solto ? o.m : 1e9, mu = 1 / (1 / k.m + 1 / M), J = f * 1.28 * mu, I = k.m * (C.L * C.L + 4 * C.hw * C.hw) / 11, br = rz * nx - rx * nz; k.vx += nx * J / k.m; k.vz += nz * J / k.m; k.w += clamp(br * J / I, -2.4, 2.4) * .55; { const tx = -nz, tz = nx, vt = k.vx * tx + k.vz * tz, fr = clamp(-vt * .10, -f * .25, f * .25); k.vx += tx * fr; k.vz += tz * fr; }
        if (o?.solto) { o.vx -= nx * J / o.m; o.vz -= nz * J / o.m; o.para = o === this.pl.volante ? 0 : 1; const ox = x - nx * C.hw - o.x, oz = z - nz * C.hw - o.z; o.w = clamp(o.w - clamp((oz * nx - ox * nz) * J / (o.m * (o.C.L * o.C.L + 4) / 11), -3, 3) * .6, -4, 4); o.dorme = 0; o.vr += (nx * CO(o.yaw) - nz * SI(o.yaw)) * f * .08; } else if (o && o.vr !== undefined) { o.v = Math.min(o.v, 2); o.vr += f * .05 * Math.sign(nx || 1); }
        if (f > bate) { bate = f; this.pb = [x - nx * C.hw, k.y + .55, z - nz * C.hw]; }
      }
    }
    // chão: média dos dois eixos, com rampas que lançam o carro
    const at = (lz) => floorAt(k.x + SI(k.yaw) * lz, k.z + CO(k.yaw) * lz, k.y + .62, .12), a = at(C.zf), agua = piso.agua, b = at(C.zt), yT = Math.max((a + b) / 2, Math.max(a, b) - 1.4), y0 = k.y; for (const q of k.S) q.R = q.R0;
    if (k.chao && k.y - yT < .10 + vv * dt * .30 && k.vy < 3.4 + vv * .03) { k.y += (yT - k.y) * damp(24, dt); k.vy = clamp((k.y - y0) / dt, -9, 11); } else { k.vy -= 17 * dt; k.y += k.vy * dt; if (k.y <= yT) { const f = -k.vy; k.y = yT; k.vy = 0; if (!k.chao && f > 3) { k.va -= f * .05; k.vs = (k.vs || 0) - f * .10; if (k === this.pl.volante) { this.snd.play('chapa', clamp(f / 14)); this.inp.shake(clamp(f / 14), 140); this.cam.shake = Math.max(this.cam.shake, clamp(f / 12)); } } k.chao = 1; } else k.chao = k.y - yT < .04 ? 1 : 0; }
    if (k.chao) k.pit += ((a - b) / wb - k.pit) * damp(15, dt); else k.pit += (clamp(k.vy / Math.max(vv, 6), -.45, .35) - k.pit) * damp(1.6, dt); k.pit = clamp(k.pit, -.6, .6); k.agua = agua && k.y < -3.5;
    // suspensão da caixa: arfa a travar, adorna a curvar
    const m = Math.min(dt, .034); k.va += (-95 * k.arf - 9 * k.va - clamp(ac, -17, 14) * .32) * m; k.arf = clamp(k.arf + k.va * m, -.052, .052); k.vr += (-85 * k.rol - 7.5 * k.vr + clamp(k.w * vf, -22, 22) * .30) * m; k.rol = clamp(k.rol + k.vr * m, -.075, .075); k.vs = (k.vs || 0) + (-150 * (k.sy || 0) - 9 * (k.vs || 0)) * m; k.sy = clamp((k.sy || 0) + k.vs * m, -.09, .07); if (k.al > 0) k.al -= dt;
    if (dt > 0) k.vel.set((k.x - k.px) / dt, (k.y - k.py) / dt, (k.z - k.pz) / dt); if (k.vel.lengthSq() > 1e4) k.vel.set(k.vx, 0, k.vz); if (bate > 1.6) this.batida(k, bate); if (k.desl > .25 && k.chao) this.derrapa(k, dt);
  }
  batida(k, f) { const [x, y, z] = this.pb, meu = k === this.pl.volante, g = clamp((f - 1) / 17); if (this.t - (this.tB || 0) < .10 && f < 6) return; this.tB = this.t; this.snd.play('batida', .25 + .75 * g, meu ? null : { x, y, z }); this.fx.burst(V(x - this.org.x, y, z - this.org.z), 4 + 12 * g | 0, 2 + 7 * g, 1, this.t, .7); if (meu) { this.cam.shake = Math.max(this.cam.shake, .25 + .75 * g); this.inp.shake(.3 + .7 * g, 90 + 170 * g); } }
  /** marcas dos pneus e fumo */
  derrapa(k, dt) {
    const s = SI(k.yaw), c = CO(k.yaw), f = clamp(k.desl); if (Math.hypot(k.x - (k.mx ?? 1e9), k.z - (k.mz ?? 1e9)) > .42) { const yw = Math.hypot(k.vx, k.vz) > 1 ? Math.atan2(k.vx, k.vz) : k.yaw; for (const q of [-1, 1]) { const lx = q * (k.C.hw - .16); this.marcas[this.mi++ % 260] = [k.x + lx * c + k.C.zt * s, k.z - lx * s + k.C.zt * c, yw, .30 + .35 * f, k.y]; } k.mx = k.x; k.mz = k.z; }
    if ((k.tf = (k.tf || 0) - dt) < 0 && k.desl > .5) { k.tf = .07; const q = Math.random() < .5 ? -1 : 1, lx = q * (k.C.hw - .16); this.fx.burst(V(k.x + lx * c + k.C.zt * s - this.org.x, k.y + .05, k.z - lx * s + k.C.zt * c - this.org.z), 2, .9, .9, this.t, 1.3); }
  }
  /** caixotes, bancos e bocas de incêndio saltam do sítio em vez de travarem o carro */
  derruba(S, k, v) { const q = S.it; if (q.voa) return; for (const m of this.rua.bl) if (m.sol.includes(S)) for (const o of m.sol) if (o.it === q) o.R = -1e9; const f = clamp(v / 26, .15, 1), l = Math.max(v, .1); q.voa = { vx: k.vx * .9 + (Math.random() - .5) * 3, vz: k.vz * .9 + (Math.random() - .5) * 3, vy: 2.2 + 6 * f, wx: (Math.random() - .3) * 9 * f, wz: (Math.random() - .5) * 9 * f, wy: (Math.random() - .5) * 7 * f, T: 0 }; q.y ||= 0; q.f = q.g = 0; this.voam.push(q); k.vx *= 1 - .8 / l * .6; k.vz *= 1 - .8 / l * .6; this.snd.play(q.t === IT.BOCA ? 'chapa' : 'tombo', .35 + .6 * f, { x: q.x, y: 1, z: q.z }); if (k === this.pl.volante) { this.inp.shake(.35 * f + .1, 80); this.cam.shake = Math.max(this.cam.shake, .3 * f); } this.rua.falta = true; }
  /** antes do trânsito: carros largados, coisas pelo ar e gente que se desvia */
  antes(dt, time) {
    this.t = time; const p = this.pl.pos, D = this.pl.volante; if (dt < .0005) return;
    for (let i = this.L.length - 1; i >= 0; i--) { const k = this.L[i]; k.px = k.x; k.py = k.y; k.pz = k.z; k.pyaw = k.yaw; if (k === D) continue; const d = Math.hypot(k.x - p.x, k.z - p.z); k.idade += dt; if (d > 330 || k.y < -9 || this.L.length > 14 && d > 90 && k.idade > 6) { this.L.splice(i, 1); continue; } if (k.dorme) { if (k.al > 0) k.al -= dt; k.trava = Math.max(0, k.trava - dt * 3); k.v = 0; continue; } for (let n = Math.max(1, Math.ceil(dt / .02)), j = 0; j < n; j++) this.passo(k, dt / n, NADA); if (k.chao && Math.abs(k.vx) + Math.abs(k.vz) + Math.abs(k.w) < .06 && Math.abs(k.arf) + Math.abs(k.rol) + Math.abs(k.vr) < .01) { k.dorme = 1; k.v = 0; k.vel.set(0, 0, 0); k.vx = k.vz = k.w = 0; if (this.pl.volante !== k) k.luz = 0; } }
    for (let i = this.voam.length - 1; i >= 0; i--) { const q = this.voam[i], o = q.voa; o.T += dt; o.vy -= 15 * dt; q.x += o.vx * dt; q.z += o.vz * dt; q.y += o.vy * dt; const fl = floorAt(q.x, q.z, q.y + .6, .1); if (q.y < fl) { q.y = fl; o.vy = Math.abs(o.vy) > 1.6 ? -o.vy * .32 : 0; o.vx *= .62; o.vz *= .62; o.wx *= .5; o.wz *= .5; o.wy *= .6; o.deita = 1; } if (o.T < 3 && sdf(q.x, q.y + .7, q.z, nr, 2) < .3) { const a = o.vx * nr.x + o.vz * nr.z; if (a < 0) { o.vx -= 1.5 * a * nr.x; o.vz -= 1.5 * a * nr.z; } } q.f += o.wx * dt; q.g += o.wz * dt; q.yaw += o.wy * dt; if (o.deita) { const a = Math.round(q.f / 1.5708) * 1.5708 || (q.g ? 0 : 1.5708); q.f += (a - q.f) * damp(7, dt); q.g += (Math.round(q.g / 1.5708) * 1.5708 - q.g) * damp(7, dt); } const s = this.rua.slotI?.get(q); if (s) { const [m, j] = s; m.A[0][j * 4] = q.x - this.org.x; m.A[0][j * 4 + 1] = q.y; m.A[0][j * 4 + 2] = q.z - this.org.z; m.A[0][j * 4 + 3] = q.yaw; m.A[1][j * 4 + 2] = q.f; m.A[1][j * 4 + 3] = q.g; m.muda = true; } if (o.T > 5) { this.voam.splice(i, 1); this.rua.falta = true; } }
    this.gente(dt);
  }
  /** quem anda a pé salta para o lado a tempo: ninguém é atropelado */
  gente(dt) {
    const G = this.rua.gente; if (!G) return; for (const k of this.L) { const v = Math.hypot(k.vx, k.vz); if (v < 1.2) continue; const s = k.vx / v, c = k.vz / v, hw = k.C.hw * 1.15, hl = k.C.L / 2, al = hl + v * 1.15 + 2; for (const m of G.L) { const dx = m.x - k.x, dz = m.z - k.z; if (Math.abs(dx) + Math.abs(dz) > al * 1.5) continue; const lz = dx * s + dz * c, lx = dx * c - dz * s; if (lz < -hl - .5 || lz > al || Math.abs(lx) > hw + 1.15) continue; const q = Math.sign(lx) || 1, falta = hw + 1.2 - Math.abs(lx), tt = Math.max(.02, (lz - hl) / v); let a = Math.min(falta, Math.max(5.2, falta / tt) * dt); if (lz < hl + .3) a = Math.max(a, hw + .32 - Math.abs(lx)); if (a <= 0) continue; m.x += q * c * a; m.z -= q * s * a; m.salto = .5; if (m.est === 'anda' || m.est === 'para' || m.est === 'par') { m.pressa = 1; } } if (k === this.pl.volante && (this.tG -= dt) < 0) { this.tG = .55; if (v > 5) { const x = k.x + s * (hl + 3 + v * .45), z = k.z + c * (hl + 3 + v * .45); if (floorAt(x, z, k.y + .7, .1) > .08 || k.y > .08) G.assusta(x, z, 5 + v * .16); } } }
  }
  // ---------------------------------------------------------------- quem conduz
  comandos(I) {
    let gas = 0, trava = 0, vol = I.mx, mao = 0, buz = 0; if (I.pad) { gas = I.gas; trava = I.brake; mao = I.up; buz = I.down; vol = Math.sign(vol) * Math.abs(vol) ** 1.35; } else if (I.touch) { gas = Math.max(I.my, I.gas); trava = Math.max(-I.my, I.down); mao = I.up; buz = I.curva; if (Math.abs(I.my) < .28 && !I.gas) gas = 0; vol = Math.sign(vol) * Math.abs(vol) ** 1.25; } else { gas = Math.max(I.my, I.gas); trava = Math.max(-I.my, I.brake); mao = I.up; buz = I.down; } if (trava > .05 && gas < .99) gas *= 1 - trava; return { gas: clamp(gas), trava: clamp(trava), vol: clamp(vol, -1, 1), mao: mao > .5 ? 1 : 0, buz };
  }
  update(dt, I) {
    const pl = this.pl, k = pl.volante; k.ent = Math.min(1, k.ent + dt / .42); const u = k.ent < 1 ? { ...NADA, solta: 1 } : this.comandos(I); k.u = u; k.px = k.x; k.py = k.y; k.pz = k.z; k.pyaw = k.yaw; if (dt > .0005) for (let n = Math.max(1, Math.ceil(dt / .02)), j = 0; j < n; j++) this.passo(k, dt / n, u); if (dt > .0005) { k.vel.set((k.x - k.px) / dt, (k.y - k.py) / dt, (k.z - k.pz) / dt); if (k.vel.lengthSq() > 1.2e4) k.vel.set(k.vx, 0, k.vz); }
    if (u.buz && !this.bz) this.snd.buzina?.({ x: k.x, y: k.y + .8, z: k.z }, k.cor); this.bz = u.buz; const e = k.ent * k.ent * (3 - 2 * k.ent), q = this.mundo(k, k.L.x, k.L.y, k.L.z); pl.pos.lerpVectors(k.de, q, e); if (e < 1) pl.pos.y += Math.sin(e * Math.PI) * .18; pl.vel.copy(k.vel); pl.yaw += wrapPi(k.yaw - pl.yaw) * (e < 1 ? damp(9, dt) : 1); pl.feet = k.y; pl.near = 4; if (k.agua) { this.ev('agua', .9); this.L.splice(this.L.indexOf(k), 1); this.sai(); pl.pos.y = Math.max(pl.pos.y, -1); pl.vel.y = 13; }
    // rotação do motor: seis mudanças, ou uma só nos elétricos
    const R = [.15, .28, .43, .60, .79, 1.02], f = Math.abs(k.v) / k.E[0]; k.mud = k.mud || 0; if (k.E[3] !== 3) { while (k.mud < 5 && f > R[k.mud] * .97) { k.mud++; k.tm = .16; } while (k.mud > 0 && f < R[k.mud - 1] * .66) k.mud--; } const rp = k.E[3] === 3 ? f : f / R[k.mud], al = clamp(Math.max(rp, k.chao ? 0 : .9 * u.gas, k.desl > .4 ? .55 + .4 * u.gas : 0, .12 + .16 * u.gas)); k.rpm = (k.rpm || 0) + (al - (k.rpm || 0)) * damp(k.tm > 0 ? 16 : 9, dt); k.tm = Math.max(0, (k.tm || 0) - dt); this.snd.motor = { t: k.E[3], r: k.rpm, g: k.tm > 0 ? .15 : u.gas, d: k.chao ? clamp(k.desl) : 0, v: Math.abs(k.v), e: k.ent }; this.ui.velocidade(Math.abs(k.v) * 3.6);
  }
  /** faróis do carro que se conduz, a iluminar a estrada, as paredes e quem lá anda */
  farois() { const k = this.pl.volante, A = U.uFar.value; if (!k) { A.w = 0; return; } const p = this.mundo(k, 0, .62, k.C.L / 2 - .12); A.set(p.x - this.org.x, p.y, p.z - this.org.z, 1.25 * k.ent); U.uFarD.value.set(SI(k.yaw), CO(k.yaw), k.C.hw * .68, 0); }
  mundo(k, x, y, z) { const s = SI(k.yaw), c = CO(k.yaw), y1 = y + z * (k.pit + k.arf) + x * k.rol + (k.sy || 0); return V(k.x + x * c + z * s, k.y + y1, k.z - x * s + z * c); }
  /** matriz do carro que se conduz, para a reconstrução da imagem saber por onde ele andou */
  matriz(k) { const s = SI(k.yaw), c = CO(k.yaw), p = k.pit + k.arf, m = this.mt ||= new Float32Array(12), g = this.pl.pos; m[0] = c; m[1] = 0; m[2] = s; m[3] = k.x - g.x; m[4] = k.rol; m[5] = 1; m[6] = p; m[7] = k.y - g.y; m[8] = -s; m[9] = 0; m[10] = c; m[11] = k.z - g.z; return m; }
}
const NADA = { gas: 0, trava: 0, vol: 0, mao: 0, solta: 1 };
