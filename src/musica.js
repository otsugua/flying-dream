// Banda sonora. Não há uma faixa gravada: há duas partituras que se tocam ao vivo, com os instrumentos de docs/som, e seguem o voo.
//   Epica: cidade normal e serra. Orquestra e coro, com um tema próprio; parado ouve-se quase só cordas e piano, depressa entram violoncelos, trompas e tambores.
//   Tecno: Elétrica. 130 batidas por minuto; parado soa abafado, como se viesse de outra rua, e abre-se com a velocidade.
// Tudo é marcado com antecedência no relógio do som, por isso uma imagem atrasada nunca se ouve.
const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mist = (a, b, k) => a + (b - a) * k;
function sorte(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** toca sons de um banco: um ficheiro comprido com tudo lá dentro. sons[k] = [início, duração, ganho, nota, volta, fim da volta] */
export class Toca {
  constructor(c, B) { this.c = c; this.B = B; this.n = 0; this.fam = {}; for (const k in B.sons) { const m = /^([a-z]+)(\d+)$/.exec(k); if (m && B.sons[k][3]) (this.fam[m[1]] ||= []).push([B.sons[k][3], k]); } }
  /** g ganho; r velocidade; d duração (0 = o som todo); a entrada; s saída; p lado */
  som(k, t, para, { g = 1, r = 1, d = 0, a = .004, s = .08, p = 0, fc = 0, q = 1, fx = null } = {}) {
    const c = this.c, B = this.B, S = B.sons[k]; if (!S) return null; const n = c.createBufferSource(), v = c.createGain(), G = g * S[2]; n.buffer = B.b; n.playbackRate.setValueAtTime(r, t); let o = n;
    if (fc) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = q; f.frequency.setValueAtTime(fc, t); fx?.(f.frequency, t); o.connect(f); o = f; } o.connect(v); o = v; if (p && c.createStereoPanner) { const x = c.createStereoPanner(); x.pan.value = p; o.connect(x); o = x; } for (const z of Array.isArray(para) ? para : [para]) o.connect(z);
    const i = B.d + S[0]; if (S.length > 4) { n.loop = true; n.loopStart = i + S[4]; n.loopEnd = i + S[5]; }
    if (d) { v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(G, t + a); v.gain.setValueAtTime(G, Math.max(t + a, t + d)); v.gain.linearRampToValueAtTime(0, Math.max(t + a, t + d) + s); if (n.loop) n.start(t, i); else n.start(t, i, S[1]); n.stop(Math.max(t + a, t + d) + s + .02); } else { v.gain.setValueAtTime(G, t); if (n.loop) n.start(t, i); else n.start(t, i, S[1]); }
    this.n++; return n;
  }
  /** a nota m com o som mais próximo da família f */
  nota(f, m, t, para, o = {}) { let b = null, e = 99; for (const [n, k] of this.fam[f]) { const d = Math.abs(n - m); if (d < e) { e = d; b = [n, k]; } } return this.som(b[1], t, para, { ...o, r: 2 ** ((m - b[0]) / 12) * (o.r || 1) }); }
}

