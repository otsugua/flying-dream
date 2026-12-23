// Constrói e gere os sectores visíveis da cidade
import * as T from 'three';
import { block, PX, PZ, STRIDE } from './city.js';
import { CITY_VS, CITY_FS, GROUND_VS, GROUND_FS, COMMON } from './glsl.js';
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
function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 50, s = 6 + Math.random() * 9, v = 120 + Math.random() * 135 | 0; x.save(); x.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.rotate(Math.random() * 6.28); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(0, 0, s, s * .48, 0, 0, 7); x.fill(); x.restore(); }
  const t = new T.CanvasTexture(c); t.generateMipmaps = true; t.anisotropy = 4; return t;
}
function treeGeo() {
  const P = [], N = [], Q = [], I = []; let n = 0; const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < 5; k++) for (let i = 0; i < 6; i++) { // tronco
    if (k) break; const a0 = i / 6 * 6.283, a1 = (i + 1) / 6 * 6.283; for (const [an, y, r] of [[a0, 0, .2], [a1, 0, .2], [a1, 3.4, .1], [a0, 3.4, .1]]) { P.push(Math.cos(an) * r, y, Math.sin(an) * r); N.push(Math.cos(an), 0, Math.sin(an)); Q.push(-1, y); } I.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4; }
  for (let i = 0; i < 74; i++) { // tufos de folhas com normais esféricas
    const y = 1 - 2 * (i + .5) / 74, ph = i * 2.39996, r = Math.sqrt(1 - y * y); v.set(Math.cos(ph) * r, y, Math.sin(ph) * r); const rad = .72 + R() * .34; const c = v.clone().multiplyScalar(rad); c.x *= 2.1; c.z *= 2.1; c.y = c.y * 1.75 + 4.6;
    a.set(R() - .5, R() - .5, R() - .5).normalize(); b.crossVectors(a, v).normalize(); a.crossVectors(v, b).normalize().addScaledVector(v, (R() - .5) * .9).normalize(); const s = .95 + R() * .5;
    for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c.x + (a.x * u + b.x * w) * s, c.y + (a.y * u + b.y * w) * s, c.z + (a.z * u + b.z * w) * s); N.push(v.x, v.y * .8 + .25, v.z); Q.push(u * .5 + .5, w * .5 + .5); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  }
  return { position: new T.Float32BufferAttribute(P, 3), normal: new T.Float32BufferAttribute(N, 3), uv: new T.Float32BufferAttribute(Q, 2), index: new T.Uint16BufferAttribute(I, 1) };
}
const TREE_VS = /* glsl */`${COMMON}
uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix; in vec3 position, normal; in vec2 uv; in vec4 iA; in float iR; out vec3 vP, vN; out vec2 vU; out float vH;
void main(){ float c=cos(iR), s=sin(iR); vec3 p=position*iA.w; p.xz=mat2(c,-s,s,c)*p.xz; vec3 n=normal; n.xz=mat2(c,-s,s,c)*n.xz; float sw=smoothstep(2.,6.,position.y); p.xz+=vec2(sin(uTime*1.3+iA.x+position.y),cos(uTime*1.1+iA.z))*sw*.07; p+=iA.xyz; vP=(modelMatrix*vec4(p,1.)).xyz; vN=n; vU=uv; vH=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
const TREE_FS = /* glsl */`${COMMON}
in vec3 vP, vN; in vec2 vU; in float vH; uniform sampler2D uLeaf; uniform vec3 uTint; out vec4 o;
void main(){ vec3 N=normalize(vN); vec3 alb; float ao=1.; if(vU.x<0.) { alb=vec3(.10,.075,.055); ao=.6; } else { vec4 t=texture(uLeaf,vU); if(t.a<.42) discard; ao=mix(.35,1.1,smoothstep(2.7,6.2,vH)); alb=mix(vec3(.035,.060,.022),vec3(.085,.115,.035),t.r)*(.75+.5*n2(vP.xz*.2)); }
 vec3 c=lit(alb,N,vP,ao,.35)+alb*uLampCol*lampField(vP)*1.3; o=vec4(c*uTint,packD(length(vP-uCam))); }`;
const LIGHT_VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec2 aQ; in vec4 iP, iL; uniform vec3 uRight, uUp; uniform float uPx; out vec2 vQ; out vec3 vC; out float vDist; out vec3 vW;
void main(){ vec3 w=(modelMatrix*vec4(iP.xyz,1.)).xyz; float d=length(w-uCam); bool lamp=iL.w<0.; float s=lamp?1.15:1.0; float mn=d*uPx*2.4; float k=1.; if(s<mn){ k=pow(s/mn,1.1); s=mn; }
 float bl=lamp?1.:smoothstep(.1,.35,.5+.5*sin(uTime*1.9+iL.w*20.)); vec3 base=lamp?uLampCol:vec3(1.,.09,.035)*2.2; vC=base*bl*max(k,.22)*(lamp?1.2:1.6); vQ=aQ; vDist=d; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w+(uRight*aQ.x+uUp*aQ.y)*s,1.); }`;
