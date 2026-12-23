// Constrói e gere os sectores visíveis da cidade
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
 else { vec4 t=texture(uLeaf,vU); if(t.a<mix(.45,.22,smoothstep(12.,90.,dist))) discard; vec3 a0=vT<.62?vec3(.050,.088,.026):vT<.82?vec3(.085,.098,.028):vec3(.21,.125,.022), a1=vT<.62?vec3(.125,.175,.048):vT<.82?vec3(.185,.185,.050):vec3(.46,.29,.050); alb=mix(a0,a1,clamp(t.r*1.05-.12+.3*(n2(vP.xz*.9+vP.y)-.5),0.,1.))*(1.+.16*(t.g-.5)); alb*=1.-.22*uTempo.y; float nv=nv0*smoothstep(.05,.55,N.y+(t.r-.5)*.5); alb=mix(alb,vec3(.66,.69,.74),nv); c=lit(alb,N,vP,vAo,.4); float vis=mix(smoothstep(10.,190.,vP.y),1.,.18); c+=alb*vec3(1.1,1.2,.45)*uSunCol*(pow(max(dot(V,uSunDir),0.),3.)*.9+.14)*vAo*vis*(1.-nv); }
 c+=alb*uLampCol*lampField(vP)*1.5*mix(1.,vAo,.6); o=vec4(c*uTint,packD(dist)); }`;
const LIGHT_VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec2 aQ; in vec4 iP, iL; uniform vec3 uRight, uUp; uniform float uPx; out vec2 vQ; flat out vec3 vC; flat out float vDist;${VISIVEL}
void main(){ vec3 w=(modelMatrix*vec4(iP.xyz,1.)).xyz; float d=length(w-uCam); bool lamp=iL.w<0.; float s=lamp?1.15:1.0; float mn=d*uPx*2.4; float k=1.; if(s<mn){ k=pow(s/mn,1.1); s=mn; }
 float bl=lamp?1.:smoothstep(.1,.35,.5+.5*sin(uTime*1.9+iL.w*20.)); vec3 base=lamp?uLampCol:vec3(1.,.09,.035)*2.2; vC=base*bl*max(k,.22)*(lamp?1.2:1.6); vQ=aQ; vDist=d; mat4 VP=projectionMatrix*viewMatrix; float nu; if(visivel(VP,w,vec2(s),d,2.,nu)<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; } vC*=hazeT(uCam,(w-uCam)/d,d)*nu; gl_Position=VP*vec4(w+(uRight*aQ.x+uUp*aQ.y)*s,1.); }`;
const LIGHT_FS = /* glsl */`${COMMON}
in vec2 vQ; flat in vec3 vC; flat in float vDist; uniform sampler2D tScene; uniform vec2 uRes; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.||unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist-2.) discard; o=vec4(vC*(exp(-r*9.)*1.4+exp(-r*2.6)*.22*(1.-r)),0.); }`;

