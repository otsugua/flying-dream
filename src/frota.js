// Todos os carros numa só ordem de desenho: a forma de cada modelo está numa textura e é escolhida por instância
import * as T from 'three';
import { CARROS } from './mobilia.js';
import { geoCarro, geoBus } from './ruageo.js'; import { geoNovo } from './carrosgeo.js';
export const NT = CARROS.length; const lerp = (a, b, t) => a + (b - a) * t;
/** junta os modelos; cada vértice tem 3 pontos: posição+material, cor, uv+normal */
function junta(longe) {
  const G = CARROS.map((c) => (c.S ? geoNovo(c, longe) : c.n === 'autocarro' ? geoBus(c, longe) : geoCarro(c, longe))), n = Math.max(...G.map((g) => g.index.count)), W = 1024, por = Math.ceil(n * 3 / W), d = new Float32Array(W * por * NT * 4);
  G.forEach((g, t) => { const I = g.index.array, P = g.position.array, C = g.aC.array, U = g.aU.array; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]], e = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]), f = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1; [a, b, c].forEach((v, k) => { const o = (t * por * W + (i + k) * 3) * 4; d.set([P[v * 3], P[v * 3 + 1], P[v * 3 + 2], C[v * 4 + 3], C[v * 4], C[v * 4 + 1], C[v * 4 + 2], 0, U[v * 2], U[v * 2 + 1], Math.atan2(m[0], m[2]), m[1] / l], o); }); } });
  const t = new T.DataTexture(d, W, por * NT, T.RGBAFormat, T.FloatType); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; const q = new Float32Array(n * 3); for (let i = 0; i < n; i++) q[i * 3] = i;
  return { tex: t, por, tri: G.map((g) => g.index.count / 3), geo: { position: new T.Float32BufferAttribute(q, 3) } };
}
export const fazFrota = () => [junta(0), junta(1)];
/** medidas de cada modelo, para a pintura */
export const medidas = () => CARROS.flatMap((c, t) => { const h = c.L / 2; return [new T.Vector4(c.zf, c.zt, h, -h), new T.Vector4(c.belt, c.top, c.rr, c.hw), new T.Vector4(c.c1, c.c0, t === 3 ? .55 : c.cab ? (c.p === 4 ? lerp(c.cab[1], c.cab[2], .42) : c.cab[1] + .10) : c.c0 + (c.c1 - c.c0) * .52, t === 3 ? c.belt - .06 : c.belt - .08), new T.Vector4(...(c.cab ? [c.cab[4], c.cab[5]] : [0, 0]), c.p || 4, c.tr || 0), new T.Vector4(...(c.cab ? [c.cab[2], c.cab[1]] : [0, 0]), c.mf || .4, c.mt || .5)]; });
export const NM = 5;
