// Rede eléctrica da cidade: que quarteirão está às escuras
import { U } from './moods.js'; import { smooth } from './util.js';
export const rede = { org: { x: 0, z: 0 } };
/** luz num ponto da cidade: 1, ou menos dentro do quarteirão que se apagou (a mesma conta está em glsl.js, luzQ) */
export const corrente = (x, z) => { const a = U.uApaga.value; if (a.z < .001) return 1; const o = rede.org, q = Math.max(Math.abs(x - o.x - a.x) - 64, Math.abs(z - o.z - a.y) - 48); return 1 - a.z * (1 - smooth(-.6, .6, q)); };
