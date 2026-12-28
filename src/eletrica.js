// Elétrica: a segunda cidade. Mesma malha de ruas, outros edifícios: torres empilhadas, megatorres, pontes habitadas, painéis e hologramas.
// Só dados e sempre iguais em cada quarteirão; o desenho dos painéis, do tráfego e dos hologramas está em eletricaview.js
import { bar } from './bares.js'; import { ocoEm, fazOco } from './ocos.js'; import { futuroEm, fazFuturo } from './futuros.js';
import { temMetro } from './rio.js'; import { abreBecos, passadico } from './becos.js'; import { clubeEm, casca, livraFrente } from './clubes.js';
import { hash2, rng, lerp, clamp, smooth } from './util.js';
export const TEC = 14, LED = 15; // estilos novos: fachada técnica e fita de luz
export const PONTES = [34, 62, 98, 176, 214], FAIXAS = [[48, 80, 114], [88, 124]]; // alturas das pontes e das faixas de voo (avenidas, ruas): nunca se cruzam
export const PST = 12; // x y z rumo | w h d tipo | semente corA corB vista
/** cor de cada zona: a mesma conta existe em GLSL (neonG) */
export const zona = (x, z) => [.5 + .5 * Math.sin(x * .00409062 + Math.sin(z * .00409062) * 1.7), .5 + .5 * Math.sin(z * .00409062 - x * .00204531 + 2.1)];
export const CORES = [[.10, .80, 1], [1, .10, .52], [1, .15, .11], [1, .50, .10], [.10, 1, .62], [.45, .28, 1], [.75, .90, 1]]; // ciano, magenta, coral, âmbar, verde, violeta, branco frio
const TEMAS = [[1, 0, 5], [2, 3, 1], [0, 4, 6], [5, 1, 0], [2, 6, 0], [3, 1, 4]];

