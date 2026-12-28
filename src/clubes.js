// Discotecas: em que lote ficam, quando abrem, onde se bate e quem lá está. Só dados; o desenho, as luzes e o ritmo são com clube.js
// Eixos próprios: x para a direita de quem sai, z para a rua, chão do passeio em y = 0
import { hash2, smooth, clamp } from './util.js';
export const CW = 10.5, CD = 12.5, CH = 10, CHAO = .12, TETO = 9.6, PW = .3; // meias medidas por fora, altura do telhado, chão, teto e espessura das paredes
export const PORTA = [-5.4, -2.6, 3.0], CEU = [4, -5.6, 2.4], MEZ = [6.4, 3.9, 4.2], ESC = [-10.2, -8.6, .4]; // porta: x0, x1, altura; claraboia: meia largura, z0, z1; mezanino: z da beira, por baixo, por cima; escada: x0, x1, z de baixo
const H = Math.PI / 2, G = 1.35; // folga para o anexo
const CERTO = [['-2,0', '1,2'], ['1,-1']]; // perto do ponto de partida, em cada cidade
/** escolhe um lote com frente para a rua onde caiba o edifício; devolve o sítio e os bocados de lote que sobram, ou nada */
export function clubeEm(lots, becos, X0, Z0, W, D, ix, iz, modo) {
  const certo = CERTO[modo].includes(ix + ',' + iz); if (!certo && hash2(ix, iz, 1201) > (modo ? .30 : .17)) return null; const F = 2 * CW, P = 2 * CD, L = [];
  lots.forEach(([x, z, w, d], i) => { for (const [nx, nz, fora] of [[1, 0, X0 + W - x - w], [-1, 0, x - X0], [0, 1, Z0 + D - z - d], [0, -1, z - Z0]]) { if (fora > .05) continue; const fr = nx ? d : w, fu = nx ? w : d; if (fr < F + .2 || fu < P + .2) continue;
    for (const s of [-1, 1]) { // encostado a um lado ou ao outro da frente
      const t = s * (fr / 2 - CW - .1), cx = nx ? (nx > 0 ? x + w - CD : x + CD) : x + w / 2 + t, cz = nz ? (nz > 0 ? z + d - CD : z + CD) : z + d / 2 + t, hx = nx ? CD : CW, hz = nx ? CW : CD; if (becos.some((b) => { const [a0, a1, c0, c1] = b.e === 'x' ? [b.c - b.w / 2, b.c + b.w / 2, b.a, b.b] : [b.a, b.b, b.c - b.w / 2, b.c + b.w / 2]; return cx + hx > a0 - .6 && cx - hx < a1 + .6 && cz + hz > c0 - .6 && cz - hz < c1 + .6; })) continue;
      const R = [], sb = fr - F - .1, at = fu - P; if (sb > .6) R.push(nx ? [cx - hx, s > 0 ? z : cz + hz, 2 * hx, sb] : [s > 0 ? x : cx + hx, cz - hz, sb, 2 * hz]); if (at > .6) R.push(nx ? [nx > 0 ? x : cx + hx, z, at, d] : [x, nz > 0 ? z : cz + hz, w, at]);
      L.push({ i, x: cx, z: cz, yaw: Math.atan2(nx, nz), R, peso: (nx ? .5 : 0) + (sb < .6 || sb > 8 ? .2 : 0) + hash2(ix * 7 + i, iz * 5 + s, 1207) * .6 }); } } });
  if (!L.length) return null; const m = L.reduce((a, b) => (b.peso > a.peso ? b : a)); return { i: m.i, restos: m.R, v: { x: m.x, z: m.z, y: 0, yaw: m.yaw, f: hash2(ix, iz, 1211), nome: hash2(ix, iz, 1213) * 6 | 0, id: 'd' + ix + ',' + iz, el: modo } };
}
export const aberto = (h, el) => (el ? (h > 12 ? smooth(17.4, 17.9, h) : 1 - smooth(8.2, 8.7, h)) : h > 12 ? smooth(19.4, 19.9, h) : 1 - smooth(6.0, 6.5, h));
/** quanta gente: enche até à uma da manhã e esvazia de madrugada */
export const enchente = (h, el) => { const t = (h + 12) % 24, p = el ? [[5.5, .45], [9, .8], [12, 1], [17, .85], [20.5, .35]] : [[7.5, .12], [10, .6], [12.5, 1], [16, .9], [18.4, .2]]; if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t < p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[p.length - 1][1]; };
export const mundo = (b) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return (x, z) => [b.x + x * c + z * s, b.z - x * s + z * c]; };
export const local = (b, X, Z) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = X - b.x, dz = Z - b.z; return [dx * c - dz * s, dx * s + dz * c]; };
const faz = (b) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), w = mundo(b); return (x0, x1, y0, y1, z0, z1, o) => { const [x, z] = w((x0 + x1) / 2, (z0 + z1) / 2), hw = (x1 - x0) / 2, hd = (z1 - z0) / 2; return { x, z, y0: b.y + y0, y1: b.y + y1, hw, hd, r: 0, t: 1, p: 0, c, s, R: Math.hypot(hw, hd), ...o }; }; };
/** a casca, que está sempre lá: paredes com a porta aberta, telhado com a claraboia, pala */
export function casca(b) {
  const q = faz(b), [a, e, h] = PORTA, [u, v, w] = CEU, i = CW - PW, j = CD - PW, T = CH + .9; return [q(-CW, CW, -1, CHAO, -CD, CD), q(-CW, -i, 0, T, -CD, CD), q(i, CW, 0, T, -CD, CD), q(-i, i, 0, T, -CD, -j), q(-i, a, 0, T, j, CD), q(e, i, 0, T, j, CD), q(a, e, h, T, j, CD), q(-i, -u, TETO, CH, -j, j), q(u, i, TETO, CH, -j, j), q(-u, u, TETO, CH, -j, v), q(-u, u, TETO, CH, w, j), q(a - .8, e + .8, 3.25, 3.47, CD, CD + 2.1)];
}
/** o que só conta de perto: móveis, mezanino e escada; e a porta e a claraboia quando estão fechadas */
export const MOV = [[-6.0, -5.8, 0, 3.4, 6.8, 12.2], [-2.2, -2.0, 0, 3.4, 6.8, 12.2], [-8.6, 10.2, MEZ[1], MEZ[2], MEZ[0], 12.2], [-10.2, -8.6, MEZ[1], MEZ[2], 6.4, 12.2], [-8.6, 10.2, MEZ[2], 5.25, 6.4, 6.48], [-8.62, -8.54, MEZ[2], 5.25, 6.4, 7.6],
  [.2, 9.0, CHAO, 1.24, 8.3, 8.95], [-1.9, 10.2, CHAO, 3.0, 11.7, 12.2], [-5, 5, CHAO, 1.1, -12.2, -8.9], [-1.75, 1.75, 1.1, 2.12, -9.75, -9.05], [5.7, 7.7, CHAO, 3.95, -11.8, -10.3], [-7.7, -5.7, CHAO, 3.95, -11.8, -10.3], [-10.2, -9.2, CHAO, .56, -8.6, -1.2], [9.2, 10.2, CHAO, .56, -8.6, 3.4], [-10.2, -9.95, .56, 1.05, -8.6, -1.2], [9.95, 10.2, .56, 1.05, -8.6, 3.4],
  ...[[-8.5, -7], [-8.5, -3], [8.5, -7], [8.5, -3], [8.5, 1.4]].map(([x, z]) => [x - .3, x + .3, CHAO, .58, z - .3, z + .3]), ...[[1.9, 5.3], [5.4, 5.3], [-7.2, 5.4]].map(([x, z]) => [x - .28, x + .28, CHAO, 1.18, z - .28, z + .28]), ...[[1.0, 6.62], [6.2, 6.62], [10.05, 6.62]].map(([x, z]) => [x - .13, x + .13, 0, MEZ[1], z - .13, z + .13]), [3.0, 6.2, MEZ[2], MEZ[2] + .44, 11.1, 12.0], [-1.6, 1.4, MEZ[2], MEZ[2] + .44, 11.1, 12.0]];
