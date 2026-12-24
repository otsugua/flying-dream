// A cidade antiga: bairros de casas com mansardas e pátios, e os monumentos (catedral, igreja barroca, teatro, câmara com torre do relógio, palácio, igreja de bairro).
// Só dados: onde estão, peças simples, sólidos e a lista de módulos que antigoview.js desenha. Tudo inventado, em estilos históricos genéricos.
import { hash2, rng, vnoise, smooth, lerp } from './util.js'; import { filaRio, temMetro } from './rio.js'; import { ocoEm } from './ocos.js';
export const MON = { CATEDRAL: 1, BARROCA: 2, TEATRO: 3, RELOGIO: 4, CUPULA: 5, FONTE: 6, PORTICO: 7, IGREJA: 8 };
const FIXO = { '-1,1': 'catedral', '-1,3': 'palacio', '0,3': 'camara', '-1,4': 'barroca', '0,4': 'teatro', '-1,2': 'casas', '-2,1': 'casas', '-2,2': 'casas', '-2,3': 'igreja', '-2,4': 'casas', '0,0': 'casas' };
const TIPOS = ['catedral', 'barroca', 'teatro', 'camara', 'palacio', 'igreja', 'igreja'];
/** o que há de antigo num quarteirão: '' se for cidade nova */
export function antigoEm(ix, iz) {
  if (ix > 21 || filaRio(iz)) return ''; const f = FIXO[ix + ',' + iz]; if (f) return f; if ((Math.abs(ix + .5) < 2 && iz > -4 && iz < 5) || ocoEm(0, ix, iz)) return '';
  const h = hash2(ix, iz, 811), v = vnoise(ix * .29 + 4.7, iz * .22 + 9.1, 21) * .8 + vnoise(ix * .8, iz * .6, 22) * .2;
  if (v > .60) return h < .20 ? TIPOS[Math.floor(hash2(ix, iz, 812) * TIPOS.length)] : 'casas'; return h < .018 ? TIPOS[Math.floor(hash2(ix, iz, 812) * TIPOS.length)] : '';
}
/** faz um quarteirão antigo. F: ferramentas do gerador da cidade */
export function fazAntigo(tipo, F) {
  const { add, S, solids, trees, lights, beacon, cx, cz, W, D, X0, Z0, ix, iz } = F, R = rng((hash2(ix, iz, 1201) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(), mon = []; void lights; void beacon;
  const tema = hash2(Math.floor(ix / 2), Math.floor(iz / 2), 77), telha = (s) => (tema < .42 ? .1 : tema < .62 ? .45 : .8) + (s - .5) * .16; // ardósia, zinco ou barro: cada bairro tem o seu
  const poe = (t, x, y, z, yaw = 0, k = 1, seed = R()) => { mon.push([t, x, y, z, yaw, k, seed, t === MON.CUPULA ? seed : t === MON.PORTICO || t === MON.TEATRO ? .1 : .16]); solidos(t, x, y, z, yaw, k, solids); };
  const lucarnas = (x, z, w, d, y, f, seed) => { const e = (a) => a * f; for (const [ax, L, fora] of [[0, w, d], [1, d, w]]) for (const s of [1, -1]) { const n = Math.floor((L - 3) / 3.1); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 3.1, v = s * (fora / 2 - e(.62)); add(ax ? x + v : x + u, y + .5, ax ? z + u : z + v, ax ? 1.7 : 1.5, 2.15, ax ? 1.5 : 1.7, { s: S.LUCARNA, seed: seed * .5 + (i * .137 + s * .21 + ax * .33 + 1) % .5, prop: 1, ghost: 1, p: 0 }); } } };
  /** casa de cidade: corpo, cornija, telhado e chaminés; torreão nas esquinas */
  function casa(x, z, w, d, H, o = {}) {
    const seed = o.seed ?? R(), ts = telha(R()), k = Math.min(w, d); add(x, 0, z, w, H, d, { s: S.CLASSICA, seed }); add(x, H, z, w + 1, .5, d + 1, { s: S.PEDRA, seed }); const barro = ts > .62; let y = H + .5;
    if (barro) { const h = k * .24, t = 1 - (k * .84) / Math.max(w, d) * .5 - .42 * (k / Math.max(w, d)); y = add(x, y, z, w + .7, h, d + .7, { s: S.MANSARDA, seed: ts, t: Math.max(.16, 1 - k * .86 / Math.max(w, d)) }); void t; }
    else { const h = r(3.6, 4.8), f = 1 - 3.0 / k; lucarnas(x, z, w, d, y, 1.4, seed); y = add(x, y, z, w - .3, h, d - .3, { s: S.MANSARDA, seed: ts, t: f }); y = add(x, y, z, (w - .3) * f + .3, 1.3, (d - .3) * f + .3, { s: S.MANSARDA, seed: ts, t: .35, ghost: 1 }) - 1.3; }
    const n = 1 + (R() * 2.4 | 0); for (let i = 0; i < n; i++) { const a = R() < .5 ? -1 : 1, px = x + a * w * r(.24, .32), pz = z + r(-.28, .28) * d; add(px, H + 1.4, pz, .95, (barro ? k * .24 : 5.6) + r(.6, 1.4), 1.9, { s: S.BRICK, seed: r(.2, .8), prop: 1 }); }
    if (o.canto) { const [a, b] = o.canto, q = r(2.7, 3.3), tx = x + a * (w / 2 - q * .55), tz = z + b * (d / 2 - q * .55), th = H + r(2.4, 4.4); add(tx, 4.6, tz, q * 2, th - 4.6, q * 2, { r: q, s: S.CLASSICA, seed }); add(tx, 3.2, tz, q * 2, 1.4, q * 2, { r: q, s: S.PEDRA, seed }); poe(MON.CUPULA, tx, th, tz, 0, q / 3, ts); }
    return y;
  }
  // anel de casas encostadas à rua, com pátio no meio; salta: lados sem casas
  function anel(H0, H1, { pular = () => false, prof = 14 } = {}) {
    const cas = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { const w = r(15, 18), d = r(14.5, 17); cas.push([cx + a * (W - w) / 2, cz + b * (D - d) / 2, w, d, [a, b]]); }
    const lado = (eixo, s) => { const v = cas.filter((c) => c[4] && c[4][eixo ? 0 : 1] === s), lo = Math.min(...v.map((c) => eixo ? c[1] + c[3] / 2 : c[0] + c[2] / 2)), hi = Math.max(...v.map((c) => eixo ? c[1] - c[3] / 2 : c[0] - c[2] / 2)), L = hi - lo, n = Math.max(2, Math.round(L / r(12.5, 15.5))), p = Array.from({ length: n }, () => r(.8, 1.2)), t = p.reduce((a, b) => a + b); let q = lo; for (const m of p) { const l = m / t * L, c = q + l / 2, d = prof + r(-1, 1); q += l; if (pular(eixo, s, c)) continue; cas.push(eixo ? [cx + s * (W - d) / 2, c, d, l, null] : [c, cz + s * (D - d) / 2, l, d, null]); } };
    lado(0, 1); lado(0, -1); lado(1, 1); lado(1, -1); for (const [x, z, w, d, c] of cas) if (!c || !pular(2, c, 0)) casa(x, z, w, d, lerp(H0, H1, R()), { canto: c && R() < .62 ? c : null });
    add(cx, 0, cz, W - prof * 2 - 3, .32, D - prof * 2 - 3, { s: S.GRASS, p: 0 });
  }
  const jardim = (hx, hz, n, livre = 4) => { for (let i = 0; i < n; i++) { const a = r(-1, 1) * hx, b = r(-1, 1) * hz; if (Math.hypot(a, b) < livre) continue; trees.push(cx + a, .3, cz + b, r(.7, 1.15), R() * 6.28); } };
  const praca = (n = 16) => { add(cx, 0, cz, W, .5, D, { s: S.DECK, p: 0 }); for (let i = 0; i < n; i++) { const a = i % 2 ? 1 : -1, l = (Math.floor(i / 2) + .5) / (n / 2) - .5; trees.push(cx + l * (W - 6), .5, cz + a * (D / 2 - 3), r(.7, .95), R() * 6.28); } }, frente = ix < 0 ? 0 : Math.PI; // a frente dá para a avenida do meio
  if (tipo === 'casas') { const alto = ix === 0 && iz === 0 ? 0 : 1; anel(17, 23 + 5 * alto); jardim(W / 2 - 20, D / 2 - 20, 9); if (R() < .5) poe(MON.FONTE, cx, .32, cz, 0, .7); }
  else if (tipo === 'igreja') { const s = frente ? -1 : 1; anel(16, 24, { pular: (e, l, c) => e === 1 && l === s && Math.abs(c - cz) < 15 }); poe(MON.IGREJA, cx + s * 23, .3, cz, frente); jardim(24, 18, 5, 14); }
  else if (tipo === 'catedral') { praca(20); poe(MON.CATEDRAL, cx, .5, cz, frente, 1, iz === 1 && ix === -1 ? .2 : R()); }
  else if (tipo === 'barroca') { praca(12); const s = frente ? -1 : 1; poe(MON.BARROCA, cx - s * 6, .5, cz, frente); poe(MON.FONTE, cx + s * 37, .5, cz, 0, .9); for (const b of [-1, 1]) casa(cx - s * 38, cz + b * 25, 20, 22, r(17, 22)); }
  else if (tipo === 'teatro') { praca(14); poe(MON.TEATRO, cx, .5, cz, frente); }
  else if (tipo === 'camara') { // edifício comprido com a torre ao meio
    praca(8); const s = frente ? -1 : 1, seed = 2 + R() * .9, ts = telha(.4), c = cx - s * 14, y = (h) => .5 + h; for (const [z, d, w, h] of [[0, 22, 26, 25], [-24, 26, 20, 20.5], [24, 26, 20, 20.5]]) { add(c, .5, cz + z, w, h, d, { s: S.CLASSICA, seed }); add(c, y(h), cz + z, w + 1.2, .6, d + 1.2, { s: S.PEDRA, seed }); lucarnas(c, cz + z, w, d, y(h) + .6, 1.4, seed); const q = add(c, y(h) + .6, cz + z, w - .3, 5.2, d - .3, { s: S.MANSARDA, seed: ts, t: 1 - 3.4 / Math.min(w, d) }); add(c, q, cz + z, (w - .3) * .84, 1.2, (d - .3) * .84, { s: S.MANSARDA, seed: ts, t: .4, ghost: 1 }); }
    poe(MON.RELOGIO, c + s * 9.5, .5, cz, frente); for (const b of [-1, 1]) for (const a of [-1, 1]) { const px = c + a * 8.6, pz = cz + b * 35; add(px, .5, pz, 5.6, 24, 5.6, { r: 2.8, s: S.CLASSICA, seed }); poe(MON.CUPULA, px, 24.5, pz, 0, .95, ts); } poe(MON.FONTE, cx + s * 25, .5, cz, 0, 1.15); for (const b of [-1, 1]) for (let i = 0; i < 3; i++) trees.push(cx + s * (14 + i * 11), .5, cz + b * 20, r(.75, 1), R() * 6.28);
  } else if (tipo === 'palacio') { // três alas à volta de um pátio de honra, pavilhões nos cantos e jardim
    praca(0); const s = frente ? -1 : 1, seed = 2 + R() * .9, ts = telha(.4), ala = (x, z, w, d, h, m = 5) => { add(x, .5, z, w, h, d, { s: S.CLASSICA, seed }); add(x, .5 + h, z, w + 1.1, .6, d + 1.1, { s: S.PEDRA, seed }); lucarnas(x, z, w, d, h + 1.1, 1.4, seed); const y = add(x, h + 1.1, z, w - .3, m, d - .3, { s: S.MANSARDA, seed: ts, t: 1 - 3.2 / Math.min(w, d) }); add(x, y, z, (w - .3) * (1 - 3.2 / Math.min(w, d)), 1, (d - .3) * (1 - 3.2 / Math.min(w, d)), { s: S.MANSARDA, seed: ts, t: .5, ghost: 1 }); };
    ala(cx - s * 34, cz, 17, 60, 17.5); for (const b of [-1, 1]) { ala(cx - s * 5, cz + b * 27.5, 41, 14, 15); for (const x of [-34, 20]) { ala(cx + s * x, cz + b * 28, 15.5, 16.5, 20, 3); poe(MON.CUPULA, cx + s * x, 24.6, cz + b * 28, 0, 1.75, ts); } } ala(cx - s * 32, cz, 22, 21, 22, 6.4); poe(MON.PORTICO, cx - s * 20.6, .5, cz, frente, .92, seed); poe(MON.CUPULA, cx - s * 32, 29.4, cz, 0, 2.1, ts); poe(MON.FONTE, cx + s * 2, .5, cz, 0, 1.3);
    for (const b of [-1, 1]) { add(cx + s * 2, .5, cz + b * 11.5, 26, .25, 9, { s: S.GRASS, p: 0 }); for (let i = 0; i < 4; i++) trees.push(cx + s * (-7 + i * 6), .7, cz + b * 11.5, .62, R() * 6.28); for (let i = 0; i < 5; i++) trees.push(cx + s * 34, .5, cz + b * (6 + i * 7), r(.8, 1.05), R() * 6.28); }
  }
  return { tipo, mon };
}
// ---- sólidos dos módulos, em coordenadas locais (frente em +x); as mesmas medidas estão em antigogeo.js
export const CA = { y: .4, n: 7.5, a: 14.5, x0: -30, x1: 34, t0: -13.5, t1: 1.5, tz: 27, imp: 9.4, sp: 20, ab: 8.6, ridge: 37.5, eave: 27.5, torre: [28, 39, 51, 54], ow: 4.6, agulha: 101, tx: 39, tz2: 11.7, tw: 9.4, th: 57, por: [4.5, 7.2], lado: [3.2, 6.4], vao: 8.125 };
/** arco: altura do vão a u (−1..1) do centro; h: meia largura, f: 1 volta perfeita, maior que 1 em ogiva */
export const arcoH = (u, h, f = 1) => { u = Math.min(1, Math.abs(u)); return f > 1 ? h * Math.sqrt(4 - (1 + u) * (1 + u)) / 1.732 * f : h * Math.sqrt(1 - u * u) * f; };
export const naveY = (z) => CA.sp + CA.ab * Math.sqrt(4 - (1 + Math.min(1, Math.abs(z) / CA.n)) ** 2) / 1.732;
export function solidos(t, X, Y, Z, yaw, k, out) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, z) => [X + (x * c + z * s) * k, Z + (-x * s + z * c) * k], L = (wx, wz) => [((wx - X) * c - (wz - Z) * s) / k, ((wx - X) * s + (wz - Z) * c) / k];
  const box = (x, z, hw, hd, y0, y1, o = {}) => { const [a, b] = P(x, z), w = yaw + (o.yaw || 0); out.push({ x: a, z: b, y0: Y + y0 * k, y1: Y + y1 * k, hw: hw * k, hd: hd * k, r: (o.r || 0) * k, t: o.t ?? 1, p: 0, c: Math.cos(w), s: Math.sin(w), R: Math.hypot(hw, hd) * k }); }, cil = (x, z, q, y0, y1, t2 = 1) => box(x, z, q, q, y0, y1, { r: q, t: t2 }), pilha = (x, z, pf) => { for (let i = 0; i < pf.length - 1; i++) cil(x, z, Math.max(pf[i][0], pf[i + 1][0]), pf[i][1], pf[i + 1][1], pf[i + 1][0] >= pf[i][0] ? 1 : Math.max(.03, pf[i + 1][0] / pf[i][0])); };
  const sup = (x, z, hw, hd, f, g) => { const [a, b] = P(x, z); out.push({ x: a, z: b, y0: 0, y1: 0, hw: hw * k, hd: hd * k, r: 0, t: 1, p: 0, c, s, R: Math.hypot(hw, hd) * k, f: (wx, wz) => { const q = L(wx, wz); return Y + f(q[0], q[1]) * k; }, g: (wx, wz) => { const q = L(wx, wz); return Y + g(q[0], q[1]) * k; } }); };
  if (t === MON.CATEDRAL) {
    const A = CA, y = A.y, m = (a, b) => (a + b) / 2, h = (a, b) => (b - a) / 2; box(1, 0, 46.5, 19.5, 0, .2); box(1, 0, 46, 19, .2, y);
    for (const b of [-1, 1]) {
      for (const [a, e] of [[A.t1, A.x1], [A.x0, A.t0]]) { box(m(a, e), b * (A.a + .5), h(a, e), .5, y, 13.6); sup(m(a, e), b * 11.6, h(a, e), 4.2, (x, z) => 16.6 - (Math.abs(z) - 7.5) * .37, () => 12.4); box(m(a, e), b * 7.9, h(a, e), .55, 11.6, A.eave); }
      for (let i = 0; i <= 4; i++) { const x = A.t1 + i * A.vao; if (i < 4) { cil(x + (i ? 0 : .5), b * 7.7, .95, y, 11.8); } if (i) { box(x, b * 17.3, .7, 1.7, y, 20.5); box(x, b * 17.3, .5, 1.2, 20.5, 25.5, { t: .1 }); sup(x, b * 12.4, .4, 4, (u, z) => 25.2 - (Math.abs(z) - 8.4) * .62, (u, z) => 24.0 - (Math.abs(z) - 8.4) * .72 - 2.2 * Math.max(0, (Math.abs(z) - 8.4) / 8) ** 2); } }
      for (let i = 0; i <= 2; i++) { const x = A.t0 - i * 8.25; if (i) { cil(x, b * 7.7, .95, y, 11.8); box(x, b * 17.3, .7, 1.7, y, 20.5); box(x, b * 17.3, .5, 1.2, 20.5, 25.5, { t: .1 }); } else cil(x - .5, b * 7.7, .95, y, 11.8); }
      // transepto
      for (const q of [A.t0 - .5, A.t1 + .5]) { box(q, b * 21.2, .5, 6.8, y, A.eave); box(q, b * 11, .5, 3.5, 13, A.eave); } for (const a of [-1, 1]) box(-6 + a * (A.lado[0] + 8) / 2, b * (A.tz + .5), (8 - A.lado[0]) / 2, .5, y, 38); box(-6, b * (A.tz + .5), A.lado[0], .5, 10.8, 38); sup(-6, b * 18, 8.4, 10, (x) => A.ridge - Math.abs(x + 6) * 1.2, (x) => naveY(x + 6)); for (const a of [-1, 1]) { box(-6 + a * 8.6, b * 28, 1.1, 1.1, y, 34); box(-6 + a * 8.6, b * 28, .9, .9, 34, 41, { t: .06 }); }
      // torres da frente
      box(A.tx, b * A.tz2, A.tw / 2, A.tw / 2, y, A.th); for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(A.tx + a * 4, b * A.tz2 + e * 4, .7, .7, A.th, A.th + 6, { t: .06 }); box(A.tx, b * A.tz2, 3.7, 3.7, A.th, A.th + 21, { t: .04, r: 3.7 });
    }
    for (const [a, e] of [[A.t1 + 1, A.x1 + 9.4], [A.x0, A.t0 - 1]]) sup(m(a, e), 0, h(a, e), 8.4, (x, z) => A.ridge - Math.abs(z) * 1.2, (x, z) => naveY(z));
    // cruzeiro: aberto até ao cimo da lanterna, com quatro vãos por onde se sai
    const [q0, q1, q2, q3] = A.torre; for (const a of [-1, 1]) for (const b of [-1, 1]) { cil(-6 + a * 7.6, b * 7.6, 1.35, y, 27); box(-6 + a * 6.9, b * 6.9, 2.1, 2.1, q0, q2); box(-6 + a * 8, b * 8, .9, .9, q3, q3 + 8, { t: .06 }); } for (const b of [-1, 1]) { box(-6, b * 8.2, 9, .75, q0, q1); box(-6 + b * 8.2, 0, .75, 9, q0, q1); } box(-6, 0, 9, 9, q2, q3); box(-6, 0, 6.6, 6.6, q3, A.agulha, { t: .02, r: 3 });
    // fachada, abside
    for (const b of [-1, 1]) box(43.4, b * (A.por[0] + 7) / 2, .7, (7 - A.por[0]) / 2, y, 40); box(43.4, 0, .7, A.por[0], 14.6, 40); for (let i = 0; i < 5; i++) { const a = (i - 2) * .6283, q = 8; box(A.x0 - Math.cos(a) * q, -Math.sin(a) * q, .5, 2.75, y, A.eave, { yaw: a }); } sup(A.x0 - 4, 0, 4.6, 8.6, (x, z) => A.ridge - Math.min(10, Math.hypot(x - A.x0, z) * 1.18), () => 26.4);
  } else if (t === MON.BARROCA) {
    box(0, 0, 32, 20, 0, .45); box(1, 0, 30, 18.5, .45, .9); box(-3, 0, 22, 9, .9, 20.5); sup(-3, 0, 22, 9.6, (x, z) => 26.5 - Math.abs(z) * .64, () => 20); for (const b of [-1, 1]) { box(-1, b * 11.6, 17, 2.7, .9, 11.5); box(16.5, b * 14, 3.9, 3.9, .9, 27.5); for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(16.5 + a * 3, b * 14 + e * 3, .8, .8, 27.5, 34.5); box(16.5, b * 14, 4.2, 4.2, 34.5, 35.6); pilha(16.5, b * 14, [[3.2, 35.6], [3.5, 37.5], [2.6, 40], [1.1, 42.4], [.7, 45]]); }
    box(-11, 0, 7.4, 16.4, .9, 20.5); sup(-11, 0, 7.8, 17, (x) => 25.6 - Math.abs(x + 11) * .64, () => 20); cil(-24.5, 0, 8.4, .9, 19); pilha(-24.5, 0, [[8.6, 18.4], [7, 21.2], [3.4, 23.4], [.5, 24]]); cil(20.4, 0, .7, 29, 32.4); for (const b of [-1, 1]) cil(20.6, b * 9.6, .6, 24.4, 27.2); pilha(-11, 0, [[9.2, 20], [9.2, 24.5], [8.3, 24.6], [8.3, 34], [9, 34.1], [8.7, 38], [7.2, 41.5], [4.8, 44.2], [2, 45.8], [1.9, 50.6], [.5, 53.6]]); box(19.6, 0, 1.6, 10.2, .9, 24.6); box(20, 0, 1, 5.4, 24.6, 29);
  } else if (t === MON.TEATRO) {
    box(0, 0, 45, 27, 0, .5); box(0, 0, 43.5, 25.5, .5, 1.1); box(6, 0, 27, 23, 1.1, 19.5); box(6, 0, 27.8, 23.8, 19.5, 20.6); box(-26, 0, 14, 21, 1.1, 30); sup(-26, 0, 14.6, 21.6, (x) => 36.5 - Math.abs(x + 26) * .44, () => 29.5); pilha(8, 0, [[14.6, 20.6], [14.6, 23.6], [14.2, 23.7], [13, 27.4], [9.8, 30.6], [5, 32.8], [2.2, 33.4], [2.1, 37.4], [.4, 40]]);
    for (const b of [-1, 1]) { box(30.6, b * 20.6, 2.5, 2.5, 20.6, 23.2); cil(30.6, b * 20.6, 1.1, 23.2, 28.2); for (const x of [-9.6, .4, 10.4, 20.4]) cil(x, b * 23.3, .6, 20.6, 25); box(6, b * 23.3, 27, .3, 20.6, 22); } box(33.3, 0, .3, 23, 20.6, 22);
    portico(box, sup, 33, 1.3, 1);
  } else if (t === MON.RELOGIO) {
    box(0, 0, 5.6, 5.6, 0, 40); box(0, 0, 6.3, 6.3, 40, 41.2); box(0, 0, 5.3, 5.3, 41.2, 52.4); box(0, 0, 6.2, 6.2, 52.4, 53.4); for (const a of [-1, 1]) for (const b of [-1, 1]) box(a * 4.3, b * 4.3, .95, .95, 53.4, 62.6); box(0, 0, 6, 6, 62.6, 63.8); pilha(0, 0, [[5.4, 63.8], [4.4, 67.4], [2.5, 70.2], [2.2, 74.6], [1.6, 75.2], [.25, 88]]); cil(0, 0, 1.25, 57.2, 59.6); for (const a of [-1, 1]) for (const b of [-1, 1]) box(a * 5.2, b * 5.2, .7, .7, 63.8, 68.4, { t: .1 });
  } else if (t === MON.CUPULA) pilha(0, 0, [[3.25, 0], [3.25, .5], [3.05, .6], [2.9, 1.9], [2.2, 3.2], [1.1, 4.1], [.7, 4.3], [.7, 5.6], [.1, 7.4]]);
  else if (t === MON.FONTE) { cil(0, 0, 5.2, 0, .75); cil(0, 0, .8, .7, 2.3); cil(0, 0, 2.1, 2.2, 2.6); cil(0, 0, .5, 2.6, 5.2, .7); }
  else if (t === MON.PORTICO) portico(box, sup, 0, 0, .72);
  else if (t === MON.IGREJA) { box(0, 0, 21, 8.4, 0, .4); box(-3, 0, 16, 6.6, .4, 11.5); sup(-3, 0, 16.4, 7.2, (x, z) => 18.2 - Math.abs(z) * .93, () => 11); cil(-19, 0, 5.4, .4, 10.4); box(15.5, 0, 3.6, 3.6, .4, 22); for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(15.5 + a * 2.9, e * 2.9, .7, .7, 22, 28); box(15.5, 0, 3.9, 3.9, 28, 28.8); box(15.5, 0, 3.5, 3.5, 28.8, 44, { t: .03 }); }
}
/** colunata com frontão: x é a parede de trás, avança 7,5 m */
function portico(box, sup, x, y, k) { const n = 8, w = 26 * k; for (let i = 0; i < n; i++) box(x + 6.4 * k, (i / (n - 1) - .5) * w, .8 * k, .8 * k, y, y + 14 * k, { r: .8 * k }); for (const b of [-1, 1]) box(x + 2 * k, b * w / 2, .8 * k, .8 * k, y, y + 14 * k, { r: .8 * k }); sup(x + 3.6 * k, 0, 4.2 * k, w / 2 + 1.4 * k, (a, z) => y + (17 + 6 * (1 - Math.abs(z) / (w / 2 + 1.4 * k))) * k, () => y + 14 * k); for (let i = 0; i < 4; i++) box(x + (4 + i * .45) * k, 0, (5.4 - i * .1) * k, w / 2 + (2 - i * .3) * k, y - .9 * k + i * .22 * k - .2, y - .9 * k + (i + 1) * .22 * k); }