// detalhe por distância: cada lista vai da peça maior para a mais pequena e desenha-se só o princípio dela
const LED = 15, HALO = 2.6, PROP = 1.9, CORTE = .0042, LONGE = 1 / 1800;
/** tamanho com que uma peça conta (a mesma conta está em CITY_VS) */
const tam = (P, i) => { const w = P[i + 4], h = P[i + 5], d = P[i + 6], k = Math.sqrt(h * Math.max(w, d)); return P[i + 9] === LED ? k * 3 : Math.max(k, Math.sqrt(w * d)); }, tamP = (P, i) => Math.sqrt(P[i + 4] * P[i + 5]) * (P[i + 7] < .5 ? 1.5 : 1);
/** 0 caixa com platibanda, 1 caixa simples, 2 redondo grande, 3 poste ou cano */
const classe = (P, i) => P[i + 7] <= .001 ? (P[i + 11] > .001 ? 0 : 1) : P[i + 7] < 1.3 && P[i + 11] < .001 && P[i + 4] === P[i + 6] && P[i + 7] > P[i + 4] / 2 - .001 ? 3 : 2;
function ordena(P, st, key, cl) { // → uma lista por classe: { d: dados, k: tamanhos, do maior para o menor }
  const L = [[], [], [], []]; for (let i = 0; i < P.length; i += st) L[cl ? cl(P, i) : 0].push([key(P, i), i]);
  return L.map((l) => { if (!l.length) return null; l.sort((a, b) => b[0] - a[0]); const d = new Float32Array(l.length * st), k = new Float32Array(l.length); l.forEach(([t, i], n) => { k[n] = t; for (let j = 0; j < st; j++) d[n * st + j] = P[i + j]; }); return { d, k }; });
}
const quantos = (k, t) => { let a = 0, b = k.length; while (a < b) { const m = (a + b) >> 1; if (k[m] >= t) a = m + 1; else b = m; } return a; };
export class CityView {
  constructor(shared) {
    this.scene = new T.Group(); this.glow = new T.Group(); this.sectors = new Map(); this.queue = []; this.radius = 2350; this.nearR = 620; this.det = 1; this.corte = { value: new T.Vector2(CORTE, LONGE) }; this.corteP = { value: new T.Vector2(CORTE, LONGE) };
    this.lo = [unitBuilding(0, false), unitBuilding(4, false)]; this.hi = [unitBuilding(0, true), unitBuilding(6, true)]; this.cil = cilindro(8);
    const raw = (vs, fs, u, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...u }, blending: T.NoBlending, ...o });
    this.matHi = raw(CITY_VS, CITY_FS, { uDetail: { value: 1 }, uCorte: this.corte }); this.matLo = raw(CITY_VS, CITY_FS, { uDetail: { value: 0 }, uCorte: this.corte }, { defines: { LONGE: 1 } }); this.matPr = raw(CITY_VS, CITY_FS, { uDetail: { value: 1 }, uCorte: this.corteP });
    this.matG = raw(GROUND_VS, GROUND_FS, { uDetail: { value: 1 } });
    const folha = { value: leafTexture() }; this.uLod = { value: new T.Vector4(0, 0, 0, 1) }; this.matT = raw(TREE_VS, TREE_FS, { uLeaf: folha, uLod: this.uLod }, { side: T.DoubleSide }); this.matTp = raw(TREE_VS, TREE_FS, { uLeaf: folha, uLod: { value: new T.Vector4(0, 0, 0, 0) } }, { side: T.DoubleSide });
    this.matL = raw(LIGHT_VS, LIGHT_FS, {}, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.corteH = { value: new T.Vector2(CORTE, LONGE) }; this.caixa = caixaGeo(); this.caixaL = caixaLonge(); this.matP = raw(PAN_VS, PAN_FS, { uGlifo: { value: glifos() }, uLetras: { value: letras() }, uCorte: this.corte }); this.matPH = raw(PHA_VS, PHA_FS, { uCorte: this.corteH }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.tree = treeGeo(1); this.treeL = treeGeo(2); /* a mais simples de todas, para lá dos 170 m */ this.RT = 72; this.MT = 160; this.pertoB = new T.InstancedInterleavedBuffer(new Float32Array(this.MT * 5), 5).setUsage(T.DynamicDrawUsage); this.perto = new T.Mesh(this.geo(treeGeo(false), this.pertoB, 5, [['iA', 4, 0], ['iR', 1, 4]], null), this.matTp); this.perto.frustumCulled = false; this.perto.geometry.instanceCount = 0; this.scene.add(this.perto); this.cT = [1e9, 0]; this.quad = { aQ: new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), index: new T.Uint16BufferAttribute([0, 1, 2, 0, 2, 3], 1) };
    const g = new T.PlaneGeometry(6144, 6144, 8, 8).rotateX(-Math.PI / 2); this.ground = new T.Mesh(g, this.matG); this.ground.frustumCulled = false; this.ground.renderOrder = 5; this.scene.add(this.ground);
  }
  geo(base, data, stride, attrs, sphere) {
    const g = new T.InstancedBufferGeometry(); for (const k in base) k === 'index' ? g.setIndex(base.index) : g.setAttribute(k, base[k]);
    const b = data.isInstancedInterleavedBuffer ? data : new T.InstancedInterleavedBuffer(data, stride); for (const [n, s, o] of attrs) g.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); g.instanceCount = b.count; g.boundingSphere = sphere; return g;
  }
  larga(s, k) { for (const m of s.meshes) { m.parent.remove(m); m.geometry.index = null; for (const n in m.geometry.attributes) if (n[0] !== 'i') delete m.geometry.attributes[n]; m.geometry.dispose(); } this.sectors.delete(k); }
  /** esquece tudo: a cidade mudou */
  limpa(raio) { for (const [k, s] of [...this.sectors]) this.larga(s, k); this.radius = raio; this.nearR = raio < 2000 ? 380 : 620; this.cx = this.cz = undefined; this.cT[0] = 1e9; }
  build(k, sx, sz) {
    const P = [], Q = [], L = [], B = [], Tr = [], Pn = []; const ox = sx * SX, oz = sz * SZ;
    for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) {
      const bl = block(sx * NX + a, sz * NZ + b); const mv = (src, dst, st) => { for (let i = 0; i < src.length; i += st) { dst.push(src[i] - ox, src[i + 1], src[i + 2] - oz); for (let j = 3; j < st; j++) dst.push(src[i + j]); } };
      mv(bl.parts, P, STRIDE); mv(bl.props, Q, STRIDE); mv(bl.trees, Tr, 5); if (bl.pan) mv(bl.pan, Pn, 12); for (let i = 0; i < bl.lights.length; i += 8) { const lamp = bl.lights[i + 7] < 0; (lamp ? L : B).push(bl.lights[i] - ox, bl.lights[i + 1], bl.lights[i + 2] - oz, 1, bl.lights[i + 4], bl.lights[i + 5], bl.lights[i + 6], bl.lights[i + 7]); }
    }
    const sph = new T.Sphere(new T.Vector3(SX / 2, 130, SZ / 2), 430), A = [['iA', 4, 0], ['iB', 4, 4], ['iC', 4, 8]], LA = [['iP', 4, 0], ['iL', 4, 4]];
    const s = { sx, sz, meshes: [] }; const mk = (g, m, par) => { const o = new T.Mesh(g, m); o.matrixAutoUpdate = true; par.add(o); s.meshes.push(o); return o; };
    // lod: perto (só abaixo de R), longe (só acima), sempre (muda de material); f: quanto mais cedo se corta
    s.lod = []; const poe = (o, k, f, R, lado) => { s.lod.push({ o, k, f, R, lado }); return o; }; s.poe = poe;
    ordena(P, STRIDE, tam, classe).forEach((q, c) => { if (!q) return; const buf = new T.InstancedInterleavedBuffer(q.d, STRIDE), g = c & 2 ? 1 : 0; if (c === 1 || c === 3) return poe(mk(this.geo(c === 1 ? this.lo[0] : this.cil, buf, STRIDE, A, sph), this.matLo, this.scene), q.k, 1, 0, 0); poe(mk(this.geo(this.lo[g], buf, STRIDE, A, sph), this.matLo, this.scene), q.k, 1, g ? 170 : 230, 1); poe(mk(this.geo(this.hi[g], buf, STRIDE, A, sph), this.matHi, this.scene), q.k, 1, g ? 170 : 230, -1); });
    if (Pn.length) { const q = ordena(Pn, 12, tamP)[0], b = new T.InstancedInterleavedBuffer(q.d, 12); poe(mk(this.geo(this.caixa, b, 12, A, sph), this.matP, this.scene), q.k, 1, 60, -1); poe(mk(this.geo(this.caixaL, b, 12, A, sph), this.matP, this.scene), q.k, 1, 60, 1); poe(mk(this.geo(this.quad, b, 12, A, sph), this.matPH, this.glow), q.k, HALO, 0, 2); }
    s.beacons = B.length ? mk(this.geo(this.quad, new Float32Array(B), 8, LA, sph), this.matL, this.glow) : null; s.raw = { Q, L, Tr, A, LA, sph, mk }; this.sectors.set(k, s); return s;
  }
  detail(s) { // só construído quando o jogador se aproxima
    const r = s.raw; if (!r) return; s.raw = null; ordena(r.Q, STRIDE, tam, (P, i) => { const c = classe(P, i); return c ? c : 1; }).forEach((q, c) => { if (q) s.poe(r.mk(this.geo(c === 1 ? this.lo[0] : c === 2 ? this.lo[1] : this.cil, new T.InstancedInterleavedBuffer(q.d, STRIDE), STRIDE, r.A, r.sph), this.matPr, this.scene), q.k, PROP, this.nearR, -1); }); if (r.L.length) s.lamps = r.mk(this.geo(this.quad, new Float32Array(r.L), 8, r.LA, r.sph), this.matL, this.glow);
    this.cT[0] = 1e9; if (r.Tr.length) s.tr = r.Tr; if (r.Tr.length) { const b = new T.InstancedInterleavedBuffer(new Float32Array(r.Tr), 5); [s.trees, s.treesL] = [this.tree, this.treeL].map((g) => r.mk(this.geo(g, b, 5, [['iA', 4, 0], ['iR', 1, 4]], r.sph), this.matT, this.scene)); }
  }
  /** materiais que ainda não têm nada a usá-los, para se prepararem no arranque */
  aquecer() { const A = [['iA', 4, 0], ['iB', 4, 4], ['iC', 4, 8]], LA = [['iP', 4, 0], ['iL', 4, 4]], g = (b, st, a) => this.geo(b, new Float32Array(st), st, a, null), P = [this.lo[0], this.lo[1], this.cil, this.hi[0], this.hi[1]].map((b) => g(b, 12, A)), R = []; for (const q of P) for (const m of [this.matHi, this.matLo, this.matPr]) R.push([q, m, 0]); const T5 = [['iA', 4, 0], ['iR', 1, 4]]; R.push([g(this.caixa, 12, A), this.matP, 0], [g(this.caixaL, 12, A), this.matP, 0], [g(this.quad, 12, A), this.matPH, 1], [g(this.quad, 8, LA), this.matL, 1], [g(this.tree, 5, T5), this.matT, 0]); return R; }
  /** árvores completas só à volta de quem joga; o resto usa a versão simples */
  arvores(px, pz, ox, oz) {
    const c = this.cT; if ((px - c[0]) ** 2 + (pz - c[1]) ** 2 > 36) { c[0] = px; c[1] = pz; const A = this.pertoB.array, L = [], R2 = this.RT ** 2; for (const s of this.sectors.values()) { if (!s.tr) continue; const X = s.sx * SX - px, Z = s.sz * SZ - pz; if (X > this.RT || Z > this.RT || X + SX < -this.RT || Z + SZ < -this.RT) continue; for (let i = 0; i < s.tr.length; i += 5) { const x = s.tr[i] + X, z = s.tr[i + 2] + Z, d = x * x + z * z; if (d < R2) L.push([d, x, s.tr[i + 1], z, s.tr[i + 3], s.tr[i + 4]]); } }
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
    let det = made ? 1 : 0; if (budget > 1) det = 0; for (const s of this.sectors.values()) {
      const dx = Math.max(Math.abs((s.sx + .5) * SX - px) - SX / 2, 0), dz = Math.max(Math.abs((s.sz + .5) * SZ - pz) - SZ / 2, 0), d = Math.hypot(dx, dz), n = d < this.nearR;
      if (n && s.raw && det < budget) { this.detail(s); det++; } const t = kd * d * (1 + d * lg); for (const l of s.lod) { const p = d < l.R; l.o.visible = l.lado === -1 ? p : l.lado === 1 ? !p : true; if (!l.o.visible) continue; if (l.lado === 0) l.o.material = d < 330 ? this.matHi : this.matLo; const c = quantos(l.k, t * l.f); l.o.geometry.instanceCount = c; if (!c) l.o.visible = false; } if (s.lamps) s.lamps.visible = d < 900; if (s.trees) { s.trees.visible = d < 170; s.treesL.visible = d >= 170 && d < 560; }
      for (const m of s.meshes) m.position.set(s.sx * SX - ox, 0, s.sz * SZ - oz);
    }
    this.arvores(px, pz, ox, oz); this.ground.position.set(Math.round((px - ox) / 384) * 384, 0, Math.round((pz - oz) / 384) * 384);
    return !this.pending;
  }
}
