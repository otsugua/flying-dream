// Dia e noite: a hora decide o sol, a lua, as cores do céu e as luzes da cidade.
// Quando está ligado, substitui a paleta do ambiente (moods.js); a meteorologia e a altitude atuam depois, por cima.
import { MOODS, U } from './moods.js';
import { clamp, lerp, smooth, damp } from './util.js';
/** janelas acesas: depois da meia-noite a cidade vai-se deitando */
const janelas = (h, el) => { const t = h < 12 ? h + 24 : h, d = Math.min(1, Math.max(0, (t - 23.4) / 3.4)) * (1 - Math.min(1, Math.max(0, (t - 29.2) / 1.6))); return 1 - d * (el ? .35 : .74); };
export const NASCE = 6.5, POE = 19; // horas a que o sol cruza o horizonte
// Uma linha por momento do dia. z zénite, h horizonte, s luz do sol, g clarão à volta dele, u/d luz ambiente de cima e de baixo, b luz devolvida pela rua;
// q, r, a: as três faixas do crepúsculo (rente ao horizonte, a meia altura e do lado oposto ao sol), a quarta parcela é a força;
// c nuvens altas, l/o nuvens com luz e na sombra, e exposição, n noite (luzes da cidade), f neblina, i raios de sol
const T = [
  { t: 0, nome: 'Noite', z: [.0011, .0024, .0082], h: [.0085, .0160, .0460], s: [0, 0, 0], g: [0, 0, 0], u: [.034, .049, .105], d: [.030, .043, .092], b: [.055, .070, .135], q: [0, 0, 0, 0], r: [0, 0, 0, 0], a: [0, 0, 0, 0], c: [.004, .006, .014], l: [.050, .072, .150], o: [.008, .012, .030], e: 1.14, n: 1, f: 0, i: .10 },
  { t: 4.3, nome: 'Noite', z: [.0014, .0030, .0100], h: [.0100, .0185, .0520], s: [0, 0, 0], g: [0, 0, 0], u: [.034, .050, .108], d: [.030, .043, .092], b: [.055, .070, .135], q: [0, 0, 0, 0], r: [0, 0, 0, 0], a: [0, 0, 0, 0], c: [.004, .006, .014], l: [.050, .072, .150], o: [.008, .012, .030], e: 1.14, n: 1, f: .25, i: .10 },
  { t: 5.4, nome: 'Antes do nascer do sol', z: [.0085, .0190, .0620], h: [.052, .066, .135], s: [0, 0, 0], g: [.06, .025, .02], u: [.060, .080, .150], d: [.045, .055, .100], b: [.065, .070, .120], q: [.62, .20, .085, .85], r: [.150, .070, .165, .75], a: [.030, .034, .085, .4], c: [.055, .030, .055], l: [.22, .14, .22], o: [.022, .026, .062], e: 1.10, n: .95, f: 1, i: .12 },
  { t: 6.1, nome: 'Aurora', z: [.036, .070, .185], h: [.215, .180, .260], s: [.22, .07, .04], g: [.42, .15, .07], u: [.125, .135, .205], d: [.080, .080, .115], b: [.10, .085, .10], q: [1.55, .54, .15, .95], r: [.66, .22, .33, .85], a: [.26, .15, .25, .7], c: [.42, .16, .17], l: [.95, .42, .34], o: [.090, .080, .150], e: 1.03, n: .70, f: 1, i: .20 },
  { t: 6.75, nome: 'Nascer do sol', z: [.090, .165, .355], h: [.50, .385, .40], s: [2.10, .96, .40], g: [.95, .38, .12], u: [.20, .215, .275], d: [.105, .098, .105], b: [.16, .115, .085], q: [1.75, .66, .17, .95], r: [.86, .36, .34, .80], a: [.40, .24, .32, .75], c: [.62, .27, .19], l: [1.45, .76, .44], o: [.24, .19, .24], e: .97, n: .26, f: .90, i: .24 },
  { t: 7.7, nome: 'Manhã', z: [.130, .260, .505], h: [.66, .575, .47], s: [2.85, 1.80, .98], g: [.70, .43, .20], u: [.255, .300, .365], d: [.120, .115, .108], b: [.17, .145, .10], q: [1.05, .66, .30, .55], r: [.60, .44, .38, .30], a: [.42, .36, .44, .2], c: [.30, .22, .16], l: [1.42, 1.08, .78], o: [.36, .35, .40], e: .94, n: .04, f: .42, i: .20 },
  { t: 9.3, nome: 'Manhã', z: [.112, .268, .580], h: [.52, .605, .69], s: [3.10, 2.45, 1.75], g: [.34, .29, .20], u: [.285, .350, .430], d: [.128, .128, .122], b: [.17, .155, .125], q: [0, 0, 0, 0], r: [0, 0, 0, 0], a: [0, 0, 0, 0], c: [.20, .20, .19], l: [1.05, .98, .88], o: [.33, .37, .45], e: 1.0, n: 0, f: 0, i: .06 },
  { t: 13, nome: 'Dia', z: [.088, .245, .600], h: [.455, .610, .775], s: [3.25, 2.88, 2.35], g: [.34, .33, .28], u: [.300, .378, .470], d: [.135, .138, .134], b: [.17, .165, .145], q: [0, 0, 0, 0], r: [0, 0, 0, 0], a: [0, 0, 0, 0], c: [.18, .19, .20], l: [1.00, .98, .93], o: [.33, .385, .48], e: 1.02, n: 0, f: 0, i: .04 },
  { t: 16.4, nome: 'Tarde', z: [.095, .240, .560], h: [.50, .555, .60], s: [3.10, 2.40, 1.62], g: [.36, .28, .17], u: [.285, .345, .415], d: [.128, .127, .118], b: [.17, .152, .115], q: [0, 0, 0, 0], r: [0, 0, 0, 0], a: [0, 0, 0, 0], c: [.20, .18, .15], l: [1.08, .95, .78], o: [.33, .355, .42], e: .99, n: 0, f: 0, i: .06 },
  { t: 17.8, nome: 'Hora dourada', z: [.092, .185, .415], h: [.60, .455, .315], s: [2.90, 1.66, .74], g: [.78, .42, .15], u: [.245, .275, .325], d: [.118, .108, .095], b: [.18, .140, .085], q: [1.25, .60, .15, .72], r: [.66, .34, .24, .55], a: [.44, .32, .36, .35], c: [.40, .23, .12], l: [1.30, .80, .42], o: [.32, .27, .30], e: .94, n: .06, f: 0, i: .15 },
  { t: 18.65, nome: 'Pôr do sol', z: [.062, .098, .275], h: [.42, .225, .245], s: [2.30, .84, .25], g: [1.05, .36, .08], u: [.185, .180, .245], d: [.105, .085, .095], b: [.17, .105, .070], q: [2.0, .60, .095, .98], r: [.94, .215, .22, .92], a: [.42, .19, .31, .85], c: [.95, .29, .14], l: [1.50, .60, .30], o: [.20, .125, .19], e: .97, n: .34, f: 0, i: .22 },
  { t: 19.2, nome: 'Crepúsculo', z: [.034, .044, .160], h: [.225, .115, .200], s: [.42, .10, .05], g: [.72, .17, .05], u: [.115, .100, .185], d: [.082, .062, .100], b: [.12, .070, .085], q: [1.95, .43, .075, .98], r: [.88, .165, .30, .92], a: [.23, .095, .245, .85], c: [.80, .16, .16], l: [.92, .27, .30], o: [.072, .045, .115], e: 1.05, n: .74, f: 0, i: .16 },
  { t: 19.9, nome: 'Hora azul', z: [.0095, .0185, .0720], h: [.062, .054, .145], s: [0, 0, 0], g: [.05, .015, .01], u: [.062, .074, .160], d: [.048, .050, .098], b: [.075, .070, .125], q: [.66, .145, .060, .92], r: [.235, .060, .185, .85], a: [.040, .036, .105, .5], c: [.085, .030, .070], l: [.25, .12, .24], o: [.022, .022, .062], e: 1.10, n: .97, f: 0, i: .10 },
  { t: 20.9, nome: 'Noite', z: [.0012, .0027, .0090], h: [.0095, .0170, .0490], s: [0, 0, 0], g: [0, 0, 0], u: [.034, .049, .105], d: [.030, .043, .092], b: [.055, .070, .135], q: [0, 0, 0, 0], r: [0, 0, 0, 0], a: [0, 0, 0, 0], c: [.004, .006, .014], l: [.050, .072, .150], o: [.008, .012, .030], e: 1.14, n: 1, f: 0, i: .10 },
];
T.push({ ...T[0], t: 24 });
/** paragens do botão de ambiente e da tecla M */
export const MOMENTOS = [[5.55, 'Antes do nascer do sol'], [6.8, 'Nascer do sol'], [12, 'Dia'], [18.45, 'Pôr do sol'], [19.35, 'Crepúsculo'], [22.5, 'Noite']];
const LUA = [.34, .45, .82], LUZ_LUA = [.022, .034, .075], DISCO_LUA = [2.7, 2.8, 3.0];
// inclinação do percurso: o sol põe-se mesmo ao fundo das avenidas (+z) e nasce no lado oposto
const TILT = 34 * Math.PI / 180, AZ = -3 * Math.PI / 180;
const arco = (h) => (h >= NASCE && h <= POE ? (h - NASCE) / (POE - NASCE) * Math.PI : Math.PI + ((h < NASCE ? h + 24 : h) - POE) / (24 - POE + NASCE) * Math.PI);
const sol = (h, o) => { const f = arco(h), c = -Math.cos(f), s = Math.sin(f), y = s * Math.cos(TILT), l = -s * Math.sin(TILT); o[0] = Math.sin(AZ) * c + Math.cos(AZ) * l; o[1] = y; o[2] = Math.cos(AZ) * c - Math.sin(AZ) * l; return o; };
// o tempo corre mais devagar ao nascer e ao pôr do sol, que é quando há mais para ver
const peso = (h) => (h > 5 && h < 8 || h > 17.3 && h < 20.3 ? 2.2 : h > 8 && h < 17.3 ? 1 : .8), TOTAL = (() => { let s = 0; for (let h = .05; h < 24; h += .1) s += peso(h) * .1; return s; })();
export const horas = (h) => { const m = Math.round(((h % 24) + 24) % 24 * 60) % 1440; return `${m / 60 | 0}:${String(m % 60).padStart(2, '0')}`; };
export class Dia {
  constructor() { this.on = false; this.h = 17.9; this.sem = 6; /* dia da semana: 0 é domingo. Começa num sábado */ this.dur = 20; this.alvo = null; this.k = {}; for (const c in T[0]) this.k[c] = Array.isArray(T[0][c]) ? T[0][c].slice() : T[0][c]; this.v = [0, 1, 0]; this.L = [0, 1, 0]; this.nome = ''; this.nuv = 0; this.noite = 0; this.amostra(); }
  /** avança o relógio; com um momento marcado, corre até lá em poucos segundos */
  passa(dt) {
    if (!this.on) return; if (this.alvo !== null) { const f = ((this.alvo - this.h) % 24 + 24) % 24; if (f < .004 || f > 23.99) { this.h = this.alvo; this.alvo = null; } else this.h += Math.min(f, Math.max(.12, Math.min(f * 1.5, 3.4)) * dt); } else if (this.dur > 0) this.h += dt / (this.dur * 60) * 24 * (TOTAL / 24) / peso(this.h);
    if (this.h >= 24) { this.h -= 24; this.sem = (this.sem + 1) % 7; } if (this.h < 0) this.h += 24; this.amostra();
  }
  poe(h) { this.h = ((h % 24) + 24) % 24; this.alvo = null; this.amostra(); }
  /** o momento seguinte a esta hora */
  seguinte() { const h = this.alvo ?? this.h, m = MOMENTOS.find(([t]) => t > h + .15) || MOMENTOS[0]; this.alvo = m[0]; return m[1]; }
  amostra() {
    const h = this.h, k = this.k; let i = 0; while (i < T.length - 2 && T[i + 1].t <= h) i++; const a = T[i], b = T[i + 1], t = clamp((h - a.t) / (b.t - a.t));
    for (const c in a) { const x = a[c], y = b[c]; if (c === 'nome' || c === 't') continue; if (typeof x === 'number') { k[c] = lerp(x, y, t); continue; } const o = k[c]; if (x.length === 4 && x[3] !== y[3] && (x[3] === 0 || y[3] === 0)) { const s = x[3] === 0 ? y : x; for (let j = 0; j < 3; j++) o[j] = s[j]; o[3] = lerp(x[3], y[3], t); } else for (let j = 0; j < x.length; j++) o[j] = lerp(x[j], y[j], t); }
    this.nome = (t < .5 ? a : b).nome; this.noite = k.n; sol(h, this.v);
  }
  /** m: quanto é a cidade elétrica */
  aplica(m) {
    const k = this.k, v = this.v, u = (c) => U[c].value, set = (c, a, f = 1) => u(c).set(a[0] * f, a[1] * f, a[2] * f), mix = (c, a, b, t) => u(c).set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)), n = k.n, D = MOODS[0], N = MOODS[1], E = MOODS[3];
    // de noite a luz é a da lua, que está sempre do lado oposto ao sol. A troca faz-se quando nenhum dos dois ilumina
    const el = v[1], lua = el < -.095, luz = lua ? smooth(-.095, -.30, el) : 1, sd = u('uSunDir'); this.lua = lua; if (lua) sd.set(-v[0], -v[1], -v[2]); else sd.set(v[0], v[1], v[2]); sd.normalize();
    set('uSunCol', lua ? LUA : k.s, luz); set('uGlowCol', lua ? LUZ_LUA : k.g, luz); set('uZenith', k.z); set('uHorizon', k.h); set('uAmbUp', k.u); set('uAmbDn', k.d); set('uBounce', k.b);
    // discos: o sol achata e avermelha; a lua cheia nasce quando o sol se põe
    const vl = smooth(.03, -.10, el), r = lua ? .024 : lerp(.030, .019, smooth(.02, .5, el)); if (lua) set('uDisc', DISCO_LUA, vl); else { const q = smooth(.0, .42, el); u('uDisc').set(lerp(15, 13, q), lerp(5.2, 11.4, q), lerp(1.2, 9.0, q)); } u('uStar').set(lerp(0, 3.0, smooth(-.10, -.36, el)), r, lua ? 1 : 0, 0); u('uLua').set(-v[0], -v[1], -v[2], .024); u('uLuaC').set(DISCO_LUA[0], DISCO_LUA[1], DISCO_LUA[2]).multiplyScalar(lua ? 0 : smooth(.16, -.06, el) * lerp(.30, 1, smooth(.10, -.08, el)));
    // faixas do crepúsculo, viradas para o sítio onde o sol está ou acabou de se pôr
    { const l = Math.hypot(v[0], v[2]) || 1, f = Math.max(k.q[3], k.r[3], k.a[3]); u('uCrep').set(v[0] / l, v[2] / l, f, .42 * smooth(.25, .75, el)); u('uCrepA').set(...k.q); u('uCrepB').set(...k.r); u('uCrepC').set(...k.a); }
    // ar limpo: a distância só esbate onde a cidade deixa de ser desenhada. A neblina rente às ruas aparece antes do nascer do sol e desfaz-se com ele
    const f = k.f; u('uHaze').set(.000055 + .00012 * f, .00018 + .0030 * f, lerp(46, 34, f), 60); u('uCloud').set(lerp(56, 74, m) * lerp(.75, 1, f), .95, .34 + .34 * f, .034 * f * f); u('uFim').set(1 / lerp(1840, 1120, m), 1, 0);
    set('uCloudLit', k.l); set('uCloudShade', k.o); set('uCirrus', k.c); this.nuv = lerp(.36, .20, n);
    // luzes da cidade
    const w = u('uWin'), c0 = D.uWin, wn = m > .5 ? E.uWin : N.uWin; w.set(lerp(.42, wn[0], n), lerp(m > .5 ? .06 : .025, wn[1] * janelas(this.h, m > .5), smooth(.02, .85, n)), 1, 1); void c0; for (const c of ['uWinA', 'uWinB', 'uWinC']) mix(c, D[c], E[c], m); u('uTint').set(1, 1, 1);
    const la = smooth(.22, .62, n), cg = lerp(.02, 1, n); mix('uLampCol', [1.25 * la, .62 * la, .22 * la], [.55 * la, .92 * la, 1.15 * la], m); mix('uCityGlow', [.42 * cg, .21 * cg, .08 * cg], [.58 * cg, .12 * cg, .25 * cg], m);
    u('uCyber').set(m, 46, m * lerp(0, .085, n), lerp(1.25, 1.9, n)); U.uNeonD.value = lerp(.10, 1, n);
    // imagem
    const q = k.q[3]; u('uGrade').set(k.e, lerp(1.10, 1.17, q), 0, .5); mix('uLift', [.007, .008, .009], [0, .001, .006], n); u('uGain').set(lerp(1.01, 1, n), 1, lerp(.985, 1.03, n)); u('uBloom').set(lerp(.105, .165, n), lerp(.50, 1.05, n), 0, 0); u('uFx').set(k.i, lerp(.022, .046, n), 1, 0); mix('uCoat', D.uCoat, N.uCoat, smooth(.3, 1, n)); mix('uFill', D.uFill, m > .5 ? E.uFill : N.uFill, n); mix('uRim', [.78, .66, .50], m > .5 ? E.uRim : N.uRim, n); if (q > 0) { const R = u('uRim'); R.x += .35 * q * (1 - n * .6); R.y += .04 * q; }
  }
  /** depois da meteorologia: nuvens espalhadas para o sol pintar, e céu tapado sem crepúsculo */
  depois(a) {
    const c = Math.max(a.n, a.f * .8), k = 1 - .88 * c, C = U.uCeu.value; for (const x of ['uCrepA', 'uCrepB', 'uCrepC']) U[x].value.w *= k; U.uCrep.value.z *= k; U.uLuaC.value.multiplyScalar((1 - a.n) ** 2 * (1 - a.f)); C.x = Math.max(C.x, this.nuv);
    if (a.f > .01) { const w = U.uCloud.value; w.w = Math.max(w.w, .022 * a.f); } // nevoeiro escolhido de propósito
  }
}

