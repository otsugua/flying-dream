// O que está na rua: só dados e sempre iguais em cada quarteirão. O desenho e as reações estão em rua.js
import { hash2, rng, clamp } from './util.js';
import { temMetro, temEstacao, solMetro } from './rio.js';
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
export const IT = { CAIXOTE: 0, BOCA: 1, BANCO: 2, BICIS: 3, PARQUI: 4, CORREIO: 5, JORNAIS: 6, FLOREIRA: 7, ABRIGO: 8, QUIOSQUE: 9, ESPLANADA: 10, PILARETE: 11, SACOS: 12, CONTENTOR: 13, CAIXAS: 14, BARREIRA: 15, PALETE: 16, AC: 17, ERVAS: 18, TAPUME: 19, CHUVA: 20 };
const cel = [1.65, 0, 0, 3.2, 2.9, 4.4], fr = (x) => x - Math.floor(x);
const celula = (s, seed) => s === 1 ? 2.7 + .9 * fr(seed * 7) : s === 2 ? 2.3 + .8 * fr(seed * 5) : cel[s];

export function fazMobilia(ix, iz, bl) {
  const R = rng((hash2(ix, iz, 131) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(), X = ix * PX, Z = iz * PZ, k = ix + ',' + iz;
  const o = { car: [], it: [], tol: [], neo: [], vap: [], dec: [], cab: [], sol: [], x: X, z: Z, fase: hash2(ix, iz, 57) * 26, k };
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
    if (av && R() < .24) { grande = [26, 38, 62, 74][R() * 4 | 0]; const [x, z] = poe(12.75, grande); o.it.push({ t: IT.ABRIGO, x, z, yaw: paraRua, s: R() }); sol(x + Math.sin(paraRua + Math.PI) * .62, z + Math.cos(paraRua + Math.PI) * .62, paraRua, 0, 2.52, 2.1, .06); sol(x, z, paraRua, 2.42, 2.56, 2.2, .85); const c = grande + lado * -2.2 * (yaw ? 1 : 1); oc.push([c - 16, c + 16]); if (R() < .10) { const [a, e] = poe(8.95, c); carro(a, e, yaw, 5); } }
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
  // ---- o que a cidade foi deixando: estores corridos, graffitis, cartazes, lixo, ervas e cabos (acaso à parte, para não mexer no resto)
  const Q = rng((hash2(ix, iz, 733) * 4294967296) >>> 0), dec = (x, y, z, yaw, w, h, t, lim) => o.dec.push({ x, y, z, yaw, w: w / 2, h: h / 2, t, s: Q(), d: lim * lim }), perto = (x, z, d) => o.it.some((q) => q.t !== IT.AC && Math.hypot(q.x - x, q.z - z) < d);
  // tapumes de obra ao longo do lote: chapa pintada, onde se cola e se pinta tudo
  if (!rio && !(bl.oco && bl.oco.t < 3)) for (const [nx, nz, len] of [[0, 1, X1 - X0], [0, -1, X1 - X0], [1, 0, Z1 - Z0], [-1, 0, Z1 - Z0]]) {
    if (Q() > .46) continue; const n = 4 + (Q() * 6 | 0), t0 = 5 + Q() * (len - 10 - n * 2.4), sc = Q(), yaw = Math.atan2(nx, nz), em = (t, f) => [nx ? (nx > 0 ? X1 : X0) + nx * f : X0 + t, nz ? (nz > 0 ? Z1 : Z0) + nz * f : Z0 + t], pos = []; let limpo = 1;
    for (let i = 0; i < n; i++) { const [a, b] = em(t0 + i * 2.4 + 1.2, .22); if (perto(a, b, 1.9)) limpo = 0; pos.push([a, b]); } if (!limpo) continue;
    for (const [a, b] of pos) { o.it.push({ t: IT.TAPUME, x: a, z: b, yaw: yaw + (Q() - .5) * .03, s: clamp(sc * .92 + Q() * .07) }); sol(a, b, yaw, 0, 2.3, 1.2, .09); }
    for (let i = 0; i < n; i++) { const u = Q(), [a, b] = em(t0 + i * 2.4 + 1.2, .285); if (u < .40 && i < n - 1) { const [c, e] = em(t0 + i * 2.4 + 2.4, .30); dec(c, 1.18, e, yaw, 3.9, 1.95, Q() * 8 | 0, 170); i++; } else if (u < .66) dec(a, 1.1 + Q() * .3, b, yaw, 2.1, 1.05, 8 + (Q() * 8 | 0), 130); else if (u < .92) { const T = 16 + (Q() * 8 | 0); for (let k = -1; k < 2; k++) { const [c, e] = em(t0 + i * 2.4 + 1.2 + k * .68, .285 + .004 * k); dec(c, 1.42 + (Q() - .5) * .08, e, yaw, .62, .93, Q() < .7 ? T : 16 + (Q() * 8 | 0), 95); } } }
  }
  for (const i of base) {
    const x = P[i], z = P[i + 2], w = P[i + 4], h = P[i + 5], d = P[i + 6], s = P[i + 9], seed = P[i + 10], cl = s === 16; if ((s > 5 && !cl) || P[i + 7] > .05 || P[i + 8] !== 1 || P[i + 1] > .1 || h < 4) continue; const gasto = Q(), montra = !cl && h >= 8;
    for (const [nx, nz, fora, len, sg] of [[0, 1, z + d / 2 - Z1, w, -1], [-1, 0, X0 - x + w / 2, d, -1], [0, -1, Z0 - z + d / 2, w, 1], [1, 0, x + w / 2 - X1, d, 1]]) {
      if (fora < -2.7 || len < 3) continue; const nc = Math.max(1, Math.floor(len / (cl ? 3 : celula(s, seed)) + .5)), c = len / nc, L = 2 * c, yaw = Math.atan2(nx, nz), fx = x + nx * w / 2, fz = z + nz * d / 2, em = (t, f = 0) => [fx + nx * f + (nz ? sg * (t - len / 2) : 0), fz + nz * f + (nx ? sg * (t - len / 2) : 0)], tapa = (a, b) => base.some((j) => j !== i && Math.abs(a - P[j]) < P[j + 4] / 2 + .05 && Math.abs(b - P[j + 2]) < P[j + 6] / 2 + .05);
      if (montra && L < 9.2) for (let q = 0; q < nc >> 1; q++) { const t = (2 * q + 1) * c, [a, b] = em(t, .02), u = Q(), v = Q(); if (tapa(a + nx * .3, b + nz * .3)) continue; if (u < .24 + .42 * gasto) dec(a, 2.58, b, yaw, L * .912, 3.86, 40, 230); else if (v < .22) { const [e, g] = em(t + (Q() - .5) * L * .4, .02); dec(e, 1.7 + Q() * .6, g, yaw, 1.7, .85, 8 + (Q() * 8 | 0), 110); } // etiqueta no vidro
        if (Q() < .55) { const [e, g] = em(2 * q * c, .02); if (!tapa(e + nx * .3, g + nz * .3) && q) { const lw = Math.min(.62, L * .092); dec(e, 1.75 + Q() * .2, g, yaw, lw, lw * 1.5, 16 + (Q() * 8 | 0), 85); if (Q() < .5) dec(e, 2.74 + Q() * .1, g, yaw, lw * .8, lw * 1.2, 16 + (Q() * 8 | 0), 55); if (Q() < .6) dec(e + nz * .05, 1.05, g - nx * .05, yaw, .22, .22, 24 + (Q() * 16 | 0), 30); } } }
      if (cl) for (let t = 1.2 + Q() * 3; t < len - 1.5; t += 3.5 + Q() * 9) { const [a, b] = em(t, .02); if (tapa(a + nx * .3, b + nz * .3)) continue; const u = Q(); if (u < .5) dec(a, 1.15 + Q() * .35, b, yaw, 2.8, 1.4, Q() * 16 | 0, 130); else if (u < .72) dec(a, 1.7, b, yaw, .56, .84, 16 + (Q() * 8 | 0), 60); }
      // aparelhos de ar condicionado, com o escorrido por baixo
      if (!cl && h > 14 && s !== 0 && s !== 5) for (let t = c * .5; t < len; t += c) { if (Q() > .07 + .16 * gasto) continue; const fl = [3.9, 3.6, 3.7, 3.8, 3.5][s] || 3.7, k0 = 2 + (Q() * Math.min(4, (h - 9) / fl) | 0), y = k0 * fl - .32, [a, b] = em(t, .02); if (y > h - 1.5 || y < 5.4) continue; o.it.push({ t: IT.AC, x: a, y, z: b, yaw, s: Q() }); dec(a, y - 1.05, b, yaw, .75, 2.1, 41, 110); }
      // lixo e ervas encostados à parede
      for (let t = 1 + Q() * 3; t < len - 1; t += 1.6 + Q() * 5.5) { const u = Q(), T = u < .13 + .07 * gasto ? IT.SACOS : u < .25 ? IT.CAIXAS : u < .275 ? IT.CONTENTOR : u < .32 ? IT.PALETE : u < .86 ? IT.ERVAS : -1; if (T < 0) continue; const [a, b] = em(t, T === IT.CONTENTOR ? .72 : T === IT.ERVAS ? .10 : T === IT.PALETE ? .16 : .46); if (tapa(a, b) || (T !== IT.ERVAS && (perto(a, b, T === IT.CONTENTOR ? 2 : 1.25) || !livre(a, b, .9)))) continue; o.it.push({ t: T, x: a, z: b, yaw: yaw + (T === IT.SACOS || T === IT.CAIXAS ? (Q() - .5) * 1.2 : 0), s: Q() }); if (T === IT.CONTENTOR) sol(a, b, yaw, 0, 1.28, .92, .56); else if (T === IT.CAIXAS) sol(a, b, yaw, 0, .5, .42, .3); }
    }
  }
  // caixas de elevador e casas de máquinas nos telhados: as paredes que só vê quem voa
  // muros baixos (praças, parques) e pilares do viaduto: onde se pinta à vontade
  for (let i = 0; i < P.length; i += 12) { const h = P[i + 5], w = P[i + 4], d = P[i + 6], x = P[i], z = P[i + 2]; if (P[i + 1] > .1 || h < .7 || h > 4 || P[i + 7] > .05 || P[i + 8] !== 1 || Math.max(w, d) < 6) continue; for (const [nx, nz, len, q] of [[0, 1, w, d], [0, -1, w, d], [1, 0, d, w], [-1, 0, d, w]]) { if (len < 5) continue; const H = Math.min(h * .84, 1.7), W = H * 2; for (let t = 1.5 + Q() * 4; t < len - W; t += W + .4 + Q() * Q() * 11) { const a = x + nx * (w / 2 + .02) + (nz ? t + W / 2 - len / 2 : 0), b = z + nz * (d / 2 + .02) + (nx ? t + W / 2 - len / 2 : 0); if (a < X0 - 1.5 || a > X1 + 1.5 || b < Z0 - 1.5 || b > Z1 + 1.5 || base.some((j) => j !== i && Math.abs(a + nx * .2 - P[j]) < P[j + 4] / 2 && Math.abs(b + nz * .2 - P[j + 2]) < P[j + 6] / 2 && P[j + 1] < 1)) continue; dec(a, h * .5, b, Math.atan2(nx, nz), W, H, h < 1.1 ? 8 + (Q() * 8 | 0) : Q() * 16 | 0, 130); } } }
  const mm = bl.pan ? 1 : 0; if (temMetro(mm, ix, iz) || temMetro(mm, ix + 1, iz)) { const S = []; solMetro(mm, ix, iz, S); for (const p of S) { if (p.y0 !== 0 || p.f || p.r > .8 || p.hw > 1.2 || p.x < X - 20 || p.x >= X + PX - 20) continue; for (const [lx, lz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = lx * p.c + lz * p.s, nz = lz * p.c - lx * p.s, e = (lz ? p.hd : p.hw) + .02, W = lz && !p.r ? 1.5 : lz ? 1.32 : p.r ? .8 : 1.9, u = Q(); if (u > .88) continue; const yaw = Math.atan2(nx, nz), a = p.x + nx * e, b = p.z + nz * e; if (lz || !p.r) { dec(a, 1.25 + Q() * .7, b, yaw, W, W / 2, 8 + (Q() * 8 | 0), 130); if (Q() < .6) dec(a, 2.45 + Q() * .5, b, yaw, .56, .84, 16 + (Q() * 8 | 0), 85); } else for (let k = 0; k < 3; k++) if (Q() < .7) dec(a, 1 + k * .88, b, yaw, .54, .80, 16 + (Q() * 8 | 0), 85); } } }
  for (let i = 0; i < P.length; i += 12) { const s = P[i + 9]; if ((s !== 6 && s !== 7 && s !== 12) || P[i + 1] < 12 || P[i + 7] > .05 || P[i + 8] < .97) continue; const w = P[i + 4], h = P[i + 5], d = P[i + 6]; if (h < 2.6 || Q() > .62) continue; const [nx, nz, len] = [[0, 1, w], [1, 0, d], [0, -1, w], [-1, 0, d]][Q() * 4 | 0]; if (len < 4.5) continue; const W = Math.min(len * .86, h * 1.9, 11); dec(P[i] + nx * (w / 2 + .02), P[i + 1] + Math.min(h / 2, W * .30 + .2), P[i + 2] + nz * (d / 2 + .02), Math.atan2(nx, nz), W, W / 2, Q() * 8 | 0, 330); }
  // ervas e lixo na berma, e obras paradas
  if (!rio) for (let b = 0; b < 4; b++) { const av = b < 2, lado = b % 2 ? -1 : 1, eixo = av ? X + (b ? PX : 0) : Z + (b === 3 ? PZ : 0), n = av ? PZ : PX, bs = av ? Z : X, em = (d, t) => av ? [eixo + lado * d, bs + t] : [bs + t, eixo + lado * d], rumo = av ? (lado > 0 ? -P2 : P2) : (lado > 0 ? Math.PI : 0); for (let t = 16; t < n - 16; t += 2.5 + Q() * 7) { const u = Q(); if (u < .52) { const [a, e] = em(av ? 10.78 : 6.28, t); o.it.push({ t: IT.ERVAS, x: a, z: e, yaw: Q() * 6.28, s: Q() * .5 }); } else if (u < .74) { const [a, e] = em(av ? 11.25 : 6.75, t); if (!perto(a, e, 1.5) && livre(a, e, 1)) { o.it.push({ t: u < .67 ? IT.SACOS : IT.CAIXAS, x: a, z: e, yaw: Q() * 6.28, s: Q() }); } } }
    if (Q() < .10) { const t0 = 26 + Q() * (n - 60); if (!o.car.some((c) => { const p = av ? c.z - bs : c.x - bs, e = Math.abs((av ? c.x : c.z) - eixo); return e < 12 && Math.sign((av ? c.x : c.z) - eixo) === lado && p > t0 - 4 && p < t0 + 9; })) for (let i = 0; i < 3; i++) { const [a, e] = em(av ? 9.1 : 4.8, t0 + i * 2.1); o.it.push({ t: IT.BARREIRA, x: a, z: e, yaw: rumo + (Q() - .5) * .25, s: Q() }); sol(a, e, rumo, 0, 1.02, .95, .12); } } }
  // cabos entre candeeiros, ao longo e por cima da avenida
  if (!rio) { const H = 7.9, lj = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) o.cab.push([x0, H - i * .42 - Q() * .15, z0, .7 + Q() * 1.3, x1, H - i * .42 - Q() * .15, z1, .014 + .008 * Q()]); }; if (Q() < .8) { const x = X + 11.6; lj(x, Z + 16, x, Z + 48, 3); lj(x, Z + 48, x, Z + 80, 3); } if (Q() < .6) { const x = X + PX - 11.6; lj(x, Z + 16, x, Z + 48, 2); lj(x, Z + 48, x, Z + 80, 2); } for (const q of [16, 80]) if (Q() < .35) lj(X + 11.6, Z + q, X - 11.6, Z + q, 2); if (Q() < .6) for (const q of [16, 48, 80]) lj(X + q, Z + 7.2, X + q + 32, Z + 7.2, 2); }
  return o;
}
/** fase dos semáforos: 0 vermelho, 1 amarelo, 2 verde */
export const CICLO = 26;
export const sinal = (t, fase, eixo) => { const u = (((t + fase) % CICLO) + CICLO) % CICLO; return eixo ? (u >= 14 && u < 22.5 ? 2 : u >= 22.5 && u < 24.7 ? 1 : 0) : u < 11 ? 2 : u < 13.2 ? 1 : 0; };
const cache = new Map();
export function mobilia(ix, iz, bl) { const k = ix + ',' + iz; let m = cache.get(k); if (!m) { m = fazMobilia(ix, iz, bl); cache.set(k, m); if (cache.size > 420) cache.delete(cache.keys().next().value); } return m; }
export const limpaMobilia = () => cache.clear();
export const temMobilia = (ix, iz) => cache.has(ix + ',' + iz);
