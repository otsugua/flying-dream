// O ritmo do dia: quanta gente anda na rua, quantos carros, que lojas estão abertas e onde há música, conforme a hora, o dia da semana e a cidade.
// Aqui só há contas; quem as usa é gente.js, transito.js, montras.js, fontes.js e acontece.js
import { clamp } from './util.js'; import { acaso } from './texturas.js';
export const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
// curvas ao longo de 24 horas: [hora, valor], a direito entre pontos e a dar a volta à meia-noite
const C = {
  gente: [[0, .34], [1.5, .17], [3, .06], [4.8, .05], [6, .20], [7.3, .78], [8.4, 1], [9.6, .74], [11, .66], [12.3, .92], [13.2, 1], [14.6, .74], [16.4, .82], [17.6, 1], [19, .98], [20.6, .84], [22, .70], [23.2, .48]],
  genteF: [[0, .56], [2, .34], [3.6, .12], [5.5, .05], [7.5, .14], [9.5, .52], [11.5, .84], [13, .92], [15.5, 1], [18, 1], [20, .94], [22, .84], [23.2, .68]],
  carros: [[0, .26], [1.5, .14], [3, .07], [4.6, .08], [6, .36], [7.4, .96], [8.3, 1], [9.4, .92], [10.8, .62], [12.4, .72], [14.6, .60], [16.4, .84], [17.4, 1], [18.8, 1], [20.2, .66], [22, .46], [23.2, .34]],
  carrosF: [[0, .36], [2, .20], [4, .08], [7, .12], [9.5, .38], [12, .60], [15, .66], [18.5, .76], [21, .58], [23, .44]],
  pressa: [[0, 0], [6, .3], [7.2, 1], [8.8, 1], [9.8, .25], [11.5, 0], [16.6, .1], [17.4, .65], [18.8, .5], [19.8, 0]],
  mesas: [[0, .30], [1.2, .06], [2.2, 0], [7, .05], [8.4, .38], [10.2, .32], [11.8, .62], [12.6, 1], [13.6, 1], [14.8, .48], [16.6, .60], [18.4, .80], [20.4, .92], [22.2, .76], [23.4, .48]],
  bares: [[0, 1], [1.8, .85], [2.8, .25], [3.4, 0], [16.8, 0], [18.5, .45], [20.5, .72], [22, 1]],
  elGente: [[0, .92], [2, .70], [4, .36], [5.6, .26], [7.5, .62], [9, .74], [12, .70], [15, .66], [18, .90], [20, 1], [22.5, 1]],
  elCarros: [[0, .80], [2.5, .50], [4.5, .30], [6.5, .62], [8.3, 1], [10.5, .74], [15, .72], [17.8, 1], [20, .92], [22.5, .88]],
};
export const curva = (P, h) => { const n = P.length; let i = 0; while (i < n && P[i][0] <= h) i++; const a = P[(i + n - 1) % n], b = P[i % n], d = ((b[0] - a[0]) % 24 + 24) % 24 || 24, t = ((h - a[0]) % 24 + 24) % 24 / d; return a[1] + (b[1] - a[1]) * t; };
export const FIXA = [17.7, 22.2, 8.6, 22.6]; // hora a fingir quando o dia e noite está desligado: Dourado, Noite azul, Névoa verde, Elétrica
export class Ritmo {
  constructor() { this.h = 17.7; this.sem = 6; this.el = 0; this.calc(0); }
  /** h: hora; sem: dia da semana (0 domingo); el: 1 na Elétrica; mau: chuva ou neve a cair, 0..1 */
  passa(h, sem, el, mau) { this.h = h; this.sem = sem; this.el = el; this.calc(mau); }
  calc(mau) {
    const { h, el } = this, f = this.folga = this.sem === 0 || this.sem === 6, q = (k) => curva(C[k], h);
    this.gente = (el ? q('elGente') : q(f ? 'genteF' : 'gente')) * (1 - .30 * mau); this.carros = el ? q('elCarros') : q(f ? 'carrosF' : 'carros');
    this.pressa = clamp(q('pressa') * (f ? .15 : el ? .7 : 1) + .35 * mau); this.mesas = q('mesas') * (1 - .92 * mau); this.bares = el ? Math.max(.35, q('bares')) : q('bares');
    this.fila = f ? 0 : clamp((q('carros') - .86) / .14); // hora de ponta: anda-se mais devagar
    this.feira = !el && this.sem === 0 && h > 7.6 && h < 14.2; this.madrugada = h > 2.4 && h < 5.6 ? 1 : 0;
  }
}
// ---- lojas: cada vão de montra tem um género, um horário e uma folga própria. A mesma conta está em glsl.js (loja)
// a posição na lista é o número do género (as cenas de tools/montras seguem a mesma ordem); el: só na Elétrica; lad: chão de ladrilho; mesa: põe esplanada; a -1: nunca fecha
export const LOJAS = [
  { n: 'café', lad: 1, mesa: 1, a: 7.2, f: 20.4, dom: .75, k: 6, g: .80, luz: [1, .78, .50] }, { n: 'livraria', a: 9.6, f: 19.6, dom: .25, k: 3, g: .45, luz: [1, .86, .64] }, { n: 'lavandaria', lad: 1, a: -1, f: 24, dom: 1, k: 3, g: .42, luz: [.86, .96, 1] },
  { n: 'barbearia', lad: 1, a: 9.2, f: 19.8, dom: 0, k: 3, g: .62, luz: [1, .92, .78] }, { n: 'mercearia', a: 7.4, f: 21.2, dom: .55, k: 4, g: .60, luz: [.98, .95, .82] }, { n: 'roupa', a: 9.8, f: 20.2, dom: .20, k: 4, g: .45, luz: [1, .90, .74] },
  { n: 'florista', a: 8.6, f: 19.2, dom: .45, k: 2, g: .40, luz: [.98, .92, .76] }, { n: 'discos', a: 10.4, f: 21.4, dom: .20, k: 3, g: .45, luz: [1, .72, .52] }, { n: 'bar', mesa: 1, a: 17.2, f: 2.8, dom: .60, k: 3, g: .90, luz: [1, .56, .28] }, { n: 'óptica', a: 9.2, f: 19.4, dom: 0, k: 2, g: .35, luz: [.90, .97, 1] },
  { n: 'massas', el: 1, lad: 1, mesa: 1, a: 11, f: 4.6, dom: 1, k: 8, g: .92, luz: [1, .60, .30] }, { n: 'máquinas', el: 1, a: 12, f: 5.4, dom: 1, k: 7, g: .85, luz: [.52, .42, 1] }, { n: 'peças', el: 1, a: 9, f: 23.4, dom: 1, k: 6, g: .45, luz: [.70, .95, 1] }, { n: 'bar de néon', el: 1, mesa: 1, a: 17, f: 6, dom: 1, k: 6, g: .95, luz: [1, .26, .62] }, { n: '24 horas', el: 1, lad: 1, a: -1, f: 24, dom: 1, k: 5, g: .55, luz: [.80, 1, .92] },
  { n: 'padaria', lad: 1, mesa: 1, a: 6.2, f: 20, dom: .85, k: 4, g: .72, luz: [1, .80, .52] }, { n: 'farmácia', lad: 1, a: 8.4, f: 22.4, dom: .5, k: 3, g: .45, luz: [.88, 1, .95] }, { n: 'brinquedos', a: 9.8, f: 19.8, dom: .2, k: 2, g: .55, luz: [1, .93, .78] }, { n: 'bicicletas', a: 9, f: 19.4, dom: .1, k: 3, g: .40, luz: [1, .95, .84] },
  { n: 'instrumentos', a: 10, f: 20.2, dom: .1, k: 2, g: .40, luz: [1, .80, .56] }, { n: 'aquários', a: 10, f: 20.4, dom: .2, k: 2, g: .42, luz: [.48, .84, 1] }, { n: 'ferragens', a: 8.2, f: 19, dom: 0, k: 3, g: .45, luz: [1, .90, .70] }, { n: 'gelataria', lad: 1, mesa: 1, a: 10.6, f: 23.4, dom: 1, k: 3, g: .70, luz: [1, .90, .84] },
  { n: 'robôs', el: 1, a: 9.4, f: 1.4, dom: 1, k: 4, g: .50, luz: [.66, .86, 1] }, { n: 'jardim de luz', el: 1, a: 10, f: 3, dom: 1, k: 4, g: .45, luz: [.42, 1, .82] }, { n: 'sushi', el: 1, mesa: 1, a: 11.4, f: 4, dom: 1, k: 6, g: .90, luz: [1, .58, .38] }, { n: 'tatuagens', el: 1, a: 13, f: 4.4, dom: 1, k: 4, g: .55, luz: [.92, .62, 1] }, { n: 'cápsulas', el: 1, lad: 1, a: -1, f: 24, dom: 1, k: 4, g: .50, luz: [.86, .92, 1] },
];
/** lugares de sorteio por cidade: quanto maior o k, mais lojas desse género */ export const NS = 48;
export const SORTE = [0, 1].map((el) => { const o = []; LOJAS.forEach((l, i) => { if ((l.el || 0) === el) for (let k = 0; k < l.k; k++) o.push(i); }); return Array.from({ length: NS }, (_, i) => o[Math.floor(i * o.length / NS)]); });
const f32 = Math.fround;
/** quatro números ao acaso, os mesmos que o shader lê (texturas.js) */
export const acaso4 = (x, y, z) => { const AC = acaso(), i = (((y + z * 151 + (z >> 7)) & 255) * 256 + ((x + z * 73 + (z >> 3)) & 255)) * 4; return [AC[i] / 255, AC[i + 1] / 255, AC[i + 2] / 255, AC[i + 3] / 255]; };
export const FECHADA = .11; // vãos fechados para sempre
/** que loja há no vão (id: face e posição) deste prédio */
export function lojaDe(face, q, seed, el) { const a = acaso4(face * 128 + q, 0, Math.trunc(f32(f32(seed) * 8191)) + 5), t = SORTE[el ? 1 : 0][Math.floor(a[0] * (NS - .01))]; return { t, a, morta: a[3] < FECHADA }; }
/** estore: 0 em baixo, 1 todo aberto */
export function aberta(l, h, sem) { if (l.morta) return 0; const L = LOJAS[l.t]; if (L.a < 0) return 1; if (sem === 0 && l.a[1] >= L.dom) return 0; const m = (x) => ((x % 24) + 24) % 24, d = m(h - L.a - (l.a[1] - .5) * .7), n = m(L.f - L.a) + (l.a[2] - .5) * .8; return clamp(Math.min(d, n - d) * 20); }
/** o que o shader precisa: por lugar de sorteio, género, abertura (<0 sempre aberta), duração e quantas abrem hoje; e quanta gente há lá dentro */
export function uniformes(U4, h, sem, el, gente) { SORTE[el ? 1 : 0].forEach((t, i) => { const L = LOJAS[t]; U4[i].set(t + clamp(L.g * (.35 + .75 * gente), 0, .98), L.a, (((L.f - L.a) % 24) + 24) % 24, sem === 0 ? L.dom : 2); }); }