export function base(ix, iz, K) {
  let becos = [], clu = null; const { S, PX, PZ, AV, ST, downtown } = K, R = rng((hash2(ix, iz, 777) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R();
  const X0 = ix * PX + AV / 2, Z0 = iz * PZ + ST / 2, W = PX - AV, D = PZ - ST, cx = X0 + W / 2, cz = Z0 + D / 2, X1 = X0 + W, Z1 = Z0 + D;
  const parts = [], props = [], solids = [], lights = [], trees = [], pan = [], holo = [];
  const zn = zona(cx, cz), T = TEMAS[(hash2(Math.floor(ix / 3), Math.floor(iz / 3), 41) * 3 + zn[0] * 3) | 0] || TEMAS[0], cor = () => T[R() < .55 ? 0 : R() < .7 ? 1 : 2];
  const add = (x, y, z, w, h, d, o = {}) => {
    const seed = o.seed ?? R(); if (y === 0 && o.s === TEC && h > 12 && !o.r && (o.t ?? 1) === 1 && !o.prop) { const f = seed * 7.31 % 1; parts.push(x, 0, z, 0, w, 5.6, d, 0, 1, f < .5 ? S.STEEL : S.RIBBON, (seed * 3.77 + .17) % 1, 0, x, 5.6, z, 0, w, h - 5.6, d, 0, 1, TEC, seed, o.p || 0); } // rés do chão com lojas
    else (o.prop ? props : parts).push(x, y, z, 0, w, h, d, o.r || 0, o.t ?? 1, o.s ?? S.PLAIN, seed, o.p || 0);
    if (!o.ghost) solids.push({ x, z, y0: y, y1: y + h, hw: w / 2, hd: d / 2, r: Math.min(o.r || 0, w / 2, d / 2), t: o.t ?? 1, p: o.p || 0, c: 1, s: 0, R: Math.hypot(w, d) / 2 });
    return y + h;
  };
  const led = (x, y, z, w, h, d, c, o = {}) => add(x, y, z, w, h, d, { s: LED, seed: (c + .5) / 8, ghost: 1, ...o });
  const beacon = (x, y, z, k = 1) => lights.push(x, y, z, 1, .09, .04, 2.2 * k, R());
  const mast = (x, y, z, h) => { add(x, y, z, 1.1, h * .5, 1.1, { r: .55, t: .6, s: S.METAL, prop: 1, ghost: 1 }); add(x, y + h * .5, z, .46, h * .5, .46, { r: .23, t: .3, s: S.METAL, prop: 1, ghost: 1 }); beacon(x, y + h, z); beacon(x, y + h * .5, z, .7); };
  const cinta = (x, y, z, w, d, c, h = .42, r_ = 0) => led(x, y, z, w + .5, h, d + .5, c, { r: r_ ? r_ + .25 : 0 });
  const arestas = (x, y, z, w, h, d, c, n = 4) => { [[-1, -1], [1, 1], [1, -1], [-1, 1]].slice(0, n).forEach(([a, b]) => led(x + a * (w / 2 + .05), y, z + b * (d / 2 + .05), .55, h, .55, c)); };
  const bb = { v: null, el: 1 }, cobertura = (x, z, w, d, y) => { const n = [parts.length, props.length, solids.length, lights.length]; maquinas(x, z, w, d, y); bar(bb, ix, iz, x, z, w, d, y, { parts, props, solids, lights }, n); };
  function maquinas(x, z, w, d, y) { // máquinas, antenas e condutas
    if (Math.min(w, d) < 8) return; const mw = r(.3, .5) * w, md = r(.3, .5) * d, mx = x + r(-.15, .15) * w, mz = z + r(-.15, .15) * d; add(mx, y, mz, mw, r(3, 6), md, { s: S.LOUVER, p: .3 });
    const n = clamp(w * d / 150, 2, 7) | 0; for (let i = 0; i < n; i++) { const px = x + r(-.4, .4) * w, pz = z + r(-.4, .4) * d; if (Math.abs(px - mx) < mw / 2 + 1.8 && Math.abs(pz - mz) < md / 2 + 1.8) continue; const q = R(); if (q < .45) add(px, y, pz, r(1.6, 3.4), r(1, 2.2), r(1.4, 2.6), { s: S.METAL, prop: 1 }); else if (q < .75) { const h = r(5, 13); add(px, y, pz, .22, h, .22, { r: .11, s: S.METAL, prop: 1, ghost: 1 }); if (R() < .5) beacon(px, y + h, pz, .45); } else add(px, y, pz, 1.5, r(1.6, 3), 1.5, { r: .75, s: S.METAL, prop: 1 }); }
    if (R() < .35) mast(x + r(-.3, .3) * w, y, z + r(-.3, .3) * d, r(12, 26));
  }
  const canos = (x, y, z, w, h, d) => { for (let i = 0, n = 1 + (R() * 3 | 0); i < n; i++) { const f = R() * 4 | 0, a = r(-.42, .42), e = r(.35, .8), px = f < 2 ? x + a * w : x + (f === 2 ? -1 : 1) * (w / 2 + e * .5), pz = f < 2 ? z + (f ? -1 : 1) * (d / 2 + e * .5) : z + a * d; add(px, y, pz, e, h, e, { r: e / 2, s: S.METAL, prop: 1, ghost: 1 }); } };
  const estilo = () => { const q = R(); return q < .30 ? TEC : q < .50 ? S.RIBBON : q < .68 ? S.GRID : q < .82 ? S.STEEL : q < .93 ? S.PIERS : S.LOUVER; };

  function empilhada(x, z, w, d, H) { // volumes desencontrados, com pisos técnicos e fitas de luz entre eles
    let y = 0, i = 0; const c = cor(), s0 = [S.RIBBON, S.GRID, S.STEEL, S.BRICK][R() * 4 | 0]; while (y < H - 5) {
      const h = Math.min(i ? r(8, 28) : r(9, 17), H - y), f = i ? r(.76, 1.04) : 1, g = i ? r(.76, 1.04) : 1, ww = w * f, dd = d * g, lx = (w - ww) / 2, lz = (d - dd) / 2, px = x + r(-1, 1) * Math.abs(lx) * 1.2, pz = z + r(-1, 1) * Math.abs(lz) * 1.2, s = i ? estilo() : s0;
      const t = add(px, y, pz, ww, h, dd, { s, p: .4 }); if (s === TEC || R() < .4) canos(px, y, pz, ww, h, dd); if (R() < .30) cinta(px, y + (R() < .5 ? .3 : h - .8), pz, ww, dd, c);
      y = t; i++; if (R() < .4 && y < H - 9) { y = add(x, y, z, Math.min(ww, w) * .8, r(2, 3.6), Math.min(dd, d) * .8, { s: S.LOUVER }); }
      if (y >= H - 5) cobertura(px, pz, ww, dd, t > y - .01 ? t : y);
    }
  }
  function lamina(x, z, w, d, H) { // lâmina escura com espinha de luz
    const c = cor(), ph = r(10, 22), nz = w > d, ww = nz ? w * .94 : Math.max(13, w * .66), dd = nz ? Math.max(13, d * .66) : d * .94, s = [S.STEEL, S.PIERS, S.GLASS, S.RIBBON][R() * 4 | 0]; add(x, 0, z, w, ph, d, { s: R() < .5 ? TEC : S.STEEL, p: .5 }); const y = add(x, ph, z, ww, H - ph, dd, { s, p: .6 });
    if (R() < .7) { const e = R() < .5 ? 1 : -1; if (nz) { add(x + ww * .22, ph, z + e * (dd / 2 + .9), 3.2, H - ph + 7, 1.8, { s: S.METAL }); led(x + ww * .22, ph + 4, z + e * (dd / 2 + 1.9), .9, H - ph - 2, .3, c); } else { add(x + e * (ww / 2 + .9), ph, z + dd * .22, 1.8, H - ph + 7, 3.2, { s: S.METAL }); led(x + e * (ww / 2 + 1.9), ph + 4, z + dd * .22, .3, H - ph - 2, .9, c); } } else arestas(x, ph, z, ww, H - ph, dd, c, 2);
    if (R() < .5) cinta(x, y - 1.2, z, ww, dd, c, .6); cobertura(x, z, ww, dd, y); if (H > 170 && R() < .5) mast(x, y, z, r(20, 40));
  }
  function discos(x, z, k, H) { // tronco redondo com plataformas
    const c = cor(), r0 = k * .27; add(x, 0, z, k * .96, r(8, 14), k * .96, { s: TEC, p: .4 }); let y = add(x, 0, z, r0 * 2, H, r0 * 2, { r: r0, s: R() < .5 ? S.RIBBON : S.GLASS }); for (let h = r(26, 40); h < H - 10; h += r(20, 44)) { const q = k * r(.36, .52), t = r(4, 9); add(x, h, z, q * 2, t, q * 2, { r: q, s: R() < .6 ? S.RIBBON : TEC, p: .3 }); cinta(x, h + t * .06, z, q * 2, q * 2, c, .4, q); } y = add(x, y, z, r0 * 3, 6, r0 * 3, { r: r0 * 1.5, s: S.LOUVER, p: .3 }); cinta(x, y - .9, z, r0 * 3, r0 * 3, c, .5, r0 * 1.5); mast(x, y, z, r(22, 44));
  }
  function mega(H, tipo) {
    const c = T[0], c2 = T[1]; const ph = r(20, 32); add(cx, 0, cz, W * .98, ph, D * .96, { s: TEC, seed: R(), p: .5 }); cinta(cx, ph - 2, cz, W * .98, D * .96, c2, .5);
    if (tipo === 0) { // pente: corpo com aletas a toda a altura
      const w = 54, d = 40; let y = add(cx, ph, cz, w, H - ph, d, { s: S.STEEL, p: .6 }); for (const a of [-1, -.33, .33, 1]) { add(cx + a * 25, ph, cz, 3.4, H - ph + (Math.abs(a) > .5 ? 34 : 12), d + 9, { s: S.METAL, seed: .2 }); if (Math.abs(a) < .5) for (const b of [-1, 1]) led(cx + a * 25, ph + 6, cz + b * (d / 2 + 4.6), .9, H - ph, .3, c); } for (const h of [.38, .72]) { add(cx, H * h, cz, w + 14, 7, d + 14, { s: S.RIBBON, p: .4 }); cinta(cx, H * h + .3, cz, w + 14, d + 14, c2); } for (const a of [-1, 1]) mast(cx + a * 25, y + 34, cz, 42); cobertura(cx, cz, w * .5, d * .8, y);
    } else if (tipo === 1) { // degraus ao contrário: alarga à medida que sobe
      const F = [.44, .56, .70, .52], hs = [.30, .27, .25, .18]; let y = ph; F.forEach((f, i) => { const w = W * f, d = D * f * 1.02, h = (H - ph) * hs[i]; y = add(cx, y, cz, w, h, d, { s: [S.PIERS, S.RIBBON, S.STEEL, S.GRID][i], p: .4 }); cinta(cx, y - h + .5, cz, w, d, i % 2 ? c2 : c, .55); if (i < 3) y = add(cx, y, cz, w * .72, 9, d * .72, { s: TEC }); }); for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) add(cx + a * W * .30, ph, cz + b * D * .30, 4, (H - ph) * .60, 4, { s: S.METAL, seed: .3 }); cobertura(cx, cz, W * .5, D * .5, y); mast(cx, y, cz, 60);
    } else if (tipo === 2) { // par ligado por salas suspensas
      const w = 25, d = 46, g = 20, h2 = H * .86; add(cx - g - 2, ph, cz, w, H - ph, d, { s: S.PIERS, p: .6 }); add(cx + g + 2, ph, cz, w, h2 - ph, d, { s: S.PIERS, p: .6 }); for (let h = ph + r(24, 40), i = 0; h < h2 - 20; h += r(44, 70), i++) { add(cx, h, cz + r(-8, 8), g + 8, r(7, 13), r(16, 28), { s: i % 2 ? S.RIBBON : S.STEEL, p: .3 }); } for (const a of [-1, 1]) for (const b of [-1, 1]) led(cx + a * (g - 11), ph + 4, cz + b * (d / 2 + .1), .7, (a < 0 ? H : h2) - ph - 6, .4, a < 0 ? c : c2); cobertura(cx - g - 2, cz, w, d, H); cobertura(cx + g + 2, cz, w, d, h2); mast(cx - g - 2, H, cz, 52);
    } else { // monólito afunilado, com uma fenda de luz de alto a baixo
      const w = 58, d = 50; const y = add(cx, ph, cz, w, H - ph, d, { s: S.GRID, t: .62, p: 0 }); add(cx, ph, cz, 7, H - ph + 16, d + 3, { s: S.METAL, t: .66, seed: .2 }); add(cx, ph, cz, w + 3, H - ph + 16, 7, { s: S.METAL, t: .66, seed: .2 }); for (const h of [.25, .5, .75]) { const f = lerp(1, .62, (H * h - ph) / (H - ph)); add(cx, H * h, cz, w * f + 9, 5, d * f + 9, { s: S.LOUVER, p: .3 }); cinta(cx, H * h + 1.6, cz, w * f + 9, d * f + 9, c, .7); } mast(cx, y + 14, cz, 60); 
    }
  }

  const dt = downtown(cx, cz), kind = R(), near0 = (ix === 0 || ix === -1) && iz === -1, fix = { '-1,3': [470, 3], '0,5': [560, 0], '1,2': [380, 2], '-2,1': [420, 1], '2,-3': [500, 0], '-3,-2': [440, 2] }[ix + ',' + iz];
  const oco = ocoEm(1, ix, iz), fu = !oco && !near0 && !fix ? futuroEm(ix, iz) : 0; let ob = null, fb = null;
  if (oco) { ob = fazOco(oco, { add, S, solids, trees, lights, cx, cz, W, D, modo: 1, ix, iz }); if (oco === 1) for (const h of [36.6, 169.2]) for (const s of [-1, 1]) { led(cx, h, cz + s * 27.1, 62.5, .5, .3, T[0]); led(cx + s * 31.1, h, cz, .3, .5, 54.5, T[0]); } /* quatro fitas: por dentro é oca */ }
  else if (fu) fb = fazFuturo(fu, { add, led, cinta, beacon, mast, cobertura, S, TEC, trees, solids, cx, cz, W, D, T, ix, iz });
  else if (near0) { // cais de partida: plataforma entre duas torres
    const sx = ix === 0 ? 1 : -1, tx = sx * (AV / 2 + 21), tz = -ST / 2 - 26; add(tx, 0, tz, 42, 268, 46, { s: S.STEEL, seed: .31, p: .7 }); add(tx, 0, tz + 1, 44, 142, 50, { s: TEC, seed: .31, p: .7 }); add(tx, 268, tz, 26, 26, 30, { s: S.LOUVER, seed: .31, p: .5 }); mast(tx, 294, tz, 40); arestas(tx, 142, tz, 42, 126, 46, T[0], 4); cinta(tx, 139.6, tz + 1, 44, 50, 1, .5);
    if (sx > 0) { add(0, 137.4, tz + 14, AV + 2, 4, 15, { s: S.DECK, seed: .5, p: .22 }); add(0, 134.4, tz + 14, AV + 2, 3, 10, { s: S.METAL, seed: .4 }); for (const b of [-1, 1]) led(0, 140.5, tz + 14 + b * 7.62, AV + 1, .28, .2, b > 0 ? 0 : 1); add(-10.5, 141.4, tz + 9.5, 4.2, 2.5, 3.2, { s: S.METAL, prop: 1 }); add(11.6, 141.4, tz + 9, 2.2, 1.5, 2.2, { s: S.METAL, prop: 1 }); }
    empilhada(sx * (AV / 2 + 72), cz, 46, 60, 150 + R() * 70); empilhada(tx, Z0 + 12, 40, 20, 80 + R() * 30);
  } else if (fix || (kind < .05 + .13 * dt && dt > .4)) mega(fix ? fix[0] : lerp(290, 520, R()) * lerp(.85, 1.1, dt), fix ? fix[1] : R() * 4 | 0);
  else if (kind < .20 && kind > .13 && Math.abs(ix) + Math.abs(iz) > 0) { // praça com holograma
    add(cx, 0, cz, W, .5, D, { s: S.DECK }); add(cx, .5, cz, 26, 1.1, 26, { r: 13, s: S.DECK, p: .3 }); cinta(cx, .7, cz, 26, 26, T[0], .3, 13); add(cx, 1.6, cz, 6, 2.2, 6, { r: 3, s: S.METAL }); holo.push([cx, 34 + r(0, 10), cz, r(15, 22), R() * 3 | 0, R(), T[0], T[1]]);
    for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) empilhada(cx + a * (W / 2 - 11), cz + b * (D / 2 - 10), 20, 18, r(24, 78));
  } else {
    const lots = [], cortes = []; (function split(x, z, w, d, n) { const big = lerp(27, 44, dt) * r(.85, 1.25); if (n > 4 || (w < big && d < big)) { lots.push([x, z, w, d]); return; } const f = r(.38, .62); if (w / d > r(.8, 1.2)) { cortes.push([n, 'x', x + w * f, z, z + d]); split(x, z, w * f, d, n + 1); split(x + w * f, z, w * (1 - f), d, n + 1); } else { cortes.push([n, 'z', z + d * f, x, x + w]); split(x, z, w, d * f, n + 1); split(x, z + d * f, w, d * (1 - f), n + 1); } })(X0, Z0, W, D, 0); becos = abreBecos(lots, cortes, ix, iz, 1);
    const abre = Math.abs(ix + .5) < 1 && iz >= 0 && iz < 3; let hol = 0;
    clu = clubeEm(lots, becos, X0, Z0, W, D, ix, iz, 1); if (clu) { for (const s of casca(clu.v)) solids.push(s); for (const [x, z, w, d] of clu.restos) { const k = Math.min(w, d); if (k > 7.5) empilhada(x + w / 2, z + d / 2, w - .2, d - .2, 24 + 30 * hash2(ix, iz, 1217)); else add(x + w / 2, 0, z + d / 2, w, 9.2 + 2.4 * hash2(ix, iz, 1219), d, { s: S.PLAIN, seed: hash2(ix, iz, 1221), p: .4 }); } }
    for (const [li, [x, z, w, d]] of lots.entries()) { if (li === clu?.i) continue; const g = r(0, 2.2), q = R(), px = x + w / 2, pz = z + d / 2, k = Math.min(w, d) - g; let H = lerp(34, 92, R()) + dt * 30 * R(); if (q < .24 + dt * .45) H = lerp(110, 240, Math.pow(R(), 1.2)) * lerp(.8, 1.2, dt); if (q < dt * .12) H = lerp(240, 390, R()); if (abre) H = Math.min(H, ix === 0 && iz === 0 ? 24 + R() * 18 : 72 + iz * 30 + R() * 34);
      if (H > 100 && k > 22 && R() < .20) discos(px, pz, k, H); else if (H > 95 && R() < .55) lamina(px, pz, w - g, d - g, H); else empilhada(px, pz, w - g, d - g, H);
      if (!hol && H > 60 && H < 120 && R() < .07) { hol = 1; holo.push([px, H + 24, pz, r(11, 16), R() * 3 | 0, R(), T[0], T[1]]); } }
    for (const b of becos) { const q = passadico(b, parts, ix, iz); if (q) add(...q, { s: S.RIBBON, seed: hash2(ix, iz, 837), p: .3 }); }
  }

  // ---- painéis: ecrãs, letreiros verticais e fitas de texto, nas faces que se veem da rua
  const livre = (x, y, z) => { for (const s of solids) if (y > s.y0 - .5 && y < s.y1 + .5 && Math.abs(x - s.x) < s.hw + .3 && Math.abs(z - s.z) < s.hd + .3) return false; return true; }, N = parts.length;
  for (let i = 0; i < N; i += 12) {
    const x = parts[i], y = parts[i + 1], z = parts[i + 2], w = parts[i + 4], h = parts[i + 5], d = parts[i + 6], s = parts[i + 9]; if (s === LED || s === S.METAL || s === S.DECK || s === S.PLAIN || h < 7 || parts[i + 7] > 0 || parts[i + 8] !== 1) continue;
    for (const [nx, nz, fora, len] of [[0, 1, Z1 - z - d / 2, w], [0, -1, z - d / 2 - Z0, w], [1, 0, X1 - x - w / 2, d], [-1, 0, x - w / 2 - X0, d]]) {
      const rua = fora < 5, q = R(), u = R(), v = R(), e = R(); if (len < 7 || q > (rua ? .74 : .20)) continue; const yaw = Math.atan2(nx, nz), fx = x + nx * w / 2, fz = z + nz * d / 2, em = (t, f) => [fx + nx * f + nz * t, fz + nz * f - nx * t];
      const pinta = (t, yy, ww, hh, dd, f, tipo, rumo, vista) => { const [a, b] = em(t, f), m = tipo === 1 ? 1.6 : ww * .42; for (const k of [-1, 0, 1]) for (const j of [.1, .9]) { const [p, o] = em(t + (tipo === 1 ? 0 : k * m), tipo === 1 ? 1.2 + k * .8 : 1.7); if (!livre(p, yy + hh * j, o)) return false; } pan.push(a, yy, b, rumo, ww, hh, dd, tipo, R(), cor(), cor(), vista); return true; };
      if (u < .52 && len > 10 && h > 11) { const hh = clamp(h * r(.55, .92), 8, 56), ww = clamp(Math.min(len * r(.6, .94), hh * r(.7, 2.2)), 7, 40), y0 = clamp(y + r(.05, .95) * (h - hh), 7, 210); if (y0 + hh > y + h) continue; pinta(r(-.5, .5) * (len - ww) * .9, y0, ww, hh, .7, .55, 0, yaw, 0); }
      else if (u < .84) { const hh = clamp(h * r(.4, .8), 6, 30), ww = clamp(hh * r(.13, .22), 1.5, 4.2), y0 = Math.max(6.5, y + r(.1, .9) * (h - hh)); if (y0 + hh > y + h + 3) continue; pinta((v < .5 ? -1 : 1) * (len / 2 - r(1.2, 3.5)), y0, ww, hh, .5, ww / 2 + .7, 1, yaw + Math.PI / 2, 1); }
      else if (len > 11) { const hh = r(1.5, 3.1); pinta(0, Math.max(6, e < .5 ? y + h - hh - .4 : y + .5), len * .95, hh, .4, .35, 2, yaw, 0); }
    }
  }
  // candeeiros nas mesmas posições de sempre: a luz do chão conta com eles
  function lamp(x, z, dx, dz) { add(x, 0, z, .2, 8.2, .2, { r: .1, t: .6, s: S.METAL, prop: 1, ghost: 1 }); add(x + dx * 1.1, 8.1, z + dz * 1.1, dx ? 2.4 : .1, .1, dz ? 2.4 : .1, { s: S.METAL, prop: 1, ghost: 1 }); add(x + dx * 2.1, 7.95, z + dz * 2.1, dx ? .9 : .32, .13, dz ? .9 : .32, { s: S.LAMP, prop: 1, ghost: 1 }); lights.push(x + dx * 2.1, 7.8, z + dz * 2.1, 1, .62, .3, 1.5, -1); }
  for (const z of [16, 48, 80]) for (const sx of [1, -1]) lamp(ix * PX + (sx > 0 ? 11.6 : PX - 11.6), iz * PZ + z, sx > 0 ? -1 : 1, 0); for (const x of [16, 48, 80, 112]) for (const sz of [1, -1]) lamp(ix * PX + x, iz * PZ + (sz > 0 ? 7.2 : PZ - 7.2), 0, sz > 0 ? -1 : 1);
  if (kind > .78) for (let i = 0; i < 6; i++) for (const a of [13.4, PX - 13.4]) if (R() < .4) trees.push(ix * PX + a, 0, iz * PZ + 20 + i * 12, r(.5, .75), R() * 6.28);
  for (let i = 0; i < parts.length; i += 12) { const e = (i / 12 % 7) * .014; parts[i + 4] += e; parts[i + 6] += e; } // milímetros de diferença, para duas faces nunca calharem no mesmo plano e tremerem
  if (clu) livraFrente(clu.v, trees);
  return { ix, iz, becos, bar: bb.v, clube: clu && clu.v, oco: ob, mon: fb && fb.mon, parts, props, solids, lights, trees, pan, holo };
}

