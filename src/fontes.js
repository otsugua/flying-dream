// Som com origem: cada música, voz ou máquina vem de um sítio. Ouve-se abafada na rua, abre-se à porta e enche a sala lá dentro.
// Há um laço por género; toca o que está mais perto e, quando outro passa a estar mais perto, o som muda-se para lá
import { aberta } from './ritmo.js'; import { corrente } from './rede.js';
const K = { 0: ['loica', .34], 2: ['maquinas', .30], 7: ['radio', .26], 8: ['jazz', .62], 10: ['loica', .36], 11: ['arcada', .34], 13: ['tecnobar', .66] };
export class Fontes {
  constructor(snd) { this.s = snd; this.V = new Map(); this.extra = []; this.t = -1; this.duck = 0; }
  /** p: jogador; dentro: id do sítio onde se está (café, bar), ou nulo */
  update(p, rua, rt, dentro) {
    const s = this.s; if (!s.ready || !s.tr || s.c.state !== 'running' && !s.fora) return; const t = s.c.currentTime; if (t - this.t < .06 && t >= this.t) return; this.t = t; const o = s.ouv, M = new Map();
    const quer = (id, k, x, y, z, g, R = 7, fc = 0, r = 1) => { const d = Math.hypot(x - o.x, y - o.y, z - o.z); if (d > 420) return; const G = R > 999 ? g / 9 : g / (1 + (d / R) ** 1.8), a = M.get(k), v = this.V.get(k); const peso = G * (v?.id === id ? 1.4 : 1); if (G > .003 && (!a || peso > a.peso)) M.set(k, { id, k, x, y, z, G, d, fc, r, peso }); };
    if (p.y < 70) { for (const q of rua.lojas || []) { const L = K[q.lj.t]; if (!L) continue; const ab = aberta(q.lj, rt.h, rt.sem); if (ab < .5 || corrente(q.x, q.z) < .5) continue; { const id = 'l' + q.px.toFixed(1) + q.pz.toFixed(1); if (id === dentro) { quer(id, L[0], q.x - q.nx * 5, 2.4, q.z - q.nz * 5, L[1] * .9, 14, 16000); continue; } } const d = Math.hypot(q.px - o.x, q.pz - o.z); quer('l' + q.px.toFixed(1) + q.pz.toFixed(1), L[0], q.px - q.nx, 1.6, q.pz - q.nz, L[1] * (q.lj.t === 8 ? .35 + .65 * rt.bares : 1) * (dentro ? .12 : 1), 6, 620 + 4200 * Math.exp(-Math.max(0, d - 1.5) / 3.2)); }
      if (rt.h > 7.5 && !dentro) for (const b of rua.bl || []) if (Math.abs(b.x + 64 - p.x) < 110 && Math.abs(b.z + 48 - p.z) < 90) for (const c of b.car) if (c.s > .965 && c.t !== 5 && !c.y) quer('c' + c.id, 'radio', c.x, 1.1, c.z, .42, 6, 2600); }
    /* o comboio passa de um lado para o outro e o eco fica nas paredes da rua */ { const q = s.comboio; if (q?.g > .003 && !s.noTrem) quer('trem', q.f ? 'mono' : 'comboio', q.x, q.y, q.z, 9 * q.g * (.10 + .90 * q.v) * (q.f ? .42 : .50) * (dentro ? .25 : 1), 1e4, 0, (q.f ? .50 : .45) + .65 * q.v); }
    for (const e of this.extra) quer(e.id, e.k, e.x, e.y, e.z, e.g, e.R || 7, e.fc || 0, e.r || 1);
    let du = 0; for (const [k, q] of M) { let v = this.V.get(k); if (v && v.id !== q.id && !v.sai) { v.sai = t; v.g.gain.setTargetAtTime(0, t, .25); } if (v?.sai) { if (t - v.sai < .9) continue; this.para(k, v); v = null; }
      const lx = q.x - o.x, lz = q.z - o.z, h = Math.hypot(lx, lz), pan = h > .3 ? Math.max(-1, Math.min(1, -Math.sin(Math.atan2(lx, lz) - o.yaw) * Math.min(1, h / 4) * .85)) : 0, fc = Math.min(q.fc || 18000, 16000 / (1 + q.d / 60));
      if (!v) { v = this.liga(k, q, pan, fc, t); if (!v) continue; } else { v.p?.pan.setTargetAtTime(pan, t, .08); v.f.frequency.setTargetAtTime(fc, t, .12); if (Math.abs(q.r - v.r) > .003) { v.r = q.r; v.n.playbackRate.setTargetAtTime(q.r, t, .1); } } v.g.gain.setTargetAtTime(q.G, t, .15); v.e.gain.setTargetAtTime((k === 'comboio' || k === 'mono' ? .6 : .25) + .5 * Math.min(1, q.d / 40), t, .3); v.u = t; if (k !== 'loica' && k !== 'maquinas' && k !== 'sirene' && k !== 'comboio' && k !== 'mono') du = Math.max(du, q.G); }
    for (const [k, v] of this.V) if (v.u !== t && !v.sai) { v.sai = t; v.g.gain.setTargetAtTime(0, t, .3); } else if (v.sai && t - v.sai > 1.6) this.para(k, v);
    // a banda sonora afasta-se quando há música a sério ali ao lado
    du = Math.min(1, du * 3.2); this.duck += (du - this.duck) * .05; if (Math.abs(this.duck - (this.dq ?? 0)) > .03) { this.dq = this.duck; s.baixa = 1 - .72 * this.duck; s.volumes(); }
  }
  liga(k, q, pan, fc, t) { const s = this.s, c = s.c, T = k === 'comboio' || k === 'mono' ? s.ta : s.tr; if (!T) return null; const g = s.G(0), f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .4; f.frequency.value = fc; const n = T.som(k, t, f, { g: 1, r: q.r }); if (!n) return null; const p = c.createStereoPanner ? c.createStereoPanner() : null; if (p) { p.pan.value = pan; f.connect(p); p.connect(g); } else f.connect(g); g.connect(s.bE); const e = s.G(.3, s.bER); g.connect(e); const v = { id: q.id, n, g, f, p, e, r: q.r, u: t }; this.V.set(k, v); return v; }
  para(k, v) { try { v.n.stop(); } catch {} for (const x of [v.n, v.g, v.f, v.p, v.e]) x?.disconnect(); this.V.delete(k); }
}
