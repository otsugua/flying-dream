// O rio, as pontes e as linhas do metro: só números, os mesmos para o desenho, as colisões e os shaders (ver rioR em glsl.js)
import { clamp, lerp, hash2, rng } from './util.js';
const PX = 128, PZ = 96, C = 3072, TAU = Math.PI * 2, m = (a, n) => ((a % n) + n) % n;
// ---- rio: ocupa três filas de quarteirões em cada 32 (repete-se a cada 3072 m, como a origem flutuante)
export const RIO = { z: 624, meia: 134, agua: -6, muro: .95 };
export const filaRio = (iz) => { const k = m(iz, 32); return k > 4 && k < 8; };
export const zRio = (z) => m(z - RIO.z + C / 2, C) - C / 2; // distância, com sinal, ao meio da faixa do rio
export const eixoRio = (x) => { const a = x * TAU / C; return 30 * Math.sin(2 * a) + 14 * Math.sin(5 * a); };
export const meiaRio = (x) => 62 + 6 * Math.sin(3 * x * TAU / C + 1);
/** distância à margem: positiva em terra, negativa na água. g recebe a direção para terra */
export function margem(x, z, g) {
  const a = x * TAU / C, s = zRio(z) - 30 * Math.sin(2 * a) - 14 * Math.sin(5 * a), l = s < 0 ? -1 : 1, k = TAU / C, d = -l * (60 * Math.cos(2 * a) + 70 * Math.cos(5 * a)) * k - 18 * Math.cos(3 * a + 1) * k, n = 1 / Math.hypot(1, d);
  if (g) { g.x = d * n; g.z = l * n; } return (Math.abs(s) - 62 - 6 * Math.sin(3 * a + 1)) * n;
}
/** altura do terreno: cais a 0, muro da margem e água */
export const terreno = (x, z, folga = 0) => { if (Math.abs(zRio(z)) > 125) return 0; const r = margem(x, z); return r < -folga ? RIO.agua : r < .42 + folga ? RIO.muro : 0; };