const ac = { M: [0, 4, 7], m: [0, 3, 7], s: [0, 5, 7] }, le = (s) => s.split(' ').map((x) => { const m = /^(\d+)([Mms])$/.exec(x); return [+m[1], ac[m[2]]]; });
// melodias: semitons acima da tónica e duração em tempos; cada compasso separado por |
const me = (s) => s.split('|').map((b) => { let t = 0; return b.trim().split(/\s+/).map((x) => { const [n, d] = x.split(':'); const r = [t, +n, +d]; t += +d; return r; }); });
export const MODOS = [
  { r: 55, A: le('5M 7M 4m 9m 5M 7M 0M 0M'), a: me('7:1 9:3|11:2 7:2|16:3 14:1|12:4|9:1 12:1 17:2|14:3 11:1|16:2 19:2|19:4'),
    C: le('9m 5M 0M 7M 2m 9m 5M 7s'), c: me('12:3 11:1|9:4|7:2 4:2|2:4|5:2 9:2|12:3 11:1|9:2 5:2|7:4'),
    B: le('8M 10M 0M 0M 8M 10M 9m 7M'), b: me('12:2 15:2|14:3 17:1|19:4|16:2 14:1 12:1|15:2 20:2|17:3 14:1|16:2 12:2|14:4') },
  { r: 53, A: le('0m 8M 3M 10M 5m 0m 8M 10M'), a: me('7:3 5:1|3:4|10:2 7:2|14:3 12:1|12:2 8:2|7:4|8:1 12:1 15:2|14:4'),
    C: le('0m 3M 10M 5M 8M 3M 5m 7s'), c: me('12:4|10:2 7:2|5:3 2:1|5:4|3:2 8:2|7:3 10:1|12:2 8:2|7:4'),
    B: le('8M 10M 0m 3M 8M 10M 5m 7M'), b: me('12:2 15:2|14:3 17:1|19:3 17:1|15:4|15:1 20:3|17:2 22:2|20:2 17:2|19:4') },
  { r: 50, A: le('0m 5M 10M 0m 0m 5M 3M 10M'), a: me('0:2 7:2|9:3 7:1|5:2 2:2|3:4|7:1 10:1 12:2|9:4|7:2 10:2|14:4'),
    C: le('0m 10M 5M 5M 3M 10M 5M 0m'), c: me('7:4|5:2 2:2|9:3 7:1|5:4|7:2 10:2|14:3 10:1|12:2 9:2|7:4'),
    B: le('3M 10M 5M 0m 3M 10M 8M 10M'), b: me('10:2 15:2|14:4|12:2 17:2|15:4|19:2 15:2|17:3 14:1|15:2 20:2|17:4') },
];
/** acorde em quatro vozes: escolhe a posição que menos mexe em relação à anterior */
function vozes(base, tri, ant, lo, hi, n) { const N = []; for (let m = lo; m <= hi; m++) if (tri.some((x) => (m - base - x) % 12 === 0)) N.push(m); let best = null, e = 1e9; for (let i = 0; i + n <= N.length; i++) { const v = N.slice(i, i + n); if (n > 3 && new Set(v.map((x) => x % 12)).size < 3) continue; const c = ant ? v.reduce((s, x, j) => s + Math.abs(x - ant[j]), 0) + Math.abs(v[0] - (lo + hi - 12) / 2) * .25 : Math.abs(v[0] + v[n - 1] - lo - hi); if (c < e) { e = c; best = v; } } return best; }

