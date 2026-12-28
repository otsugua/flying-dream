// Meteorologia: céu, chuva, neve, trovoada, nevoeiro e vento. Atua por cima da paleta de cada ambiente
import { coberto } from './ocos.js';
import * as T from 'three';
import { COMMON } from './glsl.js';
import { U } from './moods.js';
import { floorAt } from './city.js';
import { clamp, lerp, damp, smooth } from './util.js';
// n nuvens · e escuridão · c chuva · s neve · f nevoeiro · t trovoada · v vento
export const TEMPOS = [
  { id: 'limpo', nome: 'Limpo', p: { n: 0, e: 0, c: 0, s: 0, f: 0, t: 0, v: .35 }, d: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19' },
  { id: 'nublado', nome: 'Nublado', p: { n: .92, e: .12, c: 0, s: 0, f: .06, t: 0, v: .65 }, d: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 11.1 3.5 3.5 0 0 0 7 18' },
  { id: 'nevoeiro', nome: 'Nevoeiro', p: { n: .55, e: .05, c: 0, s: 0, f: 1, t: 0, v: .12 }, d: 'M4 8h13M7 12h13M4 16h11M18 16h2' },
  { id: 'chuva', nome: 'Chuva', p: { n: .96, e: .38, c: .62, s: 0, f: .16, t: 0, v: .8 }, d: 'M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 7.1 3.5 3.5 0 0 0 7 14M8 17l-1 3M12.5 17l-1 3M17 17l-1 3' },
  { id: 'tempestade', nome: 'Tempestade', p: { n: 1, e: .85, c: 1, s: 0, f: .22, t: 1, v: 1.7 }, d: 'M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 7.1 3.5 3.5 0 0 0 7 14M13 12l-3 5h3.5l-2 4' },
  { id: 'neve', nome: 'Neve', p: { n: .90, e: .06, c: 0, s: 1, f: .22, t: 0, v: .4 }, d: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2' },
];
const QUEDA = (neve) => /* glsl */`${COMMON}
uniform vec4 uTeto; bool seco(vec3 w){ float zs; if(uSalaL.w<1.5&&naSala(w,zs)) return true; vec2 q=abs(w.xz-uTeto.xy); if(uTeto.z>3.5){ vec2 a=(w.xz-uTeto.xy)*uTeto.w; float v=abs(a.y), u=a.x, c=abs(u+6.); return (v<7.6&&u>-37.&&u<43.&&w.y<28.5)||(v<14.6&&u>-30.&&u<34.&&w.y<12.8)||(c<7.6&&v<27.&&w.y<28.5)||(c<8.&&v<8.&&w.y<51.); } return uTeto.z<1.5?false:uTeto.z<2.5?q.x<23.&&q.y<33.&&!(q.x<5.&&q.y<6.)&&w.y<-5.35+sqrt(720.92-q.x*q.x):q.x<38.&&q.y<24.&&!(q.x<8.&&q.y<7.)&&w.y<28.; }
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uOff, uRel, uB, uRight, uUp; uniform float uPx, uF; in vec2 aQ; in vec4 iS; out vec2 vQ; out float vA, vDist; out vec3 vC;
void main(){ vec3 p=mod(iS.xyz*uB-uOff,uB)-uB*.5; ${neve ? 'p.xz+=vec2(sin(uTime*(.7+iS.w)+iS.x*40.),cos(uTime*(.6+iS.w*.8)+iS.z*40.))*.28;' : ''} vec3 w=uCam+p; float d=length(p); vec3 v=p/max(d,.01); float sp=length(uRel); vec3 dr=uRel/max(sp,.01), s=normalize(cross(dr,v)+1e-4);
 ${neve ? 'float r=max(.010+.016*iS.w,d*uPx*1.1), L=max(r,sp*.007); w+=(sp>5.?dr*aQ.y*L+s*aQ.x*r:(uRight*aQ.x+uUp*aQ.y)*r); vA=min(1.,(.010+.016*iS.w)/r*1.5)*mix(1.,.55,clamp((L-r)/.2,0.,1.));' : 'float r=max(.0045,d*uPx*.75), L=(.20+.26*iS.w)*(.6+sp*.035); w+=dr*aQ.y*L+s*aQ.x*r; vA=pow(.0045/r,.6)*(.45+.55*iS.w);'}
 vec3 e=abs(p)/(uB*.5); vA*=uF*smoothstep(1.,.75,max(e.x,max(e.y,e.z)))*smoothstep(.5,1.6,d); if(seco(w)) vA=0.; vDist=d; vQ=aQ; vC=${neve ? '(uHorizon*.55+uAmbUp*1.7+uSunCol*.16+uBounce*.8)' : '(uHorizon*.55+uAmbUp*.9+uBounce*.5)'}+uLampCol*lampField(w)*${neve ? '1.2' : '.9'}+uTempo.w*vec3(.5,.55,.7); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const QUEDA_FS = (neve) => /* glsl */`${COMMON}
in vec2 vQ; in float vA, vDist; in vec3 vC; uniform sampler2D tScene; uniform vec2 uRes; out vec4 o;
void main(){ if(unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist) discard; float a=${neve ? 'smoothstep(1.,.25,length(vQ))*.85' : '(1.-vQ.x*vQ.x)*(1.-vQ.y*vQ.y)*.95'}*vA; o=vec4(vC*a,0.); }`;
const SAL_VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; in vec2 aQ; in vec4 iA; out vec2 vQ; out float vA, vDist; void main(){ float a=(uTime-iA.w)/.34; vQ=aQ; vA=a; vec3 w=iA.xyz+vec3(aQ.x,0.,aQ.y)*mix(.012,.062,sqrt(clamp(a,0.,1.)))+vec3(0.,.015,0.); vDist=length(w-uCam); gl_Position=a<0.||a>1.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.); }`;
const SAL_FS = /* glsl */`${COMMON}
in vec2 vQ; in float vA, vDist; uniform sampler2D tScene; uniform vec2 uRes; out vec4 o; void main(){ if(unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<vDist-.12) discard; float r=length(vQ); float g=smoothstep(.28,.0,abs(r-.72))*(1.-vA)+smoothstep(.35,.0,r)*max(0.,1.-vA*3.)*1.6; o=vec4((uHorizon*.5+uAmbUp*.7+uBounce*.4)*g*.34,0.); }`;
const RAIO_VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; uniform float uPx; uniform vec3 uBase; in vec3 aP, aD; in vec2 aQ; out float vX, vK; void main(){ vec3 w=aP+uBase, v=normalize(w-uCam); float d=length(w-uCam); vec3 s=normalize(cross(aD,v)); float r=max(1.5*aQ.y,d*uPx*2.4*aQ.y)*2.6; w+=s*aQ.x*r; vX=aQ.x; vK=aQ.y*exp(-d*.00055); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const RAIO_FS = /* glsl */`${COMMON}
in float vX, vK; uniform float uI; uniform sampler2D tScene; uniform vec2 uRes; uniform float uD; out vec4 o; void main(){ if(unpackD(texture(tScene,gl_FragCoord.xy/uRes).a)<uD*.96) discard; float x=vX*vX; o=vec4(vec3(.70,.80,1.15)*(exp(-x*60.)*9.+exp(-x*7.)*.7*(1.-x))*vK*uI,0.); }`;

const grey = (v, k, t) => { const l = v.x * .3 + v.y * .59 + v.z * .11; v.x += (l * t[0] - v.x) * k; v.y += (l * t[1] - v.y) * k; v.z += (l * t[2] - v.z) * k; };
export class Tempo {
  constructor(shared, P, { snd, pl, org, cam }) {
    Object.assign(this, { snd, pl, org, cam }); this.a = { ...TEMPOS[0].p }; this.i = 0; this.auto = true; this.T = 95; this.k = .1; this.molha = 0; this.neve = 0; this.fl = 0; this.pr = 6; this.off = [new T.Vector3(), new T.Vector3()]; this.tr = []; this.L = [];
    const add = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide }, q = new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), ix = [0, 1, 2, 0, 2, 3];
    const mesh = (g, vs, fs, u) => { const m = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...u }, ...add })); m.frustumCulled = false; m.visible = false; (vs === RAIO_VS ? P.glow : P.fx).add(m); return m; };
    const cai = (n, B, nv) => { const g = new T.InstancedBufferGeometry(), s = new Float32Array(n * 4).map(() => Math.random()); g.setAttribute('aQ', q); g.setIndex(ix); g.setAttribute('iS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n; const u = { uOff: { value: new T.Vector3() }, uRel: { value: new T.Vector3() }, uB: { value: new T.Vector3(...B) }, uF: { value: 0 } }, m = mesh(g, QUEDA(nv), QUEDA_FS(nv), u); m.u = u; m.n = n; return m; };
    this.ch = cai(2400, [30, 22, 30], false); this.nv = [cai(1900, [15, 11, 15], true), cai(1900, [44, 30, 44], true)];
    { const g = new T.InstancedBufferGeometry(); g.setAttribute('aQ', q); g.setIndex(ix); this.NS = 150; this.sA = new T.InstancedBufferAttribute(new Float32Array(this.NS * 4).fill(-99), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('iA', this.sA); g.instanceCount = this.NS; this.sal = mesh(g, SAL_VS, SAL_FS, {}); this.si = 0; }
    { const n = this.NR = 110, g = new T.BufferGeometry(); this.rP = new T.BufferAttribute(new Float32Array(n * 12), 3); this.rD = new T.BufferAttribute(new Float32Array(n * 12), 3); this.rQ = new T.BufferAttribute(new Float32Array(n * 8), 2); g.setAttribute('aP', this.rP); g.setAttribute('aD', this.rD); g.setAttribute('aQ', this.rQ); const I = []; for (let i = 0; i < n; i++) { const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); } g.setIndex(I); this.rU = { uI: { value: 0 }, uD: { value: 500 }, uBase: { value: new T.Vector3() } }; this.raio = mesh(g, RAIO_VS, RAIO_FS, this.rU); }
  }
  /** i: índice em TEMPOS, ou -1 para ir mudando sozinho */
  escolhe(i, ja) { this.auto = i < 0; if (i >= 0) this.i = i; else this.T = 60; this.k = ja ? 99 : .55; if (ja) { this.a = { ...TEMPOS[this.i].p }; this.molha = this.a.c > 0 ? 1 : 0; this.neve = this.a.s; } }
  relampago() {
    const an = this.cam.yaw + (Math.random() - .5) * 2.6, d = 320 + Math.random() * 900, x = this.pl.pos.x + Math.sin(an) * d, z = this.pl.pos.z + Math.cos(an) * d, y0 = floorAt(x, z, 600, 6), R = () => Math.random() - .5; this.fT = 0; this.fk = clamp(1.25 - d / 1500, .45, 1) * (matchMedia('(prefers-reduced-motion: reduce)').matches ? .3 : 1); U.uRaio.value.set(Math.sin(an), .42, Math.cos(an)).normalize(); this.rU.uD.value = d; this.rx = x; this.rz = z; this.tr.push({ t: Math.min(d / 340, 3.4), k: clamp(1.2 - d / 1300, .3, 1) });
    let n = 0; const P = this.rP.array, D = this.rD.array, Q = this.rQ.array, seg = (a, b, w) => { if (n >= this.NR) return; for (let j = 0; j < 4; j++) { const p = j < 1 || j > 2 ? a : b, o = (n * 4 + j) * 3; P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2]; D[o] = b[0] - a[0]; D[o + 1] = b[1] - a[1]; D[o + 2] = b[2] - a[2]; Q[(n * 4 + j) * 2] = j < 2 ? -1 : 1; Q[(n * 4 + j) * 2 + 1] = w; } n++; };
    const ramo = (p, dir, L, w, nv) => { const m = nv ? 9 : 34, s = L / m; for (let i = 0; i < m; i++) { const c = [p[0] + (dir[0] + R() * 1.25) * s, p[1] + dir[1] * s, p[2] + (dir[2] + R() * 1.25) * s]; seg(p, c, w * (nv ? 1 - i / m * .7 : 1)); p = c; if (nv < 1 && i > 3 && Math.random() < .2) ramo(p, [R() * 2, -.75, R() * 2], L * (.12 + Math.random() * .16), w * .45, nv + 1); if (!nv) { const k = 1 / (m - i); dir[0] += -(p[0]) * k / s * .12; dir[2] += -(p[2]) * k / s * .12; } } };
    const alto = 640; ramo([R() * 160, alto, R() * 160], [0, -1, 0], alto - y0, 1, 0); Q.fill(0, n * 8); this.rP.needsUpdate = this.rD.needsUpdate = this.rQ.needsUpdate = true;
  }
  update(dt, time, c) {
    const a = this.a; if (this.auto && (this.T -= dt) < 0) { let j; do j = Math.random() * TEMPOS.length | 0; while (j === this.i || this.claro && j === 2); /* com dia e noite, o nevoeiro só vem sozinho antes do nascer do sol */ this.i = j; this.T = 95 + Math.random() * 70; this.k = .14; this.muda?.(j); }
    const b = TEMPOS[this.i].p, k = damp(this.k, dt); for (const x in a) { a[x] += (b[x] - a[x]) * k; if (Math.abs(a[x] - b[x]) < .002) a[x] = b[x]; }
    this.molha += (clamp(a.c * 2.2) - this.molha) * damp(a.c > .05 ? .22 : .035, dt); this.neve += (smooth(.15, .8, a.s) - this.neve) * damp(a.s > .2 ? (this.auto ? .045 : .16) : .10, dt); if (this.neve < .004) this.neve = 0; if (this.molha < .004) this.molha = 0;
    // relâmpagos: um clarão com uma réplica, nunca em rajada
    if (a.t > .6) { if ((this.pr -= dt) < 0) { this.pr = 7 + Math.random() * 11; this.relampago(); } } if (this.fT !== undefined) { this.fT += dt; const t = this.fT; this.fl = t > 1.1 ? 0 : this.fk * (Math.exp(-t * 9) + (t > .38 ? .55 * Math.exp(-(t - .38) * 6.5) : 0)); if (t > 1.1) this.fT = undefined; } this.raio.visible = this.fl > .02; this.rU.uI.value = this.fl; this.rU.uBase.value.set(this.rx - this.org.x, 0, this.rz - this.org.z);
    for (const q of this.tr) if ((q.t -= dt) < 0) { this.snd.play('trovao', q.k); q.f = 1; } this.tr = this.tr.filter((q) => !q.f);
    this.snd.tempo = a; U.uTempo.value.set(a.c, this.molha, this.neve, this.fl); U.uCeu.value.set(a.n, a.e, a.v, a.s);
    // chuva e neve à volta da câmara, com o vento e a velocidade de quem voa
    const v = this.pl.vel, wx = 2.2 * a.v + Math.sin(time * .37) * a.v, wz = 1.4 * a.v + Math.cos(time * .29) * a.v, p = c.position, m = (x, B) => ((x % B) + B) % B, cai = (M, vy, o, f, kv) => { M.visible = f > .01; if (!M.visible) return; o.x += wx * kv * dt; o.y += vy * dt; o.z += wz * kv * dt; const u = M.u, B = u.uB.value; o.set(m(o.x, B.x), m(o.y, B.y), m(o.z, B.z)); u.uOff.value.set(m(p.x + this.org.x - o.x, B.x), m(p.y - o.y, B.y), m(p.z + this.org.z - o.z, B.z)); u.uRel.value.set(wx * kv - v.x, vy - v.y, wz * kv - v.z); u.uF.value = Math.min(1, f * 1.6); M.geometry.instanceCount = M.n * clamp(.25 + f * .75) | 0; };
    cai(this.ch, -17, this.off[0], a.c, 1.5); cai(this.nv[0], -1.25, this.off[1], a.s, .5); this.nv[1].visible = this.nv[0].visible; if (this.nv[1].visible) { const u = this.nv[1].u, B = u.uB.value, o = this.off2 ||= new T.Vector3(); cai(this.nv[1], -1.45, o, a.s, .55); void B; }
    this.sal.visible = a.c > .05; if (this.sal.visible) { const A = this.sA.array; let n = Math.min(12, (this.ac = (this.ac || 0) + a.c * 420 * dt) | 0); this.ac -= n; for (; n > 0; n--) { const r = 1.2 + 15 * Math.random() ** 1.4, an = Math.random() * 6.283, x = p.x + this.org.x + Math.sin(an) * r, z = p.z + this.org.z + Math.cos(an) * r, y = floorAt(x, z, p.y + .5, .02); if (p.y - y > 22 || coberto(x, y + .2, z)) continue; const i = (this.si = (this.si + 1) % this.NS) * 4; A[i] = x - this.org.x; A[i + 1] = y; A[i + 2] = z - this.org.z; A[i + 3] = time; } this.sA.needsUpdate = true; }
  }
  /** ajusta a paleta já interpolada do ambiente */
  aplica() {
    const { n, e, c, s, f } = this.a, v = (k) => U[k].value, cov = Math.max(n, f * .7), sun = v('uSunCol'), sl = sun.x * .3 + sun.y * .59 + sun.z * .11, tint = s > .3 ? [.99, 1.01, 1.05] : [.94, 1, 1.06], es = 1 - .74 * e, amb = v('uAmbUp');
    grey(v('uZenith'), .60 * cov, tint); grey(v('uHorizon'), .50 * cov, tint); v('uZenith').multiplyScalar(es * lerp(1, .74, n)); v('uHorizon').multiplyScalar(lerp(1, .36, e) * lerp(1, .86, n)); { const q = e * .5, h = v('uHorizon'), z = v('uZenith'); h.x *= 1 - .22 * q; h.z *= 1 + .30 * q; z.x *= 1 - .15 * q; z.z *= 1 + .22 * q; } { const g = v('uCityGlow'), k = .035 * cov; v('uHorizon').x += g.x * k; v('uHorizon').y += g.y * k; v('uHorizon').z += g.z * k; }
    amb.addScaledVector(sun, .055 * cov); grey(amb, .40 * cov, tint); amb.multiplyScalar(lerp(1, .62, e) * (1 + .22 * s)); v('uAmbDn').multiplyScalar(1 + .8 * this.neve); sun.multiplyScalar(1 - .90 * cov); grey(sun, .5 * cov, tint); v('uDisc').multiplyScalar((1 - n) ** 2 * (1 - f)); v('uStar').x *= (1 - n) ** 2; v('uCirrus').multiplyScalar(1 - n); v('uGlowCol').multiplyScalar(1 - .82 * cov); v('uBounce').multiplyScalar(1 - .25 * cov);
    const h = v('uHaze'); h.x += .00045 * c + .0009 * s + .0030 * f - .00022 * e; h.y += .0012 * c + .0018 * s + .0075 * f; h.z += 34 * f; h.w *= 1 - .5 * f; const cl = v('uCloud'); cl.x *= 1 + .18 * n + .5 * f; cl.z = Math.min(.95, cl.z + .12 * n + .2 * f); cl.w *= 1 - .3 * c; for (const k of ['uCloudLit', 'uCloudShade']) { grey(v(k), .45 * cov, tint); v(k).multiplyScalar(lerp(1, .40, cov * .35 + e * .65)); }
    const w = v('uWin'); w.y = Math.min(.62, w.y + .13 * cov * (1 - w.y)); w.x *= 1 + .25 * cov; v('uLampCol').multiplyScalar(1 + (sl > .8 ? 1.5 : .15) * cov); const g = v('uGrade'); g.y *= 1 - .10 * cov; v('uRim').multiplyScalar(1 - .35 * cov); v('uFx').x *= 1 - cov;
    if (this.fl > .01) { const q = this.fl; amb.x += .42 * q; amb.y += .48 * q; amb.z += .62 * q; for (const [k, m] of [['uHorizon', .10], ['uZenith', .10], ['uCloudLit', .42], ['uCloudShade', .10], ['uSunCol', .55]]) { const x = v(k); x.x += .85 * m * q; x.y += .95 * m * q; x.z += 1.2 * m * q; } }
  }
}
