// Edifícios onde se entra a voar: torre oca (1), estufa (2) e parque de estacionamento (3). Só dados: onde estão, paredes, sólidos, plantas e carros.
// Cada um ocupa um quarteirão inteiro; o interior desenha-se em interiores.js
import { hash2, rng } from './util.js'; import { filaRio } from './rio.js';
const PERTO = { '0,2': 1, '0,1': 2, '-1,0': 3 }, MEGAS = new Set(['-1,3', '0,5', '1,2', '-2,1', '2,-3', '-3,-2']);
export const ocoEm = (modo, ix, iz) => {
  if (!modo && filaRio(iz)) return 0; const k = ix + ',' + iz, f = PERTO[k]; if (f) return f; if ((modo && MEGAS.has(k)) || (Math.abs(ix + .5) < 2 && iz > -4 && iz < 4)) return 0;
  const h = hash2(ix, iz, 613); return h < .026 ? 1 : h < .052 ? 2 : h < .082 ? 3 : 0;
};
// torre oca: meias medidas por fora e por dentro, altura, portal (±z), portão alto (±x), entrada baixa (±x)
export const AT = { hx: 31, hz: 27, vx: 19, vz: 15, y: .5, H: 168, por: [12, 36], ceu: [10, 78.5, 112], ent: [7, 12.5], aneis: [46, 60, 74, 88, 102, 116, 130, 144, 158], baixos: [18, 32], pas: [[60, 0, 5], [130, 1, -6]] };
// estufa: meia largura, meio comprimento, parede, arco do telhado, boca das pontas, abertura do telhado, vão lateral
export const ES = { hw: 23, hl: 33, y: .5, par: 8.5, r: 26.85, c: -5.35, boca: [9, 14.5], ceu: [5, 6], lado: 5 };
export const arco = (d) => ES.c + Math.sqrt(ES.r * ES.r - Math.min(23, Math.abs(d)) ** 2);
// parque: meias medidas, pé-direito, pisos, laje, poço, rampa (meio comprimento, z0, z1), baias
export const GA = { hx: 38, hz: 24, y: .5, p: 4.6, n: 6, e: .45, poco: [8, 7], ram: [12, 13, 19], col: [9.3, 20.9, 35.4], colz: [-22.6, -8, 9.5, 22.6] };
export const LAJES = [[-38, 38, -24, -7], [-38, -8, -7, 7], [8, 38, -7, 7], [-38, 38, 7, 13], [-38, -12, 13, 19], [12, 38, 13, 19], [-38, 38, 19, 24]];

/** o edifício coberto mais perto da câmara e se um ponto está debaixo do telhado dele: lá dentro não chove (a mesma conta está em tempo.js, no desenho das gotas) */
export const teto = { x: 0, z: 0, t: 0, s: 1 }; // 2 estufa, 3 parque, 4 catedral (s = lado para onde está virada)
/** a sala ou a carruagem onde se está (t: 5 loja, 6 carruagem): meio, seno e cosseno da frente, meias medidas e alturas */
export const caixa = { t: 0, x: 0, z: 0, s: 0, c: 1, hx: 0, hz: 0, y0: 0, y1: 0 };
export const naCaixa = (x, y, z) => { const b = caixa; if (!b.t || y < b.y0 || y > b.y1) return false; const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.hx && Math.abs(dx * b.s + dz * b.c) < b.hz; };
export const coberto = (x, y, z) => { if (naCaixa(x, y, z)) return true; if (!teto.t) return false; if (teto.t === 4) { const u = (x - teto.x) * teto.s, v = Math.abs(z - teto.z), c = Math.abs(u + 6); return (v < 7.6 && u > -37 && u < 43 && y < 28.5) || (v < 14.6 && u > -30 && u < 34 && y < 12.8) || (c < 7.6 && v < 27 && y < 28.5) || (c < 8 && v < 8 && y < 51); } const a = Math.abs(x - teto.x), b = Math.abs(z - teto.z); return teto.t === 2 ? a < 23 && b < 33 && !(a < 5 && b < 6) && y < arco(a) : teto.t === 3 ? a < 38 && b < 24 && !(a < 8 && b < 7) && y < 28 : false; };