export class Epica {
  constructor(c, B, sai, sala, semente = 1) {
    this.c = c; this.T = new Toca(c, B); this.R = sorte(semente); this.bpm = 64; this.b = 60 / this.bpm; this.comp = 0; this.ciclo = 0; this.t = 0; this.i = 0; this.modo = 1; this.tom = 0; this.sec = null; this.vz = this.vc = null;
    const G = (g, para = [sai]) => { const n = c.createGain(); n.gain.value = g; for (const p of para) n.connect(p); return n; }, F = (f) => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = .3; return n; };
    this.sala = G(1, [sala]); const cam = (dir, rev) => { const f = F(9000); f.connect(G(dir)); f.connect(G(rev, [this.sala])); return f; };
    this.cor = cam(.53, .43); this.cor.frequency.value = 1500; this.mel = cam(.98, 1.05); this.coro = cam(.55, 1.04); this.pi = cam(.69, .81); this.met = cam(.70, .84); this.per = cam(.7, .35);
  }
  inicio(t) { this.t = t; this.comp = 0; this.sec = null; }
  escolhe() { const i = this.i, u = this.R(), a = this.sec?.k; if (this.novo) { this.novo = 0; this.tom = 0; } this.nS = (this.nS || 0) + 1; if (this.nS % 6 === 0) this.tom = [0, 3, -2, 0, 5][(this.nS / 6 | 0) % 5]; const k = i > .62 ? (a === 'B' ? (u < .5 ? 'A' : 'C') : 'B') : a === 'A' ? 'C' : a === 'C' && u < .35 && i > .3 ? 'B' : 'A'; const M = MODOS[this.modo]; this.sec = { k, ch: M[k], me: M[k.toLowerCase()], r: M.r, cala: i < .3 && u < .4 }; }
  /** marca tudo até ao instante ate; e = { i: força 0..1, alto: 0..1, modo } */
  agenda(ate, e) {
    const c = this.c; if (e.modo !== this.modo) { this.modo = e.modo; this.novo = 1; this.corta = 1; }
    this.cor.frequency.setTargetAtTime(1700 + 8500 * e.i ** 1.3 + 1500 * e.alto, c.currentTime, 1.2); this.met.frequency.setTargetAtTime(1600 + 9000 * e.i, c.currentTime, 1.); this.mel.frequency.setTargetAtTime(3800 + 9000 * e.i + 2000 * e.alto, c.currentTime, 1.2);
    while (this.t < ate) { this.i += (e.i - this.i) * (e.i > this.i ? .75 : .4); if (!this.sec || this.comp % 8 === 0 || this.corta) { if (this.corta) { this.comp = 0; this.corta = 0; } this.escolhe(); } this.compasso(this.t, this.comp % 8, e); this.t += this.b * 4; this.comp++; }
  }
  compasso(t, n, e) {
    const T = this.T, R = this.R, b = this.b, D = b * 4, i = this.i, S = this.sec, r = S.r + this.tom, [cr, tri] = S.ch[n], base = r + cr, x = (a, z) => lim((i - a) / (z - a)), hum = () => (R() - .5) * .022, prox = S.ch[(n + 1) % 8];
    // cordas: baixo, corpo e, no alto, uma nota que fica suspensa
    let bx = base - 12; while (bx > 43) bx -= 12; while (bx < 31) bx += 12; const L = D + .55; T.nota('co', bx, t, this.cor, { g: .20 + .46 * i, d: L, a: .25, s: 1.1 }); T.nota('co', bx + 12, t + .03, this.cor, { g: .13 + .36 * i, d: L, a: .3, s: 1.1 });
    this.vz = vozes(base, tri, this.vz, 50, 72, 4); this.vz.forEach((m, j) => T.nota('co', m, t + hum() + .02, this.cor, { g: (.14 + .24 * i) * (j ? 1 : .8), d: L, a: .45 - .25 * i, s: 1.3, p: (j - 1.5) * .3 }));
    const nona = r + 12 + (n % 4 < 2 ? 7 : 12) + 12 * (e.alto > .5); if (tri.some((q) => (nona - base - q) % 12 === 0) || (nona - base) % 12 === 2) T.nota('co', nona, t, this.mel, { g: .055 + .10 * e.alto, d: L, a: 1.6, s: 1.6 });
    // coro
    const kc = Math.max(x(.30, .75), .55 * e.alto); if (kc > .02) { this.vc = vozes(base, tri, this.vc, 55, 76, 3); this.vc.forEach((m, j) => T.nota('ch', m, t + hum(), this.coro, { g: .34 * kc, d: L - .1, a: .6, s: 1.3, p: (j - 1) * .45 })); if (i > .7) T.nota('ch', this.vc[0] - 12, t, this.coro, { g: .22 * kc, d: L, a: .4, s: 1.2 }); }
    // melodia: em piano quando está calmo, em cordas quando se voa, com trompas no auge
    const forte = x(.22, .55); for (const [q, m, d] of S.me[n]) { const at = t + q * b + hum(), M = r + m + 12; if (!S.cala && forte > .03) { T.nota('co', M, at, this.mel, { g: .40 * forte, d: d * b + .12, a: .14, s: .7, p: .15 }); if (i > .5) T.nota('co', M + 12, at + .01, this.mel, { g: .24 * x(.5, .85), d: d * b + .12, a: .16, s: .8, p: -.2 }); } if (forte < .8 && (!S.cala || q === 0)) T.nota('pi', M, at, this.pi, { g: .46 * (1 - forte) * (q ? .8 : 1) }); }
    // piano: arpejos largos, nunca iguais
    const kp = 1 - x(.55, .8); if (kp > .05) { const N = [...this.vz, ...this.vz.map((m) => m + 12)], P = i < .25 ? [0, 1.5, 3] : [0, .5, 1, 1.5, 2, 2.5, 3, 3.5]; let j = R() * 3 | 0; for (const q of P) { if (R() < (i < .25 ? .35 : .25)) continue; j = lim(j + (R() < .62 ? 1 : -1) * (1 + (R() < .25)), 0, N.length - 1); T.nota('pi', N[j], t + q * b + hum(), this.pi, { g: (.17 + .12 * R()) * kp, p: (R() - .5) * .8 }); } if (n % 2 === 0) T.nota('pi', bx + 12, t, this.pi, { g: .24 * kp }); }
    // violoncelos em colcheias, com o acento em 3+3+2
    const ks = x(.34, .62); if (ks > .02) { const q5 = base + 7, o = base + 12, te = base + tri[1] + 12, F = [base, q5, o, base, te, q5, o, q5], dn = (m) => { while (m > 65) m -= 12; while (m < 41) m += 12; return m; }, seis = i > .74; for (let j = 0; j < 8; j++) { const f = j === 0 || j === 3 || j === 6 ? 1 : .62; T.nota('sp', dn(F[j] - 12), t + j * b / 2 + hum() * .4, this.cor, { g: .62 * ks * f, p: -.25 + .1 * (j % 3) }); if (seis) T.nota('sp', dn(F[j]), t + (j + .5) * b / 2 + hum() * .4, this.cor, { g: .30 * ks, p: .3 }); } }
    // trompas: um crescendo de dois em dois compassos, que chega ao acorde seguinte
    const kt = x(.52, .85); if (kt > .02 && n % 2 === 1) { const at = t + D - 2.7 - .02 * R(), pb = r + prox[0]; for (const m of [pb - 12, pb - 5, pb]) { let M = m; while (M > 62) M -= 12; while (M < 36) M += 12; T.nota('tr', M, Math.max(at, t), this.met, { g: .46 * kt, p: (M % 3 - 1) * .3 }); } }
    // tambores e pratos
    const kb = x(.46, .8); if (kb > .02) { if (n % 2 === 0 || i > .8) T.som('bum', t, this.per, { g: .75 * kb }); if (i > .62) { const P = n % 4 === 3 ? [[0, 1], [1.5, .7], [2, .5], [2.5, .8], [3, .6], [3.25, .7], [3.5, .8], [3.75, 1]] : [[0, .9], [1.5, .6], [2.5, .75], [3.5, .4]]; for (const [q, g] of P) T.som(q % 1 ? 'tam2' : 'tam1', t + q * b + hum() * .5, this.per, { g: .52 * x(.62, .9) * g * (.9 + .2 * R()), p: q % 1 ? .3 : -.2, r: .97 + .06 * R() }); } }
    if (n === 7 && i > .42) T.som('sobe', t + D - 3.9, this.per, { g: .30 * x(.42, .8) }); if (n === 0 && this.comp && i > .55) T.som('prato', t, this.per, { g: .34 * x(.55, .85) });
  }
  para(t) { }
}

