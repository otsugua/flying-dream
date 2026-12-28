// Becos entre prédios: onde abrem e o que lá está. Só dados, sempre iguais em cada quarteirão; a geometria está em becogeo.js e o desenho em rua.js
import { hash2, rng, clamp } from './util.js';
const P2 = Math.PI / 2, FL = { 0: 3.9, 1: 3.6, 2: 3.7, 3: 3.8, 4: 3.5, 5: 4.1, 14: 5, 16: 4.1 };
export const TIPO = { SERVICO: 0, LUZES: 1, MORADA: 2 };
/** alarga a linha que corta o quarteirão ao meio e, às vezes, uma das que dão para a avenida. cortes: [nível, eixo, posição, de, até]; eixo 'x' é uma linha ao longo de z */
export function abreBecos(lots, cortes, ix, iz, modo) {
  const h = (k) => hash2(ix, iz, 811 + k); if (h(0) > (modo ? .68 : .64)) return [];
  const c0 = cortes.find((c) => c[0] === 0 && c[1] === 'x'); if (!c0) return []; const B = [], tipo = Math.min(2, h(3) * 3 | 0), s = h(4);
  const abre = (e, c, w, a, b) => { const p = e === 'x' ? 0 : 1, q = w / 2, t = lots.filter((l) => l[1 - p] > a - .01 && l[1 - p] + l[3 - p] < b + .01 && (Math.abs(l[p] - c) < .01 || Math.abs(l[p] + l[2 + p] - c) < .01)); if (!t.length || t.some((l) => l[2 + p] - q < 9.5)) return false; for (const l of t) { if (Math.abs(l[p] - c) < .01) l[p] += q; l[2 + p] -= q; } B.push({ e, c, w, a, b, t: tipo, s, n: B.length }); return true; };
  if (!abre('x', c0[2], 3.9 + 1.3 * h(1), c0[3], c0[4])) return [];
  if (h(2) < .55) { const L = cortes.filter((c) => c[0] === 1 && c[1] === 'z'), q = L[h(5) * L.length | 0]; if (q) { const m = B[0], esq = q[3] < m.c - 1; if (abre('z', q[2], 3.3 + .9 * h(6), q[3], q[4])) { const b = B[1]; if (esq) b.b = m.c - m.w / 2; else b.a = m.c + m.w / 2; } } }
  return B;
}
/** as paredes de cada lado de um beco, tiradas dos prédios que lá ficaram */
export function paredes(b, P) {
  const F = []; for (const s of [-1, 1]) { const L = []; for (let i = 0; i < P.length; i += 12) { if (P[i + 1] > .1 || P[i + 3] || P[i + 7] > .05 || P[i + 8] !== 1 || P[i + 5] < 5 || FL[P[i + 9]] === undefined) continue; const x = b.e === 'x', c = x ? P[i] : P[i + 2], hc = (x ? P[i + 4] : P[i + 6]) / 2, t = x ? P[i + 2] : P[i], ht = (x ? P[i + 6] : P[i + 4]) / 2, f = c - s * hc, D = s * (f - b.c); if (D < b.w / 2 - .1 || D > b.w / 2 + 2.2) continue; const a0 = Math.max(t - ht, b.a), a1 = Math.min(t + ht, b.b); if (a1 - a0 > 3) L.push({ s, f, a0, a1, D, h: P[i + 5], st: P[i + 9], seed: P[i + 10], fl: FL[P[i + 9]] }); }
    L.sort((p, q) => p.D - q.D); const ok = []; for (const p of L) if (!ok.some((q) => Math.min(p.a1, q.a1) - Math.max(p.a0, q.a0) > 1)) ok.push(p); F.push(...ok); } return F;
}
/** passagem coberta por cima do beco, entre dois prédios que lá cheguem: [x, y, z, w, h, d] */
export function passadico(b, P, ix, iz) {
  if (hash2(ix, iz, 829 + b.n) > .42) return null; const F = paredes(b, P), y = 9.5 + 9 * hash2(ix, iz, 831), t = b.a + (b.b - b.a) * (.32 + .36 * hash2(ix, iz, 833)), tem = (s) => F.find((f) => f.s === s && f.h > y + 5 && f.a0 < t - 2 && f.a1 > t + 2), u = tem(-1), v = tem(1); if (!u || !v) return null;
  const w = u.D + v.D + 1, m = b.c + (v.D - u.D) / 2; return b.e === 'x' ? [m, y, t, w, 3.1, 2.7] : [t, y, m, 2.7, 3.1, w];
}
/** enche os becos de um quarteirão. o: listas da mobília; k: { IT, dec, sol, el } */
export function mobilaBecos(o, bl, { IT, dec, sol, el }) {
  o.bec = []; o.pos = []; const ix = bl.ix, iz = bl.iz; for (const b of bl.becos || []) {
    const Q = rng((hash2(ix, iz, 877 + b.n) * 4294967296) >>> 0), F = paredes(b, bl.parts), X = b.e === 'x', L = b.b - b.a, r = (p, q) => p + (q - p) * Q(), ponto = (u, t) => X ? [b.c + u, t] : [t, b.c + u]; if (F.length < 2) continue; const luzes = b.t === 1, morada = b.t === 2, atr = X ? 0 : P2;
    { const [x, z] = ponto(0, (b.a + b.b) / 2); o.bec.push({ x, z, hx: b.w / 2 + 1.3, hz: L / 2, X, t: b.t, s: Q(), w: b.w }); }
    const it = (t, x, z, yaw, e = {}) => { const q = { t, x, z, yaw, s: Q(), ...e }; o.it.push(q); return q; }, cheio = [];
    for (const f of F) {
      const nx = X ? -f.s : 0, nz = X ? 0 : -f.s, yaw = Math.atan2(nx, nz), em = (t, d = 0) => X ? [f.f - f.s * d, t] : [t, f.f - f.s * d], len = f.a1 - f.a0, oc = [], livre = (t, m) => t - m > f.a0 + .2 && t + m < f.a1 - .2 && !oc.some(([p, q]) => t + m > p && t - m < q);
      // porta de serviço, com degrau, candeeiro e a poça de luz na parede
      if (len > 5) { const t = f.a0 + len * r(.22, .78), [x, z] = em(t), cor = el ? (Q() * 6 | 0) : luzes && Q() < .4 ? 0 : 2; oc.push([t - 1.0, t + 1.0]); it(IT.PORTAF, x, z, yaw, { e: cor }); const [a, c] = em(t, .32), [g, h] = em(t, .02); o.bec.push({ lz: 1, x: a, z: c, y: 2.62, nx, nz, cor, s: Q() * .8 }); dec(g, 1.75, h, yaw, 4.2, 3.9, 42 + cor, 120);
        if ((luzes || el) && Q() < .62) { const [p, q] = em(t, .30); o.neo.push({ x: p, y: 3.35, z: q, yaw, w: 1.7, h: .46, c: [1, 4, 6, 9, 17, 20][Q() * 6 | 0], rot: 0, cor: Q() * 6 | 0, s: Q() * .97, nx, nz }); }
        if (Q() < .55) { const l = Q() < .5 ? -1 : 1, [p, q] = em(t + l * 1.25, .42); if (livre(t + l * 1.3, .28)) { o.pos.push({ a: Q(), lim: luzes ? .95 : .6, id: 'b' + o.k + b.n + o.pos.length, x: p, z: q, yaw: yaw + l * r(-.2, .7), est: 'posto', h: Q(), tel: Q() < .5, b: 1 }); if (Q() < .6) { const [c2, d2] = em(t + l * (1.25 + .85), .55); if (livre(t + l * 2.1, .3)) o.pos.push({ a: Q(), lim: .8, id: 'b' + o.k + b.n + o.pos.length, x: c2, z: d2, yaw: Math.atan2(p - c2, q - d2), est: 'posto', h: Q(), tel: false, fala: 1, b: 1 }); } } } }
      // escada de incêndio: um patamar por andar, com lanço até ao de baixo
      if (f.h > 11.5 && len > 8 && Q() < (morada ? .85 : .6)) { const t = f.a0 + len * r(.25, .75), n = clamp(Math.floor((f.h - 1.5) / f.fl) - 1, 1, 6), s = Q(); if (t - 1.9 > f.a0 && t + 1.9 < f.a1) for (let i = 0; i < n; i++) { const y = (i + 1) * f.fl, [x, z] = em(t); it(i ? IT.ESCADA : IT.ESCADA0, x, z, yaw, { y, s, e: f.fl, f: 1 }); const [a, c] = em(t, .30), [g, h] = em(t - (X ? f.s : -f.s) * .0, .55); void g; void h; sol(a, c, yaw, y - .07, y, 1.7, .27, 0); } }
      // canos, condutas e aparelhos de ar condicionado
      for (const t of [f.a0 + .3, f.a1 - .3]) if (Q() < .62) { const [x, z] = em(t, .10); it(IT.CANO, x, z, yaw, { e: f.h - 1.2, f: 2, g: 1 }); } if (len > 7 && f.h > 9 && Q() < (luzes ? .7 : .34)) { const t = f.a0 + len * r(.1, .9); if (livre(t, .5)) { const [x, z] = em(t); it(IT.CONDUTA, x, z, yaw, { e: f.h - 2.1, f: 2, g: 3 }); oc.push([t - .5, t + .5]); } }
      if (f.st !== 0 && f.st !== 5) for (let t = f.a0 + 1.2; t < f.a1 - 1; t += 2.9) for (let i = 1; i < 6 && i * f.fl < f.h - 3; i++) { if (Q() > .10) continue; const y = i * f.fl + .5, [x, z] = em(t, .02); it(IT.AC, x, z, yaw, { y }); dec(x, y - 1.05, z, yaw, .75, 2.1, 41, 90); }
      // paredes: pintadas até onde o braço chega, cartazes, e escorridos de cima a baixo
      for (let t = f.a0 + r(.5, 3); t < f.a1 - 1.6;) { const u = Q(), w = r(2.6, 4.6), [x, z] = em(Math.min(t + w / 2, f.a1 - w / 2 - .1), .02); if (u < .62 && t + w < f.a1 && livre(t + w / 2, w * .42)) { dec(x, r(1.25, 1.75), z, yaw, w, w / 2, Q() * 8 | 0, 130); if (Q() < .6) { const [p, q] = em(t + r(.4, w - .4), .03); dec(p, r(.9, 2.2), q, yaw, 1.5, .75, 8 + (Q() * 8 | 0), 70); } t += w + r(-.4, 2.6); } else if (u < .82) { const [p, q] = em(t + .8, .02); if (livre(t + .8, .8)) dec(p, r(1, 1.9), q, yaw, 1.7, .85, 8 + (Q() * 8 | 0), 85); t += r(1.9, 3.4); } else { const T = 16 + (Q() * 8 | 0); if (livre(t + 1, 1)) for (let i = 0; i < 3; i++) { const [p, q] = em(t + .4 + i * .64, .02 + .004 * i); if (t + 2 < f.a1) dec(p, 1.6 + r(-.05, .05), q, yaw, .58, .87, Q() < .7 ? T : 16 + (Q() * 8 | 0), 65); } t += r(2.4, 5); } }
      for (let t = f.a0 + r(1, 4); t < f.a1 - 1; t += r(3.5, 9)) { const H = Math.min(f.h - 1, r(4, 9)), [x, z] = em(t, .02); dec(x, r(.2, 1) + H / 2, z, yaw, r(.8, 2), H, 41, 100); }
      // o que se encosta à parede
      for (let t = f.a0 + r(.6, 1.6); t < f.a1 - .8;) { const u = Q(), T = u < (b.n ? .10 : .17) ? IT.CONTENTOR : u < .36 ? IT.SACOS : u < .50 ? IT.CAIXAS : u < .60 ? IT.PALETE : u < .92 ? IT.ERVAS : IT.CAIXOTE, m = T === IT.CONTENTOR ? 1.05 : T === IT.CAIXAS || T === IT.SACOS ? .62 : .5; if (livre(t + m, m) && !(T === IT.CONTENTOR && cheio.some((q) => Math.abs(q - t - m) < 3.4))) { const [x, z] = em(t + m, T === IT.CONTENTOR ? .66 : T === IT.ERVAS ? .10 : T === IT.PALETE ? .16 : .44); it(T, x, z, yaw + (T === IT.SACOS || T === IT.CAIXAS ? r(-.6, .6) : 0)); oc.push([t, t + 2 * m]); if (T === IT.CONTENTOR) { cheio.push(t + m); sol(x, z, yaw, 0, 1.28, .92, .56); if (Q() < .5) { const [p, q] = em(t + m + r(-.5, .5), .6); it(IT.GATO, p, q, yaw + r(-.8, .8), { y: 1.24 }); } else if (Q() < .6 && livre(t + 2 * m + .5, .5)) { const [p, q] = em(t + 2 * m + .5, .5); it(IT.SACOS, p, q, r(0, 6)); oc.push([t + 2 * m, t + 2 * m + 1]); } } else if (T === IT.CAIXAS) sol(x, z, yaw, 0, .5, .42, .3); else if (T === IT.CAIXOTE) sol(x, z, yaw, 0, .98, .27, .27, .25); } t += 2 * m + r(.1, T === IT.ERVAS ? 1.2 : 3.2); }
    }
    // por cima: cabos de parede a parede, roupa a secar ou fiadas de lâmpadas
    const alt = (t) => { const u = F.find((f) => f.s < 0 && f.a0 < t && f.a1 > t), v = F.find((f) => f.s > 0 && f.a0 < t && f.a1 > t); return u && v ? { u, v, h: Math.min(u.h, v.h) } : null; };
    for (let i = 0, n = 3 + L / 14 + (el ? 5 : 0); i < n; i++) { const t0 = b.a + r(1, L - 1), t1 = clamp(t0 + r(-5, 5), b.a + .5, b.b - .5), A = alt(t0), B = alt(t1); if (!A || !B) continue; const h = Math.min(A.h, B.h) - 1, y = Math.min(h, r(4.6, 13)), [x0, z0] = ponto(-A.u.D, t0), [x1, z1] = ponto(B.v.D, t1); if (y > 4) for (let j = 0; j < 1 + (Q() * 3 | 0); j++) o.cab.push([x0, y - j * .16, z0, .25 + Q() * .5, x1, Math.min(h, y + r(-1, 1)) - j * .16, z1, .011 + .008 * Q()]); }
    if (morada || (!luzes && !el && Q() < .3)) for (let i = 0, n = 2 + (Q() * L / 13 | 0); i < n; i++) { const t = b.a + r(3, L - 3), A = alt(t); if (!A) continue; const k = 1 + (Q() * Math.max(1, Math.min(4, A.h / 3.7 - 2)) | 0), y = k * 3.7 + 1.0; if (y > A.h - 1) continue; const [x, z] = ponto((A.v.D - A.u.D) / 2, t); it(IT.ESTENDAL, x, z, atr + (Q() < .5 ? Math.PI : 0), { y, e: A.u.D + A.v.D, f: 3 }); }
    if (luzes) for (let t = b.a + 5; t < b.b - 4; t += 8) { const A = alt(t); if (!A || !alt(t - 3.6) || !alt(t + 3.6)) continue; const [x, z] = ponto((A.v.D - A.u.D) / 2, t); it(IT.FIADA, x, z, atr, { y: 4.35, e: A.u.D + A.v.D, f: 3 }); o.bec.push({ lz: 2, x, z, y: 4.1, nx: 0, nz: 1, cor: el ? 3 : 2, s: .3 }); }
    if (!luzes && !b.n && Q() < .5) { const t = b.a + L * r(.35, .65), A = alt(t); if (A && !cheio.some((q) => Math.abs(q - t) < 1.6)) { const w = A.u.D + A.v.D, u = (A.v.D - A.u.D) / 2, [x, z] = ponto(u, t); it(IT.VEDACAO, x, z, atr, { e: w, f: 3 }); for (const s of [-1, 1]) { const l = w / 2 - .72, [p, q] = ponto(u + s * (.72 + l / 2), t); sol(p, q, atr, 0, 2.4, l / 2, .04, 0); } } }
    { const [x, z] = ponto(r(-.6, .6), b.a + L * r(.2, .8)); o.vap.push([x, z, Q() * .9]); }
  }
}