// ---- pontes de estrada: uma avenida em cada quatro ou cinco
const TIPOS = { 0: 'suspensa', 4: 'pedra', 7: 'trelica', 12: 'leque', 15: 'pedra', 20: 'arco' }, SUBIDA = { suspensa: 11, pedra: 6.4, trelica: 7.5, leque: 11.5, arco: 8.8 };
export const temPonte = (ix) => (ix < 24 ? TIPOS[m(ix, 24)] : undefined); // a partir daí é o lago
export const AVPONTE = Object.keys(TIPOS).reduce((s, k) => s | (1 << k), 0);
export const LP = 134, BP = 13; // meio comprimento e meia largura do tabuleiro
export const tabuleiro = (s, H) => { if (Math.abs(s) >= LP) return 0; const c = Math.cos(Math.PI * s / (2 * LP)); return H * c * c; };
/** medidas de uma ponte; s é a distância ao meio da faixa do rio */
export function ponte(ix) {
  const t = temPonte(ix); if (!t) return null; const X = ix * PX, H = SUBIDA[t], c = eixoRio(X), w = meiaRio(X), h = (s) => tabuleiro(s, H), P = { t, H, c, w, h, X };
  if (t === 'suspensa') { const T = 58; P.torre = 56; P.topo = T; P.cabo = (s) => { const a = Math.abs(s); if (a <= 56) return 14.4 + (T - 14.4) * (a / 56) ** 2; const u = clamp((a - 56) / 75); return lerp(T, 1.4, u) - 11 * u * (1 - u); }; }
  if (t === 'leque') { P.torre = 58; P.topo = 96; }
  if (t === 'arco') { P.arco = 80; P.pico = 43; P.nerv = (s) => -5 + (43 + 5) * (1 - (s / 80) ** 2); }
  if (t === 'trelica') { P.pil = [c - w * .42, c + w * .42]; P.v = 94; P.alt = 8.6; }
  if (t === 'pedra') { const n = 4, V = 2 * w / n + 1; P.pil = [-1, 0, 1].map((i) => c + i * V); P.vaos = [-1.5, -.5, .5, 1.5].map((i) => c + i * V); P.vao = V; P.baixo = (s) => { for (const q of P.vaos) { const u = (s - q) / (V / 2 - 1.9); if (Math.abs(u) < 1) return RIO.agua - .5 + (h(q) - 1.3 - RIO.agua + .5) * Math.sqrt(1 - u * u); } return RIO.agua - 1; }; P.fim = V * 2; }
  return P;
}
/** sólidos da ponte que caem na fila de quarteirões iz */
export function solPonte(ix, iz, out) {
  const P = ponte(ix); if (!P || !filaRio(iz)) return; const X = ix * PX, Z0 = Math.round((iz * PZ + PZ / 2 - RIO.z) / C) * C + RIO.z, a = iz * PZ - Z0 - .5, b = a + PZ + 1, H = P.H;
  const cx = (x, s, y0, y1, hw, hd, o) => { if (s + hd < a || s - hd > b) return; out.push({ x: X + x, z: Z0 + s, y0, y1, hw, hd, r: 0, t: 1, p: 0, c: 1, s: 0, R: Math.hypot(hw, hd), ...o }); };
  const fx = (x, s0, s1, hw, f, g, p = 0) => { const q0 = Math.max(s0, a), q1 = Math.min(s1, b); if (q1 <= q0) return; let hi = -99, lo = 99; for (let i = 0; i <= 12; i++) { const s = lerp(q0, q1, i / 12); hi = Math.max(hi, f(s)); lo = Math.min(lo, g(s)); } cx(x, (q0 + q1) / 2, lo, hi, hw, (q1 - q0) / 2, { p, f: (_, z) => f(clamp(z - Z0, q0, q1)), g: (_, z) => g(clamp(z - Z0, q0, q1)) }); };
  const h = (s) => P.h(s) + .07, cheio = (e) => (s) => Math.abs(s) > P.saia ? -.3 : h(s) - e; P.saia = saia(P);
  if (P.t === 'pedra') { fx(0, -LP, LP, BP, h, (s) => (Math.abs(s - P.c) > P.fim ? -.3 : P.baixo(s)), 1); for (const s of P.pil) cx(0, s, -7, P.h(s) - .8, BP + 1.6, 1.9); } else fx(0, -LP, LP, BP, h, cheio(1.6), 1.05);
  if (P.t === 'suspensa') for (const l of [-1, 1]) { fx(l * 13.7, -131, 131, .34, (s) => P.cabo(s) + .26, (s) => P.cabo(s) - .3); for (const s of [-56, 56]) { cx(l * 14.9, s, -7, 58.6, 1.45, 2.3); if (l > 0) { cx(0, s, -7, -3, 19, 5); cx(0, s, 32, 35, 14, 1.3); cx(0, s, 52, 56, 14, 1.5); cx(0, s, 2.2, P.h(56) - 1.5, 14, 1.5); } } }
  if (P.t === 'leque') { cx(0, 58, -7, 96, 1.5, 3.6, { t: .55 }); cx(0, 58, -7, -3, 8, 8); }
  if (P.t === 'arco') for (const l of [-1, 1]) { fx(l * 14, -78, 78, .85, (s) => P.nerv(s) + .85, (s) => P.nerv(s) - .85); for (const s of [-78, 78]) cx(l * 14, s, -7, 1, 2, 5); }
  if (P.t === 'trelica') { for (const l of [-1, 1]) { fx(l * 13.1, -P.v, P.v, .36, (s) => P.h(s) + P.alt + .3, (s) => P.h(s) + P.alt - .35); fx(l * 13.1, -P.v, P.v, .3, (s) => P.h(s) + .5, (s) => P.h(s) - 1.7); } for (const s of P.pil) cx(0, s, -7, P.h(s) - 1.7, 13.5, 2); }
}
/** a partir daqui a rampa deixa de ser oca */
export const saia = (P) => { let s = 60; while (s < LP && P.h(s) > 3.4) s += .5; return s; };

