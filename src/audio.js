// Motor de som. Os sons vêm dos bancos de docs/som (feitos em tools/som); aqui decide-se o que se ouve, de onde e em que espaço.
//   efeitos: um toque de cada vez, com lugar, distância e variações; ambiente: laços que sobem e descem; música: src/musica.js
import { banco, larga } from './banco.js'; import { salas } from './salas.js'; import { transito } from './buzinas.js'; import { motores, BASE } from './motores.js'; import { bichos } from './bichosons.js'; import { Epica, Tecno, Toca } from './musica.js';
const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, VOL = { musica: .88, efeitos: .80, ambiente: .56 };
// evento do jogo -> [família de sons, ganho em função da força k, velocidade, quanto vai para o espaço]
const FEITO = { portaCarro: ['pcarro', (k) => .75 * k, () => 1, .25], batida: ['choque', (k) => .20 + .80 * k, (k) => 1.22 - .34 * k, .6], tombo: ['tomba', (k) => .25 + .75 * k, (k) => 1.15 - .25 * k, .5] };
const EF = {
  boost: [['acelera', (k) => .30 + .62 * k, (k) => .92 + .16 * k, .5]], takeoff: [['descola', (k) => .30 + .55 * k, (k) => .95 + .12 * k, .5]], toque: [['raspa', (k) => .35 + .65 * k, () => 1, .6], ['mao', () => .6, () => .8, .3]],
  vira: [['vira', (k) => .35 + .45 * k, (k) => .92 + .15 * k, .3]], curva: [['saida', (k) => .35 + .50 * k, (k) => .9 + .2 * k, .5]], som: [['estrondo', (k) => .55 + .45 * k, () => 1, .8]], cai: [['cai', () => .6, () => 1, .3]], apanha: [['acelera', (k) => .35 + .55 * k, () => .85, .5], ['tecido', () => .6, () => .8, .2]],
  roll: [['roda', () => .55, () => 1, .3]], agua: [['agua', (k) => .30 + .70 * k, (k) => 1.25 - .4 * k, .3]], hit: [['aterra', (k) => .35 + .55 * k, () => .9, .5], ['mao', (k) => .5 + .3 * k, () => .9, .3]],
  chapa: [['chapa', (k) => .30 + .60 * k, () => 1, .5]], alarme: [['alarme', (k) => .62 * k, () => 1, .8]], toldo: [['toldo', (k) => .35 + .50 * k, () => 1, .4]], pano: [['pano', (k) => .25 + .45 * k, () => 1, .3]], cordao: [['luz', (k) => .3 + .5 * k, () => 1, .5]], asas: [['asas', (k) => .75 * k, () => 1, .4]], papel: [['papel', (k) => .6 * k, () => 1, .2]],
  nave: [['nave', (k) => .75 * k, () => 1, .5]], porta: [['porta', (k) => .9 * k, () => 1, .6]], fecha: [['porta', (k) => .8 * k, () => .841, .6]], portaE: [['mono', (k) => .9 * k, () => 1, .6]], fechaE: [['mono', (k) => .8 * k, () => .794, .6]], sinoIgreja: [['sino', (k) => .8 * k, () => 1, .9]], gaivota: [['gaivota', (k) => .7 * k, () => 1, .5]], mood: [['mudanca', () => .55, () => 1, .5]],
};
export class Sound {
  constructor() { this.on = true; this.toca = true; /* a música tem interruptor próprio */ this.ready = false; this.vol = { musica: .7, efeitos: .8, ambiente: .8 }; this.L = {}; this.ult = {}; this.ouv = { x: 0, y: 0, z: 0, yaw: 0 }; this.modo = 0; this.mi = 0; this.ma = 0; this.tu = -1; this.lugar = {}; this.pausado = 0; }
  /** descarrega e descodifica antes de ser preciso; não precisa de toque no ecrã */
  prepara() { return this.prep ||= Promise.allSettled([banco('efeitos').then((B) => { this.Be = B; }), banco('ambiente').then((B) => { this.Ba = B; }), banco('rua').then((B) => { this.Br = B; })]).then((r) => { if (r.some((x) => x.status === 'rejected')) { this.prep = null; setTimeout(() => this.prepara(), 12000); } this.liga(); }); }
  start(c0) {
    if (this.ready) { if (this.c.state !== 'running') this.c.resume?.()?.catch?.(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C && !c0) return;
    try {
      const c = this.c = c0 || new C(); const G = this.G = (g, ...p) => { const n = c.createGain(); n.gain.value = g; for (const x of p) n.connect(x); return n; }, F = (tp, f, q = .5) => { const n = c.createBiquadFilter(); n.type = tp; n.frequency.value = f; n.Q.value = q; return n; };
      const l = c.createDynamicsCompressor(); l.threshold.value = -7; l.knee.value = 5; l.ratio.value = 10; l.attack.value = .003; l.release.value = .16; l.connect(c.destination); const m = this.m = G(0, l); m.gain.setTargetAtTime(this.on ? .8 : 0, c.currentTime, c0 ? .01 : .5);
      const S = salas(c), cv = (b, g) => { const v = c.createConvolver(); v.buffer = b; const o = G(g, m); v.connect(o); return v; }; this.gr = cv(S.grande, .55); this.ru = cv(S.rua, .5);
      this.bM = G(0, m); this.sM = G(0, this.gr); this.pf = F('lowpass', 20000, .4); this.pf.connect(this.bM); this.bE = G(0, m); this.eR = G(.1, this.ru); this.eG = G(0, this.gr); this.bER = G(1, this.eR, this.eG); this.bU = G(.7, m); this.bA = G(0, m); this.aF = F('lowpass', 20000, .3); this.aF.connect(this.bA); this.aG = G(0, this.gr); this.bA.connect(this.aG);
      this.ready = true; this.volumes(true); if (!c0) { c.resume?.()?.catch?.(() => {}); this.rel = setInterval(() => this.marca(), 120); } this.prepara(); this.liga();
    } catch (e) { this.ready = false; console.warn('som', e); }
  }
  bichos() { if (this.pbi || !this.ready) return; this.pbi = bichos(this.c).then((B) => { this.tbi = new Toca(this.c, B); }).catch(() => { this.pbi = null; }); }
  bicho(e, k, pos, r = 1) { if (!this.tbi) return this.bichos(); this.efeito(e, k, r, pos, .4, 0, this.tbi); }
  /** motores e pneus: fazem-se aos bocados, quando se está ao pé de um carro */
  motores() { if (this.pm || !this.ready) return; this.pm = motores(this.c).then((B) => { this.tm = new Toca(this.c, B); }).catch(() => { this.pm = null; }); }
  /** a música das discotecas só vem quando há uma por perto */
  clube() { if (this.Bb || this.pb) return; this.pb = banco('clube').then((B) => { this.Bb = B; this.liga(); }).catch(() => setTimeout(() => { this.pb = null; }, 15000)); }
  liga() { if (!this.ready) return; if (this.Bb && !this.tb) this.tb = new Toca(this.c, this.Bb); if (this.Be && !this.te) this.te = new Toca(this.c, this.Be); if (this.Ba && !this.ta) this.ta = new Toca(this.c, this.Ba); if (this.Br && !this.tr) this.tr = new Toca(this.c, this.Br); this.tc ||= new Toca(this.c, transito(this.c)); }
  /** a música tapa o som de outras aplicações; sem ela, o jogo mistura-se com o que estiver a tocar */
  sessao() { try { if (navigator.audioSession) navigator.audioSession.type = this.vol.musica > 0 && this.on && this.toca ? 'playback' : 'ambient'; } catch {} }
  volumes(ja) { this.sessao(); if (!this.ready) return; const t = this.c.currentTime, k = ja ? .01 : .08, v = (n) => VOL[n] * this.vol[n] ** 1.6; { const g = v('musica') * (this.pausado ? .75 : 1) * (this.baixa ?? 1); this.bM.gain.setTargetAtTime(g, t, k); this.sM.gain.setTargetAtTime(g, t, k); } this.bE.gain.setTargetAtTime(v('efeitos'), t, k); this.bER.gain.setTargetAtTime(v('efeitos'), t, k); this.bU.gain.setTargetAtTime(.75 * this.vol.efeitos ** 1.6, t, k); this.bA.gain.setTargetAtTime(v('ambiente') * (this.pausado ? .35 : 1), t, k); }
  volume(n, v) { this.vol[n] = lim(v); this.volumes(); }
  /** na Pausa a música afasta-se; no separador do som ouve-se inteira, para se acertar o volume */
  pausa(v, inteira) { this.pausado = v && !inteira ? 1 : 0; if (!this.ready) return; this.volumes(); this.pf.frequency.setTargetAtTime(this.pausado ? 1100 : 20000, this.c.currentTime, .18); }
  hush(v) { if (this.ready) (v ? this.c.suspend?.() : this.c.resume?.())?.catch?.(() => {}); }
  mute(v) { this.on = !v; this.sessao(); if (this.ready) this.m.gain.setTargetAtTime(v ? 0 : .8, this.c.currentTime, .12); }
  get calado() { return this.ready && this.on && this.c.state !== 'running'; }
  // --- música
  async poeMusica(q) {
    if (this.mq === q) return; this.mq = q; const v = this.mus, t = this.c.currentTime; this.mus = null; if (v) { v.g.gain.setTargetAtTime(0, t, .7); v.r.gain.setTargetAtTime(0, t, .7); setTimeout(() => { v.g.disconnect(); v.r.disconnect(); }, 7000); } if (!q) return;
    try { const B = await banco(q === 'tecno' ? 'techno' : 'orquestra'); if (this.mq !== q) return; const n = this.c.currentTime, g = this.G(0, this.pf), r = this.G(0, this.sM); g.gain.setTargetAtTime(q === 'tecno' ? .92 : 1, n + .1, .9); r.gain.setTargetAtTime(1, n + .1, .9); const M = new (q === 'tecno' ? Tecno : Epica)(this.c, B, g, r, this.semente ?? (Math.random() * 1e9 | 0)); M.inicio(n + .25); this.mus = { M, g, r }; larga(q === 'tecno' ? 'orquestra' : 'techno'); } catch { this.mq = null; this.espera = this.c.currentTime + 15; }
  }
  marca(adiante = 1.) {
    if (!this.ready || (this.c.state !== 'running' && !this.fora)) return; const t = this.c.currentTime; if (!(this.espera > t)) this.poeMusica(this.vol.musica > 0 && this.on && this.toca ? ((this.eletrica || 0) > .5 ? 'tecno' : 'epica') : null); const M = this.mus?.M; if (!M) return; if (M.t < t) M.t = t + .1; M.agenda(t + adiante, { i: this.mi, alto: this.ma, modo: Math.min(2, this.modo) });
  }
  // --- efeitos
  qual(f, T = this.te) { let n = 0; while (T.B.sons[f + (n + 1)]) n++; if (!n) return T.B.sons[f] ? f : null; let i = Math.random() * n | 0; if (n > 1 && i === this.ult[f]) i = (i + 1) % n; this.ult[f] = i; return f + (i + 1); }
  /** onde está, em relação à câmara: lado, força e agudos que chegam */
  onde(p) { if (!p) return { p: 0, g: 1, fc: 0 }; const o = this.ouv, x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, d = Math.hypot(x, y, z), h = Math.hypot(x, z), a = Math.atan2(x, z) - o.yaw; return { p: h > .3 ? lim(-Math.sin(a) * Math.min(1, h / 5) * .85, -1, 1) : 0, g: 1 / (1 + (d / 14) ** 1.35), fc: d > 25 || Math.cos(a) < -.2 && d > 4 ? Math.max(700, 15000 / (1 + d / 45)) : 0 }; }
  /** cor escolhe o tom da buzina de cada carro */
  buzina(pos, cor = .5) { this.efeito('buzina', .85, .92 + .2 * cor, pos, .5, 0, this.tc); }
  efeito(f, g, r = 1, pos = null, esp = .3, at = 0, T = this.te) { if (!this.te || this.c.state !== 'running' && !this.fora || g < .004) return; const k = this.qual(f, T); if (!k) return; const L = this.onde(pos), t = this.c.currentTime + .004 + at; if (g * L.g < .004) return; const e = this.G(esp, this.bER); T.som(k, t, [this.bE, e], { g: g * L.g, r: r * (.965 + .07 * Math.random()), p: L.p, fc: L.fc }); if (!this.fora) setTimeout(() => e.disconnect(), 9000); }
  /** passos: o som é o do chão que se pisa */
  passo(k, chao, g = 1) { const f = { neve: 'neve', relva: 'relva', molhado: 'molha', metal: 'metal' }[chao] || 'betao'; this.efeito(f, (.34 + .36 * k) * g, .92 + .12 * k, null, .45); if (k > .5 && Math.random() < .5) this.efeito('tecido', .10 + .10 * k, 1.1, null, .1); }
  ui(n) { if (this.te && this.on && this.c.state === 'running') this.te.som('ui' + n, this.c.currentTime + .002, this.bU, { g: 1, r: 1 }); }
  play(e, k = .5, pos = null) {
    if (!this.te) return; if (FEITO[e]) { const [f, g, r, s] = FEITO[e]; if (this.tm) this.efeito(f, g(k), r(k), pos, s, 0, this.tm); return; } if (e === 'step') return this.passo(k, this.chao); if (e === 'land') { if (k > .8) { this.efeito('impacto', .85, 1, null, .8); this.mexe = 1; } else { this.efeito('aterra', .25 + .55 * k, 1.05 - .15 * k, null, .5); this.passo(.5 + k * .5, this.chao, .8); } return; }
    if (e === 'trovao') { this.efeito(k > .7 ? 'tperto' : k > .35 ? 'tmeio' : 'tlonge', .35 + .65 * k, .9 + .2 * Math.random(), null, .5); if (k > .6 && this.ready) { const g = this.pf.frequency; g.setTargetAtTime(2200, this.c.currentTime, .05); g.setTargetAtTime(20000, this.c.currentTime + .9, .6); } return; }
    if (e === 'takeoff' && k > .8) this.efeito('impacto', .35, 1.25, null, .6); if (e === 'boost' && this.mus?.M && k > .6) this.mexe = 1; for (const [f, g, r, s] of EF[e] || []) this.efeito(f, g(k), r(k), pos, s);
  }
  // --- ambiente: cada laço nasce quando é preciso e sai quando deixa de se ouvir
  laco(k, g, r = 1, t = this.c.currentTime, tc = .22) {
    let l = this.L[k]; if (!l) { if (g < .003 || !this.ta || /^mot|^chia/.test(k) && !this.tm) return; const v = this.G(0, this.aF), n = (k === 'carro' || k === 'fluxo' || k === 'vozes' ? this.tc : /^mot|^chia/.test(k) ? this.tm : this.ta).som(k, t, v, { g: 1, r }); if (!n) return; l = this.L[k] = { n, v, g: 0, r, s: 0 }; }
    if (g < .003) { g = 0; if (l.g > 0) { l.v.gain.setTargetAtTime(0, t, tc); l.g = 0; l.s = t; } else if (t - l.s > tc * 8 + 1) { l.n.stop(); l.n.disconnect(); l.v.disconnect(); delete this.L[k]; } return; } l.s = t;
    if (Math.abs(g - l.g) > .015 * l.g) { l.g = g; l.v.gain.setTargetAtTime(g, t, tc); } if (Math.abs(r - l.r) > .004) { l.r = r; l.n.playbackRate.setTargetAtTime(r, t, tc); }
  }
  /** uma vez por imagem; o som em si só é mexido vinte vezes por segundo */
  update(speed, alt, near, air) {
    if (!this.ready || this.c.state !== 'running' && !this.fora) return; const t = this.c.currentTime, dt = t - this.tu; if (dt < .05 && dt >= 0) return; this.tu = t; const D = this.tu0 === undefined ? .05 : Math.min(.5, Math.max(.01, dt)); this.tu0 = 1;
    const U = this.pessoa || {}, W = this.tempo || {}, Q = this.lugar, s = Math.min(1.25, speed / 85) * (U.modo === 'drive' ? U.aberto ? .9 : .42 : 1), P = this.pericia || {}, b = P.b || 0, ra = P.r || 0, ele = this.eletrica || 0, dentro = Q.dentro ? 1 : 0, ab = 1 - .75 * dentro, pr = near < 14 && speed > 8 ? 1 - near / 14 : 0, chuva = W.c || 0, vn = W.v ?? .35, raj = .6 + .4 * Math.sin(t * .7) * Math.sin(t * .23 + 1), L = (...a) => this.laco(...a);
    // força da música: sobe depressa quando se acelera e cai devagar
    { const parado = U.modo === 'sit' ? .03 : U.modo === 'drive' ? .10 + .55 * Math.min(1, speed / 60) : U.modo === 'ground' ? .05 + Math.min(.06, speed * .012) : .15; let q = air ? lim(.15 + .80 * s ** .9 + .22 * b + .18 * ra) : parado; if (U.cai) q = Math.max(q, .55); this.mi += (q - this.mi) * (1 - Math.exp(-D / (q > this.mi ? 2.1 : 6))); if (this.mexe) { this.mexe = 0; this.mi = Math.min(1, this.mi + .12); } this.ma += (suave(500, 1500, alt) - this.ma) * (1 - Math.exp(-D / 3)); }
    // vento: grave, ar nos ouvidos, silvo e o casaco a bater
    const alta = Math.min(1, alt / 900); L('vgrave', ((.07 + .10 * alta) * (.5 + vn) + .38 * s) * ab, .88 + .30 * s); L('var', (.44 * s ** 1.35 + .28 * pr * s + .06 * alta + .13 * Math.max(0, vn - .45) * raj) * ab, .82 + .45 * s + .12 * pr); L('vsilvo', (.34 * Math.max(0, s - .22) ** 1.5 + .16 * b + .22 * ra), .78 + .42 * s + .15 * ra, t, .15); L('vpano', air ? (.40 * suave(.06, .55, s) * (1 - .35 * suave(.7, 1.2, s)) + .05) : .10 * Math.max(0, vn - .5) * raj * ab, .62 + .85 * s, t, .15);
    L('chuva', chuva * (.42 + .10 * raj) * (dentro ? .45 : 1), 1, t, .5); L('pingos', chuva * .34 * (dentro ? 0 : 1) * (1 - .55 * Math.min(1, s * 1.4)), 1, t, .4); L('vapor', (this.vapor || 0) * .30); L('vidros', (this.vidros || 0) * .60, .95 + .1 * raj, t, .06);
    { const q = this.carro; L('carro', q ? .50 * (.18 + .82 * Math.min(1, q.v / 12)) / (1 + (Math.max(0, q.d - 1) / 6.5) ** 1.7) * ab : 0, .72 + .42 * Math.min(1.2, (q?.v || 0) / 12) - (q?.t === 5 ? .16 : 0), t, .12); }
    { // o motor do carro que se conduz: a rotação cruza as duas camadas e o acelerador dá-lhe corpo
      const m = this.motor, n = m ? m.t : -1; for (let i = 0; i < 5; i++) if (i !== n && this.L['mot' + i + 'a']) { L('mot' + i + 'a', 0); L('mot' + i + 'b', 0); }
      if (m) { const el = m.t === 3, R = el ? 700 + 7600 * m.r : [900, 760, 1000, 0, 680][m.t] + [5600, 5600, 7600, 0, 3300][m.t] * m.r, x = suave(2100, 3700, R), g = (el ? .16 + .34 * m.r : .30 + .34 * m.r) * (.55 + .45 * m.g) * (U.aberto ? 1.1 : .9) * m.e; L('mot' + n + 'a', g * Math.sqrt(1 - x), R / BASE[0], t, .05); L('mot' + n + 'b', g * Math.sqrt(x) * .92, R / BASE[1], t, .05); } L('chia', m ? .62 * m.d ** 1.4 * suave(1, 9, m.v) : 0, m ? .82 + .22 * Math.min(1, m.v / 35) : 1, t, .06); if (m) L('carro', .30 * Math.min(1, m.v / 22), .7 + .5 * Math.min(1.3, m.v / 40), t, .12);
    }
    L('fluxo', .22 * (this.fluxo || 0) * ab, .58 + .10 * (this.fluxo || 0), t, .5); L('vozes', .26 * (this.povo || 0) * ab * (1 - .6 * Math.min(1, s * 2)), 1, t, .4); // a cidade a mexer: carros mais longe e gente à conversa
    // o lugar
    const ch = Math.exp(-Math.max(0, alt) / 200), rio = Q.rio || 0; L('cidade', (1 - ele) * (.05 + .17 * ch) * (alt < 1500 ? 1 : 0) * (1 - .4 * dentro), 1, t, .8); L('neon', ele * (.05 + .22 * ch) * (alt < 1500 ? 1 : 0), 1, t, .8); L('rio', rio * .42, 1 - .06 * raj, t, .5);
    { const q = this.comboio || { g: 0, v: 0 }, g = q.g * (.10 + .90 * q.v); const u = this.noTrem ? 1 : this.fontes ? 0 : 1; L('comboio', q.f ? 0 : .75 * g * u, .45 + .65 * q.v, t, .15); L('mono', q.f ? .62 * g * u : 0, .50 + .62 * q.v, t, .15); }
    // bichos: de vez em quando, e nunca a alta velocidade
    if (speed < 45 && chuva < .3) { if (rio > .15 && this.dia) { this.gv ??= t + 6; if (t > this.gv) { this.gv = t + 9 + Math.random() * 22; const o = this.ouv, a = Math.random() * 6.28; this.efeito('gaivota', .7, .92 + .2 * Math.random(), { x: o.x + Math.sin(a) * 30, y: o.y + 12, z: o.z + Math.cos(a) * 30 }, .5); } } }
    if (Q.sino && !(this.sn > t)) { this.sn = t + 75 + Math.random() * 80; const n = 2 + (Math.random() * 3 | 0), p = { ...Q.sino }, f = p.f || 1; for (let i = 0; i < n; i++) setTimeout(() => { if (this.c.state === 'running') this.efeito('sino', 1.5, f, p, .9); }, i * 2300); }
    // espaço: na rua os prédios respondem; no alto não há nada que responda; dentro da catedral tudo demora a morrer
    const rua = suave(34, 5, near) * suave(240, 40, alt), set = (p, v, k) => p.setTargetAtTime(v, t, k); if (Math.abs(rua - (this.eu ?? -1)) > .02 || Q.dentro !== this.ed) { this.eu = rua; this.ed = Q.dentro; set(this.eR.gain, (.05 + .55 * rua) * (dentro ? .3 : 1), .4); set(this.eG.gain, Q.dentro === 4 ? 1.1 : dentro ? .45 : .04, .4); set(this.aG.gain, Q.dentro === 4 ? .5 : dentro ? .2 : 0, .4); set(this.aF.frequency, dentro ? 2600 : 20000, .4); }
  }
}