const FORA = [[-6.3, 14.35], [-6.3, 12.95], [-8.4, 14.35], [-10.2, 14.35], [-1.7, 14.35], [-1.7, 12.95]]; // postes das cordas
export function solidos(b, abre) {
  const q = faz(b), o = MOV.map((m) => q(...m)), dy = MEZ[2] - CHAO, z0 = ESC[2], dz = MEZ[0] - z0, sobe = (x, z) => CHAO + dy * clamp((local(b, x, z)[1] - z0) / dz); o.push(q(ESC[0], ESC[1], 0, MEZ[2], z0, MEZ[0], { f: sobe, g: (x, z) => sobe(x, z) - .7 })); o.push(q(ESC[1], ESC[1] + .08, 0, 5, z0 + 1.4, MEZ[0], { f: (x, z) => sobe(x, z) + 1, g: (x, z) => sobe(x, z) - .3 }));
  for (const [x, z] of FORA) o.push(q(x - .07, x + .07, 0, .98, z - .07, z + .07)); if (abre < .6) { o.push(q(PORTA[0], PORTA[1], 0, PORTA[2], CD - .22, CD - .08)); o.push(q(-CEU[0], CEU[0], TETO + .1, CH + .12, CEU[1], CEU[2])); } return o;
}
/** gente fixa: pessoa, gesto, x, z, virada, altura do chão, a partir de que enchente. Na pista, cada um tem o seu lugar e a sua maneira de dançar */
const fr = (x) => x - Math.floor(x), h1 = (i, k) => fr(Math.sin(i * 127.1 + k * 311.7 + 7.3) * 43758.5453), M = MEZ[2], C = CHAO, PI = Math.PI;
const FIXOS = [[4, 'danca1', 0, -10.45, 0, 1.1, 0], [3, 'espera', 3.0, 10.0, PI, C, 0], [7, 'fala', 6.6, 10.0, PI, C, .4], [2, 'fala', 1.6, 7.75, .3, C, .15], [6, 'fala', 2.6, 7.7, -.9, C, .15], [9, 'espera', 4.6, 7.75, 0, C, .3], [0, 'paraTel', 7.7, 7.7, .4, C, .5], [5, 'fala', 8.6, 7.6, -.5, C, .5],
  [1, 'senta', -9.5, -7.4, H, C - .06, .3], [8, 'sentaFala', -9.5, -6.3, H, C - .06, .3], [4, 'sentaFala', -9.5, -3.2, H, C - .06, .55], [2, 'senta', 9.5, -7.2, -H, C - .06, .35], [6, 'sentaFala', 9.5, -6.2, -H, C - .06, .35], [3, 'sentaFala', 9.5, -2.6, -H, C - .06, .6], [9, 'senta', 9.5, 1.0, -H, C - .06, .7], [7, 'fala', 1.25, 5.3, H, C, .4], [5, 'espera', 2.55, 5.3, -H, C, .4], [1, 'fala', 6.05, 5.3, -H, C, .65], [0, 'danca1', 4.75, 5.3, H, C, .65],
  [8, 'espera', 3.4, 6.9, PI, M, .25], [2, 'fala', 4.3, 6.95, PI + .7, M, .25], [6, 'danca1', -3.0, 6.95, PI, M, .5], [9, 'danca2', 7.7, 7.0, PI, M, .7], [1, 'sentaFala', 3.8, 11.45, PI, M - .06, .4], [3, 'senta', 4.9, 11.45, PI, M - .06, .4], [5, 'senta', 0, 11.45, PI, M - .06, .6]];
