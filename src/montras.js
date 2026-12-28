// O que se vê dentro das lojas: 15 géneros, cada um em 4 planos (fundo, móveis, gente, montra) desenhados por tools/montras. O shader das fachadas empilha-os em paralaxe
import * as T from 'three'; import cor from '../assets/montras.webp'; import alfa from '../assets/montras-a.webp';
const W = 512, H = 256, N = 60;
export const texMontras = new T.DataArrayTexture(null, W, H, N); Object.assign(texMontras, { format: T.RGBAFormat, type: T.UnsignedByteType, colorSpace: T.NoColorSpace, wrapS: T.MirroredRepeatWrapping, wrapT: T.ClampToEdgeWrapping, magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
export async function carregaMontras() {
  const abre = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; }, [a, b] = await Promise.all([abre(cor), abre(alfa)]), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(W * H * 4 * N);
  for (let i = 0; i < N; i++) { const X = (i & 3) * W, Y = (i >> 2) * H, o = i * W * H * 4; x.drawImage(a, X, Y, W, H, 0, 0, W, H); d.set(x.getImageData(0, 0, W, H).data, o); x.drawImage(b, X, Y, W, H, 0, 0, W, H); const q = x.getImageData(0, 0, W, H).data; for (let j = 0; j < q.length; j += 4) d[o + j + 3] = q[j]; }
  texMontras.image.data = d; texMontras.needsUpdate = true;
}
/** cor da luz de cada género, a mesma ordem de ritmo.js */
export const LUZ_GLSL = (L) => `const vec3 LUZL[${L.length}]=vec3[${L.length}](${L.map((l) => `vec3(${l.luz.map((v) => v.toFixed(3)).join(',')})`).join(',')});`;