const PH = [0, 1, 3, 5, 7, 8, 10], PROG = [[0, 0, 8, 10], [0, 0, 5, 3], [0, 1, 0, 10], [0, 8, 5, 10]];
export class Tecno {
  constructor(c, B, sai, sala, semente = 1) {
    this.c = c; this.T = new Toca(c, B); this.R = sorte(semente); this.bpm = 130; this.b = 60 / 130; this.p = this.b / 4; this.comp = 0; this.t = 0; this.i = 0; this.E = 0; this.desde = 0;
    const G = (g, ...para) => { const n = c.createGain(); n.gain.value = g; for (const x of para) n.connect(x); return n; }, F = (tp, f, q = .5) => { const n = c.createBiquadFilter(); n.type = tp; n.frequency.value = f; n.Q.value = q; return n; };
    this.porta = F('lowpass', 420, .8); this.porta.connect(sai); this.sala = G(1, sala); this.rs = G(.5, this.sala);
    this.bo = G(.87, this.porta); this.duck = G(1, this.porta); const dr = G(.35, this.sala); this.duck.connect(dr);
    this.bat = G(.68, this.porta); this.bat.connect(G(.10, this.sala)); this.bf = F('lowpass', 500, 2.2); this.bf.connect(this.duck); this.sint = G(2, this.duck); this.man = F('lowpass', 1200); this.man.connect(G(.62, this.duck));
    // eco a três semicolcheias, de um lado para o outro
    const d1 = c.createDelay(2), d2 = c.createDelay(2), fb = G(.46), lf = F('lowpass', 3200), hf = F('highpass', 320); d1.delayTime.value = d2.delayTime.value = this.p * 3; this.eco = G(.42, d1); d1.connect(d2); d2.connect(fb); fb.connect(lf); lf.connect(hf); hf.connect(d1); const pn = (x, v) => { if (!c.createStereoPanner) return x.connect(this.duck); const q = c.createStereoPanner(); q.pan.value = v; x.connect(q); q.connect(this.duck); }; pn(d1, -.75); pn(d2, .75); d2.connect(G(.3, this.sala)); this.novoTema();
  }
  inicio(t) { this.t = t; this.comp = 0; this.E = 0; this.desde = 0; }
  /** padrões novos: o que muda de 16 em 16 compassos para nunca cansar */
  novoTema() {
    const R = this.R, eu = (k, n, r) => Array.from({ length: n }, (_, i) => ((i + r) * k) % n < k); this.prog = PROG[R() * PROG.length | 0]; this.fer = [0, 1, 2, 3].map((j) => [`fe${1 + (R() * 4 | 0)}`, eu([3, 5, 7, 3][j] + (R() * 2 | 0), 16, R() * 16 | 0), .8 + R() * .5]); this.baixo = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? null : R() < .84 ? [R() < .70 ? 0 : [1, 10, 7, 12, 3][R() * 5 | 0], .7 + .3 * R()] : null));
    this.acido = Array.from({ length: 16 }, () => (R() < .70 ? [PH[R() * 5 | 0] + (R() < .22 ? 12 : 0), R() < .3, R() < .28] : null)); this.arp = Array.from({ length: R() < .5 ? 16 : 12 }, () => (R() < .62 ? [0, 3, 7, 10, 12, 15, 19][R() * 7 | 0] : null)); this.golpe = [[3, 11], [6, 14], [2, 7, 13], [3, 6, 11]][R() * 4 | 0]; this.usa = R() < .5 ? 'acido' : 'arp';
  }
  agenda(ate, e) {
    const c = this.c, n = c.currentTime, i = e.i; this.porta.frequency.setTargetAtTime(Math.min(19000, 330 * 2 ** (6 * lim(i * 1.55 + .10 * (this.E > 1)))), n, .5); this.porta.Q.setTargetAtTime(mist(1.1, .3, i), n, .5); this.bf.frequency.setTargetAtTime(180 + 1500 * i * i + 160 * Math.sin(n * .21), n, .4); this.man.frequency.setTargetAtTime(700 + 3800 * i + 400 * Math.sin(n * .13), n, .6); this.rs.gain.setTargetAtTime(.7 - .4 * i, n, .8);
    while (this.t < ate) { this.i += (i - this.i) * .5; this.compasso(this.t, e); this.t += this.b * 4; this.comp++; }
  }
  compasso(t, e) {
    const T = this.T, R = this.R, p = this.p, i = this.i, k = this.comp, n8 = k % 8, x = (a, z) => lim((i - a) / (z - a));
    // nível: 0 longe, 1 bombo e grave, 2 tudo a andar, 3 auge. Sobe de 4 em 4 compassos, desce de 2 em 2
    const quer = i < .12 ? 0 : i < .34 ? 1 : i < .66 ? 2 : 3; if (this.q > 0) this.q--; if (!this.q) { if (quer > this.E && k % 4 === 0) { this.E = quer; if (quer === 3) T.som('queda', t, [this.bo, this.sala], { g: .55 }); } else if (quer < this.E && k % 2 === 0) this.E = quer; }
    if (k % 16 === 0 && k) { this.novoTema(); } if (++this.desde > 40 && n8 === 0 && this.E > 1) { this.desde = 0; this.q = 8; this.quebra = k; } // de vez em quando, uma quebra: o bombo sai, a tensão sobe e volta tudo de uma vez
    const br = this.q > 0, qb = br ? k - this.quebra : 0, E = this.E, ult = n8 === 7, r = this.prog[(k / 4 | 0) % 4];
    if (br && qb === 6) T.som('sobe', t, this.bat, { g: .42 }); if (br && qb === 0) T.som('queda', t, [this.bo, this.sala], { g: .30 }); if (!br && k && this.quebra === k - 8) { T.som('queda', t, [this.bo, this.sala], { g: .62 }); T.som('ha', t, this.bat, { g: .5, r: .7 }); }
    for (let s = 0; s < 16; s++) {
      const at = t + s * p + (s % 2 ? p * .10 : 0), h = () => .85 + .3 * R(); const bombo = s % 4 === 0 && !br && !(ult && E > 1 && s === 12 && (k >> 3) % 2);
      if (bombo) { T.som('bo', at, this.bo, { g: [.30, .58, .70, .78][E] }); const g = this.duck.gain; g.setValueAtTime(.16 + .3 * (1 - x(0, .3)), at); g.linearRampToValueAtTime(1, at + this.b * .62); if (E > 0) T.som('rib', at, this.bo, { g: .40 * mist(.6, 1, i) }); }
      if (br && qb >= 6 && (qb === 7 || s % 2 === 0) && s % (qb === 7 ? 1 : 2) === 0) T.som('pl', at, this.bat, { g: .10 + .22 * ((qb - 6) * 16 + s) / 32 });
      if (E > 0 || br) { if (!br || qb > 3) T.som(R() < .7 ? 'hf' : 'hf2', at, this.bat, { g: (s % 4 === 2 ? .30 : s % 2 ? .13 : .20) * h() * mist(.5, 1, x(.1, .5)), p: (s % 2 ? .25 : -.15) }); }
      if (E > 1 && !br && s % 4 === 2) T.som('ha', at, this.bat, { g: .30 * h(), p: .1 }); if (E > 1 && !br && (s === 4 || s === 12)) T.som('pl', at, this.bat, { g: .46 }); if (E > 2 && !br && s % 4 === 2) T.som('rd', at, this.bat, { g: .26, p: -.3 }); if (E > 1 && ult && s > 11 && !br) T.som(s % 2 ? 'to2' : 'to1', at, this.bat, { g: .34, p: s % 2 ? .3 : -.3 }); if (E > 0 && s === 7 && k % 2) T.som('ar', at, this.bat, { g: .24, p: .4 });
      this.fer.forEach(([f, pt, rr], j) => { if (j < E + 1 && pt[s] && (j || k % 2)) T.som(f, at, [this.bat, ...(j % 2 ? [this.eco] : [])], { g: (.11 + .05 * E) * h() * (br ? .6 : 1), r: rr, p: [-.6, .55, -.3, .7][j] }); });
      const B = this.baixo[s]; if (B && !br && E > 0) T.nota('re', 29 + (r > 6 ? r - 12 : r) + B[0], at, this.bf, { g: .50 * B[1], d: p * .82, a: .004, s: .03 });
      const A = this.acido[s]; if (A && (br || (E > 1 && (this.usa === 'acido' || E > 2)))) { const m = 41 + (r > 6 ? r - 12 : r) + A[0], ab = br ? qb / 8 : i, f0 = 220 + 520 * ab, pk = f0 * (A[1] ? 9 : 4.6) * (.7 + .5 * Math.sin(k * .7 + s * .2)); T.nota('se', m, at, [this.sint, this.eco], { g: (br ? .10 + .12 * ab : .17) * (A[1] ? 1.25 : 1), d: p * (A[2] ? 1.5 : .7), a: .003, s: .03, fc: Math.max(200, pk), q: 11, fx: (f, u) => f.exponentialRampToValueAtTime(f0, u + p * (A[1] ? 1.8 : 1.1)) }); }
      const N = this.arp[(s + k * 16) % this.arp.length]; if (N !== null && (br ? qb > 1 : E > 1 && (this.usa === 'arp' || E > 2) || E === 0 && s % 4 === 1)) T.nota('de', 65 + (r > 6 ? r - 12 : r) + N, at, [this.sint, this.eco], { g: (E ? .15 : .10) * h() * (br ? .4 + qb / 10 : 1), p: Math.sin(s * 1.7) * .5 });
      if (this.golpe.includes(s) && (E > 0 || br) && (k % 4 < 3 || s < 8)) T.som('ac1', at, [this.sint, this.eco], { g: (.17 + .07 * E) * h() * (br ? .7 : 1), r: 2 ** ((r > 6 ? r - 12 : r) / 12), p: s % 2 ? .3 : -.3 });
    }
    // manto: um acorde escuro de quatro em quatro compassos
    if (k % 4 === 0) { const D = this.b * 16, q = r > 6 ? r - 12 : r, tr = [0, 5, 8, 1].includes(r) && r ? [0, 4, 7, 11] : r === 10 || r === 3 ? [0, 4, 7, 14] : [0, 3, 7, 14]; tr.forEach((m, j) => { let M = 53 + q + m; while (M > 72) M -= 12; T.nota('ma', M, t, this.man, { g: .30 * (br ? 1.3 : 1) * (E ? 1 : 1.25), d: D, a: 1.1, s: 1.6, p: (j - 1.5) * .4 }); }); T.nota('ma', 41 + q, t, this.man, { g: .26, d: D, a: 1.1, s: 1.4 }); }
    if (br && qb === 2) T.som('si', t, [this.man, this.eco], { g: .10, d: this.b * 14, a: 2, s: 1.5, r: 2 ** (([0, 7, -5][R() * 3 | 0]) / 12) });
  }
}
