// O céu alto: mar de nuvens, beira do espaço, barreira do som e o que muda com a altitude.
// As nuvens, o planeta e as estrelas desenham-se em render.js e glsl.js; aqui decide-se quanto de cada coisa e desenham-se o cone de vapor, a onda de choque e os rastos.
import * as T from 'three';
import { COMMON } from './glsl.js'; import { U } from './moods.js'; import { clamp, lerp, damp, smooth } from './util.js';
export const BASE = 1150, TOPO = 1750, TETO = 24000, SOM = 340;
const M = 92160, md = (a, n) => ((a % n) + n) % n, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
// lá em cima, cada ambiente tem o seu céu: zénite, linha do horizonte, estrelas, disco do sol ou da lua, auroras
const CIMA = [
  { z: [.006, .022, .060], h: [.74, .50, .27], e: 1.5, d: [12, 9.4, 6.2], a: 0, p: [1, .7, .3], q: [.6, .3, .2] },
  { z: [.0004, .0007, .0022], h: [.024, .060, .180], e: 3.6, d: [2.8, 3.1, 3.7], a: .9, p: [.10, .95, .62], q: [.42, .22, .95] },
  { z: [.002, .014, .013], h: [.15, .42, .29], e: 2.4, d: [4.2, 5.4, 4.6], a: 1, p: [.30, 1.2, .45], q: [.10, .55, .70] },
  { z: [.0016, .0012, .0062], h: [.17, .034, .105], e: 2.8, d: [3.4, .9, 1.9], a: .8, p: [.10, .85, 1.1], q: [1.1, .10, .55] },
];
const CONE_VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uPos, uDir, uLat, uCim; uniform float uK, uCal; in vec2 aQ; out vec2 vQ; out vec3 vW; out float vF, vDist;
void main(){ float a=aQ.x*6.2831853, v=aQ.y, r=.20+1.75*pow(v,.62)*(1.+.10*sin(a*3.+uTime*31.)*v), z=.95-2.5*v; vec3 e=uLat*cos(a)+uCim*sin(a), w=uPos+uDir*z+e*r; vQ=aQ; vW=w; vec3 V=normalize(w-uCam), N=normalize(e+uDir*.55); vF=1.-abs(dot(V,N)); vDist=length(w-uCam); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const CONE_FS = /* glsl */`${COMMON} in vec2 vQ; in vec3 vW; in float vF, vDist; out vec4 o; uniform float uK, uCal; uniform sampler2D tScene; uniform vec2 uRes; uniform vec3 uCloudLit;
void main(){ if(unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist-.05) discard; float n=n2(vec2(vQ.x*22.,vQ.y*5.-uTime*26.))*.6+n2(vec2(vQ.x*60.,vQ.y*9.-uTime*44.))*.4; float a=smoothstep(.0,.16,vQ.y)*smoothstep(1.,.42,vQ.y)*(.18+.82*pow(vF,1.6))*(.35+1.1*n); vec3 c=mix(uCloudLit*.55+uHorizon*.35,vec3(1.,.42,.14)*1.5,uCal); o=vec4(c*a*uK*.62*smoothstep(.25,1.6,vDist),0.); }`;
const ANEL_VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uPos, uLat, uCim; uniform float uT; in vec2 aQ; out vec2 vQ; out float vDist; void main(){ float a=aQ.x*6.2831853, R=2.+95.*(1.-exp(-uT*2.4)), w=.6+7.*uT; vec3 q=uPos+(uLat*cos(a)+uCim*sin(a))*(R+(aQ.y-.5)*w*2.); vQ=aQ; vDist=length(q-uCam); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`;
const ANEL_FS = /* glsl */`${COMMON} in vec2 vQ; in float vDist; out vec4 o; uniform float uT; uniform sampler2D tScene; uniform vec2 uRes; uniform vec3 uCloudLit; void main(){ if(unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist) discard; float x=abs(vQ.y-.5)*2., n=n2(vec2(vQ.x*40.,uTime*3.)); o=vec4((uCloudLit*.5+uHorizon*.4)*pow(1.-x,2.)*(.5+n)*exp(-uT*2.6)*.75*smoothstep(1.,6.,vDist),0.); }`;
const RAS_VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uOrgA; in vec4 aP; in vec4 aD; out float vX, vA, vDist; void main(){ float t=max(uTime-aP.w,0.); vec3 w=aP.xyz, v=normalize(w-uCam), s=normalize(cross(aD.xyz,v)+1e-5); float x=sign(aD.w), larg=.035+.34*(1.-exp(-t*1.5)); w+=s*x*larg; vX=x; vA=(abs(aD.w)-1.)*exp(-t*1.15)*smoothstep(0.,.05,t); vDist=length(w-uCam); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const RAS_FS = /* glsl */`${COMMON} in float vX, vA, vDist; out vec4 o; uniform sampler2D tScene; uniform vec2 uRes; uniform vec3 uCloudLit; void main(){ if(unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist-.1) discard; o=vec4((uCloudLit*.6+uHorizon*.35)*(1.-vX*vX)*vA*.55*smoothstep(1.,5.,vDist),0.); }`;
const NR = 60;
export class Ceu {
  constructor(shared, P, { pl, org, snd, cam, fx, ev }) {
    Object.assign(this, { P, pl, org, snd, cam, fx, ev }); this.k = 0; this.kc = 0; this.cone = 0; this.at = 9; this.alto = false; this.R = [[], []]; const ADD = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide };
    const v = (x) => ({ value: x }), u = this.u = { uPos: v(V()), uDir: v(V(0, 0, 1)), uLat: v(V(1)), uCim: v(V(0, 1)), uK: v(0), uCal: v(0) }, a = this.a = { uPos: v(V()), uLat: v(V(1)), uCim: v(V(0, 1)), uT: v(9) }, mk = (g, vs, fs, un) => { const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...un }, ...ADD })); m.frustumCulled = false; m.visible = false; m.layers.enable(2); P.glow.add(m); return m; };
    const malha = (n, k) => { const g = new T.BufferGeometry(), q = [], I = []; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) q.push(i / n, j / k); for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const c = j * (n + 1) + i; I.push(c, c + 1, c + n + 2, c, c + n + 2, c + n + 1); } g.setAttribute('aQ', new T.Float32BufferAttribute(q, 2)); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(q.length / 2 * 3), 3)); g.setIndex(I); return g; };
    this.mC = mk(malha(40, 10), CONE_VS, CONE_FS, u); this.mA = mk(malha(72, 2), ANEL_VS, ANEL_FS, a);
    this.ras = [0, 1].map(() => { const g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(NR * 8), 4).setUsage(T.DynamicDrawUsage), d = new T.BufferAttribute(new Float32Array(NR * 8), 4).setUsage(T.DynamicDrawUsage), I = []; for (let i = 0; i < NR - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setAttribute('aP', p); g.setAttribute('aD', d); g.setAttribute('position', new T.BufferAttribute(new Float32Array(NR * 6), 3)); g.setIndex(I); return { p, d, m: mk(g, RAS_VS, RAS_FS, {}) }; });
  }
  /** as peças que se veem mesmo lá em cima, quando a cidade já não se desenha */
  marca(...L) { for (const o of L) o.traverse((q) => q.layers.enable(2)); }
  /** ajusta a paleta já preparada pelo ambiente e pela meteorologia */
  aplica(mood, from, t) {
    const y = this.pl.pos.y, u = (k) => U[k].value, e = smooth(2600, 15000, y), w = smooth(420, 1050, y), A = U.uAlto.value, B = U.uAlt2.value, c0 = CIMA[from], c1 = CIMA[mood], m = (k, i) => lerp(c0[k][i], c1[k][i], t), n = (k) => lerp(c0[k], c1[k], t), ce = u('uCeu'), te = u('uTempo');
    A.set(BASE, TOPO, e, w); this.e = e; this.w = w; const cob = lerp(.60, .97, Math.max(ce.x, te.z * .8)); B.set(smooth(1250, 2150, y), y > 300 ? Math.sqrt(2 * (y - 300) / 260000) * smooth(300, 2600, y) : 0, cob, n('a') * smooth(3200, 11000, y)); const O = U.uOrg.value; O.set(md(this.org.x, M), md(this.org.z, M), md(this.org.x, 3072 * 6), md(this.org.z, 3072 * 6));
    if (y < 300) return; const S = smooth(BASE + 250, TOPO + 250, y), a = smooth(1500, 9000, y); // por cima das nuvens o tempo já não chega
    const Z = u('uZenith'), H = u('uHorizon'), mz = (v, k, q) => { v.x = lerp(v.x, m(k, 0), q); v.y = lerp(v.y, m(k, 1), q); v.z = lerp(v.z, m(k, 2), q); }; mz(Z, 'z', Math.sqrt(smooth(1500, 13000, y))); mz(H, 'h', a * .85); mz(u('uDisc'), 'd', a);
    u('uFx').x *= lerp(1, .40, S); mz(u('uAur1'), 'p', 1); mz(u('uAur2'), 'q', 1); const s = u('uStar'); s.x = Math.max(s.x, n('e') * smooth(3500, 13000, y)); if (s.y < .021) s.y = .021; const h = u('uHaze'); h.x *= lerp(1, .035, Math.sqrt(smooth(1180, 3400, y))); h.w = lerp(h.w, 400, smooth(1300, 2600, y)); const cy = u('uCyber'); cy.z *= 1 - S; te.x *= 1 - S; ce.x *= 1 - S; const G = u('uGlowCol'); G.multiplyScalar(lerp(1, .42, S) * lerp(1, .22, e)); u('uAmbUp').multiplyScalar(1 + .25 * S);
  }
  update(dt, time) {
    const pl = this.pl, v = pl.vel, sp = v.length(), y = pl.pos.y, ar = Math.exp(-y / 8500), org = this.org, air = pl.mode === 'air'; this.alto = y > (this.alto ? 2150 : 2400); this.ar = ar;
    // barreira do som
    if (air && sp > SOM && !this.som) { this.som = 1; this.at = 0; this.a.uPos.value.copy(pl.pos); this.ap = pl.pos.clone(); this.ev('som', clamp(ar * 1.3)); this.R[0].length = this.R[1].length = 0; } if (sp < SOM * .86) this.som = 0;
    const alvo = air ? Math.max(smooth(255, 335, sp) * (1 - .72 * smooth(350, 470, sp)), .30 * smooth(420, 620, sp)) * smooth(.10, .45, ar) : 0; this.cone += (alvo - this.cone) * damp(5, dt); const d = sp > 1 ? V().copy(v).divideScalar(sp) : V(0, 0, 1), l = V().crossVectors(V(0, 1, 0), d); if (l.lengthSq() < 1e-4) l.set(1, 0, 0); l.normalize(); const c = V().crossVectors(d, l), o = V(-org.x, 0, -org.z);
    this.mC.visible = this.cone > .01; const u = this.u; u.uPos.value.copy(pl.pos).add(o); u.uDir.value.copy(d); u.uLat.value.copy(l); u.uCim.value.copy(c); u.uK.value = this.cone * (pl.fp > .5 ? .35 : 1); u.uCal.value = smooth(430, 640, sp) * smooth(-.35, -.8, d.y) * .8;
    this.at += dt; this.mA.visible = this.at < 1.9; if (this.mA.visible) { this.a.uT.value = this.at; this.a.uPos.value.copy(this.ap).add(o); if (this.at <= dt * 1.5) { this.a.uLat.value.copy(l); this.a.uCim.value.copy(c); } }
    // rastos de condensação nas mãos
    const on = air && sp > 120 && y > 500, q = clamp((sp - 120) / 160) * smooth(TETO, 12000, y); this.ras.forEach((r, i) => { const L = this.R[i], h = pl.rig.P[pl.rig.ix[i ? 'RightHand' : 'LeftHand']]; while (L.length && time - L[0].t > 3.2) L.shift(); if (on) { const p = V().copy(h).add(pl.pos), z = L[L.length - 1]; if (!z || p.distanceTo(z.p) > sp * .045) { L.push({ p, t: time, d: d.clone(), k: q }); if (L.length > NR - 1) L.shift(); } } r.m.visible = L.length > 1; if (!r.m.visible) return; const A = r.p.array, D = r.d.array, F = on ? [...L, { p: V().copy(h).add(pl.pos), t: time - .05, d, k: q }] : L; for (let j = 0; j < NR; j++) { const s = F[Math.min(j, F.length - 1)], k = j >= F.length || j === 0 ? 0 : s.k; for (let b = 0; b < 2; b++) { const n = (j * 2 + b) * 4; A[n] = s.p.x - org.x; A[n + 1] = s.p.y; A[n + 2] = s.p.z - org.z; A[n + 3] = s.t; D[n] = s.d.x; D[n + 1] = s.d.y; D[n + 2] = s.d.z; D[n + 3] = (b ? 1 : -1) * (1 + k); } } r.p.needsUpdate = r.d.needsUpdate = true; });
    this.fx.ar = Math.sqrt(ar); const S = this.snd; S.ar = ar; S.espaco = this.e; S.nuvem = smooth(BASE - 60, BASE + 120, y) * smooth(TOPO + 80, TOPO - 120, y);
  }
}
