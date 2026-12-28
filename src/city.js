// Gerador procedural da cidade: quarteirões determinísticos por coordenada, infinitos em todas as direções.
import { hash2, rng, vnoise, lerp, clamp, smooth } from './util.js';
import { mobilia, limpaMobilia } from './mobilia.js'; import { base, pontes } from './eletrica.js';
import { ocoEm, fazOco } from './ocos.js'; import { RIO, filaRio, margem, terreno, zRio, ponte, solPonte, solMetro, margens } from './rio.js';
import { antigoEm, fazAntigo } from './antigo.js'; import { bar } from './bares.js'; import { abreBecos, passadico } from './becos.js'; import { clubeEm, casca, livraFrente } from './clubes.js';
export const PX = 128, PZ = 96, AV = 30, ST = 20; // passo da malha e largura de avenidas (ao longo de z) e ruas (ao longo de x)
export const S = { GLASS: 0, GRID: 1, PIERS: 2, RIBBON: 3, BRICK: 4, STEEL: 5, LOUVER: 6, PLAIN: 7, LAMP: 8, BEACON: 9, WOOD: 10, GRASS: 11, METAL: 12, DECK: 13, CLASSICA: 16, MANSARDA: 17, LUCARNA: 18, PEDRA: 19 }; // 14 e 15 são da Elétrica
export const STRIDE = 12; // x y z yaw | w h d raio | afunilamento estilo semente parapeito

export function downtown(x, z) {
  const n = vnoise(x / 620 + 7.3, z / 620 + 2.1, 11) * .65 + vnoise(x / 260, z / 260, 12) * .35;
  const c = Math.exp(-(x * x + z * z) / (900 * 900));
  return clamp(smooth(.3, .72, n) * .85 + c * .45);
}

