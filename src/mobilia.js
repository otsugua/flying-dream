// O que está na rua: só dados e sempre iguais em cada quarteirão. O desenho e as reações estão em rua.js
import { hash2, rng, clamp } from './util.js';
import { temMetro, temEstacao } from './rio.js';
const PX = 128, PZ = 96, AV = 30, ST = 20, P2 = Math.PI / 2;
// carros: comprimento, meia largura, altura do capô, altura do tejadilho, cabine de..a (z), eixos (frente, trás), raio da roda
export const CARROS = [
  { n: 'berlina', L: 4.6, hw: .91, belt: .93, top: 1.43, c0: -1.62, c1: 1.02, zf: 1.42, zt: -1.38, rr: .33 },
  { n: 'utilitário', L: 3.9, hw: .86, belt: .95, top: 1.48, c0: -1.80, c1: .92, zf: 1.22, zt: -1.24, rr: .31 },
  { n: 'familiar alto', L: 4.5, hw: .94, belt: 1.08, top: 1.70, c0: -2.02, c1: 1.02, zf: 1.40, zt: -1.34, rr: .37 },
  { n: 'carrinha', L: 5.1, hw: .97, belt: 1.14, top: 2.12, c0: -2.46, c1: 1.62, zf: 1.72, zt: -1.52, rr: .36 },
  { n: 'táxi', L: 4.6, hw: .91, belt: .93, top: 1.43, c0: -1.62, c1: 1.02, zf: 1.42, zt: -1.38, rr: .33 },
  { n: 'autocarro', L: 11.4, hw: 1.26, belt: 3.02, top: 3.02, c0: -5.6, c1: 5.6, zf: 3.55, zt: -3.05, rr: .48 },
];
export const IT = { CAIXOTE: 0, BOCA: 1, BANCO: 2, BICIS: 3, PARQUI: 4, CORREIO: 5, JORNAIS: 6, FLOREIRA: 7, ABRIGO: 8, QUIOSQUE: 9, ESPLANADA: 10, PILARETE: 11 };
const cel = [1.65, 0, 0, 3.2, 2.9, 4.4], fr = (x) => x - Math.floor(x);
const celula = (s, seed) => s === 1 ? 2.7 + .9 * fr(seed * 7) : s === 2 ? 2.3 + .8 * fr(seed * 5) : cel[s];

