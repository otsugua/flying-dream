// Desenho do interior dos edifícios abertos, à volta de quem joga
import * as T from 'three';
import { modo, PX, PZ } from './city.js'; import { ocoEm, teto } from './ocos.js'; import { antigoEm } from './antigo.js'; import { U } from './moods.js'; import { geoAtrio, geoEstufa, geoParque } from './ocogeo.js'; import { materiais, Lote } from './obra.js'; import { hash2 } from './util.js';
export class Interiores {
  constructor(shared, P, { org, pl }) {
    Object.assign(this, { P, org, pl }); this.lx = 1e9; this.oxz = ''; this.scene = new T.Group(); P.scene.add(this.scene); const M = materiais(shared), par = this.scene;
    const A = geoAtrio(), E = geoEstufa(), G = geoParque(), L = (g, m, r, cy, o) => new Lote(g, 24, m, par, r, { cy, ...o });
    this.L = [null, [L(A[0], M.oco, 98, 84, { longe: 900 }), L(A[1], M.oco, 98, 84, { longe: 260 })], [L(E[0], M.oco, 46, 10, { longe: 950 }), L(E[1], M.oco, 46, 10, { longe: 220 }), L(E[2], M.vidro, 46, 10, { longe: 950, ordem: 31 })], [L(G[0], M.oco, 52, 15, { longe: 950 }), L(G[1], M.oco, 52, 15, { longe: 220 })]];
    this.todos = this.L.flat().filter(Boolean); this.fr = new T.Frustum(); this.mx = new T.Matrix4(); const a = P.antes; P.antes = () => { a?.(); this.ve(); };
  }
  update() {
    { const p = this.pl.pos, i = Math.floor(p.x / PX), j = Math.floor(p.z / PZ), t = ocoEm(modo, i, j) || (!modo && antigoEm(i, j) === 'catedral' ? 4 : 0); teto.t = t > 1 && p.y < 80 ? t : 0; teto.s = i < 0 ? 1 : -1; teto.x = (i + .5) * PX; teto.z = (j + .5) * PZ; U.uTeto.value.set(teto.x - this.org.x, teto.z - this.org.z, teto.t, teto.s); }
    const p = this.pl.pos, o = this.org, k = o.x + ',' + o.z + ',' + modo; if (Math.abs(p.x - this.lx) < 48 && Math.abs(p.z - this.lz) < 48 && k === this.oxz) return; this.lx = p.x; this.lz = p.z; this.oxz = k; for (const l of this.todos) l.limpa();
    const i0 = Math.floor(p.x / PX), j0 = Math.floor(p.z / PZ); for (let i = i0 - 8; i <= i0 + 8; i++) for (let j = j0 - 11; j <= j0 + 11; j++) { const t = ocoEm(modo, i, j); if (t) for (const l of this.L[t]) l.poe((i + .5) * PX - o.x, 0, (j + .5) * PZ - o.z, 0, 0, hash2(i, j, 331), t, 0); }
  }
  ve() { const c = this.P.cam; this.mx.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.mx); for (const l of this.todos) l.ve(this.fr.planes, c.position); }
}