const PISTA = []; for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const n = j * 6 + i, x = -5.2 + i * 2.08 + (h1(n, 1) - .5) * .85 + (j % 2 ? .5 : -.5), z = -7.6 + j * 1.75 + (h1(n, 2) - .5) * .75; if (z > 4.6 || Math.abs(x) > 7) continue; const par = h1(n, 3) < .22; PISTA.push([h1(n, 4) * 10 | 0, ['danca1', 'danca2', 'danca3', 'danca1'][h1(n, 5) * 4 | 0], x, z, par ? (i % 2 ? -H : H) + (h1(n, 6) - .5) : PI + (h1(n, 6) - .5) * 1.5, C, .06 + .92 * h1(n, 7), 1]); }
const FILA = [[7, 'quieto', -6.75, 13.25, .5, 0, 0], [2, 'espera', -7.3, 13.7, H + .2, 0, .12], [5, 'fala', -8.0, 13.55, H - .5, 0, .2], [1, 'fala', -8.55, 13.85, H + 1.9, 0, .2], [8, 'paraTel', -9.4, 13.6, H, 0, .35], [4, 'espera', -10.2, 13.75, H + .3, 0, .45], [0, 'fala', -.9, 13.3, .9, 0, .4], [9, 'fala', -.1, 13.75, -2.2, 0, .4]];
export function gente(b, oc) {
  const w = mundo(b), s = b.f * 10 | 0, o = []; for (const L of [FIXOS, PISTA, FILA]) for (const [p, clip, x, z, ya, y, k, pista] of L) { if (k > oc) continue; const [X, Z] = w(x, z), i = o.length, d = clip.startsWith('danca'); o.push({ p: (p + s) % 10, clip, x: X, y: b.y + y, z: Z, yaw: b.yaw + ya, f: d ? (h1(i, 8) * 4 | 0) / 4 : fr(i * .37 + b.f), v: .88 + .24 * h1(i, 9), dan: d ? 1 : 0, pista: pista || 0 }); } return o;
}
/** o que está na rua em frente da porta sai do caminho */
export const naFrente = (b, X, Z, m = 0) => { const [x, z] = local(b, X, Z); return x > -11.6 - m && x < 2.2 + m && z > CD - 1 && z < CD + 2.6 + m; };
export const nela = (b, X, Z, m = 0) => { const [x, z] = local(b, X, Z); return Math.abs(x) < CW + m && Math.abs(z) < CD + m; };
export function livraFrente(b, trees) { const f = []; for (let i = 0; i < trees.length; i += 5) if (!naFrente(b, trees[i], trees[i + 2], .6) && !nela(b, trees[i], trees[i + 2], .4)) f.push(...trees.slice(i, i + 5)); trees.length = 0; trees.push(...f); }
