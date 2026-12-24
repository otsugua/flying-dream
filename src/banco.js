// Vai buscar os bancos de som a docs/som. Um estalo no princípio de cada ficheiro diz quanto o descodificador o atrasou.
import IND from './som.json';
const V = {}, C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
export function banco(nome) {
  if (V[nome]) return V[nome]; const I = IND[nome];
  return V[nome] = (async () => {
    const r = await fetch('som/' + I.f); if (!r.ok) throw new Error('som ' + r.status); const a = await r.arrayBuffer();
    const x = new C(I.ch, 1, I.sr), b = await new Promise((s, n) => { const p = x.decodeAudioData(a, s, n); p?.then?.(s, n); }); // descodifica à taxa do ficheiro, para gastar menos memória
    const d = b.getChannelData(0), n = Math.min(d.length, I.sr * .29 | 0); let m = 0, k = 0; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > m) { m = v; k = i; } } return { b, d: m > .2 ? k / I.sr - .1 : 0, sons: I.sons };
  })().catch((e) => { delete V[nome]; throw e; });
}
export const larga = (nome) => { delete V[nome]; };
