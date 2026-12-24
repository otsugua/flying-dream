// Voo em modo Perícia: a velocidade ganha-se a voar bem. O modo Livre não passa por aqui.
// Balanço: mergulhar dá velocidade, subir e curvar apertado gastam-na, e o que passa do cruzeiro perde-se devagar.
// Rasante: rente a paredes, à rua ou ao rio ganha-se impulso; tocar custa quase tudo.
// Curva fechada: um toque no travão a meio da curva roda depressa; quem larga já alinhado sai mais rápido.
import * as T from 'three';
import { clamp, lerp, damp, smooth } from './util.js';
export const PE = { G: 22, TETO: 185, CURVA: .55, MIN: .24 };
const d = new T.Vector3(), e = new T.Vector3(), ax = new T.Vector3();
export const novo = () => ({ t: 0, tot: 0, s0: 0, era: 0, frio: 0, toque: 0, a: 0 });
/** travão: devolve quanto trava nesta imagem. Dentro de uma curva fechada não trava, roda */
export function curva(p, dt, I, w, sp0) {
  const c = p.cf, b = I.brake || 0, on = b > .35, wl = w.length(); c.frio = Math.max(0, c.frio - dt); c.toque = Math.max(0, c.toque - dt);
  c.a = sp0 > 1 && wl > .05 ? d.copy(p.vel).divideScalar(sp0).angleTo(e.copy(w).divideScalar(wl)) : 0;
  if (on && !c.era && !c.t && c.frio <= 0 && sp0 > 24 && wl > .05 && (c.a > .22 || Math.abs(I.mx) > .45)) { c.t = 1e-4; c.tot = 0; c.s0 = sp0; p.ev('vira', clamp(sp0 / 90)); } c.era = on ? 1 : 0;
  if (!c.t) return b; c.t += dt; if ((on || c.t < PE.MIN) && c.t < PE.CURVA) return 0;
  // fim: conta quanto se rodou e se já se olha para onde se vai. Segurar de mais trava
  const q = c.t < PE.CURVA + dt && !on ? smooth(.32, .95, c.tot) * smooth(.62, .16, c.a) : 0, s = p.vel.length(); if (q > .2) { p.vel.setLength(Math.max(s, Math.min(Math.max(s, PE.TETO - 12), c.s0 * (1 + .05 * q) + 9 * q))); p.limpa = q; p.ev('curva', q); } else if (!on) p.vel.setLength(Math.max(Math.min(s, 14), s * lerp(.74, .96, q / .2))); c.t = 0; c.frio = .28; return b;
}
/** nova velocidade a partir da direção pedida w (tl: velocidade de cruzeiro que ela pede) */
export function voa(p, dt, w, tl, sp0, gas, trava, mag, solido) {
  const v = p.vel, c = p.cf; let s = sp0; if (sp0 <= 1.2) { v.lerp(w, damp(3.2, dt)); p.ras += (0 - p.ras) * damp(3, dt); return; }
  d.copy(v).divideScalar(sp0); e.copy(w).divideScalar(tl); const a = d.angleTo(e); let da = a * damp(c.t ? 7.5 : lerp(4.6, 2.5, clamp(sp0 / 80)), dt); if (c.t) da = Math.min(da, 6.8 * dt); if (a > 1e-3) { ax.crossVectors(d, e); if (ax.lengthSq() < 1e-8) ax.set(0, 1, 0); d.applyAxisAngle(ax.normalize(), da); } c.tot += da;
  // curvar: larga não custa, apertada custa muito; na curva fechada segura-se quase tudo
  const om = da / Math.max(dt, 1e-4); if (s > 20) s = 20 + (s - 20) * Math.exp(-dt * (c.t ? .22 : .80 * Math.max(0, om - .6)));
  // mergulhar e subir: troca de altura por velocidade, só quando já se vai lançado
  s -= dt * d.y * (d.y < 0 || s > tl ? PE.G : PE.G * .6) * smooth(8, 26, s);
  // rente às superfícies; a rua e a água contam menos, porque é mais fácil segui-las
  const r = c.toque > 0 ? 0 : smooth(8.5, 1.1, p.near - .5) * smooth(22, 40, s) * (solido ? 1 : .7); p.ras += (r - p.ras) * damp(r > p.ras ? 5 : 3, dt); s += 18 * Math.pow(p.ras, 1.4) * Math.max(0, 1 - s / (PE.TETO - 10)) * dt;
  if (s < tl) s = lerp(s, tl, damp(lerp(1.7, 1.25, gas), dt)); else if (!c.t) s = lerp(s, tl, damp((trava > .05 ? .5 + trava * 1.9 : .03 + .00095 * s) + .5 * (1 - clamp(mag / .6)) * (gas > 0 ? 0 : 1), dt));
  v.copy(d).multiplyScalar(Math.max(s, .1));
}
/** encostar a uma parede, à rua ou à água: k é a força com que se bate */
export function toca(p, dt, k) { const v = p.vel, c = p.cf, s = v.length(); if (s < 16) return; if (k > 1.6 && c.toque <= 0) { const q = clamp(k / 26); v.setLength(Math.max(14, s * lerp(.52, .22, q))); c.toque = .8; c.t = 0; p.ras = 0; p.ev('toque', lerp(.35, 1, q)); } else v.setLength(Math.max(14, s * Math.exp(-dt * 2.4))); }
/** desvio junto a uma parede: vira quem se distrai, mas gasta-lhe balanço */
export const desvia = (p, sp, dx, dy, dz) => { const v = p.vel, s = v.length(); if (s < 1) return; const a = Math.acos(clamp((v.x * dx + v.y * dy + v.z * dz) / s, -1, 1)); v.multiplyScalar(Math.max(14, sp * Math.exp(-1.15 * a)) / s); };