/** pontes habitadas: só onde há fachada dos dois lados à mesma altura */
export function pontes(b, oeste, sul, K) {
  const { S, PX, PZ } = K, R = rng((hash2(b.ix, b.iz, 991) * 4294967296) >>> 0), r = (a, c) => a + (c - a) * R(), X = b.ix * PX, Z = b.iz * PZ, P = [], O = [], G = [];
  const face = (L, eixo, sg, t, y) => { let m = 1e9; for (let i = 0; i < L.length; i += 12) { if (L[i + 9] === LED || L[i + 7] > 0 || L[i + 8] !== 1 || y < L[i + 1] + 1 || y + 5 > L[i + 1] + L[i + 5]) continue; const c = eixo ? L[i + 2] : L[i], hh = (eixo ? L[i + 6] : L[i + 4]) / 2, q = eixo ? L[i] : L[i + 2], hq = (eixo ? L[i + 4] : L[i + 6]) / 2; if (Math.abs(q - t) > hq - 3.2) continue; m = Math.min(m, sg > 0 ? c - hh : -(c + hh)); } return m; };
  const add = (x, y, z, w, h, d, o) => { P.push(x, y, z, 0, w, h, d, 0, 1, o.s, o.seed ?? R(), o.p || 0); if (!o.ghost) O.push({ x, z, y0: y, y1: y + h, hw: w / 2, hd: d / 2, r: 0, t: 1, p: o.p || 0, c: 1, s: 0, R: Math.hypot(w, d) / 2 }); };
  const faz = (eixo, viz, n, pr) => { for (let i = 0; i < n; i++) { if (R() > pr) continue; const y = PONTES[R() * PONTES.length | 0], t = eixo ? X + r(24, PX - 24) : Z + r(18, PZ - 18), e = eixo ? Z : X; if (!eixo && ((b.ix === 0 && b.iz >= 0 && b.iz < 2 && y > 90) || (y < 50 && temMetro(1, b.ix, b.iz)))) continue; /* aqui passa o metro */ const a = face(b.parts, eixo, 1, t, y), c = -face(viz.parts, eixo, -1, t, y); if (a > 1e8 || c < -1e8 || a - c > 52 || a - c < 8 || G.some((g) => g[0] === y && Math.abs(g[1] - t) < 9)) continue; G.push([y, t]);
    const L = a - c + 1, m = (a + c) / 2, w = r(4.4, 7), h = 3.8, k = (R() * 7 | 0), p = (dy, l, hh, ww, o) => eixo ? add(t, y + dy, m, ww, hh, l, o) : add(m, y + dy, t, l, hh, ww, o); void e; p(0, L, h, w, { s: S.RIBBON, p: .3 }); p(-.7, L, .7, w * .6, { s: S.METAL, seed: .3 }); p(-.16, L, .22, w + .24, { s: LED, seed: (k + .5) / 8, ghost: 1 }); } };
  faz(0, oeste, 3, .52); faz(1, sul, 4, .55); return { P, O };
}
