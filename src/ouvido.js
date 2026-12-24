// O que há para ouvir à volta: rio, sinos, telhados por cima da cabeça e o chão que se pisa
import { modo, block, PX, PZ } from './city.js'; import { BORDA } from './serra.js'; import { zRio, margem, RIO } from './rio.js'; import { teto, coberto } from './ocos.js'; import { MON } from './antigo.js'; import { smooth } from './util.js';
const SINO = { [MON.CATEDRAL]: [.84, 48], [MON.BARROCA]: [1.12, 34], [MON.RELOGIO]: [1, 52], [MON.IGREJA]: [1.33, 26] };
export function ouvido(snd, pl, tempo, cam, org, t) {
  const o = snd.ouv, p = pl.pos, c = cam.position, e = cam.matrixWorld.elements; o.x = c.x + org.x; o.y = c.y; o.z = c.z + org.z; o.yaw = Math.atan2(-e[8], -e[10]); (snd.pessoa ||= {}).modo = pl.mode; snd.pessoa.cai = pl.cai;
  if (t < snd.tOuv) return; snd.tOuv = t + .2; const L = snd.lugar, fora = p.x > BORDA; L.dentro = teto.t && coberto(p.x, p.y, p.z) ? teto.t : 0; L.cidade = smooth(BORDA + 500, BORDA - 200, p.x);
  L.rio = 0; if (!modo && !fora && Math.abs(zRio(p.z)) < 190) L.rio = smooth(70, 0, Math.abs(zRio(p.z)) < 125 ? Math.max(0, margem(p.x, p.z)) : Math.abs(zRio(p.z)) - 70) * smooth(110, 4, p.y - RIO.agua); if (!modo && p.x > BORDA - 260 && p.x < BORDA + 200) L.rio = Math.max(L.rio, .6 * smooth(110, 4, p.y - RIO.agua));
  L.sino = null; if (!modo && !fora && p.y < 420) { let d0 = 230; const i0 = Math.floor(p.x / PX), j0 = Math.floor(p.z / PZ); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 2; j <= j0 + 2; j++) for (const [k, x, y, z] of block(i, j).mon || []) if (SINO[k]) { const d = Math.hypot(x - p.x, z - p.z); if (d < d0) { d0 = d; L.sino = { x, y: y + SINO[k][1], z, f: SINO[k][0] }; } } }
  snd.chao = L.dentro ? 'pedra' : pl.carro ? 'metal' : tempo.neve > .35 ? 'neve' : fora ? 'relva' : tempo.molha > .4 ? 'molhado' : 'pedra';
}
