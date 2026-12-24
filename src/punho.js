// Punhos das mangas. A bainha do casaco original é irregular e, vista de dentro, parecia rasgada: aqui endireita-se
// a ponta da manga e veste-se por cima um remate com espessura, que dobra com o pulso por igual em toda a volta.
import * as T from 'three';
const N = 32, dobra = (t) => .10 + .16 * Math.min(1, Math.max(0, (t + .045) / .07));
export function punhos(rig, { P, UV, SI, SW, pt }) {
  const V = T.Vector3, g = { p: [], uv: [], si: [], sw: [], ix: [] };
  for (const [lado, x] of [['Left', 1], ['Right', -1]]) {
    const iF = rig.ix[lado + 'ForeArm'], iH = rig.ix[lado + 'Hand'], F = new V(...rig.B[iF].h), W = new V(...rig.B[iH].h), a = W.clone().sub(F).normalize(), u = new V(0, 1, 0).addScaledVector(a, -a.y).normalize(), q = new V().crossVectors(a, u), M = [];
    for (let i = 0; i < pt.length; i++) { if (pt[i] > .5 || P[i * 3] * x < .3) continue; const d = new V(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).sub(W), t = d.dot(a); if (t < -.075) continue; const b = d.dot(u), c = d.dot(q); M.push({ i, t, r: Math.hypot(b, c), an: Math.atan2(c, b) }); }
    const dif = (m, n) => Math.atan2(Math.sin(m - n), Math.cos(m - n)); const raio = (t0, t1) => { let R = new Float32Array(N);
    for (let k = 0; k < N; k++) for (const m of M) { const e = dif(m.an, k / N * 2 * Math.PI); if (Math.abs(e) < .36 && m.t > t0 && m.t < t1) R[k] = Math.max(R[k], m.r * Math.cos(e)); }
    for (let n = 0; n < 4; n++) R = R.map((_, k) => (R[(k + N - 1) % N] + 2 * R[k] + R[(k + 1) % N]) / 4); return R; };
    const R0 = raio(-.056, -.012), R1 = raio(-.022, 1), Rt = (t, k) => { const z = Math.min(1, Math.max(0, (t + .030) / .034)), i = Math.floor(k) % N, f = k - Math.floor(k), n = (i + 1) % N; return (R0[i] + (R0[n] - R0[i]) * f) * (1 - z) + (R1[i] + (R1[n] - R1[i]) * f) * z; };
    // tecido: zona da manga onde a textura é contínua, usada em espelho a toda a volta
    let best = null; for (let k = 0; k < 16; k++) { const c = k / 16 * 2 * Math.PI, S = M.filter((m) => Math.abs(dif(m.an, c)) < .8); if (S.length < 8) continue; const A = new T.Matrix3().set(0, 0, 0, 0, 0, 0, 0, 0, 0), e = A.elements, B = [new V(), new V()]; for (const m of S) { const f = [dif(m.an, c), m.t * 20, 1]; for (let r = 0; r < 3; r++) { for (let s = 0; s < 3; s++) e[s * 3 + r] += f[r] * f[s]; B[0].setComponent(r, B[0].getComponent(r) + f[r] * UV[m.i * 2]); B[1].setComponent(r, B[1].getComponent(r) + f[r] * UV[m.i * 2 + 1]); } } A.invert(); const C = B.map((b) => b.applyMatrix3(A)); let er = 0; for (const m of S) { const f = new V(dif(m.an, c), m.t * 20, 1); er = Math.max(er, Math.abs(f.dot(C[0]) - UV[m.i * 2]), Math.abs(f.dot(C[1]) - UV[m.i * 2 + 1])); } if (!best || er < best.er) best = { er, C }; }
    // a manga por baixo dobra como o remate, e a dobra solta recolhe para dentro
    for (const m of M) { const { i, t } = m, k = ((m.an / (2 * Math.PI) * N) % N + N) % N, r = Rt(t, k); let tt = Math.min(t, .018); if (m.r < r * .80 && t > -.01) tt = -.012; if (tt !== t) for (let c = 0; c < 3; c++) P[i * 3 + c] += a.getComponent(c) * (tt - t); if (tt > -.027) { const lim = Rt(tt, k) - .0015; if (m.r > lim) { const f = lim / m.r - 1, b = Math.cos(m.an) * m.r * f, c = Math.sin(m.an) * m.r * f; for (let j = 0; j < 3; j++) P[i * 3 + j] += u.getComponent(j) * b + q.getComponent(j) * c; } } if (tt > -.045) { const h = Math.round(dobra(tt) * 255), z = Math.min(1, (tt + .045) / .02); let s = 0; const at = [0, 1, 2, 3].map((c) => [SI[i * 4 + c], SW[i * 4 + c]]); for (const c of at) if (c[0] !== iF) s += c[1]; const nh = Math.round(s + (h - s) * z); SI.set([iF, iH, 0, 0], i * 4); SW.set([255 - nh, nh, 0, 0], i * 4); } }
    const L = [[-.0300, -.0070], [-.0290, .0020], [-.025, .0042], [-.004, .0045], [.021, .0045], [.0245, .0025], [.0245, -.001], [.016, -.0035]], b0 = g.p.length / 3;
    for (const [t, e] of L) for (let k = 0; k < N; k++) { const an = k / N * 2 * Math.PI, r = Rt(t, k) + e, p = W.clone().addScaledVector(a, t).addScaledVector(u, Math.cos(an) * r).addScaledVector(q, Math.sin(an) * r); g.p.push(p.x, p.y, p.z); const f = new V((Math.abs(((k / N * 4) % 2) - 1) - .5) * 1.5, t * 20, 1); g.uv.push(f.dot(best.C[0]), f.dot(best.C[1])); const h = dobra(t); g.si.push(iF, iH, 0, 0); g.sw.push(1 - h, h, 0, 0); }
    for (let j = 0; j < L.length - 1; j++) for (let k = 0; k < N; k++) { const A = b0 + j * N + k, B = b0 + j * N + (k + 1) % N; g.ix.push(A, B, A + N, B, B + N, A + N); }
  }
  const G = new T.BufferGeometry(); for (const [n, v, s] of [['position', g.p, 3], ['uv', g.uv, 2], ['aSI', g.si, 4], ['aSW', g.sw, 4]]) G.setAttribute(n, new T.Float32BufferAttribute(v, s));
  // faces para fora
  const p = (i) => new V(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); for (let s = 0; s < 2; s++) { const h = g.ix.length / 2, o = s * h + N * 6 * 2, [A, B, C] = [0, 1, 2].map((k) => p(g.ix[o + k])), n = B.clone().sub(A).cross(C.clone().sub(A)), c = new V(); for (let k = 0; k < N; k++) c.add(p(s * (g.p.length / 6) + 2 * N + k)); c.divideScalar(N); if (n.dot(A.clone().sub(c)) < 0) for (let k = s * h; k < (s + 1) * h; k += 3) [g.ix[k], g.ix[k + 1]] = [g.ix[k + 1], g.ix[k]]; }
  G.setIndex(g.ix); G.computeVertexNormals(); return G;
}