export function makeBlock(ix, iz) {
  let becos = [], clu = null; const R = rng((hash2(ix, iz, 1) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R();
  const X0 = ix * PX + AV / 2, Z0 = iz * PZ + ST / 2, W = PX - AV, D = PZ - ST, cx = X0 + W / 2, cz = Z0 + D / 2;
  const parts = [], props = [], solids = [], lights = [], trees = [];
  const add = (x, y, z, w, h, d, o = {}) => {
    const a = [x, y, z, o.yaw || 0, w, h, d, o.r || 0, o.t ?? 1, o.s ?? S.PLAIN, o.seed ?? R(), o.p || 0];
    (o.prop ? props : parts).push(...a);
    if (!o.ghost) { const yaw = o.yaw || 0; solids.push({ x, z, y0: y, y1: y + h, hw: w / 2, hd: d / 2, r: Math.min(o.r || 0, w / 2, d / 2), t: o.t ?? 1, p: o.p || 0, c: Math.cos(yaw), s: Math.sin(yaw), R: Math.hypot(w, d) / 2 }); }
    return y + h;
  };
  const beacon = (x, y, z, k = 1) => { lights.push(x, y, z, 1, .09, .04, 2.2 * k, R()); };
  // quiosques, máquinas e depósitos nas coberturas
  const bb = { v: null, el: 0 }, roofStuff = (x, z, w, d, y, low) => { const n = [parts.length, props.length, solids.length, lights.length]; maquinas(x, z, w, d, y, low); bar(bb, ix, iz, x, z, w, d, y, { parts, props, solids, lights }, n); };
  function maquinas(x, z, w, d, y, low) {
    const n = Math.floor(clamp(w * d / 170, 1, 6));
    const k = Math.min(w, d);
    if (k < 9) return;
    const mw = r(.25, .42) * w, md = r(.25, .42) * d, mh = r(3, 5.5), mx = x + r(-.18, .18) * w, mz = z + r(-.18, .18) * d;
    add(mx, y, mz, mw, mh, md, { s: S.LOUVER, p: .3 });
    if (R() < .55) add(mx + r(-.2, .2) * mw, y + mh, mz, r(1.5, 3), r(1.4, 2.4), r(1.5, 3), { s: S.METAL, prop: 1 });
    for (let i = 0; i < n; i++) {
      const px = x + r(-.42, .42) * (w - 4), pz = z + r(-.42, .42) * (d - 4);
      if (Math.abs(px - mx) < mw / 2 + 2 && Math.abs(pz - mz) < md / 2 + 2) continue;
      const q = R();
      if (low && q < .4) { // depósito de água
        const rr = r(1.5, 2.1), hh = r(2.8, 3.6), leg = 2.6;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(px + a * rr * .62, y, pz + b * rr * .62, .18, leg, .18, { s: S.METAL, prop: 1, ghost: 1 });
        add(px, y + leg, pz, rr * 2, hh, rr * 2, { r: rr, s: S.WOOD, prop: 1 }); add(px, y + leg + hh, pz, rr * 2.12, 1.1, rr * 2.12, { r: rr * 1.06, t: .06, s: S.WOOD, prop: 1, ghost: 1 });
      } else if (q < .8) { const a = r(1.4, 3.2), b = r(1.2, 2.4); add(px, y, pz, a, r(1, 1.8), b, { s: S.METAL, prop: 1 }); if (R() < .5) add(px + a + .5, y, pz, a, r(1, 1.8), b, { s: S.METAL, prop: 1 }); }
      else { add(px, y, pz, .7, r(1.4, 2.2), .7, { r: .35, s: S.METAL, prop: 1 }); }
    }
  }
  const mast = (x, y, z, h) => { add(x, y, z, .9, h * .45, .9, { r: .45, t: .6, s: S.METAL, prop: 1, ghost: 1 }); add(x, y + h * .45, z, .42, h * .55, .42, { r: .21, t: .3, s: S.METAL, prop: 1, ghost: 1 }); beacon(x, y + h, z); };
  const corners = (x, y, z, w, d) => { for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) beacon(x + a * (w / 2 - .4), y + .9, z + b * (d / 2 - .4), .55); };

  function building(x, z, w, d, H) {
    const seed = R(), q = R(), k = Math.min(w, d);
    if (H < 62) {
      const s = q < .42 ? S.BRICK : q < .7 ? S.GRID : q < .88 ? S.RIBBON : S.PIERS;
      let y = add(x, 0, z, w, H, d, { s, seed, p: .5 });
      if (H > 34 && R() < .4 && k > 18) { const f = r(.55, .8); y = add(x, y, z, w * f, r(8, 16), d * f, { s, seed, p: .5 }); roofStuff(x, z, w * f, d * f, y, 1); } else roofStuff(x, z, w, d, y, 1);
      return;
    }
    if (H < 125 || k < 20) {
      const s = q < .3 ? S.GRID : q < .55 ? S.PIERS : q < .78 ? S.RIBBON : S.GLASS;
      if (R() < .5) { const y = add(x, 0, z, w, H, d, { s, seed, p: .5, r: s === S.GLASS && R() < .5 ? r(2, 5) * (becos.length ? 0 : 1) : 0 }); roofStuff(x, z, w, d, y); }
      else {
        const h1 = H * r(.45, .7), f = r(.68, .86); add(x, 0, z, w, h1, d, { s, seed, p: .5 });
        const y = add(x + r(-.5, .5) * w * (1 - f), h1, z + r(-.5, .5) * d * (1 - f), w * f, H - h1, d * f, { s, seed, p: .5 }); roofStuff(x, z, w * f * .8, d * f * .8, y);
      }
      return;
    }
    // arranha-céus
    const t = R();
    if (t < .26) { // vidro com pódio
      const ph = r(12, 26); add(x, 0, z, w, ph, d, { s: S.STEEL, seed, p: .5 });
      const f = r(.72, .9), rr = R() < .45 ? r(3, 9) : 0, s = R() < .6 ? S.GLASS : S.STEEL, ww = w * f, dd = d * f;
      const y = add(x, ph, z, ww, H - ph, dd, { s, seed, r: rr, p: .5 });
      const y2 = add(x, y, z, ww * .72, r(5, 9), dd * .72, { s: S.LOUVER, r: rr * .7, p: .4 }); if (H > 200) { mast(x, y2, z, r(18, 46)); corners(x, y, z, ww, dd); }
    } else if (t < .5) { // art déco em patamares
      const s = R() < .75 ? S.PIERS : S.GRID; let y = 0, ww = w, dd = d; const n = 3 + (R() * 3 | 0), cuts = [.34, .58, .76, .89, 1]; let prev = 0;
      for (let i = 0; i < n; i++) { const top = i === n - 1 ? H : H * (cuts[i] + r(-.04, .04)); y = add(x, prev, z, ww, top - prev, dd, { s, seed, p: .5 }); prev = top; const f = r(.7, .85); ww *= f; dd *= f; }
      if (R() < .7) { const c = Math.min(ww, dd) * .9; y = add(x, y, z, c, c * .8, c, { s: S.LOUVER, t: .72 }); y = add(x, y, z, c * .62, c * r(1.4, 2.4), c * .62, { s: S.METAL, t: .04, ghost: 1 }); mast(x, y - 1, z, r(12, 26)); }
      else { roofStuff(x, z, ww * 1.2, dd * 1.2, y); }
    } else if (t < .62) { // cilíndrico
      const D0 = k * .92, ph = r(8, 16); add(x, 0, z, w, ph, d, { s: S.GRID, seed, p: .5 });
      const y = add(x, ph, z, D0, H - ph, D0, { s: R() < .5 ? S.RIBBON : S.GLASS, seed, r: D0 / 2, p: .6 }); const y2 = add(x, y, z, D0 * .6, 6, D0 * .6, { s: S.LOUVER, r: D0 * .3, p: .4 }); if (H > 190) mast(x, y2, z, r(14, 30));
    } else if (t < .74) { // obelisco afunilado
      const f = r(.45, .68), s = R() < .5 ? S.GLASS : S.PIERS; const rr = R() < .4 ? 4 : 0, ph = becos.length ? add(x, 0, z, w, 9 + 7 * seed, d, { s: S.GRID, seed, p: .5 }) : 0, y = add(x, ph, z, w * .94, H - ph, d * .94, { s, seed, t: f, r: rr }); /* ao pé de um beco assenta num embasamento direito */ add(x, y, z, w * f * .7, 6, d * f * .7, { s: S.LOUVER, p: .3 }); mast(x, y + 6, z, r(16, 40)); 
    } else { // lâmina simples e alta
      const s = [S.GRID, S.RIBBON, S.PIERS, S.STEEL][R() * 4 | 0], nz = R() < .5; const ww = nz ? w * .9 : Math.max(16, w * .62), dd = nz ? Math.max(16, d * .62) : d * .9;
      add(x, 0, z, w, r(6, 14), d, { s: S.STEEL, p: .5 }); const y = add(x, 0, z, ww, H, dd, { s, seed, p: .7 }); roofStuff(x, z, ww, dd, y); if (H > 180) { corners(x, y, z, ww, dd); if (R() < .5) mast(x + ww * .3, y, z, r(12, 28)); }
    }
  }

  const dt = downtown(cx, cz), kind = R();
  const near0 = (ix === 0 || ix === -1) && iz === -1;
  if (filaRio(iz)) { // rio: sem prédios, só o passeio das margens e as pontes
    const m = margens(ix, iz); for (const [x, z, l] of m.can) lamp(x, z, 0, -l); for (const [x, z, s, a] of m.arv) trees.push(x, 0, z, s, a);
    const P = ponte(ix), k = ((iz % 32) + 32) % 32; if (P) { for (const q of [16, 48, 80]) { const z = iz * PZ + q, s = zRio(z), y = P.h(s); if (Math.abs(s) < RIO.meia) for (const l of [1, -1]) lamp(ix * PX + l * 11.6, z, -l, 0, y); } const Z = iz * PZ - zRio(iz * PZ), L = P.t === 'suspensa' ? [[14.9, -56, 60], [-14.9, -56, 60], [14.9, 56, 60], [-14.9, 56, 60]] : P.t === 'leque' ? [[0, 58, 98], [0, 58, 66]] : P.t === 'arco' ? [[14, 0, 45], [-14, 0, 45]] : []; for (const [x, s, y] of L) if (Math.floor((Z + s) / PZ) === iz) beacon(ix * PX + x, y, Z + s); solPonte(ix, iz, solids); }
    for (const x of [16, 48, 80, 112]) { if (k === 5) lamp(ix * PX + x, iz * PZ + 7.2, 0, 1); if (k === 7) lamp(ix * PX + x, iz * PZ + PZ - 7.2, 0, -1); }
    solMetro(0, ix, iz, solids); return { ix, iz, parts: new Float32Array(0), props: new Float32Array(props), solids, lights: new Float32Array(lights), trees: new Float32Array(trees), rio: m };
  }
  const oco = ocoEm(0, ix, iz), ant = antigoEm(ix, iz); let ob = null, an = null;
  if (oco) ob = fazOco(oco, { add, S, solids, trees, lights, cx, cz, W, D, modo: 0, ix, iz });
  else if (ant) an = fazAntigo(ant, { add, S, solids, trees, lights, beacon, cx, cz, W, D, X0, Z0, ix, iz });
  else if (near0) { // torres gémeas do ponto de partida, ligadas por uma ponte sobre a avenida
    const sx = ix === 0 ? 1 : -1, tx = sx * (AV / 2 + 21), tz = -ST / 2 - 26;
    add(tx, 0, tz, 42, 236, 46, { s: S.PIERS, seed: .31, p: .7 }); add(tx, 236, tz, 28, 22, 30, { s: S.PIERS, seed: .31, p: .5 }); mast(tx, 258, tz, 34); corners(tx, 236, tz, 42, 46);
    add(tx, 0, tz + 1, 44, 142, 50, { s: S.PIERS, seed: .31, p: .7 }); // ressalto escuro que enquadra a avenida
    if (sx > 0) { add(0, 137.4, tz + 14, AV + 2, 4, 15, { s: S.DECK, seed: .5, p: .22 }); add(0, 134.8, tz + 14, AV + 2, 2.6, 9, { s: S.METAL, seed: .4 }); }
    building(sx * (AV / 2 + 72), cz, 46, 60, 96 + R() * 70);
    building(tx, Z0 + 12, 40, 20, 60 + R() * 30);
  } else if (kind < .055 && Math.abs(ix) + Math.abs(iz) > 1) { // parque
    add(cx, 0, cz, W, .35, D, { s: S.GRASS, p: 0 });
    for (let i = 0; i < 46; i++) { const a = r(-.47, .47) * W, b = r(-.46, .46) * D; if (Math.abs(a) < 4 || Math.abs(b) < 4 || a * a + b * b < 260) continue; trees.push(cx + a, .3, cz + b, r(.85, 1.6), R() * 6.28); }
    add(cx, .35, cz, 22, .7, 22, { r: 11, s: S.DECK, p: .3 }); add(cx, 1.05, cz, 3, 9, 3, { t: .5, s: S.PLAIN });
  } else if (kind < .055 + .11 * dt && dt > .45) { // praça com torre única
    const H = lerp(230, 430, R() * dt), k = r(42, 56); add(cx, 0, cz, W, .5, D, { s: S.DECK });
    const seed = R(), s = R() < .5 ? S.GLASS : S.PIERS, q = R();
    if (q < .4) { let y = add(cx, .5, cz, k, H * .55, k, { s, seed, p: .5, r: 5 }), yy = y; y = add(cx, yy, cz, k * .78, H * .27, k * .78, { s, seed, p: .5, r: 4 }); y = add(cx, y, cz, k * .55, H * .18, k * .55, { s, seed, p: .5, r: 3 }); mast(cx, y, cz, 55); corners(cx, yy, cz, k, k); }
    else if (q < .7) { const y = add(cx, .5, cz, k, H, k, { s: S.GLASS, seed, t: .42, r: 3 }); add(cx, y, cz, k * .3, 8, k * .3, { s: S.LOUVER, p: .3 }); mast(cx, y + 8, cz, 48); }
    else { const y1 = H, y2 = H * .88, g = 30; add(cx - g / 2 - 11, .5, cz, 24, y1, 40, { s, seed, p: .6 }); add(cx + g / 2 + 11, .5, cz, 24, y2, 40, { s, seed, p: .6 }); add(cx, H * .55, cz, g + 2, 8, 12, { s: S.STEEL, p: .4 }); mast(cx - g / 2 - 11, y1 + .5, cz, 34); corners(cx + g / 2 + 11, y2 + .5, cz, 24, 40); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28, x = cx + Math.cos(a) * 43, z = cz + Math.sin(a) * 33; trees.push(x, .5, z, r(.7, 1), R() * 6.28); }
  } else {
    // subdivide o quarteirão em lotes
    const lots = [], cortes = [];
    (function split(x, z, w, d, n) {
      const big = lerp(30, 50, dt) * r(.85, 1.25);
      if (n > 4 || (w < big && d < big)) { lots.push([x, z, w, d]); return; }
      if (w / d > r(.8, 1.2)) { const f = r(.38, .62); cortes.push([n, 'x', x + w * f, z, z + d]); split(x, z, w * f, d, n + 1); split(x + w * f, z, w * (1 - f), d, n + 1); }
      else { const f = r(.38, .62); cortes.push([n, 'z', z + d * f, x, x + w]); split(x, z, w, d * f, n + 1); split(x, z + d * f, w, d * (1 - f), n + 1); }
    })(X0, Z0, W, D, 0);
    becos = abreBecos(lots, cortes, ix, iz, 0);
    // a avenida central fica mais aberta para a vista inicial
    const open = Math.abs(ix + .5) < 1 && iz >= 0 && iz < 3;
    clu = clubeEm(lots, becos, X0, Z0, W, D, ix, iz, 0); if (clu) { for (const s of casca(clu.v)) solids.push(s); for (const [x, z, w, d] of clu.restos) { const k = Math.min(w, d); if (k > 7.5) building(x + w / 2, z + d / 2, w - .2, d - .2, 18 + 20 * hash2(ix, iz, 1217)); else add(x + w / 2, 0, z + d / 2, w, 9.2 + 2.4 * hash2(ix, iz, 1219), d, { s: S.PLAIN, seed: hash2(ix, iz, 1221), p: .4 }); } }
    for (const [li, [x, z, w, d]] of lots.entries()) {
      if (R() < .035 || li === clu?.i) continue;
      const g = R() < .5 ? 0 : r(0, 2.4), q = R();
      let H = lerp(20, 58, R()) + dt * 40 * R();
      if (q < .16 + dt * .5) H = lerp(80, 210, Math.pow(R(), 1.3)) * lerp(.75, 1.25, dt);
      if (q < dt * .13) H = lerp(210, 345, R());
      if (open) H = Math.min(H, (ix === 0 && iz === 0 ? 22 : 60) + iz * 34 + R() * (ix === 0 && iz === 0 ? 14 : 26)); // à esquerda vê-se do terraço o caminho para a estufa e a torre oca
      building(x + w / 2, z + d / 2, w - g, d - g, H);
    }
    for (const b of becos) { const q = passadico(b, parts, ix, iz); if (q) add(...q, { s: S.RIBBON, seed: hash2(ix, iz, 837), p: .3 }); }
  }
  // candeeiros e árvores de passeio
  const lampZ = [16, 48, 80], lampX = [16, 48, 80, 112];
  for (const z of lampZ) for (const sx of [1, -1]) lamp(ix * PX + (sx > 0 ? 11.6 : PX - 11.6), iz * PZ + z, sx > 0 ? -1 : 1, 0);
  for (const x of lampX) for (const sz of [1, -1]) lamp(ix * PX + x, iz * PZ + (sz > 0 ? 7.2 : PZ - 7.2), 0, sz > 0 ? -1 : 1);
  function lamp(x, z, dx, dz, y = 0) {
    add(x, y, z, .2, 8.2, .2, { r: .1, t: .6, s: S.METAL, prop: 1, ghost: 1 }); add(x + dx * 1.1, y + 8.1, z + dz * 1.1, dx ? 2.4 : .1, .1, dz ? 2.4 : .1, { s: S.METAL, prop: 1, ghost: 1 });
    add(x + dx * 2.1, y + 7.95, z + dz * 2.1, dx ? .9 : .32, .13, dz ? .9 : .32, { s: S.LAMP, prop: 1, ghost: 1 }); lights.push(x + dx * 2.1, y + 7.8, z + dz * 2.1, 1, .62, .3, 1.5, -1);
  }
  if (kind > .3) for (let i = 0; i < 6; i++) { const z = iz * PZ + 20 + i * 12; if (R() < .7) trees.push(ix * PX + 13.4, 0, z, r(.55, .85), R() * 6.28); if (R() < .7) trees.push(ix * PX + PX - 13.4, 0, z, r(.55, .85), R() * 6.28); }
  if (clu) livraFrente(clu.v, trees);
  solMetro(0, ix, iz, solids); return { ix, iz, becos, bar: bb.v, clube: clu && clu.v, oco: ob, mon: an && an.mon, parts: new Float32Array(parts), props: new Float32Array(props), solids, lights: new Float32Array(lights), trees: new Float32Array(trees) };
}

// ---- colisões: campo de distância à volta de um ponto
const cache = new Map(), raiz = new Map(); let stamp = 0;
export let modo = 0; // 0: a cidade de sempre; 1: elétrica
export function setModo(m) { if (m === modo) return false; modo = m; cache.clear(); raiz.clear(); viz.clear(); near = []; nk = ''; nx = 1e9; celas.clear(); cx0 = 1e9; limpaMobilia(); return true; }
const K = () => ({ S, PX, PZ, AV, ST, downtown });
function raizDe(ix, iz) { const k = ix + ',' + iz; let b = raiz.get(k); if (!b) { b = base(ix, iz, K()); raiz.set(k, b); if (raiz.size > 700) raiz.delete(raiz.keys().next().value); } return b; }
function eletrica(ix, iz) { const b = raizDe(ix, iz), p = pontes(b, raizDe(ix - 1, iz), raizDe(ix, iz - 1), K()), sm = []; solMetro(1, ix, iz, sm); return { ix, iz, becos: b.becos, bar: b.bar, clube: b.clube, oco: b.oco, mon: b.mon, parts: new Float32Array([...b.parts, ...p.P]), props: new Float32Array(b.props), solids: [...b.solids, ...p.O, ...sm], lights: new Float32Array(b.lights), trees: new Float32Array(b.trees), pan: new Float32Array(b.pan), holo: b.holo }; }
/** já está feito? serve para espalhar o trabalho por várias imagens */
export const temBloco = (ix, iz) => cache.has(ix + ',' + iz);
export function block(ix, iz) {
  const k = ix + ',' + iz; let b = cache.get(k);
  if (!b) { b = modo ? eletrica(ix, iz) : makeBlock(ix, iz); cache.set(k, b); if (cache.size > 2600) for (const [kk, v] of cache) { if (v.used < stamp - 1500) cache.delete(kk); if (cache.size < 2000) break; } }
  b.used = stamp++; return b;
}
const viz = new Map(); let near = [], nk = '', nx = 1e9, nz = 1e9;
function gather(x, z) { // sólidos num raio de ~1 quarteirão
  const ix = Math.floor(x / PX), iz = Math.floor(z / PZ); if (ix === nx && iz === nz && nk) return near; nx = ix; nz = iz; const k = ix + ',' + iz;
  if (k !== nk) { nk = k; near = viz.get(k); if (!near) { near = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const q = block(ix + a, iz + b); near.push(...q.solids, ...mobilia(ix + a, iz + b, q).sol); } viz.set(k, near); if (viz.size > 48) viz.delete(viz.keys().next().value); } }
  return near;
}
// o mesmo em quadrados de 16 m, com 6 m de folga: para perguntas de curto alcance (pés, pessoas na rua)
const celas = new Map(), CEL = 16; let cn = [], cx0 = 1e9, cz0 = 1e9;
function fino(x, z) {
  const a = Math.floor(x / CEL), b = Math.floor(z / CEL); if (a === cx0 && b === cz0) return cn; const k = (a + 32768) * 65536 + b + 32768; cn = celas.get(k);
  if (!cn) { const X = (a + .5) * CEL, Z = (b + .5) * CEL, m = CEL / 2 + 6.05; cn = gather(X, Z).filter((s) => Math.max(Math.abs(X - s.x), Math.abs(Z - s.z)) - s.R < m); celas.set(k, cn); if (celas.size > 700) celas.delete(celas.keys().next().value); }
  cx0 = a; cz0 = b; return cn;
}
// distância 2D assinada ao contorno (caixa arredondada, com afunilamento à altura y)
function d2(s, x, z, y, out) {
  const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c;
  const f = s.t === 1 ? 1 : lerp(1, s.t, clamp((y - s.y0) / (s.y1 - s.y0))), hw = s.hw * f, hd = s.hd * f, r = Math.min(s.r, hw, hd);
  const qx = Math.abs(lx) - hw + r, qz = Math.abs(lz) - hd + r;
  let d, gx, gz;
  if (qx > 0 && qz > 0) { const l = Math.hypot(qx, qz); d = l - r; gx = qx / (l || 1); gz = qz / (l || 1); } else if (qx > qz) { d = qx - r; gx = 1; gz = 0; } else { d = qz - r; gx = 0; gz = 1; }
  if (out) { gx *= Math.sign(lx) || 1; gz *= Math.sign(lz) || 1; out.x = gx * s.c + gz * s.s; out.z = -gx * s.s + gz * s.c; }
  return d;
}
const g = { x: 0, z: 0 };
/** distância ao sólido mais próximo; preenche n com a normal */
export const extra = [], perto = { s: null }, piso = { s: null, agua: false }; // sólidos que se movem (comboios); o sólido mais próximo e o último chão encontrados
const gm = { x: 0, z: 0 }, nm = { x: 0, y: 1, z: 0 };
function chaoRio(x, y, z) { // cais, muro da margem e água; a normal fica em nm
  const r = margem(x, z, gm), w = y - RIO.agua; let b = w; nm.x = 0; nm.y = 1; nm.z = 0;
  for (let i = 0; i < 2; i++) { const h = i ? Math.abs(r - .21) - .21 : -r, v = i ? y - RIO.muro : y, d = h > 0 && v > 0 ? Math.hypot(h, v) : Math.max(h, v); if (d >= b) continue; b = d; const l = i && r > .21 ? 1 : -1; if (h > 0 && v > 0) { nm.x = l * gm.x * h / d; nm.y = v / d; nm.z = l * gm.z * h / d; } else if (h > v) { nm.x = l * gm.x; nm.y = 0; nm.z = l * gm.z; } else { nm.x = nm.z = 0; nm.y = 1; } } return b;
}
/** a porta aberta de uma loja: um buraco no prédio com a forma da sala e da porta. Os sólidos furados levam a marca vao */
export const vao = { on: 0, x: 0, z: 0, nx: 0, nz: 1, hw: 0, d: 0, px: 0 }; const gv = { a: 0, b: 0, y: 0 };
function furo(x, y, z) { // quanto falta até às paredes do vão livre (negativo: fora dele)
  const v = vao, dx = x - v.x, dz = z - v.z, a = dx * v.nz - dz * v.nx, b = -(dx * v.nx + dz * v.nz), s0 = v.hw - Math.abs(a), s1 = 4.6 - y, s2 = b - .35, s3 = v.d - b, p0 = .84 - Math.abs(a - v.px), p1 = 2.56 - y, p2 = b + 1.5, p3 = 2.2 - b, S = Math.min(s0, s1, s2, s3), P = Math.min(p0, p1, p2, p3); gv.a = gv.b = gv.y = 0;
  if (S >= P) { if (S === s0) gv.a = -Math.sign(a); else if (S === s1) gv.y = -1; else gv.b = S === s2 ? 1 : -1; return S; } if (P === p0) gv.a = -Math.sign(a - v.px); else if (P === p1) gv.y = -1; else gv.b = P === p2 ? 1 : -1; return P;
}
export function sdf(x, y, z, n, max = 60) {
  const rio = !modo && Math.abs(zRio(z)) < 135 && y < 60; let best = rio ? chaoRio(x, y, z) : y; const L = max <= 6 ? fino(x, z) : gather(x, z); if (n) { n.x = rio ? nm.x : 0; n.y = rio ? nm.y : 1; n.z = rio ? nm.z : 0; }
  if (best > max) best = max; perto.s = null;
  for (let i = 0, nl = L.length, nn = nl + extra.length; i < nn; i++) {
    const s = i < nl ? L[i] : extra[i - nl]; if (s.f) { if (Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) - s.R > best) continue; s.y1 = s.f(x, z); s.y0 = s.g(x, z); } const vy = y > s.y1 ? y - s.y1 : y < s.y0 ? s.y0 - y : -Math.min(y - s.y0, s.y1 - y);
    if (vy > best) continue; const ddx = x - s.x, ddz = z - s.z; if (Math.max(Math.abs(ddx), Math.abs(ddz)) - s.R > best) continue;
    const h = d2(s, x, z, y, n && g); let d; if (s.vao && vao.on) { const e = furo(x, y, z); if (e > (h > 0 && vy > 0 ? Math.hypot(h, vy) : Math.max(h, vy))) { if (e < best) { best = e; perto.s = s; if (n) { n.x = gv.a * vao.nz - gv.b * vao.nx; n.z = -gv.a * vao.nx - gv.b * vao.nz; n.y = gv.y; } } continue; } }
    if (h > 0 && vy > 0) { d = Math.hypot(h, vy); if (d < best && n) { n.x = g.x * h / d; n.z = g.z * h / d; n.y = (y > s.y1 ? 1 : -1) * vy / d; } }
    else if (h > vy) { d = h; if (d < best && n) { n.x = g.x; n.z = g.z; n.y = 0; } }
    else { d = vy; if (d < best && n) { n.x = 0; n.z = 0; n.y = y - s.y0 < s.y1 - y ? -1 : 1; } }
    if (d < best) { best = d; perto.s = s; }
  }
  return best;
}
/** superfície pisável mais alta abaixo de y */
export function floorAt(x, z, y, rad = .22) {
  let best = modo ? 0 : terreno(x, z, rad * .5); if (best > y) best = Math.min(best, 0); piso.agua = best < -1; const base = best; piso.s = null; const L = rad <= 3 ? fino(x, z) : gather(x, z);
  for (let i = 0, nl = L.length, nn = nl + extra.length; i < nn; i++) {
    const s = i < nl ? L[i] : extra[i - nl]; if (s.f) { if (Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) - s.R > rad) continue; s.y1 = s.f(x, z); } if (s.y1 > y || s.y1 + s.p <= best) continue; if (Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) - s.R > rad) continue;
    const d = d2(s, x, z, s.y1); if (d < rad) { const t = s.p && d > -.45 && d < .02 ? s.y1 + s.p : s.y1; if (t <= y && t > best) { best = t; piso.s = s; } else if (s.y1 > best && t > y) { best = s.y1; piso.s = s; } }
  }
  if (best > base) piso.agua = false; return best;
}
export function ray(ox, oy, oz, dx, dy, dz, max, rad) { // esfera a avançar pelo campo de distância
  let t = 0; for (let i = 0; i < 40 && t < max; i++) { const d = sdf(ox + dx * t, oy + dy * t, oz + dz * t, null, 30) - rad; if (d < .02) return Math.max(t, 0); t += Math.max(d, .04); } return Math.min(t, max);
}
