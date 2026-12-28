// Sítios onde se entra: a loja aberta mais próxima abre a montra e a porta, e passa a ter sala, móveis, gente e som
import * as T from 'three';
import { block, modo, PX, PZ, STRIDE, sdf, extra, vao } from './city.js'; import { U } from './moods.js'; import { caixa } from './ocos.js';
import { LOJAS, aberta } from './ritmo.js'; import { cena, casca, folha, matSala, CHAO, FUNDO, DESL, TETO } from './sala.js'; import { clamp, smooth } from './util.js'; import { corrente } from './rede.js';
const PROF = FUNDO + DESL + .02, PERTO = 13, LARGA = 17, fr = (x) => x - Math.floor(x);
export class Lugares {
  constructor(shared, P, { org, pl, rua, city, gente, snd }) {
    Object.assign(this, { P, org, pl, rua, city, gente, snd }); this.tipo = { value: new T.Vector4() }; this.mat = matSala(shared, this.tipo); this.k = 0; this.q = null; this.S = []; this.fig = []; this.furados = []; this.pk = 0; this.G = new T.Group(); P.scene.add(this.G);
    const vaz = casca(8, 7, 2.4, PROF), m = (g) => { const o = new T.Mesh(g, this.mat); o.frustumCulled = false; o.renderOrder = -2; this.G.add(o); return o; }; this.sala = m(vaz); this.cas = m(vaz); this.porta = m(folha()); this.G.visible = false;
  }
  /** prepara as cenas uma a uma, antes de se começar a jogar */
  *prepara() { for (const [i] of LOJAS.entries()) { cena(i); yield i; } }
  id(q) { return 'l' + q.px.toFixed(1) + q.pz.toFixed(1); }
  get dentro() { return this.eu ? this.id(this.q) : null; }
  serve(q) { // o prédio tem de ter fundo para a sala, sem outra torre lá dentro nem nada a tapar a porta
    if (q.serve !== undefined) return q.serve; const [bx, bz, w, d] = q.b, ix = Math.floor(bx / PX), iz = Math.floor(bz / PZ), P = block(ix, iz).parts, hw = q.L / 2, cx = q.x - q.nx * PROF / 2, cz = q.z - q.nz * PROF / 2, hx = (q.nx ? PROF / 2 : hw) - .02, hz = (q.nz ? PROF / 2 : hw) - .02; q.serve = false;
    if ((q.nx ? w : d) < PROF + .6) return false; let n = 0; for (let i = 0; i < P.length; i += STRIDE) { if (P[i + 1] > TETO + .1) continue; const eu = Math.abs(P[i] - bx) < .02 && Math.abs(P[i + 2] - bz) < .02 && Math.abs(P[i + 4] - w) < .02 && Math.abs(P[i + 6] - d) < .02 && Math.abs(P[i + 1]) < .1; if (eu) { n++; continue; } if (P[i + 1] + P[i + 5] > .4 && Math.abs(P[i] - cx) < P[i + 4] / 2 + hx && Math.abs(P[i + 2] - cz) < P[i + 6] / 2 + hz) return false; }
    if (n !== 1) return false; for (const f of [.75, 1.6]) if (sdf(q.px - q.nx * .5 + q.nx * f, 1.2, q.pz - q.nz * .5 + q.nz * f, null, 3) < Math.min(.42, f - .1)) return false; return q.serve = true;
  }
  abre(q) {
    this.q = q; const t = q.lj.t, C = cena(t), yaw = Math.atan2(q.nx, q.nz), px = (q.px - q.x) * q.nz - (q.pz - q.z) * q.nx, c = Math.cos(yaw), s = Math.sin(yaw); Object.assign(this, { t, yaw, px, C }); this.sala.geometry = C.g; this.cas.geometry.dispose(); this.cas.geometry = casca(t, q.L, px, PROF); this.G.rotation.y = yaw; const ch = Math.sign(px) || 1; this.dob = ch; this.porta.position.set(px - ch * .53, CHAO, -.20);
    this.tipo.value.set(t, PROF, 0, 0); Object.assign(vao, { x: q.x, z: q.z, nx: q.nx, nz: q.nz, hw: q.L / 2 - .02, d: PROF - .04, px });
    const em = (a, b) => [q.x + a * q.nz - b * q.nx, q.z - a * q.nx - b * q.nz], hw = q.L / 2; this.S = []; const poe = (a, b, ha, hb, top) => { const [x, z] = em(a, b); this.S.push({ x, z, y0: CHAO, y1: CHAO + top, hw: ha, hd: hb, r: 0, t: 1, p: 0, c, s, R: Math.hypot(ha, hb) }); };
    poe(0, PROF / 2, hw, PROF / 2, 0); // o chão da loja fica um degrau acima do passeio
    for (const [a, b, ha, hb, top, fre] of C.sol) { let L = [[Math.max(a - ha, -hw), Math.min(a + ha, hw)]]; if (fre) L = L.flatMap(([u, v]) => (v < px - .74 || u > px + .74 ? [[u, v]] : [[u, px - .74], [px + .74, v]].filter(([x, y]) => y - x > .1))); for (const [u, v] of L) if (v - u > .06) poe((u + v) / 2, b, (v - u) / 2, hb, top); }
    const oc = clamp(LOJAS[t].g * (.35 + .75 * this.rt.gente), 0, .98), A = q.lj.a; this.fig = C.gente.filter(([, , x, , , , o]) => Math.abs(x) < hw - .3 && (o === 0 || (o > 0 ? oc > o : fr(fr(A[2] * 13.7 + Math.floor((x + 3.4) / 1.7) * .381 + A[0] * 5.1)) <= oc))).map(([p, clip, x, z, y, h], i) => { const [X, Z] = em(x, z); return { p, clip, x: X, y: CHAO + h, z: Z, yaw: yaw + y, f: fr(i * .37 + x), v: .9 + .2 * fr(i * .61), tel: clip.endsWith('Tel') }; });
    const [bx, bz, w, d] = q.b, ix = Math.floor(bx / PX), iz = Math.floor(bz / PZ); this.furados = block(ix, iz).solids.filter((o) => o.y0 < .3 && o.y1 > TETO && Math.abs(o.x - bx) < .02 && Math.abs(o.z - bz) < .02 && Math.abs(o.hw - w / 2) < .02); this.fura = { x: bx, z: bz, cx: bx, cz: bz, w, d, ix, iz };
  }
  fecha() { this.k = 0; this.q = null; this.fura = null; this.S = []; this.fig = []; for (const s of this.furados) s.vao = 0; this.furados = []; vao.on = 0; this.G.visible = false; this.city.fura = null; }
  /** antes de mover a pessoa: escolhe a loja, abre-a e põe lá os móveis */
  antes(dt, rt, oca) {
    this.rt = rt; const p = this.pl.pos, D = (q) => Math.hypot(q.px - p.x, q.pz - p.z, Math.max(0, p.y - 3)); let q = this.q; if (q && this.modo !== modo) { this.fecha(); q = null; } this.modo = modo;
    if (oca.c && q) { this.fecha(); q = null; } /* junto a uma carruagem aberta, a luz de dentro é a dela */ const loc = (q) => { const dx = p.x - q.x, dz = p.z - q.z; return [dx * q.nz - dz * q.nx, -(dx * q.nx + dz * q.nz)]; }; this.eu = false; if (q) { const [a, b] = loc(q); this.eu = Math.abs(a) < q.L / 2 + .3 && b > .1 && b < PROF + .5 && p.y < TETO + .3; }
    if ((this.tq = (this.tq || 0) - dt) < 0) { this.tq = .2; let m = null, md = q ? Math.min(PERTO, D(q) - 2.5) : PERTO; if (!this.eu && p.y < 14 && !oca.c) for (const l of this.rua.lojas || []) { const d = D(l); if (d < md && l !== q && l.b && aberta(l.lj, rt.h, rt.sem) > .97 && this.serve(l)) { md = d; m = l; } } this.quer = m; }
    const fica = q && (this.eu || !this.quer && D(q) < LARGA && aberta(q.lj, rt.h, rt.sem) > .97); if (q && !fica) { this.k -= dt * 3; if (this.k <= 0) { this.fecha(); q = null; } } else if (q) this.k = Math.min(1, this.k + dt * 2.2);
    if (!this.q && this.quer) { this.abre(this.quer); q = this.q; this.quer = null; this.k = .01; }
    if (!q) { vao.on = 0; caixa.t = 0; if (oca.c && oca.caixa) Object.assign(caixa, oca.caixa); return; }
    const on = this.k > .35 || this.eu ? 1 : 0; vao.on = on; for (const s of this.furados) s.vao = on; if (on) for (const s of this.S) extra.push(s);
    const cx = q.x - q.nx * PROF / 2, cz = q.z - q.nz * PROF / 2; Object.assign(caixa, { t: 5, x: cx, z: cz, s: q.nx, c: q.nz, hx: q.L / 2, hz: PROF / 2, y0: -.2, y1: TETO + .1 });
    // quem vai a passar a porta é encaminhado para o meio dela
    { const [a, b] = loc(q), pl = this.pl, e = this.px - a, vb = -(pl.vel.x * q.nx + pl.vel.z * q.nz); if (pl.mode === 'ground' && b > -1.3 && b < .7 && Math.abs(e) < 1.05 && Math.abs(vb) > .5) { const k = e * Math.min(1, dt * 5); p.x += k * q.nz; p.z -= k * q.nx; } }
    // a porta roda para fora de quem passa
    const [a, b] = loc(q), n = p.y < 3.2 ? smooth(1.9, .9, Math.hypot(a - this.px, b)) : 0; if (n > .05 && this.pk < .05) { this.lado = b < 0 ? 1 : -1; if (this.eu !== this.ja) { this.ja = this.eu; } this.snd?.play?.('campainha', .22, { x: q.px, y: 2.3, z: q.pz }); } this.pk += (n - this.pk) * Math.min(1, dt * (n > this.pk ? 9 : 2.6)); this.porta.rotation.y = (this.dob > 0 ? 0 : 0) + this.pk * 1.5 * (this.lado || 1);
  }
  /** depois de mover a pessoa: luz, desenho e quem lá está */
  update(dt) {
    const q = this.q, v = U.uVao.value; if (!q) { v.w = 0; U.uSalaL.value.w = 0; this.G.visible = false; return; } const o = this.org, L = LOJAS[this.t].luz, e = (this.t === 14 ? .72 : this.t === 16 ? .82 : 1) * (1.05 + .35 * q.lj.a[2]) * (.85 + .6 * U.uWin.value.x) * (.06 + .94 * corrente(q.x, q.z)); this.G.visible = true; this.G.position.set(q.x - o.x, 0, q.z - o.z); v.set(q.x - o.x, q.z - o.z, q.L / 2 - .02, this.k); U.uVaoN.value.set(q.nx, q.nz, this.px, 0); U.uSala.value.set(caixa.x - o.x, caixa.z - o.z, q.nx, q.nz); U.uSalaD.value.set(q.L / 2, PROF / 2, -.2, TETO + .1); U.uSalaL.value.set(L[0] * e, L[1] * e, L[2] * e, 1); this.city.fura = this.fura;
  }
}