export function fazOco(t, { add, S, solids, trees, lights, cx, cz, W, D, modo, ix, iz }) {
  const R = rng((hash2(ix, iz, 947) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(), sol = (x, z, hw, hd, y0, y1, o = {}) => { const s = { x: cx + x, z: cz + z, y0, y1, hw, hd, r: 0, t: 1, p: 0, c: 1, s: 0, R: Math.hypot(hw, hd), ...o }; solids.push(s); return s; }, arv = (x, y, z, s) => trees.push(cx + x, y, cz + z, s, R() * 6.28), o = { t, x: cx, z: cz, s: hash2(ix, iz, 331), car: [] };
  add(cx, 0, cz, W, .5, D, { s: S.DECK, p: 0 });
  if (t === 1) {
    const A = AT, q = R(), s = modo ? (q < .5 ? S.STEEL : S.GRID) : q < .4 ? S.GLASS : q < .7 ? S.PIERS : S.RIBBON, e = { s, seed: r(.05, .95) }, y = A.y, T = A.H + y, mz = (A.hz + A.vz) / 2, dz = A.hz - A.vz, mx = (A.hx + A.vx) / 2, dx = A.hx - A.vx;
    for (const b of [-1, 1]) { for (const a of [-1, 1]) { add(cx + a * (A.hx + A.por[0]) / 2, y, cz + b * mz, A.hx - A.por[0], A.H, dz, { ...e, p: .7 }); add(cx + b * mx, y, cz + a * (A.vz + A.ceu[0]) / 2, dx, A.H, A.vz - A.ceu[0], e); add(cx + b * mx, y, cz + a * (A.ceu[0] + A.ent[0]) / 2, dx, A.ent[1] - y, A.ceu[0] - A.ent[0], e); }
      add(cx, A.por[1], cz + b * mz, A.por[0] * 2, T - A.por[1], dz, { ...e, p: .7 }); add(cx + b * mx, A.ent[1], cz, dx, A.ceu[1] - A.ent[1], A.ceu[0] * 2, e); add(cx + b * mx, A.ceu[2], cz, dx, T - A.ceu[2], A.ceu[0] * 2, e); }
    const f = 2.4; for (const h of A.aneis) for (const b of [-1, 1]) { sol(0, b * (A.vz - f / 2), A.vx, f / 2, h - .45, h); if (h < A.ceu[1] || h > A.ceu[2]) sol(b * (A.vx - f / 2), 0, f / 2, A.vz - f, h - .45, h); } for (const h of A.baixos) for (const b of [-1, 1]) sol(b * (A.vx - f / 2), 0, f / 2, A.vz - .1, h - .45, h);
    for (const [h, eixo, d] of A.pas) eixo ? sol(d, 0, 1.5, A.vz - f, h - .4, h) : sol(0, d, A.vx - f, 1.5, h - .4, h);
    for (const a of [-1, 1]) { sol(a * 6.3, 0, .3, A.vz, T - 1.4, T - .6); sol(0, a * 5.2, A.vx, .3, T - 1.4, T - .6); for (const b of [-1, 1]) { sol(a * 12.5, b * 9, 2.7, 2.7, y, 1.4, { r: 2.7 }); arv(a * 12.5, 1.3, b * 9, r(1.25, 1.6)); lights.push(cx + a * (A.hx - .5), T + 1, cz + b * (A.hz - .5), 1, .09, .04, 2.2, R()); } }
    sol(0, 0, 5.4, 5.4, y, .95, { r: 5.4 }); for (let i = 0; i < 12; i++) { const a = i % 2 ? 1 : -1, x = i < 6 ? a * 40 : r(16, 44) * a, z = i < 6 ? (i - 2.5) * 12 : (i % 4 < 2 ? 1 : -1) * 33; arv(x, .5, z, r(.8, 1.15)); }
  } else if (t === 2) {
    const E = ES, y = E.y; for (const a of [-1, 1]) { for (const b of [-1, 1]) { sol(a * E.hw, b * (E.hl + E.lado) / 2, .18, (E.hl - E.lado) / 2, y, E.par); sol(a * 12.2, b * 18.5, 8, 11.5, y, 1.1); } }
    const f = (a) => arco(a - cx), tel = (x, z, hw, hd, g) => sol(x, z, hw, hd, 0, 0, { f, g }), fino = (a) => { const d = Math.min(23, Math.abs(a - cx)); return f(a) - .3 * Math.sqrt(1 + d * d / (E.r * E.r - d * d)); };
    for (const b of [-1, 1]) { tel(0, b * (E.hl + E.ceu[1]) / 2, E.hw, (E.hl - E.ceu[1]) / 2, fino); tel(b * (E.hw + E.ceu[0]) / 2, 0, (E.hw - E.ceu[0]) / 2, E.ceu[1], fino); tel(0, b * E.hl, E.boca[0], .18, () => E.boca[1]); for (const a of [-1, 1]) tel(a * (E.hw + E.boca[0]) / 2, b * E.hl, (E.hw - E.boca[0]) / 2, .18, () => y); }
    sol(0, 0, 3.6, 3.6, y, 1, { r: 3.6 }); for (const a of [-1, 1]) for (const b of [-1, 1]) for (let i = 0; i < 4; i++) arv(a * (i % 2 ? r(6.5, 9) : r(13, 16.5)), 1, b * (9.5 + i * 5.8), r(.75, i % 2 ? 1.45 : 1.15)); for (let i = 0; i < 10; i++) arv((i % 2 ? 1 : -1) * r(32, 44), .5, (Math.floor(i / 2) - 2) * 14, r(.8, 1.2));
  } else {
    const G = GA, H = (n) => G.y + n * G.p; for (let n = 1; n <= G.n; n++) { const h = H(n); for (const [a, b, c, d] of LAJES) add(cx + (a + b) / 2, h - G.e, cz + (c + d) / 2, b - a, G.e, d - c, { s: S.PLAIN, seed: .37 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) { sol(a * 23, b * (G.hz - .1), 15, .1, h, h + 1.05); sol(a * (G.hx - .1), b * 15.5, .1, 8.5, h, h + 1.05); } }
    for (let n = 0; n < G.n; n++) { const f = (x) => H(n) + G.p * Math.min(1, Math.max(0, (x - cx + G.ram[0]) / (2 * G.ram[0]))); sol(0, (G.ram[1] + G.ram[2]) / 2, G.ram[0], (G.ram[2] - G.ram[1]) / 2, 0, 0, { f, g: (x) => f(x) - .4 }); }
    for (const a of G.col) for (const s of [-1, 1]) for (const z of G.colz) sol(s * a, z, .26, .26, G.y, H(G.n) - .1); const nu = H(G.n) + 5.5; add(cx - 42.4, .5, cz - 14, 8, nu, 13, { s: S.GRID, seed: .52, p: .5 });
    for (let n = 0; n <= G.n; n++) for (const [z, i0, yaw] of [[-21.2, 0, 0], [-10, 0, Math.PI], [21.5, 2, Math.PI]]) for (const a of [-1, 1]) for (let i = i0; i < 9; i++) if (R() < (n === G.n ? .10 : n ? .17 : .22)) { const q = R(); o.car.push([cx + a * (G.col[0] + 1.45 + i * 2.9), H(n), cz + z + r(-.15, .15), yaw + (R() < .3 ? Math.PI : 0) + r(-.02, .02), q < .36 ? 0 : q < .66 ? 1 : q < .88 ? 2 : 3]); }
    for (let i = 0; i < 8; i++) arv((i - 3.5) * 11, .5, (i % 2 ? 1 : -1) * 31.5, r(.75, 1.05));
  }
  return o;
}