export function fazMobilia(ix, iz, bl) {
  const R = rng((hash2(ix, iz, 131) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(), X = ix * PX, Z = iz * PZ, k = ix + ',' + iz;
  const o = { car: [], it: [], tol: [], neo: [], vap: [], sol: [], x: X, z: Z, fase: hash2(ix, iz, 57) * 26, k };
  const sol = (x, z, yaw, y0, y1, hw, hd, q = .05) => o.sol.push({ x, z, y0, y1, hw, hd, r: q, t: 1, p: 0, c: Math.cos(yaw), s: Math.sin(yaw), R: Math.hypot(hw, hd) });
  const arv = bl.trees, livre = (x, z, d) => { for (let i = 0; i < arv.length; i += 5) if (Math.hypot(arv[i] - x, arv[i + 2] - z) < d) return false; return true; };
  const carro = (x, z, yaw, t, y = 0) => { const c = CARROS[t], m = (c.c0 + c.c1) / 2; o.car.push({ x, y, z, yaw, t, s: R(), id: k + '/' + o.car.length }); if (t === 5) sol(x, z, yaw, 0, c.top, c.hw, c.L / 2, .2); else { sol(x, z, yaw, y, y + c.belt, c.hw, c.L / 2 - .04, .3); sol(x + Math.sin(yaw) * m, z + Math.cos(yaw) * m, yaw, y + c.belt - .1, y + c.top, c.hw * .74, (c.c1 - c.c0) / 2 - (t === 3 ? .25 : .52), .1); } };
  const tipo = () => { const q = R(); return q < .34 ? 0 : q < .60 ? 1 : q < .80 ? 2 : q < .90 ? 3 : 4; };
  const item = (t, x, z, yaw) => { o.it.push({ t, x, z, yaw, s: R() }); const S = { 0: [.27, .27, .98, .25], 1: [.17, .17, .74, .15], 2: [.92, .28, .46], 3: [1.25, .75, .82], 4: [.10, .10, 1.35], 5: [.30, .27, 1.28], 6: [.72, .24, 1.12], 7: [.62, .62, .58], 11: [.09, .09, .92] }[t]; if (S) sol(x, z, yaw, 0, S[2], S[0], S[1], S[3] || .05); };
  const rio = bl.rio, kz = ((iz % 32) + 32) % 32; if (rio) { for (const [x, z, a] of rio.ban) item(IT.BANCO, x, z, a); for (const [x, z, a] of rio.flo) item(IT.FLOREIRA, x, z, a); for (const [x, z, a, s] of rio.qui) { o.it.push({ t: IT.QUIOSQUE, x, z, yaw: a, s }); sol(x, z, a, 0, 2.75, 1.45, 1.1); } for (const [x, z, a, s] of rio.esp) { o.it.push({ t: IT.ESPLANADA, x, z, yaw: a, s }); sol(x, z, 0, 0, .74, .34, .34, .3); } }
  // ---- as quatro bermas do quarteirão: [é avenida, sentido]
  for (let b = 0; b < 4; b++) {
    if (rio && !(b === 2 && kz === 5) && !(b === 3 && kz === 7)) continue; const estacao = b < 2 && !bl.pan && temEstacao(0, iz) && temMetro(0, ix + b, iz); // junto ao rio só há a rua do lado de terra; por baixo das estações ninguém estaciona
    const av = b < 2, lado = b % 2 ? -1 : 1, eixo = av ? X + (b ? PX : 0) : Z + (b === 3 ? PZ : 0), n = av ? PZ : PX, base = av ? Z : X, yaw = av ? (lado > 0 ? Math.PI : 0) : (lado > 0 ? P2 : -P2), dens = r(.38, .80) * (av ? 1 : .8);
    const poe = (d, t) => av ? [eixo + lado * d, base + t] : [base + t, eixo + lado * d], paraRua = av ? (lado > 0 ? -P2 : P2) : (lado > 0 ? Math.PI : 0); // paraRua: rumo de quem olha para a faixa
    let grande = -99, oc = [];
    if (av && R() < .24) { grande = [26, 38, 62, 74][R() * 4 | 0]; const [x, z] = poe(12.75, grande); o.it.push({ t: IT.ABRIGO, x, z, yaw: paraRua, s: R() }); sol(x + Math.sin(paraRua + Math.PI) * .62, z + Math.cos(paraRua + Math.PI) * .62, paraRua, 0, 2.52, 2.1, .06); sol(x, z, paraRua, 2.42, 2.56, 2.2, .85); const c = grande + lado * -2.2 * (yaw ? 1 : 1); oc.push([c - 8, c + 8]); if (R() < .62) { const [a, e] = poe(8.95, c); carro(a, e, yaw, 5); } }
    else if (av && R() < .16) { grande = [26, 38, 62, 74][R() * 4 | 0]; const [x, z] = poe(12.95, grande); o.it.push({ t: IT.QUIOSQUE, x, z, yaw: paraRua, s: R() }); sol(x, z, paraRua, 0, 2.75, 1.45, 1.1); }
    for (let t = av ? 15 : 19.5; t < n - (av ? 14 : 19); t += 6.15) { if (R() > dens || estacao || oc.some((q) => t > q[0] && t < q[1])) continue; const [x, z] = poe((av ? 9.32 : 4.88) + r(-.10, .10), t + r(-.5, .5)); carro(x, z, yaw + r(-.028, .028), tipo()); }
    const post = av ? [16, 48, 80] : [16, 48, 80, 112]; for (let t = av ? 13.4 : 18; t < n - (av ? 13 : 17); t += 2.7) { if (post.some((q) => Math.abs(q - t) < 1.3) || Math.abs(t - grande) < 3.6) continue; const q = R(), d = av ? 11.35 : 6.62; let T = -1;
      if (q < .085) T = IT.CAIXOTE; else if (q < .125) T = IT.BOCA; else if (q < .19) T = IT.PARQUI; else if (q < .235) T = IT.BICIS; else if (q < .262) T = IT.CORREIO; else if (q < .29) T = IT.JORNAIS; else if (q < .345) T = IT.FLOREIRA; else if (av && q < .43) T = IT.BANCO; if (T < 0) continue;
      const [x, z] = poe(T === IT.BANCO ? 12.05 : T === IT.BICIS ? d + .55 : T === IT.FLOREIRA ? d + .3 : d, t); if (!livre(x, z, 1.15)) continue; item(T, x, z, T === IT.BANCO ? paraRua + Math.PI : T === IT.BICIS ? paraRua : paraRua + (T === IT.CORREIO || T === IT.JORNAIS ? Math.PI : 0)); }
    if (av && (R() < .26 || (ix === 0 && iz === 0 && b === 0))) o.vap.push([...poe(5.35, 17), R()]); if (av && R() < .22) o.vap.push([...poe(5.35, 65), R()]);
  }
  if (bl.oco) for (const [x, y, z, yaw, t] of bl.oco.car) carro(x, z, yaw, t, y);
  // pilaretes nas esquinas
  if (!rio) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (R() < .45) for (let i = 0; i < 4; i++) { const x = X + (a > 0 ? 0 : PX) + a * (10.95 + (i > 1 ? 1.5 * (i - 1) : 0)), z = Z + (b > 0 ? 0 : PZ) + b * (6.42 + (i < 2 ? 1.5 * (i ? 0 : 1) + 1.6 : 0)); if (i === 1) continue; item(IT.PILARETE, x, z, 0); }
  // ---- fachadas de rua: toldos, letreiros e esplanadas, alinhados com os vãos das montras
  const P = bl.parts, X0 = X + AV / 2, X1 = X + PX - AV / 2, Z0 = Z + ST / 2, Z1 = Z + PZ - ST / 2, noite = clamp(.25 + .5 * R()); const base = []; for (let i = 0; i < P.length; i += 12) if (P[i + 1] < .6 && !(P[i + 9] === 16 && P[i + 10] > 1.5)) base.push(i);
  for (const i of base) {
    const x = P[i], z = P[i + 2], w = P[i + 4], h = P[i + 5], d = P[i + 6], s = P[i + 9], seed = P[i + 10]; if (s > 5 || P[i + 7] > .05 || P[i + 8] !== 1 || h < 8 || P[i + 1] > .1) continue;
    const pal = R(), comToldo = R() < .56, cor = R() * 8 | 0, F = [[0, 1, z + d / 2 - Z1, w, -1], [-1, 0, X0 - x + w / 2, d, -1], [0, -1, Z0 - z + d / 2, w, 1], [1, 0, x + w / 2 - X1, d, 1]];
    for (const [nx, nz, fora, len, sg] of F) {
      if (fora < -2.7) { continue; } const nc = Math.max(1, Math.floor(len / celula(s, seed) + .5)), c = len / nc, yaw = Math.atan2(nx, nz), fx = x + nx * w / 2, fz = z + nz * d / 2, dentro = (t, f = .4) => { const a = fx + nx * f + (nz ? sg * (t - len / 2) : 0), b = fz + nz * f + (nx ? sg * (t - len / 2) : 0); return [a, b, base.some((j) => j !== i && Math.abs(a - P[j]) < P[j + 4] / 2 + .05 && Math.abs(b - P[j + 2]) < P[j + 6] / 2 + .05)]; };
      for (let q = 0; q < nc >> 1; q++) { const t = (2 * q + 1) * c, L = 2 * c; if (L > 9.2) continue; const [a, b, tapa] = dentro(t); if (tapa) continue; const u = R(), v = R(), e = R();
        if (comToldo && u < .72) { o.tol.push({ x: a - nx * .38, y: 4.42, z: b - nz * .38, yaw, w: L * .90, s: pal, nx, nz, id: k + 't' + o.tol.length }); if (e < .30) { const [m, n] = dentro(t, 1.35); if (livre(m, n, 1.5)) for (const g of L > 5.4 ? [-1, 1] : [0]) { const aa = m + (nz ? g * L * .24 : 0), bb = n + (nx ? g * L * .24 : 0); o.it.push({ t: IT.ESPLANADA, x: aa, z: bb, yaw: yaw + P2, s: pal }); sol(aa, bb, 0, 0, .74, .34, .34, .3); } } }
        if (v < .46) { const neon = e < noite * .8, W = Math.min(L * .72, 3.6); o.neo.push({ x: a - nx * .30, y: 4.84, z: b - nz * .30, yaw, w: W, h: neon ? .62 : .56, c: neon ? (e * 97 | 0) % 24 : 24 + ((e * 89 | 0) % 12), rot: 0, cor: neon ? (cor + (e * 31 | 0)) % 6 : 8 + ((pal * 8 | 0) % 4), s: e, nx, nz }); } }
      // letreiros verticais, presos de topo à fachada
      if (h > 15 && R() < .20 + noite * .45) { const t = (R() < .5 ? .5 + (R() * Math.min(3, nc) | 0) : nc - .5 - (R() * Math.min(3, nc) | 0)) * c + c / 2, H = r(3.3, 5.4), y = Math.min(6.0 + H / 2 + r(0, 3.4), h - H / 2 - 1), [a, b, tapa] = dentro(clamp(t, .8, len - .8), .92); if (!tapa) o.neo.push({ x: a, y, z: b, yaw: yaw + P2, w: 1.02, h: H, c: R() * 24 | 0, rot: 1, cor: R() * 6 | 0, s: R(), nx, nz }); }
    }
  }
  return o;
}
/** fase dos semáforos: 0 vermelho, 1 amarelo, 2 verde */
export const CICLO = 26;
export const sinal = (t, fase, eixo) => { const u = (((t + fase) % CICLO) + CICLO) % CICLO; return eixo ? (u >= 14 && u < 22.5 ? 2 : u >= 22.5 && u < 24.7 ? 1 : 0) : u < 11 ? 2 : u < 13.2 ? 1 : 0; };
const cache = new Map();
export function mobilia(ix, iz, bl) { const k = ix + ',' + iz; let m = cache.get(k); if (!m) { m = ix > 23 ? { car: [], it: [], tol: [], neo: [], vap: [], sol: [], x: ix * PX, z: iz * PZ, fase: 0, k } : fazMobilia(ix, iz, bl); if (ix === 23) { const b = 24 * PX - 13; for (const q of ['car', 'it', 'vap', 'sol']) m[q] = m[q].filter((o) => (o.x ?? o[0]) < b); } cache.set(k, m); if (cache.size > 420) cache.delete(cache.keys().next().value); } return m; }
export const limpaMobilia = () => cache.clear();
export const temMobilia = (ix, iz) => cache.has(ix + ',' + iz);