// ---- metro. Cidade normal: viaduto que muda de avenida ao atravessar o rio. Elétrica: carril suspenso a ondular pela avenida
export const VIA = [{ y: 9.6, lado: 2.1, meia: 4.6, D: 768, v: 21, a: 1.05, p: 10, z0: 336, n: 1, car: 4, L: 16.4, passo: 17.1, hw: 1.42, alt: 3.72, ini: 1, mod: 32 }, { y: 23, lado: 3.3, meia: 4.2, D: 768, v: 47, a: 6, p: 6, z0: 336, n: 1, car: 4, L: 17.4, passo: 17.9, hw: 1.5, alt: 3.3, ini: 0, mod: 48 }];
/** ponto e declive da linha n: [x, y, dx/dz, dy/dz] */
export function via(modo, n, z, o = []) {
  const x0 = PX * (VIA[modo].ini + 8 * n); if (modo) { const a = z * TAU / C; o[0] = x0; o[1] = 23 + 6 * Math.sin(4 * a) + 2 * Math.sin(9 * a + 1); o[2] = 0; o[3] = (24 * Math.cos(4 * a) + 18 * Math.cos(9 * a + 1)) * TAU / C; return o; }
  const u = (z - 490) / C, k = Math.floor(u), t = Math.min(1, (u - k) * C / 268), e = t * t * (3 - 2 * t), par = m(k, 2) === 0, d = 6 * t * (1 - t) * PX / 268; o[0] = x0 + PX * (par ? e : 1 - e); o[1] = 9.6; o[2] = par ? d : -d; o[3] = 0; return o;
}
/** passa o metro por cima desta avenida, neste quarteirão? */
export const temMetro = (modo, ix, iz) => { if (ix > 22) return false; if (modo) return m(ix, 8) === 0; if (filaRio(iz)) return false; const k = Math.floor((iz * PZ + 48 - 490) / C); return m(ix - (m(k, 2) === 0 ? 2 : 1), 8) === 0; };
export const temEstacao = (modo, iz) => m(iz, 8) === 3 && (modo === 1 || !filaRio(iz));
const linhas = (modo, x0, x1) => { const L = [], a = VIA[modo].ini; for (let n = Math.floor((x0 / PX - a - 1) / 8); n <= Math.min(2, Math.ceil((x1 / PX - a) / 8)); n++) L.push(n); return L; };
/** sólidos fixos da linha num quarteirão */
export function solMetro(modo, ix, iz, out) {
  const V = VIA[modo], M = V.mod, o = [], x0 = ix * PX - 20, x1 = x0 + PX, z0 = iz * PZ, rio = !modo && filaRio(iz), passo = rio ? 16 : modo ? 24 : PZ;
  for (const n of linhas(modo, x0, x1)) {
    via(modo, n, z0 + 48, o); if (!rio && (o[0] < x0 || o[0] >= x1)) continue;
    for (let z = z0; z < z0 + PZ; z += passo) { via(modo, n, z + passo / 2, o); if (o[0] < x0 || o[0] >= x1) continue; const yw = Math.atan2(o[2], 1), c = Math.cos(yw), s = Math.sin(yw), hd = passo / 2 / c + (rio ? .4 : 0), cz = z + passo / 2, X = o[0], y = o[1], dy = o[3], b = { r: 0, t: 1, p: 0, c, s };
      if (!modo) out.push({ ...b, x: X, z: cz, y0: 7.9, y1: 9.42, hw: 4.6, hd, p: .85, R: Math.hypot(4.6, hd) }); else for (const l of [-1, 1]) out.push({ ...b, x: X + l * V.lado, z: cz, y0: y - 2, y1: y + 2, hw: .62, hd, R: Math.hypot(.62, hd), f: (_, zz) => y + dy * (zz - cz), g: (_, zz) => y - 1 + dy * (zz - cz) }); }
    // pilares, a meio de cada módulo
    for (let q = Math.floor(z0 / M); q * M + M / 2 < z0 + PZ; q++) { const z = q * M + M / 2; if (z < z0) continue; via(modo, n, z, o); if (o[0] < x0 || o[0] >= x1) continue; const yw = Math.atan2(o[2], 1), c = Math.cos(yw), s = Math.sin(yw), agua = rio && margem(o[0], z) < 2; out.push({ x: o[0], z, y0: agua ? -7 : 0, y1: o[1] - (modo ? 5.4 : 1.6), hw: modo ? .8 : 1.15, hd: modo ? 1.2 : .9, r: modo ? 0 : .5, t: 1, p: 0, c, s, R: 1.5 }); if (agua) out.push({ x: o[0], z, y0: -7, y1: -4.4, hw: 2.6, hd: 2, r: 1, t: 1, p: 0, c, s, R: 3.3 }); }
    if (temEstacao(modo, iz)) { const X = via(modo, n, z0 + 48, o)[0], y = o[1], Z = z0 + 48, cx = (x, z, y0, y1, hw, hd, e) => out.push({ x: X + x, z: Z + z, y0, y1, hw, hd, r: 0, t: 1, p: 0, c: 1, s: 0, R: Math.hypot(hw, hd), ...e }), P = VIA[modo], b = P.lado + P.hw + .12;
      if (!modo) for (const l of [-1, 1]) { cx(l * (b + 8.3) / 2, 0, 10.15, 10.65, (8.3 - b) / 2, 36); cx(l * 6.35, 0, 14.5, 14.75, 2.25, 34); cx(l * 8.26, -10, 10.65, 11.75, .06, 26); cx(l * 8.26, 27.5, 10.65, 11.75, .06, 8.5); cx(l * 9.35, 17.6, 10.15, 10.65, 1.05, 1.6); const f = (_, z) => clamp((z - Z + 2) / 18) * 10.65; cx(l * 9.35, 7, 0, 10.65, 1.05, 9, { f, g: (a, z) => f(a, z) - .5 }); }
      else for (const l of [-1, 1]) { const f = (dy) => (_, z) => via(1, n, z)[1] + dy; cx(l * (b + 8.6) / 2, 0, y - 6, y + 6, (8.6 - b) / 2, 36, { f: f(1.05), g: f(.65) }); cx(l * 9.3, 0, 0, y + 6.4, .95, .95, { r: .95 }); } }
  }
}
/** andamento de um comboio entre duas estações: u em segundos desde que chegou; devolve [metros, portas abertas] */
export const ciclo = (modo) => { const V = VIA[modo], ta = V.v / V.a, da = V.v * ta / 2, tc = (V.D - 2 * da) / V.v; return { T: V.p + 2 * ta + tc, ta, da, tc }; };
const CI = [ciclo(0), ciclo(1)];
function anda(modo, u) { const V = VIA[modo], c = CI[modo]; let t = u - V.p; if (t <= 0) return 0; if (t < c.ta) return V.a * t * t / 2; t -= c.ta; if (t < c.tc) return c.da + V.v * t; t = c.ta - (t - c.tc); return V.D - V.a * Math.max(t, 0) ** 2 / 2; }
export const portas = (modo, u) => { const p = VIA[modo].p; return clamp((u - .7) / .9) * clamp((p - 1.1 - u) / .9); };
/** todos os comboios a menos de R de (x, z), no instante t: [id, linha, sentido, z do meio, u] */
export function comboios(modo, x, z, t, R, L = []) {
  const V = VIA[modo], T = CI[modo].T; L.length = 0; for (const n of linhas(modo, x - R, x + R)) for (const d of [1, -1]) for (let j = 0; j < V.n; j++) { const tau = t / T + j / V.n + (d < 0 ? .41 : 0) + hash2(n, 5, 3), q = Math.floor(tau), u = (tau - q) * T, s = V.D * q + anda(modo, u), b = V.z0 + d * s; for (let i = Math.ceil((z - R - b) / V.D); b + i * V.D <= z + R; i++) L.push({ id: `${n},${d},${j},${i}`, n, d, z: b + i * V.D, u }); }
  return L;
}

