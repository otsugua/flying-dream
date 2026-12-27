// Trânsito: carros sem condutor à vista que seguem nas faixas, guardam distância, param nos vermelhos e por quem está à frente
import * as T from 'three';
import { PX, PZ, modo, sdf } from './city.js'; import { filaRio, temPonte, ponte, temMetro, zRio, LP } from './rio.js'; import { mobilia, temMobilia, CARROS, sinal, CICLO } from './mobilia.js'; import { escondida } from './visao.js';
import { clamp, damp, wrapPi } from './util.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), FA = [2.35, 5.5], FR = 1.95, m32 = (k) => ((k % 32) + 32) % 32, R1 = 4.7;
const COM = { x: 0, z: 0 };
export class Transito {
  constructor(R) { this.R = R; this.L = []; this.n = 0; this.faixas = new Map(); }
  limpa() { this.L.length = 0; this.ja = false; }
  /** a avenida n tem chão entre estas duas cotas? */
  livre(n, z) { return modo === 1 || Math.abs(zRio(z)) > 133 || !!temPonte(n); }
  nasce(p, ja) {
    const av = Math.random() < .64, n = Math.round((av ? p.x / PX : p.z / PZ) + (Math.random() - .5) * 4.4), d = Math.random() < .5 ? 1 : -1, f = av && Math.random() < .5 ? 1 : 0, s = (av ? p.z : p.x) + (Math.random() - .5) * 560, P = av ? PZ : PX; if (!av && modo !== 1 && filaRio(n) && m32(n) !== 5) return; if (av && !this.livre(n, s)) return;
    const u = Math.abs(((s + P / 2) % P + P) % P - P / 2); if (u < 22) return; const [x, z] = this.lugar(av, n, d, f, s), D = Math.hypot(x - p.x, z - p.z); if (D > 285 || D < 9 || !ja && D < 170 && !escondida(x - this.R.org.x, 1, z - this.R.org.z, 3)) return; if (!ja && D < 60) return;
    for (const o of this.L) if (o.av === av && o.n === n && o.d === d && o.f === f && Math.abs(o.s - s) < 15) return; const q = Math.random(), t = f && q < .10 ? 5 : q < .36 ? 0 : q < .60 ? 1 : q < .76 ? 2 : q < .87 ? 3 : 4, c = CARROS[t], v0 = (t === 5 ? 8.5 : 10.5 + 4 * Math.random()) * (av ? 1 : .78);
    const k = { id: 'T' + this.n++, av, n, d, f, s, t, C: c, v: v0 * .8, v0, cor: Math.random(), x, y: 0, z, yaw: 0, pit: 0, roda: 0, trava: 0, rol: 0, arf: 0, vr: 0, va: 0, al: 0, esp: 0, novo: 1, vel: V(), arco: null, dec: '' }; const sol = (o) => ({ r: .25, t: 1, p: 0, mv: k, ...o }); const mm = (c.c0 + c.c1) / 2; k.S = t === 5 ? [sol({ hw: c.hw, hd: c.L / 2, R: Math.hypot(c.hw, c.L / 2), h0: .2, h1: c.top, m: 0 })] : [sol({ hw: c.hw, hd: c.L / 2 - .04, R: Math.hypot(c.hw, c.L / 2), h0: .15, h1: c.belt, m: 0 }), sol({ hw: c.hw * .74, hd: (c.c1 - c.c0) / 2 - (t === 3 ? .25 : .52), R: c.L / 2, h0: c.belt - .1, h1: c.top, m: mm, r: .1 })]; this.L.push(k); this.poe(k, 0); return k;
  }
  lugar(av, n, d, f, s) { return av ? [n * PX - d * FA[f], s] : [s, n * PZ + d * FR]; }
  poe(c, dt) {
    c.px = c.novo ? 0 : c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw; if (c.arco) { const a = c.arco, q = clamp(a.u / a.L), th = q * Math.PI / 2, si = Math.sin(th) * a.r, co = (1 - Math.cos(th)) * a.r; c.x = a.x + a.rx * co + a.hx * si; c.z = a.z + a.rz * co + a.hz * si; c.yaw = wrapPi(a.yaw - th); c.y = 0; c.pit = 0; } else { [c.x, c.z] = this.lugar(c.av, c.n, c.d, c.f, c.s); c.yaw = c.av ? (c.d > 0 ? 0 : Math.PI) : c.d * Math.PI / 2; let y = 0, pi = 0; if (c.av && !modo && Math.abs(zRio(c.z)) < LP) { const P = this.pt ||= new Map(); let q = P.get(c.n); if (q === undefined) P.set(c.n, q = ponte(c.n)); if (q) { const u = zRio(c.z), h = c.C.zf, a = q.h(u + h), b = q.h(u - h); y = (a + b) / 2 + .07; pi = (a - b) / (2 * h) * c.d; } } c.y = y; c.pit = pi; }
    if (c.novo) { c.px = c.x; c.pz = c.z; c.py = c.y; c.pyaw = c.yaw; c.novo = 0; } if (dt > .0005) c.vel.set((c.x - c.px) / dt, (c.y - c.py) / dt, (c.z - c.pz) / dt);
  }
  antes(dt, time) {
    const { R, L } = this, p = R.pl.pos, pl = R.pl, alvo = this.liga === 0 ? 0 : modo === 1 ? 34 : 66; this.t = time; dt = Math.min(dt, .05); const inicio = !this.ja; this.ja = L.length > alvo * .3; let k = inicio ? 60 : 3; if (p.y < 420) while (k-- > 0 && L.length < alvo) this.nasce(p, inicio);
    for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; if (c !== pl.carro && (Math.hypot(c.x - p.x, c.z - p.z) > 330 || L.length > alvo || c.fora)) { L[i] = L[L.length - 1]; L.pop(); } }
    const F = this.faixas; F.clear(); for (const c of L) { const k = c.av + '/' + c.n + '/' + c.d + '/' + c.f; let g = F.get(k); if (!g) F.set(k, g = []); g.push(c); c.g = g; } for (const g of F.values()) g.sort((a, b) => (a.s - b.s) * a.d);
    const gente = R.gente?.naRua || [], chao = pl.mode !== 'air' && pl.feet < 9 ? 1 : p.y < 2.2 ? 1 : 0;
    for (const c of L) {
      const h = c.C.L / 2, P = c.av ? PZ : PX; let gap = 99, vl = 0; const lim = (g, v) => { if (g < gap) { gap = g; vl = v; } };
      if (!c.arco) {
        const i = c.g.indexOf(c), o = c.g[i + 1]; let og = 99; if (o) { og = (o.s - c.s) * c.d - h - o.C.L / 2 + (o.arco ? 2 : 0); lim(og, o.v); }
        // o próximo cruzamento
        const fr = c.s + c.d * h, j = c.d > 0 ? Math.ceil((fr - 3) / P) : Math.floor((fr + 3) / P), dist = (j * P - fr) * c.d, linha = dist - (c.av ? 10.9 : 15.3), a = c.av ? c.n : j, b = c.av ? j : c.n, kz = m32(b), semSinal = !modo && (kz === 6 || kz === 7), chave = a + ',' + b; 
        if (linha > -1.2 && linha < 60 && !semSinal) { if (c.dec !== chave) { c.dec = chave; c.vira = (c.f === 1 || !c.av) && c.t !== 5 && Math.random() < .24; if (c.av && !modo && !temPonte(c.n) && (kz === 5 && c.d > 0 || kz === 8 && c.d < 0)) c.vira = true; if (!c.av && c.vira && !modo && !temPonte(j) && (kz === 5 && c.d > 0 || kz === 8 && c.d < 0)) c.vira = false; if (!c.av && !modo && c.vira && (kz === 5 || kz === 8) && !this.livre(j, c.n * PZ + c.d * 30)) c.vira = false; }
          const fase = temMobilia(a, b) ? mobilia(a, b).fase : 0, e = sinal(time, fase, c.av ? 0 : 1), pode = e === 2 || e === 1 && linha < c.v * c.v / 7; if (!pode || og < (c.av ? 24 : 32) && o.v < 1.2 && og > linha) lim(Math.max(linha, .05), 0); }
        if (c.av && c.vira && c.dec === chave) for (const o of F.get('true/' + c.n + '/' + c.d + '/' + (1 - c.f)) || F.get('1/' + c.n + '/' + c.d + '/' + (1 - c.f)) || []) { const e = (o.s - c.s) * c.d; if (o.arco ? Math.abs(e) < 16 : !c.f && Math.abs(e) < 12) lim(Math.max(linha, .05), 0); } // as duas faixas viram juntas junto ao rio: passa primeiro a de fora
        if (c.vira && c.dec === chave && !semSinal) { const r = c.av ? R1 + (c.f ? 0 : FA[1] - FA[0]) : R1, alvoC = c.av ? j * PZ - c.d * FR : j * PX - c.d * FA[1], s0 = alvoC - c.d * r; c.pisca = 1; if ((s0 - c.s) * c.d < 14) lim(99, 0); if ((c.s - s0) * c.d >= 0 && (c.s - s0) * c.d < 5) { const hx = Math.sin(c.yaw), hz = Math.cos(c.yaw), rx = -hz, rz = hx; c.arco = { x: c.x, z: c.z, hx, hz, rx, rz, r, yaw: c.yaw, u: 0, L: r * Math.PI / 2, av: !c.av, n: j, d: c.av ? -c.d : c.d, f: c.av ? 0 : 1 }; } c.vm = clamp(((s0 - c.s) * c.d) * .35 + 4.6, 4.6, c.v0); } else { c.vm = c.v0; c.pisca = 0; }
      } else { c.vm = 4.8; for (const o of c.g) if (o !== c && o.arco && o.arco.n === c.arco.n && o.arco.d === c.arco.d && o.arco.u > c.arco.u) lim(o.arco.u - c.arco.u - h - o.C.L / 2, o.v); for (const o of this.faixas.get(c.arco.av + '/' + c.arco.n + '/' + c.arco.d + '/' + c.arco.f) || []) { const dx = o.x - c.x, dz = o.z - c.z, q = dx * Math.sin(c.yaw - .5) + dz * Math.cos(c.yaw - .5); if (q > 0 && Math.hypot(dx, dz) < 12) lim(Math.hypot(dx, dz) - h - o.C.L / 2, o.v); } }
      // pessoas e quem voa, se estiverem no caminho
      const si = Math.sin(c.yaw), co = Math.cos(c.yaw), D = Math.hypot(c.x - p.x, c.z - p.z), frente = (x, z, m) => { const dx = x - c.x, dz = z - c.z, l = dx * si + dz * co, q = dx * co - dz * si - (c.arco ? -l * l * .06 : 0); if (l > 0 && l < h + 16 && Math.abs(q) < c.C.hw + m) { lim(Math.max(l - h - 1.3, .02), 0); return 1; } return 0; }; if (D < 150) for (const g of gente) frente(g.x, g.z, .75); let bl = 0; if (chao && D < 30 && pl.carro !== c && pl.feet !== undefined && Math.abs((pl.mode === 'air' ? p.y - 1 : pl.feet) - c.y) < 1.2) bl = frente(p.x, p.z, .65);
      c.esp = bl && c.v < 1 ? c.esp + dt : 0; if (c.esp > 1.6 + c.cor * 2) { c.esp = -5; R.snd.buzina?.({ x: c.x, y: c.y + .8, z: c.z }, c.cor); }
      const A = c.t === 5 ? 1.1 : 1.9, B = 2.6, dv = c.v - vl, st = 1.6 + Math.max(0, c.v * .95 + c.v * dv / (2 * Math.sqrt(A * B))), q = st / Math.max(gap, .1), ac = Math.max(-9, A * (1 - Math.min(9, (c.v / Math.max(c.vm, .5)) ** 4) - q * q)); c.v = Math.max(0, c.v + ac * dt); if (gap < .6 && vl < .3) c.v = 0; c.trava = clamp(c.trava + (ac < -.7 || c.v < .15 ? 7 : -5) * dt); const u = c.v * dt; if (c.arco) { c.arco.u += u; if (c.arco.u >= c.arco.L) { const a = c.arco, e = c.arco.u - a.L; this.poe(c, 0); c.av = a.av; c.n = a.n; c.d = a.d; c.f = a.f; c.s = (a.av ? c.z : c.x) + a.d * e; c.arco = null; c.dec = ''; c.vira = false; if (c.t !== 5) c.v0 = (10.5 + 4 * c.cor) * (c.av ? 1 : .78); } } else c.s += c.d * u;
      if (c.av && !c.arco && !this.livre(c.n, c.s + c.d * h)) c.fora = 1; this.poe(c, dt); c.roda = (c.roda + u / c.C.rr) % 6.2832; const m = dt; c.va += (-90 * c.arf - 9 * c.va - ac * .55) * m; c.arf = clamp(c.arf + c.va * m, -.035, .035); c.vr += (-80 * c.rol - 7 * c.vr + (c.arco ? -c.v * c.v / c.arco.r * .35 : 0)) * m; c.rol = clamp(c.rol + c.vr * m, -.05, .05); if (c.al > 0) c.al -= dt;
    }
    // os que estão perto passam a ser sólidos que se movem
    const S = this.S ||= []; S.length = 0; for (const c of L) { if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 > 1600) continue; for (const s of c.S) { s.c = Math.cos(c.yaw); s.s = Math.sin(c.yaw); s.x = c.x + s.s * s.m; s.z = c.z + s.c * s.m; s.y0 = c.y + s.h0; s.y1 = c.y + s.h1; S.push(s); } }
  }
  desenha() {
    const { R, L } = this, org = R.org, c0 = R.cam.position, x0 = c0.x + org.x, z0 = c0.z + org.z, nt = R.noite ?? 0, luz = nt > .34 || modo === 1 || R.escuro ? 4 : 0; R.mM[0].k = R.mM[1].k = 0; let perto = 1e9, pc = null;
    for (const c of L) { const d2 = (c.x - x0) ** 2 + (c.z - z0) ** 2 + c0.y * c0.y; if (d2 > 330 * 330) continue; const al = c.al > 0 && (c.al * 2.1 % 1) > .42 ? 1 : c.pisca && (this.t * 1.5 + c.cor) % 1 > .5 ? 8 : 0, bits = al + (c.trava > .3 ? 2 : 0) + luz + 16, X = c.x - org.x, Z = c.z - org.z, dd = [[X, c.y, Z, c.yaw], [c.cor, c.t, c.roda, c.pit], [0, c.arf, c.rol, bits]]; if (d2 > 42 * 42 || R.mM[0].poe(...dd) < 0) R.mM[1].poe(...dd);
      if (d2 < 200 * 200) { R.somD(c.x, c.z, c.yaw, c.C.hw, c.C.L / 2, .34, .80, c.y); if (luz && c0.y < 90) { const s = Math.sin(c.yaw), o = Math.cos(c.yaw), l = c.C.L / 2; R.luzD(c.x + s * (l + 4.6), c.z + o * (l + 4.6), c.yaw, c.y); if (d2 < 150 * 150) for (const q of [-1, 1]) { const w = q * c.C.hw * .70; R.halD(c.x + s * (l + .05) + o * w, c.y + (c.t === 5 ? .62 : .66), c.z + o * (l + .05) - s * w, s, o, [1, .86, .62], .55 * luz / 4, .50); R.halD(c.x - s * (l + .05) + o * w, c.y + (c.t === 5 ? 1 : .76), c.z - o * (l + .05) - s * w, -s, -o, [1, .05, .03], c.trava > .3 ? .85 : .26, .40); } } }
      const D = Math.hypot(c.x - R.pl.pos.x, c.z - R.pl.pos.z, R.pl.pos.y - 1); if (D - c.v < perto) { perto = D - c.v; pc = c; this.dp = D; } }
    R.snd.carro = pc ? { d: this.dp, v: pc.v, x: pc.x, z: pc.z, t: pc.t, dop: 0 } : null;
  }
  /** a pessoa pousou ou levantou voo de cima de um carro em andamento */
  toca(c, lx, lz, k) { const m = c.t === 5 ? .35 : 1; c.va += -lz * k * .5 * m; c.vr += lx * k * .9 * m; }
}
