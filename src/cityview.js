// Constrói e gere os sectores visíveis da cidade
import { Visao, olho } from './visao.js';
import * as T from 'three';
import { block, temBloco, PX, PZ, STRIDE } from './city.js';
import { CITY_VS, CITY_FS, GROUND_VS, GROUND_FS, COMMON, VISIVEL } from './glsl.js';
import { PAN_VS, PAN_FS, PHA_VS, PHA_FS, caixaGeo, caixaLonge, glifos } from './eletricaview.js'; import { letras } from './rua.js';
const NX = 4, NZ = 4; export const SX = PX * NX, SZ = PZ * NZ;

function unitBuilding(K, hi) { // caixa universal com cantos redondos, platibanda e cobertura
  const C = [], F = [], Uv = [], I = []; let n = 0;
  const ringPts = []; // perímetro: 4 faces planas + 4 arcos
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; // ângulo crescente a partir de +x,+z
  for (let q = 0; q < 4; q++) { // K=0: só faces planas (caixa)
    // arco q entre a normal q e q+1; face plana depois
    const a0 = q * Math.PI / 2, s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][q];
    const arc = []; for (let k = 0; k <= K; k++) { const a = a0 + (k / (K || 1)) * Math.PI / 2; arc.push([s[0], s[1], Math.cos(a), Math.sin(a), k / (K || 1)]); }
    if (K) ringPts.push({ f: q * 2 + 1, p: arc });
    const a1 = a0 + Math.PI / 2, s2 = [[1, 1], [-1, 1], [-1, -1], [1, -1]][(q + 1) % 4], c = Math.round(Math.cos(a1)), d = Math.round(Math.sin(a1));
    // face com normal (c,d): índice par; 0/4 = normais ±z (comprimento em x), 2/6 = ±x
    ringPts.push({ f: Math.abs(d) ? (d > 0 ? 0 : 4) : (c > 0 ? 6 : 2), p: [[s[0], s[1], c, d, 0], [s2[0], s2[1], c, d, 1]] });
  }
  void corners;
  const wall = (y0, i0, l0, y1, i1, l1, type) => { for (const g of ringPts) for (let k = 0; k < g.p.length - 1; k++) { const b = n; for (const [p, y, i, l] of [[g.p[k], y0, i0, l0], [g.p[k + 1], y0, i0, l0], [g.p[k + 1], y1, i1, l1], [g.p[k], y1, i1, l1]]) { C.push(p[0], p[1], p[2], p[3]); F.push(y, i, l, type); Uv.push(g.f, p[4]); n++; } I.push(b, b + 2, b + 1, b, b + 3, b + 2); } };
  const cap = (i, l) => { const P = K ? ringPts.filter((g) => g.f % 2).flatMap((g) => g.p) : ringPts.map((g) => g.p[0]); const b = n; for (const p of P) { C.push(p[0], p[1], p[2], p[3]); F.push(1, i, l, 1); Uv.push(0, 0); n++; } for (let k = 1; k < P.length - 1; k++) I.push(b, b + k + 1, b + k); };
  if (hi) { wall(0, 0, 0, 1, 0, 1, 0); wall(1, 0, 1, 1, 1, 1, 1); wall(1, 1, 1, 1, 1, 0, 3); cap(1, 0); } else { wall(0, 0, 0, 1, 0, 0, 0); cap(0, 0); }
  return { aC: new T.Float32BufferAttribute(C, 4), aF: new T.Float32BufferAttribute(F, 4), aU: new T.Float32BufferAttribute(Uv, 2), index: new T.Uint16BufferAttribute(I, 1) };
}
/** tampa de baixo, para o que está suspenso: a mesma volta da caixa (K = 0) ou dos cantos redondos */
function tampa(K) { const C = [], F = [], Uv = [], I = [], S = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let q = 0; q < 4; q++) for (let k = 0; k <= K; k++) { const a = (q + (K ? k / K : 0)) * Math.PI / 2; C.push(S[q][0], S[q][1], Math.cos(a), Math.sin(a)); F.push(0, 0, 0, 4); Uv.push(0, 0); } for (let k = 1; k < C.length / 4 - 1; k++) I.push(0, k, k + 1); return { aC: new T.Float32BufferAttribute(C, 4), aF: new T.Float32BufferAttribute(F, 4), aU: new T.Float32BufferAttribute(Uv, 2), index: new T.Uint16BufferAttribute(I, 1) }; }
/** peças de L que se veem por baixo: as que não assentam no chão nem cabem em cima (ou dentro) de outra. → [caixas, redondas] */
function suspensas(L, A) {
  const O = [[], []]; for (let i = 0; i < L.length; i += STRIDE) {
    const y = L[i + 1], w = L[i + 4], d = L[i + 6], ri = L[i + 7], red = ri > .001; if (y < .6 || Math.min(w, d) < .16 || L[i + 9] === 9) continue; const x = L[i], z = L[i + 2], gi = L[i + 3], disco = ri > w / 2 - .01; let s = false;
    for (const P of A) { for (let j = 0; j < P.length && !s; j += STRIDE) {
      if (P === L && j === i) continue; const yj = P[j + 1], t = yj + P[j + 5]; if (yj > y - .04 || t < y - .06 || P[j + 4] * P[j + 6] < w * d * .98) continue; const dx = x - P[j], dz = z - P[j + 2], f = 1 - (1 - P[j + 8]) * Math.min(1, (y - yj) / P[j + 5]), hw = P[j + 4] / 2 * f + .03, hd = P[j + 6] / 2 * f + .03; if (Math.abs(dx) > hw + hd || Math.abs(dz) > hw + hd) continue;
      const c = Math.cos(P[j + 3]), n = Math.sin(P[j + 3]), u = Math.abs(dx * c - dz * n), v = Math.abs(dx * n + dz * c), e = gi - P[j + 3], ce = Math.abs(Math.cos(e)), se = Math.abs(Math.sin(e)), ex = disco ? w / 2 : ce * w / 2 + se * d / 2, ez = disco ? d / 2 : se * w / 2 + ce * d / 2, rj = P[j + 7] * f;
      if (u + ex > hw || v + ez > hd) continue; if (rj > .001) { if (disco && rj > hw - .06) { if (Math.hypot(u, v) + ex > hw) continue; } else if (Math.hypot(Math.max(0, u + ex - hw + rj), Math.max(0, v + ez - hd + rj)) > rj + .02) continue; } s = true;
    } if (s) break; }
    if (!s) for (let k = 0, q = O[red ? 1 : 0]; k < STRIDE; k++) q.push(L[i + k]);
  } return O;
}
function cilindro(S) { // postes, canos e depósitos: só o tronco e a tampa
  const C = [], F = [], Uv = [], I = []; for (const y of [0, 1]) for (let k = 0; k <= S; k++) { const a = k / S * Math.PI * 2, q = Math.min(3, Math.floor(k / S * 4)); C.push(1, 1, Math.cos(a), Math.sin(a)); F.push(y, 0, 0, 0); Uv.push(q * 2 + 1, k / S * 4 - q); }
  for (let k = 0; k < S; k++) I.push(k, k + S + 2, k + 1, k, k + S + 1, k + S + 2); const b = C.length / 4; for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2; C.push(1, 1, Math.cos(a), Math.sin(a)); F.push(1, 0, 0, 1); Uv.push(0, 0); } for (let k = 1; k < S - 1; k++) I.push(b, b + k + 1, b + k);
  return { aC: new T.Float32BufferAttribute(C, 4), aF: new T.Float32BufferAttribute(F, 4), aU: new T.Float32BufferAttribute(Uv, 2), index: new T.Uint16BufferAttribute(I, 1) };
}
function leafTexture() { // raminho com folhas: R tom, G nervura, alfa recorte
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.clearRect(0, 0, N, N); let sd = 11; const R = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const folha = (px, py, a, l, v) => { x.save(); x.translate(px, py); x.rotate(a); const g = x.createLinearGradient(0, 0, l, 0); g.addColorStop(0, `rgb(${v * .72 | 0},120,0)`); g.addColorStop(1, `rgb(${v | 0},120,0)`); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * .38, -l * .34, l, 0); x.quadraticCurveTo(l * .38, l * .34, 0, 0); x.fill(); x.strokeStyle = `rgb(${Math.min(255, v * 1.18) | 0},255,0)`; x.lineWidth = 1.4; x.beginPath(); x.moveTo(2, 0); x.lineTo(l * .92, 0); x.stroke(); x.restore(); };
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + R() * .5, L = 62 + R() * 34; x.strokeStyle = 'rgb(70,60,0)'; x.lineWidth = 2; x.beginPath(); x.moveTo(N / 2, N / 2); x.lineTo(N / 2 + Math.cos(a) * L, N / 2 + Math.sin(a) * L); x.stroke(); for (let i = 0; i < 9; i++) { const t = .22 + i / 9 * .8, s = i % 2 ? 1 : -1; folha(N / 2 + Math.cos(a) * L * t, N / 2 + Math.sin(a) * L * t, a + s * (.55 + R() * .5), 24 + R() * 12, 105 + R() * 135); } folha(N / 2 + Math.cos(a) * L, N / 2 + Math.sin(a) * L, a, 28, 220); }
  const t = new T.CanvasTexture(c); t.generateMipmaps = true; t.anisotropy = 4; return t;
}
function treeGeo(longe) {
  const P = [], N = [], Q = [], I = []; let n = 0; const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), w = new T.Vector3(); let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const tubo = (p, q, r0, r1, S = 7, m = 3, cv = .12) => { if (longe) { if (r0 < .1 || longe === 2 && P.length) return; S = 4; m = 1; } const d = q.clone().sub(p), L = d.length(); a.set(1, 0, 0).cross(d).normalize(); b.crossVectors(d, a).normalize(); const o = n; for (let i = 0; i <= m; i++) { const t = i / m, r = r0 + (r1 - r0) * t, k = Math.sin(t * 3.14) * cv; for (let j = 0; j <= S; j++) { const an = j / S * 6.2832, x = Math.cos(an), y = Math.sin(an); v.copy(p).addScaledVector(d, t).addScaledVector(a, x * r + k).addScaledVector(b, y * r); P.push(v.x, v.y, v.z); v.set(0, 0, 0).addScaledVector(a, x).addScaledVector(b, y).normalize(); N.push(v.x, v.y, v.z); Q.push(-1 - j / S * 2, t * L); n++; } } for (let i = 0; i < m; i++) for (let j = 0; j < S; j++) { const k = o + i * (S + 1) + j; I.push(k, k + 1, k + S + 2, k, k + S + 2, k + S + 1); } };
  const V3 = (...x) => new T.Vector3(...x), top = V3(.10, 2.9, .05), LB = [[0, 5.5, 0, 1.30], [1.25, 4.55, .35, 1.12], [-.35, 4.35, 1.25, 1.10], [-1.25, 4.75, -.30, 1.15], [.30, 4.25, -1.25, 1.05], [.45, 6.35, .35, .92], [-.55, 6.0, -.55, .95]];
  tubo(V3(0, -.05, 0), top, .19, .125, 8, 4, .06); for (const l of LB) tubo(top.clone().lerp(V3(l[0], l[1], l[2]), .0), V3(l[0] * .85, l[1] - .2, l[2] * .85), .085, .025, 5, 2, .10);
  const cc = V3(0, 5, 0); for (const [x, y, z, r] of LB) for (let i = 0, K = longe === 2 ? 3 : longe ? 6 : 21; i < K; i++) { const yy = 1 - 2 * (i + .5) / K, ph = i * 2.39996 + x * 7, h = Math.sqrt(1 - yy * yy); w.set(Math.cos(ph) * h, yy, Math.sin(ph) * h); const rd = r * (.62 + R() * .42); c.set(x, y, z).addScaledVector(w, rd); const dc = v.copy(c).sub(cc); const ao = Math.min(1, .28 + dc.length() * .36) * (.72 + .28 * Math.min(1, Math.max(0, (c.y - 3.4) / 2))); const nn = dc.normalize().multiplyScalar(.55).add(w).normalize().clone();
    a.set(R() - .5, R() - .5, R() - .5).normalize(); b.crossVectors(a, w).normalize(); a.crossVectors(w, b).normalize().addScaledVector(w, (R() - .5) * 1.3).normalize(); b.addScaledVector(w, (R() - .5) * .9).normalize(); const s = (.58 + R() * .26) * (longe === 2 ? 2.15 : longe ? 1.62 : 1); for (const [u, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c.x + (a.x * u + b.x * k) * s, c.y + (a.y * u + b.y * k) * s, c.z + (a.z * u + b.z * k) * s); N.push(nn.x * ao, nn.y * ao, nn.z * ao); Q.push(u * .5 + .5, k * .5 + .5); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
  return { position: new T.Float32BufferAttribute(P, 3), normal: new T.Float32BufferAttribute(N, 3), uv: new T.Float32BufferAttribute(Q, 2), index: new T.Uint16BufferAttribute(I, 1) };
}
const TREE_VS = /* glsl */`${COMMON}
uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix; uniform vec4 uLod; in vec3 position, normal; in vec2 uv; in vec4 iA; in float iR; out vec3 vP, vN; out vec2 vU; out float vAo; flat out float vT;
void main(){ if(uLod.w>.5){ vec2 g=iA.xz+modelMatrix[3].xz-uLod.xy; if(dot(g,g)<uLod.z){ gl_Position=vec4(2.,2.,2.,1.); return; } } float c=cos(iR), s=sin(iR), h=fract(iR*7.31); vec3 e=vec3(mix(.88,1.16,h),mix(.90,1.18,fract(iR*3.7)),mix(.88,1.16,fract(iR*11.9))); vec3 p=position*e*iA.w; p.xz=mat2(c,-s,s,c)*p.xz; vAo=length(normal); vec3 n=normal/max(vAo,.01); n.xz=mat2(c,-s,s,c)*n.xz; float sw=smoothstep(1.5,6.,position.y), v=.45+uCeu.z*1.3; p.xz+=vec2(sin(uTime*(1.1+v*.5)+iR*9.+position.y*.6)+.35*v,cos(uTime*(.9+v*.4)+iR*5.))*sw*.06*v; if(uv.x>=0.) p+=vec3(sin(uTime*5.3+position.x*9.+iR*7.),sin(uTime*4.7+position.z*9.),cos(uTime*5.9+position.y*8.))*.012*v; p+=iA.xyz; vP=(modelMatrix*vec4(p,1.)).xyz; vN=n; vU=uv; vT=h; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const TREE_FS = /* glsl */`${COMMON}
in vec3 vP, vN; in vec2 vU; in float vAo; flat in float vT; uniform sampler2D uLeaf; uniform sampler2DArray uMat; uniform vec3 uTint; uniform vec4 uTeto; out vec4 o;
void main(){ float nv0=uTempo.z; { vec2 q=abs(vP.xz-uTeto.xy); if(uTeto.z>1.5&&uTeto.z<2.5&&q.x<23.&&q.y<33.) nv0=0.; } vec3 N=normalize(vN), V=vP-uCam; float dist=length(V); V/=dist; vec3 alb, c; if(vU.x<0.){ vec4 t=texture(uMat,vec3(-vU.x*.5,vU.y*.62,9.)); vec3 T=normalize(cross(vec3(0,1,0),N)+1e-4); N=normalize(N+(T*(t.x*2.-1.)+vec3(0,1,0)*(t.y*2.-1.))*.9); alb=vec3(.17,.135,.105)*t.z*2.*(1.-.35*uTempo.y); alb=mix(alb,vec3(.66,.69,.74),nv0*.55*smoothstep(.1,.6,N.y+.35*N.x)); c=lit(alb,N,vP,.75,.1); }
 else { vec4 t=texture(uLeaf,vU); if(t.a<max(mix(.45,.22,smoothstep(12.,90.,dist)),1.02*smoothstep(3.4,1.5,dist))) discard; /* junto à câmara as folhas encolhem */ vec3 a0=vT<.62?vec3(.050,.088,.026):vT<.82?vec3(.085,.098,.028):vec3(.21,.125,.022), a1=vT<.62?vec3(.125,.175,.048):vT<.82?vec3(.185,.185,.050):vec3(.46,.29,.050); alb=mix(a0,a1,clamp(t.r*1.05-.12+.3*(n2(vP.xz*.9+vP.y)-.5),0.,1.))*(1.+.16*(t.g-.5)); alb*=1.-.22*uTempo.y; float nv=nv0*smoothstep(.05,.55,N.y+(t.r-.5)*.5); alb=mix(alb,vec3(.66,.69,.74),nv); c=lit(alb,N,vP,vAo,.4); float vis=mix(smoothstep(10.,190.,vP.y),1.,.18+uCrep.w); c+=alb*vec3(1.1,1.2,.45)*uSunCol*(pow(max(dot(V,uSunDir),0.),3.)*.9+.14)*vAo*vis*(1.-nv); }
 c+=alb*uLampCol*lampField(vP)*1.5*mix(1.,vAo,.6); o=vec4(c*uTint,packD(dist)); }`;
const LIGHT_VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec2 aQ; in vec4 iP, iL; uniform vec3 uRight, uUp; uniform float uPx; out vec2 vQ; flat out vec3 vC; flat out float vDist;${VISIVEL}
void main(){ vec3 w=(modelMatrix*vec4(iP.xyz,1.)).xyz; float d=length(w-uCam); bool lamp=iL.w<0.; float s=lamp?1.15:1.0; float mn=d*uPx*2.4; float k=1.; if(s<mn){ k=pow(s/mn,1.1); s=mn; }
 float bl=lamp?1.:smoothstep(.1,.35,.5+.5*sin(uTime*1.9+iL.w*20.)); vec3 base=lamp?uLampCol:vec3(1.,.09,.035)*2.2; vC=base*bl*max(k,.22)*(lamp?1.2:1.6)*luzQ(w.xz); vQ=aQ; vDist=d; mat4 VP=projectionMatrix*viewMatrix; float nu; if(visivel(VP,w,vec2(s),d,2.,nu)<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } vC*=hazeT(uCam,(w-uCam)/d,d)*nu; gl_Position=VP*vec4(w+(uRight*aQ.x+uUp*aQ.y)*s,1.); }`;
const LIGHT_FS = /* glsl */`${COMMON}
in vec2 vQ; flat in vec3 vC; flat in float vDist; uniform sampler2D tScene; uniform vec2 uRes; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.||unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist-2.) discard; o=vec4(vC*(exp(-r*9.)*1.4+exp(-r*2.6)*.22*(1.-r)),0.); }`;

// detalhe por distância: cada lista vai da peça maior para a mais pequena e desenha-se só o princípio dela
const LED = 15, HALO = 2.6, PROP = 1.9, CORTE = .0042, LONGE = 1 / 1800;
/** tamanho com que uma peça conta (a mesma conta está em CITY_VS) */
const tam = (P, i) => { const w = P[i + 4], h = P[i + 5], d = P[i + 6], k = Math.sqrt(h * Math.max(w, d)); return P[i + 9] > 17 ? k * .6 : P[i + 9] > 16 ? k : P[i + 9] === LED ? k * 3 : Math.max(k, Math.sqrt(w * d)); }, tamP = (P, i) => Math.sqrt(P[i + 4] * P[i + 5]) * (P[i + 7] < .5 ? 1.5 : 1);
/** 0 caixa com platibanda, 1 caixa simples, 2 redondo grande, 3 poste ou cano */
const classe = (P, i) => P[i + 7] <= .001 ? (P[i + 11] > .001 ? 0 : 1) : P[i + 7] < 1.3 && P[i + 11] < .001 && P[i + 4] === P[i + 6] && P[i + 7] > P[i + 4] / 2 - .001 ? 3 : 2;
function ordena(P, st, key, cl) { // → uma lista por classe: { d: dados, k: tamanhos, do maior para o menor }
  const L = [[], [], [], []]; for (let i = 0; i < P.length; i += st) L[cl ? cl(P, i) : 0].push([key(P, i), i]);
  return L.map((l) => { if (!l.length) return null; l.sort((a, b) => b[0] - a[0]); const d = new Float32Array(l.length * st), k = new Float32Array(l.length); l.forEach(([t, i], n) => { k[n] = t; for (let j = 0; j < st; j++) d[n * st + j] = P[i + j]; }); return { d, k }; });
}
const quantos = (k, t) => { let a = 0, b = k.length; while (a < b) { const m = (a + b) >> 1; if (k[m] >= t) a = m + 1; else b = m; } return a; };
// Uma ordem de desenho por tipo de peça: enche-se em cada imagem só com os quarteirões que se veem, e só se envia se mudou
export class Balde {
  constructor(base, st, at, mat, par, n) { Object.assign(this, { base, st, at, L: [], n: 0, h: 0, h0: -1 }); this.o = new T.Mesh(this.faz(n), mat); this.o.frustumCulled = false; this.o.visible = false; par.add(this.o); }
  faz(n) { const g = new T.InstancedBufferGeometry(); for (const k in this.base) k === 'index' ? g.setIndex(this.base.index) : g.setAttribute(k, this.base[k]); this.b = new T.InstancedInterleavedBuffer(new Float32Array(n * this.st), this.st).setUsage(T.DynamicDrawUsage); for (const [k, s, o] of this.at) g.setAttribute(k, new T.InterleavedBufferAttribute(this.b, s, o)); g.instanceCount = 0; return g; }
  comeca(h) { this.n = 0; this.L.length = 0; this.h = h; }
  poe(d, n, r) { if (n > 0) { this.L.push(d, n, r); this.n += n; this.h = Math.imul(this.h ^ (r.id * 2053 + n), 16777619); } }
  fecha(bx, bz) {
    const { L, st, n, o } = this; o.visible = n > 0; if (!n) { this.h0 = -1; return; } o.geometry.instanceCount = n; if (this.h === this.h0) return; this.h0 = this.h;
    if (n * st > this.b.array.length) { const g = this.faz(Math.ceil(n * 1.4)); g.instanceCount = n; const v = o.geometry; o.geometry = g; for (const k in v.attributes) if (!this.at.some((q) => q[0] === k)) delete v.attributes[k]; v.index = null; v.dispose(); }
    const A = this.b.array; let w = 0; for (let i = 0; i < L.length; i += 3) { const d = L[i], e = L[i + 1] * st, dx = L[i + 2].x - bx, dz = L[i + 2].z - bz; for (let j = 0; j < e; j += st) { A[w] = d[j] + dx; A[w + 1] = d[j + 1]; A[w + 2] = d[j + 2] + dz; for (let q = 3; q < st; q++) A[w + q] = d[j + q]; w += st; } }
    this.b.clearUpdateRanges(); this.b.addUpdateRange(0, n * st); this.b.needsUpdate = true;
  }
}
let serie = 0; const caixa0 = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], junta = (B, x0, y0, z0, x1, y1, z1) => { if (x0 < B[0]) B[0] = x0; if (y0 < B[1]) B[1] = y0; if (z0 < B[2]) B[2] = z0; if (x1 > B[3]) B[3] = x1; if (y1 > B[4]) B[4] = y1; if (z1 > B[5]) B[5] = z1; };
const cobre = (B, P, i, f = .3) => { const c = Math.abs(Math.cos(P[i + 3])), n = Math.abs(Math.sin(P[i + 3])), w = P[i + 4] / 2, d = P[i + 6] / 2, ex = c * w + n * d + f, ez = n * w + c * d + f; junta(B, P[i] - ex, P[i + 1] - f, P[i + 2] - ez, P[i] + ex, P[i + 1] + P[i + 5] + P[i + 11] + f, P[i + 2] + ez); };
export class CityView {
  constructor(shared) {
    this.scene = new T.Group(); this.glow = new T.Group(); this.sectors = new Map(); this.queue = []; this.radius = 2350; this.nearR = 760; this.det = 1; this.corte = { value: new T.Vector2(CORTE, LONGE) }; this.corteP = { value: new T.Vector2(CORTE, LONGE) };
    this.lo = [unitBuilding(0, false), unitBuilding(4, false)]; this.hi = [unitBuilding(0, true), unitBuilding(6, true)]; this.cil = cilindro(8); this.tp = [tampa(0), tampa(6)];
    const raw = (vs, fs, u, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...u }, blending: T.NoBlending, ...o });
    this.matHi = raw(CITY_VS, CITY_FS, { uDetail: { value: 1 }, uCorte: this.corte }); this.matS = raw(CITY_VS, CITY_FS, { uDetail: { value: 1 }, uCorte: this.corte }, { defines: { SALA: 1 } }); /* só o prédio da loja onde se pode entrar */ this.matLo = raw(CITY_VS, CITY_FS, { uDetail: { value: 0 }, uCorte: this.corte }, { defines: { LONGE: 1 } }); this.matPr = raw(CITY_VS, CITY_FS, { uDetail: { value: 1 }, uCorte: this.corteP });
    this.matG = raw(GROUND_VS, GROUND_FS, { uDetail: { value: 1 } });
    const folha = { value: leafTexture() }; this.uLod = { value: new T.Vector4(0, 0, 0, 1) }; this.matT = raw(TREE_VS, TREE_FS, { uLeaf: folha, uLod: this.uLod }, { side: T.DoubleSide }); this.matTp = raw(TREE_VS, TREE_FS, { uLeaf: folha, uLod: { value: new T.Vector4(0, 0, 0, 0) } }, { side: T.DoubleSide });
    this.matL = raw(LIGHT_VS, LIGHT_FS, {}, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.corteH = { value: new T.Vector2(CORTE, LONGE) }; this.caixa = caixaGeo(); this.caixaL = caixaLonge(); this.matP = raw(PAN_VS, PAN_FS, { uGlifo: { value: glifos() }, uLetras: { value: letras() }, uCorte: this.corte }); this.matPH = raw(PHA_VS, PHA_FS, { uCorte: this.corteH }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.tree = treeGeo(1); this.treeL = treeGeo(2); /* a mais simples de todas, para lá dos 170 m */ this.RT = 72; this.MT = 160; this.pertoB = new T.InstancedInterleavedBuffer(new Float32Array(this.MT * 5), 5).setUsage(T.DynamicDrawUsage); this.perto = new T.Mesh(this.geo(treeGeo(false), this.pertoB, 5, [['iA', 4, 0], ['iR', 1, 4]], null), this.matTp); this.perto.frustumCulled = false; this.perto.geometry.instanceCount = 0; this.scene.add(this.perto); this.cT = [1e9, 0]; this.quad = { aQ: new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), index: new T.Uint16BufferAttribute([0, 1, 2, 0, 2, 3], 1) };
    const A = [['iA', 4, 0], ['iB', 4, 4], ['iC', 4, 8]], LA = [['iP', 4, 0], ['iL', 4, 4]], TA = [['iA', 4, 0], ['iR', 1, 4]], C = this.scene, G = this.glow, b = (g, m, n, par = C, st = STRIDE, at = A) => new Balde(g, st, at, m, par, n), [l0, l1] = this.lo, [h0, h1] = this.hi, ci = this.cil;
    // por classe de peça (ver classe): longe e perto; as simples só mudam de material
    this.bL = [b(l0, this.matLo, 3000), null, b(l1, this.matLo, 1500), null]; this.bL[1] = b(l0, this.matLo, 6000); this.bL[3] = b(ci, this.matLo, 2500); this.bH = [b(h0, this.matHi, 700), b(l0, this.matHi, 3000), b(h1, this.matHi, 500), b(ci, this.matHi, 1500)]; this.bP = [null, b(l0, this.matPr, 4000), b(l1, this.matPr, 1200), b(ci, this.matPr, 2500)]; this.bS = this.tp.map((g) => b(g, this.matLo, 900)); // e o lado de baixo do que está suspenso
    this.bX = [b(h0, this.matS, 2), b(l0, this.matS, 2), b(h1, this.matS, 2), b(ci, this.matS, 2)]; this.fura = null;
    this.bPan = [b(this.caixa, this.matP, 300), b(this.caixaL, this.matP, 2500), b(this.quad, this.matPH, 2500, G)]; this.bT = [b(this.tree, this.matT, 1200, C, 5, TA), b(this.treeL, this.matT, 3000, C, 5, TA)]; this.bF = b(this.quad, this.matL, 3000, G, 8, LA); this.bB = b(this.quad, this.matL, 2000, G, 8, LA);
    this.baldes = [...this.bX, ...this.bL, ...this.bH, ...this.bP, ...this.bS, ...this.bPan, ...this.bT, this.bF, this.bB].filter(Boolean); this.vis = new Visao(); this.R = []; this.oc = []; this.im = 0; this.cO = [1e9, 0, 0];
    const g = new T.PlaneGeometry(6144, 6144, 8, 8).rotateX(-Math.PI / 2); this.ground = new T.Mesh(g, this.matG); this.ground.frustumCulled = false; this.ground.renderOrder = 5; this.scene.add(this.ground);
  }
  geo(base, data, stride, attrs, sphere) {
    const g = new T.InstancedBufferGeometry(); for (const k in base) k === 'index' ? g.setIndex(base.index) : g.setAttribute(k, base[k]);
    const b = data.isInstancedInterleavedBuffer ? data : new T.InstancedInterleavedBuffer(data, stride); for (const [n, s, o] of attrs) g.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); g.instanceCount = b.count; g.boundingSphere = sphere; return g;
  }
  larga(s, k) { this.sectors.delete(k); this.cO[2] = 0; }
  /** esquece tudo: a cidade mudou */
  limpa(raio) { this.sectors.clear(); this.R = []; this.oc = []; this.cO = [1e9, 0, 0]; this.radius = raio; this.nearR = raio < 2000 ? 480 : 760; this.cx = this.cz = undefined; this.cT[0] = 1e9; for (const q of this.baldes) { q.h0 = -1; q.o.visible = false; } }
  build(k, sx, sz) { const s = { sx, sz, r: [] }; for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) s.r.push(this.quarteirao(sx * NX + a, sz * NZ + b)); this.sectors.set(k, s); this.cO[2] = 0; return s; }
  /** guarda um quarteirão pronto a desenhar: peças por classe, da maior para a mais pequena, a caixa que o contém e os prédios que tapam */
  quarteirao(ix, iz) {
    const bl = block(ix, iz), x = ix * PX, z = iz * PZ, r = { id: ++serie, x, z, t: -99, B: caixa0(), D: 0, oc: [] }, mv = (P, st) => { const d = new Float32Array(P); for (let i = 0; i < d.length; i += st) { d[i] = P[i] - x; d[i + 2] = P[i + 2] - z; } return d; };
    const P = bl.parts; for (let i = 0; i < P.length; i += STRIDE) { cobre(r.B, P, i); const f = Math.min(1, P[i + 8]), e = P[i + 7] * .6 + .6, w = P[i + 4] * f - e, d = P[i + 6] * f - e, h = P[i + 5]; if (w > 11 && d > 11 && h > 15) r.oc.push([P[i], P[i + 1], P[i + 2], P[i + 3], w, h, d]); } r.p = ordena(mv(P, STRIDE), STRIDE, tam, classe);
    r.s = this.baixo(P, [P], r);
    if (bl.pan?.length) { const q = r.Bp = caixa0(); for (let i = 0; i < bl.pan.length; i += 12) { const n = bl.pan, e = Math.max(n[i + 4], n[i + 6]) / 2 + 3; junta(q, n[i] - e, n[i + 1] - 3, n[i + 2] - e, n[i] + e, n[i + 1] + n[i + 5] + 3, n[i + 2] + e); } junta(r.B, ...q); r.pan = ordena(mv(bl.pan, 12), 12, tamP)[0]; }
    const L = [], B = [], E = bl.lights, Bl = r.Bl = caixa0(); for (let i = 0; i < E.length; i += 8) { const la = E[i + 7] < 0; (la ? L : B).push(E[i] - x, E[i + 1], E[i + 2] - z, 1, E[i + 4], E[i + 5], E[i + 6], E[i + 7]); junta(la ? Bl : r.B, E[i] - 2, E[i + 1] - 2, E[i + 2] - 2, E[i] + 2, E[i + 1] + 2, E[i + 2] + 2); }
    r.lamp = new Float32Array(L); r.far = new Float32Array(B); const A = bl.trees; r.tr = mv(A, 5); for (let i = 0; i < A.length; i += 5) { const e = 3.4 * A[i + 3]; junta(Bl, A[i] - e, A[i + 1] - .5, A[i + 2] - e, A[i] + e, A[i + 1] + 9.5 * A[i + 3], A[i + 2] + e); }
    // as peças da rua ficam numa caixa baixa à parte, que se tapa muito mais depressa do que os prédios
    const Q = bl.props; for (let i = 0; i < Q.length; i += STRIDE) cobre(Q[i + 1] + Q[i + 5] < 14 ? Bl : r.B, Q, i); r.raw = Q.length ? Q : null; if (Bl[0] < Bl[3]) junta(r.B, ...Bl); return r;
  }
  /** lado de baixo: listas prontas a desenhar e a altura da mais alta (vistas de cima não contam) */
  baixo(L, A, r) { let y = -1; const s = suspensas(L, A).map((q) => { if (!q.length) return null; for (let i = 0; i < q.length; i += STRIDE) { y = Math.max(y, q[i + 1]); q[i] -= r.x; q[i + 2] -= r.z; } return ordena(q, STRIDE, tam)[0]; }); return y < 0 ? null : { s, y }; }
  /** as peças pequenas só se arrumam quando alguém se aproxima */
  detail(r) { const Q = r.raw, bx = [[], []]; r.raw = null; r.sq = this.baixo(Q, [block(Math.round(r.x / PX), Math.round(r.z / PZ)).parts, Q], r); for (let i = 0; i < Q.length; i += STRIDE) { const q = bx[Q[i + 1] + Q[i + 5] < 14 ? 0 : 1]; q.push(Q[i] - r.x, Q[i + 1], Q[i + 2] - r.z); for (let j = 3; j < STRIDE; j++) q.push(Q[i + j]); } r.q = bx.map((q) => q.length ? ordena(q, STRIDE, tam, (P, i) => classe(P, i) || 1) : null); }
  /** imediatamente antes de desenhar, com a câmara desta imagem: escolhe os quarteirões à vista e enche os baldes */
  ve(c, org) {
    if (this.scene.visible === false) return; const px = c.position.x + org.x, py = c.position.y, pz = c.position.z + org.z, O = this.cO, V = this.vis, f = ++this.im;
    if (!O[2] || (px - O[0]) ** 2 + (pz - O[1]) ** 2 > 100) { O[0] = px; O[1] = pz; O[2] = 1; const R = this.R = [], L = []; for (const s of this.sectors.values()) for (const r of s.r) { const B = r.B; r.o = Math.hypot(Math.max(B[0] - px, 0, px - B[3]), Math.max(B[2] - pz, 0, pz - B[5])); R.push(r); if (r.o < 700) for (const q of r.oc) L.push([q[5] * Math.max(q[4], q[6]) / ((q[0] - px) ** 2 + (q[2] - pz) ** 2 + 400), q]); } R.sort((a, b) => a.o - b.o); L.sort((a, b) => b[0] - a[0]); this.oc = L.slice(0, 72).map((q) => q[1]); }
    V.comeca(c, .05); V.P[0] = px; V.P[2] = pz; const X = this.fura; for (const q of this.oc) { if (X && (Math.abs(q[0] - X.cx) < q[4] / 2 + 1 && Math.abs(q[2] - X.cz) < q[6] / 2 + 1)) continue; V.tapa(q[0], q[1], q[2], q[3], q[4], q[5], q[6]); if (V.oc >= 30) break; }
    olho.V = V; olho.x = org.x; olho.z = org.z; const bx = Math.round(px / 512) * 512, bz = Math.round(pz / 512) * 512, h = (bx * 31 + bz) | 0; for (const q of this.baldes) q.comeca(h); const kd = CORTE * this.det, lg = this.corte.value.y, nr = this.nearR, { bL, bH, bP, bS, bPan, bT, bF, bB } = this; let vistos = 0;
    for (const r of this.R) {
      const B = r.B; if (!V.rect(B[0], B[1], B[2], B[3], B[4], B[5])) continue; if (!V.tapada()) r.t = f; else if (f - r.t > 5) continue; vistos++;
      const D = Math.hypot(Math.max(B[0] - px, 0, px - B[3]), Math.max(B[2] - pz, 0, pz - B[5])), t = D < 1 ? 0 : 2 ** (Math.floor(Math.log2(kd * D * (1 + D * lg)) * 5) / 5); // em degraus, para as listas não mudarem a cada metro
      for (let k = 0; k < 4; k++) { const q = r.p[k]; if (!q) continue; const n = quantos(q.k, t), L = (D < (k === 0 ? 230 : k === 2 ? 170 : 330) ? bH : bL)[k]; if (X && X.ix * PX === r.x && X.iz * PZ === r.z) { const j = this.qual(q.d, n, r, X); if (j >= 0) { L.poe(q.d, j, r); this.bX[k].poe(q.d.subarray(j * STRIDE, j * STRIDE + STRIDE), 1, r); L.h = Math.imul(L.h ^ 77, 16777619); L.poe(q.d.subarray(j * STRIDE + STRIDE), n - j - 1, r); continue; } } L.poe(q.d, n, r); }
      for (let j = 0; j < 2; j++) { const q = j ? r.sq : r.s; if (q && q.y > py && (!j || D < nr)) for (let k = 0; k < 2; k++) if (q.s[k]) bS[k].poe(q.s[k].d, quantos(q.s[k].k, j ? t * PROP : t), r); }
      if (r.pan) { bPan[D < 60 ? 0 : 1].poe(r.pan.d, quantos(r.pan.k, t), r); bPan[2].poe(r.pan.d, quantos(r.pan.k, t * HALO), r); } if (r.far.length) bB.poe(r.far, r.far.length / 8, r);
      if (D < nr && r.q?.[1]) for (let k = 1; k < 4; k++) { const q = r.q[1][k]; if (q) bP[k].poe(q.d, quantos(q.k, t * PROP), r); }
      if (D < 900) { const b = r.Bl; if (b[0] > b[3] || !V.rect(b[0], b[1], b[2], b[3], b[4], b[5])) continue; if (!V.tapada()) r.tl = f; else if (!(f - r.tl <= 5)) continue;
        if (D < nr && r.q?.[0]) for (let k = 1; k < 4; k++) { const q = r.q[0][k]; if (q) bP[k].poe(q.d, quantos(q.k, t * PROP), r); }
        if (r.lamp.length) bF.poe(r.lamp, r.lamp.length / 8, r); if (r.tr.length && D < 620) bT[D < 200 ? 0 : 1].poe(r.tr, r.tr.length / 5, r); }
    }
    this.vistos = vistos; for (const q of this.baldes) { q.fecha(bx, bz); q.o.position.set(bx - org.x, 0, bz - org.z); q.o.updateMatrixWorld(true); }
  }
  /** a peça do prédio que tem a loja aberta */
  qual(d, n, r, X) { for (let j = 0; j < n; j++) { const i = j * STRIDE; if (Math.abs(d[i] + r.x - X.x) < .02 && Math.abs(d[i + 2] + r.z - X.z) < .02 && Math.abs(d[i + 1]) < .1 && Math.abs(d[i + 4] - X.w) < .02 && Math.abs(d[i + 6] - X.d) < .02) return j; } return -1; }
  /** materiais que ainda não têm nada a usá-los, para se prepararem no arranque */
  aquecer() { return []; }
  /** árvores completas só à volta de quem joga; o resto usa a versão simples */
  arvores(px, pz, ox, oz) {
    const c = this.cT; if ((px - c[0]) ** 2 + (pz - c[1]) ** 2 > 36) { c[0] = px; c[1] = pz; const A = this.pertoB.array, L = [], R2 = this.RT ** 2; for (const S of this.sectors.values()) { if (Math.abs((S.sx + .5) * SX - px) > this.RT + SX / 2 + 8 || Math.abs((S.sz + .5) * SZ - pz) > this.RT + SZ / 2 + 8) continue; for (const s of S.r) { const X = s.x - px, Z = s.z - pz; for (let i = 0; i < s.tr.length; i += 5) { const x = s.tr[i] + X, z = s.tr[i + 2] + Z, d = x * x + z * z; if (d < R2) L.push([d, x, s.tr[i + 1], z, s.tr[i + 3], s.tr[i + 4]]); } } }
      let r2 = R2; if (L.length > this.MT) { L.sort((a, b) => a[0] - b[0]); r2 = L[this.MT][0]; L.length = this.MT; } L.forEach((t, i) => { for (let j = 0; j < 5; j++) A[i * 5 + j] = t[j + 1]; }); this.pertoB.needsUpdate = true; this.perto.geometry.instanceCount = L.length; this.perto.visible = L.length > 0; this.uLod.value.z = r2; }
    this.uLod.value.x = c[0] - ox; this.uLod.value.y = c[1] - oz; this.perto.position.set(c[0] - ox, 0, c[1] - oz);
  }
  /** px,pz: posição absoluta; ox,oz: origem flutuante */
  /** faz os quarteirões de um sector aos poucos: devolve falso enquanto faltar algum */
  aquece(sx, sz, ms) { const t = performance.now(); for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) if (!temBloco(sx * NX + a, sz * NZ + b)) { block(sx * NX + a, sz * NZ + b); if (performance.now() - t > ms) return false; } return performance.now() - t < ms * .5; }
  update(px, pz, ox, oz, budget = 1) {
    const cx = Math.floor(px / SX), cz = Math.floor(pz / SZ), rx = Math.ceil(this.radius / SX), rz = Math.ceil(this.radius / SZ); let made = 0;
    if (cx !== this.cx || cz !== this.cz || this.pending) {
      this.cx = cx; this.cz = cz; const want = []; for (let a = -rx; a <= rx; a++) for (let b = -rz; b <= rz; b++) { const dx = (cx + a + .5) * SX - px, dz = (cz + b + .5) * SZ - pz, d = Math.hypot(dx, dz); if (d < this.radius) { const k = (cx + a) + ',' + (cz + b); if (!this.sectors.has(k)) want.push([d, k, cx + a, cz + b]); } }
      want.sort((a, b) => a[0] - b[0]); for (const w of want) { if (made >= budget || (budget === 1 && !this.aquece(w[2], w[3], 1.5))) break; this.build(w[1], w[2], w[3]); made++; } this.pending = want.length > made;
      for (const [k, s] of this.sectors) if (Math.hypot((s.sx + .5) * SX - px, (s.sz + .5) * SZ - pz) > this.radius + 500) this.larga(s, k);
    }
    const kd = CORTE * this.det; this.corte.value.x = kd; this.corteP.value.x = kd * PROP; this.corteH.value.x = kd * HALO; const lg = this.radius < 2000 ? 1 / 800 : LONGE; for (const c of [this.corte, this.corteP, this.corteH]) c.value.y = lg; // névoa mais cerrada: corta mais cedo
    let n = budget > 1 ? 1e9 : made ? 0 : 4; for (const q of this.sectors.values()) { if (n <= 0) break; if (Math.abs((q.sx + .5) * SX - px) > this.nearR + SX || Math.abs((q.sz + .5) * SZ - pz) > this.nearR + SZ) continue; for (const r of q.r) if (r.raw && n > 0) { const B = r.B; if (Math.hypot(Math.max(B[0] - px, 0, px - B[3]), Math.max(B[2] - pz, 0, pz - B[5])) < this.nearR) { this.detail(r); n--; } } }
    this.arvores(px, pz, ox, oz); this.ground.position.set(Math.round((px - ox) / 384) * 384, 0, Math.round((pz - oz) / 384) * 384);
    return !this.pending;
  }
}