// ---- margens: candeeiros, árvores e bancos do passeio ribeirinho. Devolve só o que cai no quarteirão pedido
export function margens(ix, iz) {
  const Z0 = Math.round((iz * PZ + PZ / 2 - RIO.z) / C) * C + RIO.z, k = Math.round((Z0 - RIO.z) / C), R = rng((hash2(ix, k, 611) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(), o = { can: [], arv: [], ban: [], esp: [], qui: [], flo: [] }, tmp = [];
  const livre = (x, z, d) => { for (const i of [ix, ix + 1]) if (temPonte(i) && Math.abs(x - i * PX) < BP + d) return false; for (const n of linhas(0, ix * PX, ix * PX + PX)) if (Math.abs(via(0, n, z, tmp)[0] - x) < 6 + d) return false; return true; };
  const em = (z) => Math.floor(z / PZ) === iz, pt = (x, l, d) => { const g = {}, z = Z0 + eixoRio(x) + l * (meiaRio(x) + d * 1.03); margem(x, z, g); return [z, Math.atan2(-g.x, -g.z)]; };
  for (const l of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const x = ix * PX + 16 + i * 32, [z, a] = pt(x, l, 6.2); if (em(z) && livre(x, z, 1)) o.can.push([x, z, l]); }
    for (let i = 0; i < 12; i++) { const x = ix * PX + 5 + i * 10.6 + r(-1, 1), s = r(.75, 1.15), d = r(9.4, 11.2), q = R(), [z] = pt(x, l, d); if (q < .84 && em(z) && livre(x, z, 3.4) && Math.abs(z - Z0) < 130) o.arv.push([x, z, s, R() * 6.28]); }
    for (let i = 0; i < 26; i++) { const x = ix * PX + r(2, 126), d = r(17, 78), s = r(.85, 1.6), q = R(), [z] = pt(x, l, d); if (em(z) && livre(x, z, 4) && Math.abs(z - Z0) < 127 && Math.abs(((d - 13.5 + 400) % 400)) > 2.5) o.arv.push([x, z, s, q * 6.28]); }
    for (let i = 0; i < 8; i++) { const x = ix * PX + 8 + i * 16, q = R(), s = R(), [z, a] = pt(x, l, 3.3); if (!em(z) || !livre(x, z, 2)) continue; if (q < .55) o.ban.push([x, z, a, s]); else if (q < .72) o.flo.push([x, z, a, s]); }
    { const x = ix * PX + r(30, 98), q = R(), s = R(), [z, a] = pt(x, l, 7.6); if (q < .34 && em(z) && livre(x, z, 9)) { o.qui.push([x, z, a, s]); for (const e of [-4.6, -7.2, 4.8]) { const [z2] = pt(x + e, l, 6.4); if (em(z2)) o.esp.push([x + e, z2, a, s]); } } }
  }
  return o;
}