const LIGHT_FS = /* glsl */`${COMMON}
in vec2 vQ; in vec3 vC; in float vDist; in vec3 vW; uniform sampler2D tScene, tCloud; uniform vec2 uRes; out vec4 o;
void main(){ vec2 uv=gl_FragCoord.xy/uRes; float sd=unpackD(texture(tScene,uv).a); if(sd<vDist-2.) discard; float r=dot(vQ,vQ); float g=exp(-r*9.)*1.4+exp(-r*2.6)*.22*(1.-r); if(r>1.) discard; vec3 rd=(vW-uCam)/vDist; float T=hazeT(uCam,rd,vDist)*texture(tCloud,uv).a; o=vec4(vC*g*T,0.); }`;

const split = (P) => { const a = [], b = []; for (let i = 0; i < P.length; i += STRIDE) { const o = P[i + 7] > .001 ? b : a; for (let j = 0; j < STRIDE; j++) o.push(P[i + j]); } return [a, b]; };
export class CityView {
  constructor(shared) {
    this.scene = new T.Group(); this.glow = new T.Group(); this.sectors = new Map(); this.queue = []; this.radius = 2350; this.nearR = 620;
    this.lo = [unitBuilding(0, false), unitBuilding(3, false)]; this.hi = [unitBuilding(0, true), unitBuilding(6, true)];
    const raw = (vs, fs, u, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...u }, blending: T.NoBlending, ...o });
    this.matHi = raw(CITY_VS, CITY_FS, { uDetail: { value: 1 } }); this.matLo = raw(CITY_VS, CITY_FS, { uDetail: { value: 0 } });
    this.matG = raw(GROUND_VS, GROUND_FS, { uDetail: { value: 1 } });
    this.matT = raw(TREE_VS, TREE_FS, { uLeaf: { value: leafTexture() } }, { side: T.DoubleSide });
    this.matL = raw(LIGHT_VS, LIGHT_FS, {}, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    this.tree = treeGeo(); this.quad = { aQ: new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), index: new T.Uint16BufferAttribute([0, 1, 2, 0, 2, 3], 1) };
    const g = new T.PlaneGeometry(6144, 6144, 8, 8).rotateX(-Math.PI / 2); this.ground = new T.Mesh(g, this.matG); this.ground.frustumCulled = false; this.ground.renderOrder = 5; this.scene.add(this.ground);
  }
  geo(base, data, stride, attrs, sphere) {
    const g = new T.InstancedBufferGeometry(); for (const k in base) k === 'index' ? g.setIndex(base.index) : g.setAttribute(k, base[k]);
    const b = data.isInstancedInterleavedBuffer ? data : new T.InstancedInterleavedBuffer(data, stride); for (const [n, s, o] of attrs) g.setAttribute(n, new T.InterleavedBufferAttribute(b, s, o)); g.instanceCount = b.count; g.boundingSphere = sphere; return g;
  }
  build(k, sx, sz) {
    const P = [], Q = [], L = [], B = [], Tr = []; const ox = sx * SX, oz = sz * SZ;
    for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) {
      const bl = block(sx * NX + a, sz * NZ + b); const mv = (src, dst, st) => { for (let i = 0; i < src.length; i += st) { dst.push(src[i] - ox, src[i + 1], src[i + 2] - oz); for (let j = 3; j < st; j++) dst.push(src[i + j]); } };
      mv(bl.parts, P, STRIDE); mv(bl.props, Q, STRIDE); mv(bl.trees, Tr, 5); for (let i = 0; i < bl.lights.length; i += 8) { const lamp = bl.lights[i + 7] < 0; (lamp ? L : B).push(bl.lights[i] - ox, bl.lights[i + 1], bl.lights[i + 2] - oz, 1, bl.lights[i + 4], bl.lights[i + 5], bl.lights[i + 6], bl.lights[i + 7]); }
    }
    const sph = new T.Sphere(new T.Vector3(SX / 2, 130, SZ / 2), 430), A = [['iA', 4, 0], ['iB', 4, 4], ['iC', 4, 8]], LA = [['iP', 4, 0], ['iL', 4, 4]];
    const s = { sx, sz, meshes: [] }; const mk = (g, m, par) => { const o = new T.Mesh(g, m); o.matrixAutoUpdate = true; par.add(o); s.meshes.push(o); return o; };
    s.lo = []; s.hi = []; split(P).forEach((d, i) => { if (!d.length) return; const buf = new T.InstancedInterleavedBuffer(new Float32Array(d), STRIDE); s.lo.push(mk(this.geo(this.lo[i], buf, STRIDE, A, sph), this.matLo, this.scene)); s.hi.push(mk(this.geo(this.hi[i], buf, STRIDE, A, sph), this.matHi, this.scene)); });
    s.beacons = B.length ? mk(this.geo(this.quad, new Float32Array(B), 8, LA, sph), this.matL, this.glow) : null; s.raw = { Q, L, Tr, A, LA, sph, mk }; this.sectors.set(k, s); return s;
  }
  detail(s) { // só construído quando o jogador se aproxima
    const r = s.raw; if (!r) return; s.raw = null; s.props = split(r.Q).map((d, i) => d.length ? r.mk(this.geo(i ? this.lo[1] : this.lo[0], new Float32Array(d), STRIDE, r.A, r.sph), this.matHi, this.scene) : null).filter(Boolean); if (r.L.length) s.lamps = r.mk(this.geo(this.quad, new Float32Array(r.L), 8, r.LA, r.sph), this.matL, this.glow);
    if (r.Tr.length) s.trees = r.mk(this.geo(this.tree, new Float32Array(r.Tr), 5, [['iA', 4, 0], ['iR', 1, 4]], r.sph), this.matT, this.scene);
  }
  /** px,pz: posição absoluta; ox,oz: origem flutuante */
  update(px, pz, ox, oz, budget = 1) {
    const cx = Math.floor(px / SX), cz = Math.floor(pz / SZ), rx = Math.ceil(this.radius / SX), rz = Math.ceil(this.radius / SZ); let made = 0;
    if (cx !== this.cx || cz !== this.cz || this.pending) {
      this.cx = cx; this.cz = cz; const want = []; for (let a = -rx; a <= rx; a++) for (let b = -rz; b <= rz; b++) { const dx = (cx + a + .5) * SX - px, dz = (cz + b + .5) * SZ - pz, d = Math.hypot(dx, dz); if (d < this.radius) { const k = (cx + a) + ',' + (cz + b); if (!this.sectors.has(k)) want.push([d, k, cx + a, cz + b]); } }
      want.sort((a, b) => a[0] - b[0]); for (const w of want) { if (made >= budget) break; this.build(w[1], w[2], w[3]); made++; } this.pending = want.length > made;
      for (const [k, s] of this.sectors) if (Math.hypot((s.sx + .5) * SX - px, (s.sz + .5) * SZ - pz) > this.radius + 500) { for (const m of s.meshes) { m.parent.remove(m); m.geometry.index = null; for (const n in m.geometry.attributes) if (n[0] !== 'i') delete m.geometry.attributes[n]; m.geometry.dispose(); } this.sectors.delete(k); }
    }
    let det = 0; for (const s of this.sectors.values()) {
      const dx = Math.max(Math.abs((s.sx + .5) * SX - px) - SX / 2, 0), dz = Math.max(Math.abs((s.sz + .5) * SZ - pz) - SZ / 2, 0), d = Math.hypot(dx, dz), n = d < this.nearR;
      if (n && s.raw && det < budget) { this.detail(s); det++; } for (const m of s.hi) m.visible = n; for (const m of s.lo) m.visible = !n; if (s.props) for (const m of s.props) m.visible = n; if (s.lamps) s.lamps.visible = d < 900; if (s.trees) s.trees.visible = d < 520;
      for (const m of s.meshes) m.position.set(s.sx * SX - ox, 0, s.sz * SZ - oz);
    }
    this.ground.position.set(Math.round((px - ox) / 384) * 384, 0, Math.round((pz - oz) / 384) * 384);
    return !this.pending;
  }
}
