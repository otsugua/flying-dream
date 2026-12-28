// O carro visto de dentro: onde fica quem conduz, e o tablier, os pilares, os bancos e o volante
import { CARROS } from './mobilia.js'; import { Kit, M } from './ruageo.js';
const lerp = (a, b, t) => a + (b - a) * t;
/** vidro da frente de cada modelo: base e topo em z, meia largura em baixo e em cima */
const vidro = (c) => (c.cab ? { zb: c.cab[3], zr: c.cab[2], wb: c.cab[4], wt: c.cab[5], z0: c.cab[0] } : c.n === 'autocarro' ? { zb: 5.55, zr: 5.45, wb: 1.16, wt: 1.14, z0: -5.4 } : c.aberto ? { zb: c.aberto[1] + .04, zr: c.aberto[1] - .16, wb: .70, wt: .60, z0: c.aberto[0] } : { zb: c.c1, zr: c.c1 - (c.top - c.belt) * 1.15, wb: c.hw * .88, wt: c.hw * .70, z0: c.c0 });
/** lugar de quem conduz, em coordenadas do carro: a anca (x, y, z), os olhos e o volante */
export function lugar(t) {
  const c = CARROS[t], g = vidro(c), bus = c.n === 'autocarro', ab = c.n === 'descapotável', oy = bus ? 2.0 : ab ? 1.30 : Math.min(c.top - .25, c.belt + .52 * (c.top - c.belt)), oz = ab ? -.52 : Math.min(g.zr - .23, g.zb - (bus ? .85 : 1.06)), x = bus ? .55 : ab ? .34 : c.hw * .40, v = ab ? { y: .84, z: .10, r: .185 } : { y: oy - .335, z: oz + .52, r: bus || c.n === 'camião' ? .22 : .18 };
  // num carro baixo o banco vai mais deitado, para a cabeça caber
  const y = Math.max(ab ? .60 : bus ? 1.2 : .34, oy - .70), rec = Math.min(.55, Math.max(0, .70 - (oy - y)) * 2.6 + (bus ? 0 : .12)); return { x, y, z: oz - .13 + .60 * Math.sin(rec), rec, oy, oz, g, v, aberto: ab };
}
export function geoVolante(r = .18) { const k = new Kit(), P = [.05, .05, .055, M.PLASTICO], n = 16, p = []; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; p.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } k.tubo(p, .0145, P, 6); for (const a of [0, Math.PI, -Math.PI / 2]) k.tubo([[0, 0, .025], [Math.cos(a) * r, Math.sin(a) * r, 0]], .013, [.20, .20, .21, M.METAL], 5); k.caixa(0, -.042, .015, .10, .084, .05, P, { fundo: 1 }); k.tubo([[0, 0, .02], [0, -.02, .42]], .03, P, 6); return k.geo(); }
/** tudo o que se vê do lugar do condutor */
export function geoDentro(t) {
  const c = CARROS[t], L = lugar(t), g = L.g, k = new Kit(), neon = c.cl === 'neon', rico = c.cl === 'super' || c.cl === 'antigo', E = [.036, .037, .041, M.PLASTICO], F = [.016, .016, .018, M.PLASTICO], B = rico ? [.21, .10, .05, M.PLASTICO] : neon ? [.10, .11, .14, M.PLASTICO] : [.075, .078, .088, M.PLASTICO], TE = [.075, .075, .074, M.PLASTICO], LZ = [.4, .4, .4, M.FOSCO], bus = c.n === 'autocarro';
  const chao = bus ? .95 : Math.max(.17, L.oy - 1.18), yb = bus ? 1.45 : Math.min(c.belt, L.oy - .20), wb = g.wb - .015, z1 = g.zb - .02, zd = Math.min(L.v.z + .10, z1 - .10), zt = Math.max(g.z0 + .15, L.oz - 1.9), quad = (a, b, d, e, n, col) => k.quad(a, b, d, e, n, col);
  quad([-wb, chao, z1], [wb, chao, z1], [wb, chao, zt], [-wb, chao, zt], [0, 1, 0], F);
  // tablier: face virada para quem conduz, topo e pala dos manómetros
  k.caixa(0, yb - .30, (zd + z1) / 2 + .02, wb * 1.98, .28, Math.max(.12, z1 - zd), E, { t: .985, fundo: 1 }); k.caixa(0, yb - .52, (zd + z1) / 2 + .06, wb * 1.9, .24, Math.max(.10, z1 - zd - .04), F, { fundo: 1 }); if (rico) k.caixa(0, yb - .13, zd - .006, wb * 1.9, .045, .02, B, { fundo: 1 });
  k.caixa(L.x, yb - .07, zd + .05, .36, .115, .16, F, { t: .86, fundo: 1 }); const lz = (x, y, w, h, z) => { const q = [[x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z]].map((p, i) => k.v(p, [0, 0, -1], LZ, [i === 0 || i === 3 ? 0 : 1, i > 1 ? 4 : 3])); k.I.push(q[0], q[1], q[2], q[0], q[2], q[3]); };
  for (const [a, b] of neon ? [[0, .15]] : [[-.085, .062], [.085, .062]]) lz(L.x + a, yb - .022, b, neon ? .040 : .030, zd - .034); k.caixa(0, yb - .20, zd - .03, .24, .16, .04, F, { fundo: 1 }); lz(0, yb - .11, .085, neon ? .035 : .008, zd - .052); for (const s of [-1, 1]) k.caixa(s * (wb - .16), yb - .12, zd - .012, .15, .07, .03, F, { fundo: 1 }); k.caixa(0, chao, L.oz + .1, .20, Math.max(.12, yb - chao - .46), 1.05, E, { t: .9 }); k.caixa(0, yb - .42, L.v.z - .16, .035, .16, .035, [.3, .3, .31, M.METAL], { rx: -.2, fundo: 1 });
  // portas
  for (const s of [-1, 1]) { quad([s * wb, chao, zt], [s * wb, chao, z1], [s * wb, yb, z1], [s * wb, yb, zt], [-s, 0, 0], E); k.caixa(s * (wb - .045), yb - .26, L.oz - .02, .09, .07, .85, B, { fundo: 1 }); k.caixa(s * (wb - .01), yb - .015, (zt + z1) / 2, .07, .035, z1 - zt, F, { fundo: 1 }); }
  // bancos
  const banco = (x, z) => { const y = L.y - .16; k.caixa(x, chao, z + .10, .48, Math.max(.05, y - chao), .50, B, { t: .96 }); k.caixa(x, y, z - .23, .48, .58, .14, B, { rx: -.24, t: .88, fundo: 1 }); k.caixa(x, y + .62, z - .36, .26, .17, .10, B, { rx: -.2, fundo: 1 }); }; { banco(L.x, L.z); if (!bus) banco(-L.x, L.z); if (L.z - g.z0 > 1.5 && !bus) { k.caixa(0, chao, L.z - 1.0, wb * 1.8, .30, .5, B); k.caixa(0, chao + .28, L.z - 1.28, wb * 1.8, .52, .14, B, { rx: -.2, fundo: 1 }); } }
  if (!L.aberto) { // tejadilho e pilares
    const yt = c.top - .045, z9 = c.cab ? c.cab[1] : bus ? -5.3 : c.c0 + .45, wt = g.wt - .01; quad([-wt, yt - .015, g.zr], [wt, yt - .015, g.zr], [wt, yt - .015, z9], [-wt, yt - .015, z9], [0, -1, 0], TE); k.caixa(0, yt - .055, g.zr - .01, wt * 2, .05, .10, TE, { fundo: 1 }); for (const s of [-1, 1]) { k.tubo([[s * wb, yb - .02, z1], [s * lerp(wb, wt, .5), lerp(yb, yt, .52), lerp(z1, g.zr, .5)], [s * wt, yt - .02, g.zr]], bus ? .05 : .032, E, 6); k.tubo([[s * wt, yt - .03, g.zr], [s * wt, yt - .03, z9]], .032, TE, 5); const zp = L.oz - .30; if (zp > z9 - .2) k.tubo([[s * wb, yb, zp - .05], [s * wt, yt - .02, zp]], .045, E, 5); k.tubo([[s * wb, yb, Math.max(zt, g.z0 + .1)], [s * wt, yt - .02, z9]], .045, E, 5); }
    if (!bus) { k.caixa(0, yt - .115, g.zr + .10, .17, .048, .025, F, { fundo: 1 }); k.tubo([[0, yt - .02, g.zr + .06], [0, yt - .10, g.zr + .10]], .008, F, 4); } k.quad([wb, chao, zt], [-wb, chao, zt], [-wb, yb - .05, zt], [wb, yb - .05, zt], [0, 0, 1], F);
  }
  return k.geo();
}
