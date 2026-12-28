// Motores, pneus e chapa, feitos na hora. Cada motor tem duas camadas em ciclo (baixa e alta rotação) que se cruzam conforme a rotação
const SR = 32000;
// [cilindros, ressonâncias do escape (Hz, amortecimento, força), quanto cada cilindro difere, ruído, dureza]
const TIPOS = [
  { n: 4, F: [[88, 26, 1], [176, 40, .7], [410, 80, .35], [1150, 260, .10]], P: [1, .84, .95, .80], r: .10, d: 1.5, T: [0, 0, 0, 0] },
  { n: 8, F: [[62, 18, 1.2], [118, 26, .9], [255, 60, .45], [780, 190, .16]], P: [1, .62, .92, .70, .55, 1, .74, .88], r: .13, d: 2.0, T: [0, .13, -.05, .10, -.12, .02, .09, -.08] },
  { n: 12, F: [[150, 55, .8], [330, 90, .8], [690, 170, .55], [1900, 420, .22]], P: [1, .93, .97, .92, 1, .95, .94, .98, .93, 1, .96, .92], r: .05, d: 1.7, T: null },
  null,
  { n: 4, F: [[70, 24, 1.1], [140, 34, .8], [900, 300, .30], [2300, 520, .26]], P: [1, .9, .97, .86], r: .30, d: 1.6, T: [0, .02, -.02, .01] },
];
export const BASE = [1700, 4700]; // rotação a que cada camada foi gravada
export async function motores(c) {
  const S = {}, D = []; let n = 0, s = 11; const R = () => (s = s * 16807 % 2147483647) / 2147483647 * 2 - 1, pausa = () => new Promise((r) => setTimeout(r, 6));
  const junta = (k, d, g, laco) => { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= m || 1; S[k] = laco ? [n / SR, d.length / SR, g, 0, 0, d.length / SR] : [n / SR, d.length / SR, g, 0]; D.push([d, n]); n += d.length + 1200; };
  for (let t = 0; t < 5; t++) for (const [q, rpm] of BASE.entries()) {
    await pausa(); const M = TIPOS[t];
    if (!M) { // elétrico: um assobio de engrenagens sobre um zumbido
      const N = SR, d = new Float32Array(N), H = q ? [[620, .9], [1240, .35], [1866, .22], [2480, .10], [97, .5]] : [[230, 1], [460, .45], [691, .30], [1150, .12], [58, .8]]; let b = 0; for (let i = 0; i < N; i++) { const x = i / SR; let v = 0; for (const [f, a] of H) v += a * Math.sin(6.28318 * f * x + .22 * Math.sin(6.28318 * 7 * x) * (f / 300)); b += (R() - b) * .2; d[i] = v * (.88 + .12 * Math.sin(6.28318 * 3 * x)) + b * .18; } for (let i = 0; i < 1600; i++) { const k = i / 1600; d[i] = d[i] * k + d[N - 1600 + i] * (1 - k); } junta('mot3' + (q ? 'b' : 'a'), d.slice(0, N - 1600), .55, 1); continue;
    }
    const cic = 120 / rpm, nc = q ? 34 : 16, N = Math.round(cic * nc * SR), d = new Float32Array(N), L = SR * .11 | 0, G = M.P.map((p, j) => { const g = new Float32Array(L); for (let i = 0; i < L; i++) { const x = i / SR; let v = 0; for (const [f, a, w] of M.F) v += w * Math.sin(6.28318 * f * (1 + .02 * ((j * 7) % 5 - 2)) * x) * Math.exp(-a * x * 2.2); g[i] = p * v * Math.min(1, i / 14); } return g; });
    for (let a = 0; a < nc; a++) for (let j = 0; j < M.n; j++) { const i0 = Math.round((a + (j + (M.T ? M.T[j] : 0)) / M.n) / nc * N), k = 1 + .10 * R(), g = G[j]; for (let i = 0; i < L; i++) d[(i0 + i + N) % N] += g[i] * k; if (M.r) { const z = SR * .012 | 0; for (let i = 0; i < z; i++) d[(i0 + i + N) % N] += R() * M.r * Math.exp(-i / z * 4); } }
    let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); let lp = 0; const o = new Float32Array(N), kl = q ? .62 : .42; for (let w = 0; w < 2; w++) for (let i = 0; i < N; i++) { lp += (Math.tanh(d[i] / m * M.d * 1.6) - lp) * kl; o[i] = lp; } let me = 0; for (const v of o) me += v / N; for (let i = 0; i < N; i++) o[i] -= me; junta('mot' + t + (q ? 'b' : 'a'), o, [.62, .74, .60, 0, .66][t], 1);
  }
  await pausa(); { // borracha a chiar: três tons roucos que tremem
    const N = SR * 1.5 | 0, X = 3200, d = new Float32Array(N + X), F = [820, 1090, 1475]; const f = [0, 0, 0]; let a = 0, b = 0; for (let i = 0; i < N + X; i++) { a += (R() - a) * .004; const w = R(); b += (w - b) * .35; let v = 0; for (let j = 0; j < 3; j++) { f[j] += 6.28318 * F[j] * (1 + a * 1.1 + .012 * Math.sin(i / SR * 6.28318 * (5 + j))) / SR; v += Math.sin(f[j] + .8 * Math.sin(f[j] * .5)) * [.6, 1, .5][j]; } d[i] = v * (.62 + 1.6 * Math.abs(a) * 3) * .45 + (w - b) * .30; } const o = d.slice(0, N); for (let i = 0; i < X; i++) { const k = i / X; o[i] = d[i] * Math.sqrt(k) + d[N + i] * Math.sqrt(1 - k); } junta('chia', o, .42, 1); }
  const golpe = (k, T, g, f) => { const N = SR * T | 0, d = new Float32Array(N); f(d, N); for (let i = 0; i < 400; i++) d[N - 1 - i] *= i / 400; junta(k, d, g); };
  await pausa(); // porta: trinco, pancada surda e o ar que sai
  for (const [k, e] of [['pcarro1', 1], ['pcarro2', 1.12]]) golpe(k, .5, .75, (d, N) => { let l = 0, h = 0; for (let i = 0; i < N; i++) { const x = i / SR, y = x - .045, w = R(); l += (w - l) * .06; h += (w - h) * .5; d[i] = (w - h) * .35 * Math.exp(-x * 130) + (y > 0 ? Math.sin(6.28318 * (74 * e) * y * (1 + .5 * Math.exp(-y * 40))) * Math.exp(-y * 17) * .95 + l * 2.2 * Math.exp(-y * 24) + (w - h) * .30 * Math.exp(-y * 90) : 0) + (x > .13 ? (w - h) * .12 * Math.exp(-(x - .13) * 60) : 0); } });
  await pausa(); // choque: chapa a dobrar, vidro miúdo e um grave
  for (const [k, e] of [['choque1', 1], ['choque2', 1.17], ['choque3', .88]]) golpe(k, 1.1, .95, (d, N) => { const F = Array.from({ length: 13 }, () => [(170 + 1900 * Math.abs(R()) ** 1.6) * e, 9 + 26 * Math.abs(R()), R() * 3, .02 * Math.abs(R())]); let l = 0; for (let i = 0; i < N; i++) { const x = i / SR, w = R(); l += (w - l) * .12; let v = Math.sin(6.28318 * 58 * x * (1 + .8 * Math.exp(-x * 30))) * Math.exp(-x * 13) * 1.4; for (const [f, a, p, t0] of F) if (x > t0) v += Math.sin(6.28318 * f * x + p + 2 * Math.sin(x * f * 1.7)) * Math.exp(-(x - t0) * a) * .28; v += l * 3.2 * Math.exp(-x * 22) + w * .5 * Math.exp(-x * 45); d[i] = Math.tanh(v * 1.3); } for (let q = 0; q < 16; q++) { const i0 = SR * (.05 + .55 * Math.abs(R())) | 0, f = 2600 + 3200 * Math.abs(R()); for (let i = 0; i < 1500 && i0 + i < N; i++) d[i0 + i] += Math.sin(6.28318 * f * i / SR) * Math.exp(-i / 260) * .10; } });
  await pausa(); for (const [k, e] of [['tomba1', 1], ['tomba2', 1.25]]) golpe(k, .7, .7, (d, N) => { let l = 0; for (const [t0, g] of [[0, 1], [.21, .45], [.35, .22]]) for (let i = 0; i + (t0 * SR | 0) < N; i++) { const x = i / SR, w = R(); l += (w - l) * .2; d[i + (t0 * SR | 0)] += g * (Math.sin(6.28318 * 205 * e * x) * Math.exp(-x * 26) + .5 * Math.sin(6.28318 * 517 * e * x) * Math.exp(-x * 34) + l * 1.6 * Math.exp(-x * 60)); } });
  const B = c.createBuffer(1, n, SR), o = B.getChannelData(0); for (const [d, i] of D) o.set(d, i); return { b: B, d: 0, sons: S };
}
