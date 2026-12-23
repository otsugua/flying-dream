// A cidade reage a quem passa: papéis e folhas, pombos, cordões de luzes, bandeiras, poças e vidros
import * as T from 'three';
import { COMMON } from './glsl.js';
import { sdf, floorAt, ray, block, PX, PZ } from './city.js';
import { hash2, rng, clamp, lerp, damp, smooth, wrapPi } from './util.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), NO = 8, NC = 64;
export const vidaU = { uOnda: { value: Array.from({ length: NO }, () => new T.Vector4(0, 0, -99, 0)) }, uTrem: { value: new T.Vector4() } };

// ---------------------------------------------------------------- papéis e folhas
const PAP_VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; in vec2 aQ; in vec4 iA, iB; out vec3 vP, vN; out vec2 vU; flat out vec2 vK;
void main(){ float k=iB.z, s=iA.w; vec2 q=aQ*(k<.5?vec2(.24,.17):k<1.5?vec2(.105,.148):vec2(.06,.085))*s; float cv=(k<.5?2.2:k<1.5?1.6:5.)*(.4+iB.w)+sin(uTime*13.+iB.w*40.)*min(abs(iB.y),1.)*1.2; vec3 p=vec3(q.x,cv*q.x*q.x+(k<.5?1.3*q.y*q.x:0.),q.y), n=normalize(vec3(-2.*cv*q.x,1.,0.));
 float c=cos(iB.y), t=sin(iB.y); mat3 X=mat3(1,0,0, 0,c,t, 0,-t,c); c=cos(iB.x); t=sin(iB.x); mat3 Y=mat3(c,0,-t, 0,1,0, t,0,c); p=Y*X*p; vP=p+iA.xyz; vN=Y*X*n; vU=aQ; vK=vec2(k,iB.w); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const PAP_FS = /* glsl */`${COMMON}
in vec3 vP, vN; in vec2 vU; flat in vec2 vK; uniform vec3 uTint; out vec4 o;
void main(){ vec3 N=normalize(gl_FrontFacing?vN:-vN); vec3 a; if(vK.x>1.5){ float w=1.-vU.y*vU.y; if(abs(vU.x)>w*(.75+.25*vU.y)) discard; a=mix(mix(vec3(.42,.20,.05),vec3(.50,.33,.07),fract(vK.y*7.)),vec3(.16,.20,.06),step(.72,vK.y))*(1.-.35*exp(-abs(vU.x)*18.)); }
 else { a=mix(vec3(.62,.58,.49),vec3(.70,.69,.65),vK.y); if(vK.x<.5){ float f=fwidth(vU.y)*9.; float l=smoothstep(.25,.45,abs(fract(vU.y*9.)-.5)); a*=mix(.72,mix(.5,1.,l),clamp(1.2-f,0.,1.)*step(abs(vU.x),.88)); a*=1.-.35*exp(-abs(vU.x)*30.); } else a*=.92+.08*step(.0,vU.y); }
 vec3 c=lit(a,N,vP,1.,.35)+a*uLampCol*lampField(vP)*1.3; o=vec4(c*uTint,packD(length(vP-uCam))); }`;

// ---------------------------------------------------------------- pombos
const AVE_VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; in vec3 aP, aN; in vec2 aT; in vec4 iA, iB, iC; out vec3 vP, vN, vL; flat out vec2 vK; out float vS;
void main(){ vec3 p=aP, n=aN; float k=aT.x, f=iB.w; if(k>1.5&&k<3.5){ float sd=k<2.5?1.:-1., s=aT.y, a=iC.y*sin(iC.x)+.10*(1.-iC.y), b=iC.y*1.25*sin(iC.x-.75)+.04; float i=min(s,.4)*.32, e=max(s-.4,0.)*.32; float sw=.10*(1.-iC.y)*s; vec3 w=vec3(.03+cos(a)*i+cos(b)*e,.03+sin(a)*i+sin(b)*e,p.z-sw*.4); vec3 g=vec3(.044+.012*sin(s*3.1),.045-.03*s,p.z*.62-.13*s+.03); p=mix(w,g,f); p.x*=sd; float q=mix(a,b,step(.4,s)); n=normalize(mix(vec3(-sin(q)*sd,cos(q),0.),vec3(sd,.5,0.),f)); }
 if(k>4.5) p.y=mix(-.03,p.y,f); if(k>.5&&k<1.5) p.z+=iC.w*.03; vL=aP; p*=iA.w;
 float c=cos(iB.z), t=sin(iB.z); mat3 Z=mat3(c,t,0, -t,c,0, 0,0,1); c=cos(iB.y); t=sin(iB.y); mat3 X=mat3(1,0,0, 0,c,-t, 0,t,c); c=cos(iB.x); t=sin(iB.x); mat3 Y=mat3(c,0,-t, 0,1,0, t,0,c); mat3 M=Y*X*Z; vP=M*p+iA.xyz; vN=M*n; vK=vec2(k,iC.z); vS=aT.y; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const AVE_FS = /* glsl */`${COMMON}
in vec3 vP, vN, vL; flat in vec2 vK; in float vS; uniform vec3 uTint; out vec4 o;
void main(){ vec3 V=normalize(vP-uCam); vec3 N=normalize(vN); if(vK.x>1.5&&dot(N,V)>0.) N=-N; float s=vK.y; vec3 b=s<.62?mix(vec3(.21,.225,.25),vec3(.33,.345,.37),s/.62):s<.80?vec3(.60,.59,.56):s<.92?vec3(.085,.09,.10):vec3(.27,.17,.12); vec3 a=b;
 if(vK.x<.5){ float g=smoothstep(.05,.13,vL.z); a=mix(b,mix(vec3(.07,.17,.12),vec3(.19,.09,.19),smoothstep(-.4,.6,N.y)),g*.75); } else if(vK.x<1.5) a=vL.z>.166?vec3(.30,.24,.19):b*.62; else if(vK.x<3.5){ a=mix(b*1.12,b*.42,smoothstep(.72,1.,vS)); float w=smoothstep(.012,.004,abs(vL.z+.028))+smoothstep(.010,.003,abs(vL.z+.002)); a=mix(a,vec3(.05),clamp(w,0.,1.)*step(vS,.6)*step(s,.62)); } else if(vK.x<4.5) a=mix(b,vec3(.07),smoothstep(-.20,-.225,vL.z)); else a=vec3(.42,.13,.10);
 vec3 c=lit(a,N,vP,.9,.3)+a*uLampCol*lampField(vP)*1.3; c+=hazeColor(V)*pow(1.-abs(dot(N,V)),4.)*.10; o=vec4(c*uTint,packD(length(vP-uCam))); }`;
function aveGeo() {
  const P = [], N = [], K = [], I = []; let n = 0; const v = (x, y, z, a, b, c, k, s = 0) => { P.push(x, y, z); N.push(a, b, c); K.push(k, s); return n++; };
  const rolo = (R, k, S = 8) => { const b = n; for (const [z, y, r, rz] of R) for (let i = 0; i < S; i++) { const a = i / S * 6.2832, c = Math.cos(a), d = Math.sin(a), l = Math.hypot(1, rz); v(c * r, y + d * r, z, c / l, d / l, rz / l, k); } for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < S; i++) { const p = b + j * S + i, q = b + j * S + (i + 1) % S; I.push(p, q, q + S, p, q + S, p + S); } };
  rolo([[-.17, .012, .006, -.6], [-.10, .004, .038, -.5], [-.02, 0, .060, -.1], [.05, .004, .062, .2], [.10, .022, .048, .5], [.125, .048, .032, .4]], 0); rolo([[.105, .055, .026, -.5], [.125, .072, .034, 0], [.150, .072, .028, .6], [.168, .068, .008, 1.4], [.192, .062, .002, 1]], 1, 6);
  for (const k of [2, 3]) { const S = [[0, .055, -.05], [.2, .078, -.058], [.4, .085, -.06], [.7, .045, -.066], [1, -.035, -.075]], b = n; for (const [s, a, c] of S) { v(0, 0, a, 0, 1, 0, k, s); v(0, 0, c, 0, 1, 0, k, s); } for (let i = 0; i < 4; i++) { const p = b + i * 2; I.push(p, p + 1, p + 3, p, p + 3, p + 2); } }
  { const b = n; v(-.018, .012, -.13, 0, 1, 0, 4); v(.018, .012, -.13, 0, 1, 0, 4); v(.05, .008, -.245, 0, 1, 0, 4); v(-.05, .008, -.245, 0, 1, 0, 4); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } for (const x of [-.022, .022]) { const b = n; for (const [a, y] of [[-.004, -.04], [.004, -.04], [.004, -.102], [-.004, -.102]]) v(x + a, y, .005, 0, 0, 1, 5); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { aP: new T.Float32BufferAttribute(P, 3), aN: new T.Float32BufferAttribute(N, 3), aT: new T.Float32BufferAttribute(K, 2), index: I };
}

// ---------------------------------------------------------------- cordões de luzes e bandeiras
const CORDA = /* glsl */`uniform vec4 uCorda[${NC}];
vec3 corda(vec3 A,vec3 B,float sag,float u,vec4 e){ vec3 p=mix(A,B,u); float s=4.*u*(1.-u); vec2 h=normalize(vec2(A.z-B.z,B.x-A.x)); p.y-=sag*s; p.xz+=h*s*(e.x+sin(uTime*1.1+A.x)*.05*sag); p.y+=s*e.y+sin(12.566*u)*sin(uTime*10.+A.x)*e.z; return p; }`;
const FIO_VS = /* glsl */`${COMMON}
${CORDA}
uniform mat4 viewMatrix, projectionMatrix; uniform float uPx; in vec2 aQ; in vec4 iA, iB; out vec3 vP; out float vF;
void main(){ vec4 e=uCorda[int(iB.w+.5)]; vec3 p=corda(iA.xyz,iB.xyz,iA.w,aQ.y,e), q=corda(iA.xyz,iB.xyz,iA.w,aQ.y+.01,e); vec3 v=p-uCam; float d=length(v); vec3 s=normalize(cross(q-p,v)); float w=max(.014,d*uPx*.55); vP=p+s*aQ.x*w; vF=.014/w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); if(d>270.) gl_Position=vec4(2.,2.,2.,1.); }`;
const FIO_FS = /* glsl */`${COMMON}
in vec3 vP; in float vF; uniform vec3 uTint; out vec4 o; void main(){ if(vF<.16) discard; vec3 c=lit(vec3(.06),vec3(0,1,0),vP,1.,.2); o=vec4(c*uTint,packD(length(vP-uCam))); }`;
const LUZ_VS = /* glsl */`${COMMON}
${CORDA}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uRight, uUp; uniform float uPx; in vec2 aQ; in vec4 iA, iB; in float iU; out vec2 vQ; out vec3 vC, vW; out float vDist;
void main(){ vec4 e=uCorda[int(iB.w+.5)]; vec3 w=corda(iA.xyz,iB.xyz,iA.w,iU,e); w.y-=.10; float d=length(w-uCam), s=.36, m=d*uPx*2., k=1.; if(s<m){ k=pow(s/m,1.25); s=m; } float h=fract(iU*37.7+iA.x*.31); vC=mix(uLampCol,vec3(1.,.62,.26)*1.4,.55)*(.75+.5*h)*k*(1.2+e.w*2.2*(.5+.5*sin(uTime*31.+h*50.)))*smoothstep(265.,190.,d); vQ=aQ; vDist=d; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w+(uRight*aQ.x+uUp*aQ.y)*s,1.); }`;
const LUZ_FS = /* glsl */`${COMMON}
in vec2 vQ; in vec3 vC, vW; in float vDist; uniform sampler2D tScene, tCloud; uniform vec2 uRes; out vec4 o;
void main(){ float r=dot(vQ,vQ); if(r>1.) discard; vec2 uv=gl_FragCoord.xy/uRes; if(unpackD(texture(tScene,uv).a)<vDist-.35) discard; float g=exp(-r*46.)*5.+exp(-r*4.)*.20*(1.-r); vec3 rd=(vW-uCam)/vDist; o=vec4(vC*g*hazeT(uCam,rd,vDist)*texture(tCloud,uv).a,0.); }`;
const BAN_VS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; in vec3 aQ; in vec4 iA, iB; out vec3 vP, vN; out vec2 vU; flat out vec2 vK;
void main(){ vec3 p, n; vec2 w=iB.zw; float f=length(w); vec2 d=w/max(f,.01), h=vec2(-d.y,d.x); if(aQ.z>.5){ p=vec3(aQ.x*.035,aQ.y*5.4,abs(aQ.x)>.9?0.:.05); p.xz=d*p.x+h*p.z; n=vec3(h.x,.2,h.y); } else { float u=aQ.x, st=clamp(f/9.,.12,1.), fr=4.+f*1.1; float a=.30*pow(u,.8)*(1.15-.5*st), ph=u*5.4-uTime*fr+iB.y+aQ.y*.8, z=sin(ph)*a+sin(ph*1.7+1.)*a*.35, dz=cos(ph)*a*5.4/2.5; float dr=(1.-st)*u*u*1.5; p.xz=d*u*2.5*(1.-.35*(1.-st))+h*z; p.y=5.25-(1.-aQ.y)*1.5-dr; n=normalize(vec3(h.x-d.x*dz,.05,h.y-d.y*dz)); }
 vP=p*iA.w+iA.xyz; vN=n; vU=aQ.xy; vK=vec2(aQ.z,iB.x); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const BAN_FS = /* glsl */`${COMMON}
in vec3 vP, vN; in vec2 vU; flat in vec2 vK; uniform vec3 uTint; out vec4 o;
void main(){ vec3 N=normalize(vN), V=normalize(vP-uCam); if(dot(N,V)>0.) N=-N; vec3 a; float t=0.; if(vK.x>.5) a=vec3(.30); else { float k=vK.y*4.; a=k<1.?vec3(.50,.27,.045):k<2.?vec3(.36,.055,.04):k<3.?vec3(.52,.49,.42):vec3(.05,.11,.22); a=mix(a,k<3.&&k>2.?vec3(.20,.21,.22):vec3(.52,.49,.42),smoothstep(.012,.0,abs(vU.x-.16)-.028)); a*=.86+.14*smoothstep(.0,.03,vU.x); t=max(dot(-N,uSunDir),0.)*.45; }
 vec3 c=lit(a,N,vP,1.,.25)+a*uSunCol*t*mix(.18,1.,smoothstep(10.,190.,vP.y)); o=vec4(c*uTint,packD(length(vP-uCam))); }`;

export class Vida {
  constructor(shared, P, { snd, fx, pl, org }) {
    Object.assign(this, { snd, fx, pl, org }); this.t = 0; this.n = V(); this.R = rng(77);
    const mat = (vs, fs, u, o) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...u }, blending: T.NoBlending, side: T.DoubleSide, ...o }), dyn = (n, s) => new T.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage);
    const mesh = (base, ins, n, m, par) => { const g = new T.InstancedBufferGeometry(); for (const k in base) k === 'index' ? g.setIndex(base.index) : g.setAttribute(k, base[k]); for (const k in ins) g.setAttribute(k, ins[k]); g.instanceCount = n; const o = new T.Mesh(g, m); o.frustumCulled = false; par.add(o); return o; };
    const grid = (w, h, f = (x, y) => [x, y]) => { const p = [], i = []; for (let a = 0; a <= h; a++) for (let b = 0; b <= w; b++) p.push(...f(b / w, a / h)); for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) { const k = a * (w + 1) + b; i.push(k, k + 1, k + w + 2, k, k + w + 2, k + w + 1); } return [p, i]; };
    // papéis
    this.NP = 280; this.pA = dyn(this.NP, 4); this.pB = dyn(this.NP, 4); { const [p, i] = grid(4, 1, (x, y) => [x * 2 - 1, y * 2 - 1]); this.mP = mesh({ aQ: new T.Float32BufferAttribute(p, 2), index: i }, { iA: this.pA, iB: this.pB }, this.NP, mat(PAP_VS, PAP_FS), P.scene); }
    this.pap = Array.from({ length: this.NP }, (_, i) => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, f: 0, on: 0, a: 0, yaw: this.R() * 6.28, tb: 0, k: i % 9 < 2 ? 0 : i % 9 < 5 ? 1 : 2, s: .85 + this.R() * .4, e: this.R(), vivo: false }));
    // pombos
    this.NB = 6; this.BB = 13; const nb = this.NB * this.BB; this.aA = dyn(nb, 4); this.aB = dyn(nb, 4); this.aC = dyn(nb, 4); this.mA = mesh(aveGeo(), { iA: this.aA, iB: this.aB, iC: this.aC }, nb, mat(AVE_VS, AVE_FS), P.scene);
    this.bandos = Array.from({ length: this.NB }, (_, j) => ({ s: null, k: '', b: Array.from({ length: this.BB }, (_, i) => ({ p: V(0, -99, 0), v: V(), h: V(), m: 0, w: 0, ph: this.R() * 6.28, amp: 0, fold: 1, yaw: 0, pit: 0, bank: 0, tom: this.R(), e: this.R(), i: i + j * this.BB, d: 0 })) })); this.sit = new Map();
    // cordões e bandeiras
    this.corda = Array.from({ length: NC }, () => new T.Vector4()); const uC = { uCorda: { value: this.corda } }, NL = this.NL = 18; { const [p, i] = grid(1, 20, (x, y) => [x * 2 - 1, y]); this.fA = dyn(NC, 4); this.fB = dyn(NC, 4); this.mF = mesh({ aQ: new T.Float32BufferAttribute(p, 2), index: i }, { iA: this.fA, iB: this.fB }, 0, mat(FIO_VS, FIO_FS, uC), P.scene); }
    this.lA = dyn(NC * NL, 4); this.lB = dyn(NC * NL, 4); this.lU = dyn(NC * NL, 1); this.mL = mesh({ aQ: new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2), index: [0, 1, 2, 0, 2, 3] }, { iA: this.lA, iB: this.lB, iU: this.lU }, 0, mat(LUZ_VS, LUZ_FS, uC, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true }), P.glow);
    this.NF = 40; { const [p, i] = grid(14, 4, (x, y) => [x, y, 0]), b = p.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1], [0, 0], [0, 1]]) p.push(x, y, 1); i.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 4, b + 5, b, b + 5, b + 3, b + 4, b + 1, b + 2, b + 4, b + 2, b + 5); this.bA = dyn(this.NF, 4); this.bB = dyn(this.NF, 4); this.mB = mesh({ aQ: new T.Float32BufferAttribute(p, 3), index: i }, { iA: this.bA, iB: this.bB }, 0, mat(BAN_VS, BAN_FS), P.scene); }
    this.enf = new Map(); this.cord = []; this.band = []; this.cel = ''; this.oi = 0; this.oT = 0; this.trem = 0; this.vT = 0;
  }
  // ---- sítios, sempre os mesmos em cada quarteirão
  enfeites(ix, iz) {
    const k = ix + ',' + iz; let e = this.enf.get(k); if (e) return e; const R = rng((hash2(ix, iz, 71) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(); e = { c: [], f: [] };
    const liga = (x, z, dx, dz, y, w) => { const o = r(-3.5, 3.5), y2 = y + r(-1.5, 1.5), a = ray(x - dz * o, y, z - dx * o, dx, 0, dz, 24, .02), b = ray(x + dz * o, y2, z + dx * o, -dx, 0, -dz, 24, .02); if (a > w || b > w || a < 4 || b < 4) return; e.c.push({ A: V(x - dz * o + dx * a, y, z - dx * o + dz * a), B: V(x + dz * o - dx * b, y2, z + dx * o - dz * b), sag: (a + b) * r(.05, .085), id: k + e.c.length, x: 0, vx: 0, y: 0, vy: 0, r: 0, l: 0 }); };
    const ini = ix === 0 && iz === 0, n = R() < .55 ? 1 + (R() * 3 | 0) : 0, x0 = ix * PX + r(24, 80); for (let i = 0; i < n; i++) liga(x0 + i * r(8, 14), iz * PZ, 0, 1, r(8.5, 17), 13); if (ini) for (const [z, y] of [[24, 15], [37, 17.5], [52, 14.5]]) liga(0, z, 1, 0, y, 19); else if (R() < .32) { const m = 1 + (R() * 2 | 0), z0 = iz * PZ + r(18, 60); for (let i = 0; i < m; i++) liga(ix * PX, z0 + i * r(9, 14), 1, 0, r(11, 19), 19); }
    const L = block(ix, iz).solids; for (let i = 0; i < 5 && e.f.length < 2; i++) { const s = L[R() * L.length | 0]; if (!s || s.y1 < 18 || s.y1 > 170 || s.hw < 6 || s.hd < 6 || s.t !== 1 || s.r) continue; const x = s.x + (R() < .5 ? -1 : 1) * (s.hw - 1.2), z = s.z + (R() < .5 ? -1 : 1) * (s.hd - 1.2), y = floorAt(x, z, s.y1 + 1.5, .1); if (Math.abs(y - s.y1) > .8 || sdf(x, y + 2.5, z, null, 6) < 1.4) continue; e.f.push({ x, y, z, s: r(.85, 1.15), c: R(), ph: R() * 6.28, wx: 3, wz: 2 }); }
    this.enf.set(k, e); if (this.enf.size > 400) this.enf.delete(this.enf.keys().next().value); return e;
  }
  poiso(ix, iz) {
    const k = ix + ',' + iz; if (this.sit.has(k)) return this.sit.get(k); const R = rng((hash2(ix, iz, 91) * 4294967296) >>> 0), r = (a, b) => a + (b - a) * R(); let o = null;
    if (ix === 0 && iz === -1) o = { x: 7.5, z: -15.6, y: 0, tx: 1, tz: 0, nx: 0, nz: 1, h: 142.6 }; else if (R() < .62) { if (R() < .25) { const s = R() < .5 ? 1 : -1; o = { x: ix * PX + (s > 0 ? 12.6 : PX - 12.6), z: iz * PZ + r(22, 74), y: 0, tx: 0, tz: 1, nx: -s, nz: 0, h: 1.2 }; } else { const L = block(ix, iz).solids; for (let i = 0; i < 14 && !o; i++) { const s = L[R() * L.length | 0]; if (!s || s.y1 < 14 || s.y1 > 190 || s.hw < 6 || s.hd < 6 || s.t !== 1 || s.r) continue; const q = R() * 4 | 0, nx = [1, -1, 0, 0][q], nz = [0, 0, 1, -1][q], x = s.x + nx * (s.hw - 1.1) + nz * r(-.5, .5) * s.hw, z = s.z + nz * (s.hd - 1.1) + nx * r(-.5, .5) * s.hd; if (floorAt(x, z, s.y1 + 2, .1) - s.y1 > .9 || sdf(x, s.y1 + 1.6, z, null, 5) < .9) continue; o = { x, z, y: 0, tx: Math.abs(nz), tz: Math.abs(nx), nx, nz, h: s.y1 + 1.3 }; } } }
    if (o) { o.y = floorAt(o.x, o.z, o.h, .05); o.k = k; o.sp = []; for (let i = 0; i < 60 && o.sp.length < this.BB; i++) { const a = r(-4.6, 4.6), b = i % 3 ? r(-2.6, .4) : .82, x = o.x + o.tx * a + o.nx * b, z = o.z + o.tz * a + o.nz * b, y = floorAt(x, z, o.h, 0); if (Math.abs(y - o.y) > 1.1 || sdf(x, y + .25, z, null, 3) < .12 || o.sp.some((s) => Math.hypot(s.x - x, s.z - z) < .42)) continue; o.sp.push(V(x, y, z)); } if (o.sp.length < 6) o = null; }
    this.sit.set(k, o); if (this.sit.size > 500) this.sit.delete(this.sit.keys().next().value); return o;
  }
  // ---- acontecimentos vindos do corpo
  onda(x, z, k) { const w = vidaU.uOnda.value[this.oi = (this.oi + 1) % NO]; w.set(x, z, this.t, k); (w.m ||= V()).set(x, 0, z); }
  ev(e, k = .5) {
    const p = this.pl.pos, f = this.pl.feet ?? p.y - 1; if (e === 'step') { if (this.pl.mode === 'wall') this.trem = Math.max(this.trem, .16); else this.onda(p.x, p.z, .35 + .25 * k); } if (e === 'land') { this.onda(p.x, p.z, .6 + k); this.sopro(p.x, f, p.z, .25 + k * .75); } if (e === 'takeoff') { this.onda(p.x, p.z, .4 + k); this.sopro(p.x, p.y - 1, p.z, .3 + k * .7); } if (e === 'apanha') { this.onda(p.x, p.z, 1.4); this.sopro(p.x, p.y - 1.6, p.z, .5 + k); this.trem = Math.max(this.trem, k); } if (e === 'boost') this.trem = Math.max(this.trem, .7 * k); if (e === 'parede') this.trem = Math.max(this.trem, .3 + .3 * k);
  }
  sopro(x, y, z, k) { const R = 3 + 9 * k; for (const p of this.pap) { if (!p.vivo) continue; const dx = p.x - x, dy = p.y - y, dz = p.z - z, d = Math.hypot(dx, dy, dz); if (d > R) continue; const w = (1 - d / R) * (3 + 9 * k), l = Math.max(Math.hypot(dx, dz), .3); p.vx += dx / l * w * (.7 + p.e * .6); p.vz += dz / l * w * (.7 + p.e * .6); p.vy += w * (.5 + p.e * .8); p.on = 1; p.tb = (p.e - .5) * 14; } for (const b of this.bandos) if (b.s && Math.hypot(b.s.x - x, b.s.y - y, b.s.z - z) < 7 + 16 * k) this.espanta(b, x, y, z); }
  espanta(b, x, y, z) { if (b.voa) return; b.voa = 1; b.T = 0; b.dur = 13 + this.R() * 9; b.dir = this.R() < .5 ? 1 : -1; b.ang = Math.atan2(b.s.nx, b.s.nz); b.c = (b.c || V()).set(b.s.x + b.s.nx * 5, b.s.y + 5, b.s.z + b.s.nz * 5); let n = 0; for (const a of b.b) if (a.m === 0 && a.vivo) { const d = Math.hypot(a.p.x - x, a.p.z - z); a.m = 1; a.w = clamp(d * .035) + this.R() * .28; a.fx = (a.p.x - x) / Math.max(d, .5); a.fz = (a.p.z - z) / Math.max(d, .5); n++; } if (n) this.snd.play('asas', clamp(1.3 - Math.hypot(b.s.x - this.pl.pos.x, b.s.z - this.pl.pos.z) / 45)); }

  update(dt, time) {
    this.t = time; dt = Math.min(dt, .05); const pl = this.pl, p = pl.pos, v = pl.vel, sp = v.length(), org = this.org; this.gr = floorAt(p.x, p.z, p.y, .2); const alt = p.y - this.gr;
    this.papeis(dt, p, v, sp, org); this.aves(dt, p, v, sp, org); this.cordoes(dt, p, v, sp, org);
    // poças: quem voa rente deixa um rasto de ondas e um véu de água
    if (pl.mode === 'air' && alt < 6.5 && sp > 3 && (this.oT -= dt) < 0) { const k = (1 - alt / 6.5) * clamp(sp / 30, .15, 1); this.oT = clamp(2.2 / sp, .07, .32); this.onda(p.x, p.z, .25 + k); if (sp > 20 && alt < 4) this.fx.burst(V(p.x - org.x - v.x * .03, this.gr, p.z - org.z - v.z * .03), 2, 1.5 + sp * .04, .7, time, .9); }
    for (const w of vidaU.uOnda.value) if (w.m) { w.x = w.m.x - org.x; w.y = w.m.z - org.z; }
    // vidros: tremem quando se passa depressa junto às fachadas
    const al = pl.mode === 'air' ? smooth(26, 66, sp) * smooth(13, 3, pl.near) : 0; this.trem = Math.max(this.trem * Math.exp(-2.6 * dt), al); vidaU.uTrem.value.set(p.x - org.x, p.y, p.z - org.z, this.trem); if (al > .12 && (this.vT -= dt) < 0) { this.vT = .045 + Math.random() * .07; this.snd.noise(4200 + Math.random() * 2600, 3400, .06, .05 * al, 'bandpass', 7); }
  }

  papeis(dt, p, v, sp, org) {
    const A = this.pA.array, B = this.pB.array, R = this.R, W = 3 + Math.min(sp, 70) * .10, bx = .7 + Math.sin(this.t * .23) * .5, bz = .5 + Math.cos(this.t * .19) * .5; let novo = 14, act = 0;
    for (let i = 0; i < this.NP; i++) {
      const q = this.pap[i]; let dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; if (!q.vivo || dx * dx + dz * dz > 3300 || dy < -48 || dy > 60) {
        q.vivo = false; if (novo > 0) { novo--; const a = sp > 8 ? Math.atan2(v.x, v.z) + (R() - .5) * 3.4 : R() * 6.2832, d = q.y < -90 ? 3 + 50 * Math.sqrt(R()) : 30 + R() * 24, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y = floorAt(x, z, p.y + 3, .05); if (p.y - y < 46 && sdf(x, y + .3, z, null, 2) > .22) { q.vivo = true; q.x = x; q.z = z; q.f = y; q.on = R() < .10 ? 1 : 0; q.y = y + (q.on ? 1 + R() * 9 : .02); q.vx = q.vz = q.vy = 0; q.a = 0; q.n = 0; } else q.y = -99; }
        if (!q.vivo) { A[i * 4 + 1] = -99; A[i * 4 + 3] = 0; continue; } dx = q.x - p.x; dy = q.y - p.y; dz = q.z - p.z; }
      const d2 = dx * dx + dy * dy + dz * dz; let k = 0; if (sp > 2.2 && d2 < W * W) { const d = Math.sqrt(d2); k = (1 - d / W) * Math.min(1, dt * (7 + sp * .25)) * (.6 + q.e * .8); const l = Math.max(d, .4), s = Math.min(sp, 60); q.vx += (v.x * .42 + dx / l * s * .22 - dz / l * s * .20 - q.vx) * k; q.vz += (v.z * .42 + dz / l * s * .22 + dx / l * s * .20 - q.vz) * k; q.vy += (s * (.16 + q.e * .22) - q.vy) * k; if (k * s > .25) { if (!q.on) q.tb = (R() - .5) * 16; q.on = 1; } }
      if (q.on) { act++; const g = q.k === 2 ? 1.25 : 1, dr = 1 - Math.exp(-1.5 * dt), fl = this.t * (2.2 + q.e * 2) + q.e * 40; q.vx += (bx + Math.sin(fl) * 1.1 - q.vx) * dr; q.vz += (bz + Math.cos(fl * .83) * 1.1 - q.vz) * dr; q.vy += (-g - Math.abs(Math.sin(fl)) * .5 - q.vy) * dr; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.tb * dt; q.tb += (Math.sin(fl) * 4 - q.tb) * dt * .8; q.yaw += Math.sin(fl * .6) * dt * 2.4;
        if (((this.fr = (this.fr | 0) + 1) & 3) === 0) { q.f = floorAt(q.x, q.z, q.y + .35, .02); if (sdf(q.x, q.y + .1, q.z, this.n, 2) < .15 && Math.abs(this.n.y) < .5) { const o = q.vx * this.n.x + q.vz * this.n.z; q.x += this.n.x * .2; q.z += this.n.z * .2; if (o < 0) { q.vx -= this.n.x * o * 1.3; q.vz -= this.n.z * o * 1.3; } } }
        if (q.y < q.f + .03 && q.vy < 0) { q.y = q.f + .02; const h = Math.hypot(q.vx, q.vz); q.vx *= Math.exp(-5 * dt); q.vz *= Math.exp(-5 * dt); q.vy = h > 2.5 ? .5 : 0; if (h < 1.5) { q.on = 0; q.a = Math.round(q.a / Math.PI) * Math.PI + (q.e - .5) * .12; } } }
      const o = i * 4; A[o] = q.x - org.x; A[o + 1] = q.y; A[o + 2] = q.z - org.z; A[o + 3] = q.s; B[o] = q.yaw; B[o + 1] = q.a; B[o + 2] = q.k; B[o + 3] = q.e;
    }
    this.act = act; this.pA.needsUpdate = this.pB.needsUpdate = true; if (act > 24 && sp > 10 && (this.fT = (this.fT || 0) - dt) < 0) { this.fT = .16; this.snd.noise(2600, 1500, .16, .035 * clamp(act / 90), 'bandpass', 1.6); }
  }

  aves(dt, p, v, sp, org) {
    const A = this.aA.array, B = this.aB.array, C = this.aC.array, R = this.R, n = this.n; if ((this.sT = (this.sT || 0) - dt) < 0) { // que bandos estão por perto
      this.sT = .5; const cx = Math.floor(p.x / PX), cz = Math.floor(p.z / PZ), L = []; for (let a = -1; a < 2; a++) for (let b = -2; b < 3; b++) { const s = this.poiso(cx + a, cz + b); if (s) L.push([Math.hypot(s.x - p.x, (s.y - p.y) * .6, s.z - p.z), s]); } L.sort((a, b) => a[0] - b[0]);
      for (const b of this.bandos) if (b.s) { const d = Math.hypot((b.voa ? b.c.x : b.s.x) - p.x, (b.voa ? b.c.z : b.s.z) - p.z); if (d > 215) { b.s = null; b.voa = 0; for (const a of b.b) a.vivo = false; } }
      for (const [d, s] of L) { if (d > 185 || (d < 34 && this.t > 3)) continue; if (this.bandos.some((b) => b.s === s)) continue; const b = this.bandos.find((b) => !b.s); if (!b) break; b.s = s; b.voa = 0; b.b.forEach((a, i) => { a.vivo = i < s.sp.length; if (!a.vivo) return; a.p.copy(s.sp[i]); a.h.copy(a.p); a.v.set(0, 0, 0); a.m = 0; a.fold = 1; a.yaw = R() * 6.28; a.ny = a.yaw; a.pit = a.bank = a.amp = 0; a.w = R() * 3; a.bic = 0; }); } }
    const E = 1.35, pe = .102 * E; for (const b of this.bandos) {
      if (b.s && !b.voa) { const r = pl_(this.pl, sp); for (const a of b.b) if (a.vivo && a.m === 0) { const d = Math.hypot(a.p.x - p.x, (a.p.y - p.y + .6) * .9, a.p.z - p.z); if (d < r) { this.espanta(b, p.x, p.y, p.z); break; } } }
      if (b.voa) { b.T += dt; const s = b.s, dp = Math.hypot(b.c.x - p.x, b.c.y - p.y, b.c.z - p.z), junto = this.pl.mode === 'air' && dp < 26 && sp > 5 && sp < 26 && b.T > 2.5; b.j = (b.j || 0) + ((junto ? 1 : 0) - (b.j || 0)) * damp(junto ? .9 : .5, dt); // se voares com calma ao lado, o bando acompanha
        b.ang += b.dir * dt * .34; const r = 24 + 7 * Math.sin(b.T * .3), h = 9 + 9 * smooth(0, 6, b.T) + 3 * Math.sin(b.T * .5), tx = s.x + s.nx * 16 + Math.sin(b.ang) * r, tz = s.z + s.nz * 16 + Math.cos(b.ang) * r, k = b.j, l = Math.max(sp, 1); n.set(lerp(tx, p.x + v.x / l * 7, k), lerp(s.y + h, p.y + 2.6, k), lerp(tz, p.z + v.z / l * 7, k)); b.c.lerp(n, damp(lerp(1.1, 2.6, k), dt)); if (junto) b.dur = Math.max(b.dur, b.T + 5);
        if (b.T > b.dur && b.voa === 1 && Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) > 20) b.voa = 2; }
      let pou = 0, viv = 0; for (const a of b.b) { const o = a.i * 4; if (!a.vivo) { A[o + 1] = -99; A[o + 3] = 0; continue; } viv++;
        if (a.m === 0) { // pousado: olha, debica, dá uns passinhos
          a.fold += (1 - a.fold) * damp(9, dt); a.amp *= Math.exp(-9 * dt); a.bank *= Math.exp(-8 * dt); if ((a.w -= dt) < 0) { const q = R(); a.w = .5 + R() * 2.6; a.bic = 0; if (q < .34) { a.bic = 1; a.bp = 0; } else if (q < .62) a.ny = a.yaw + (R() - .5) * 2.4; else if (q < .82) { const x = a.h.x + (R() - .5) * .7, z = a.h.z + (R() - .5) * .7, y = floorAt(x, z, a.h.y + .4, 0); if (Math.abs(y - a.h.y) < .06 && sdf(x, y + .3, z, null, 2) > .14) { a.tx = x; a.tz = z; a.and = 1; } } }
          let nod = 0; if (a.and) { const dx = a.tx - a.p.x, dz = a.tz - a.p.z, d = Math.hypot(dx, dz); if (d < .04) a.and = 0; else { const s = Math.min(d, .34 * dt); a.p.x += dx / d * s; a.p.z += dz / d * s; a.ny = Math.atan2(dx, dz); nod = Math.sin(this.t * 17 + a.e * 9); } } a.yaw += wrapPi(a.ny - a.yaw) * damp(7, dt); let pt = -.12; if (a.bic) { a.bp += dt * 6; pt = .30 + .42 * Math.sin(a.bp) ** 2; } a.pit += (pt - a.pit) * damp(16, dt); a.nod = nod; if (b.voa) pou++;
        } else { const s = a.v.length(); if (a.w > 0) { a.w -= dt; if (a.w <= 0) { a.v.set((a.fx + (R() - .5) * .7) * 3.6, 4.2 + R() * 2.4, (a.fz + (R() - .5) * .7) * 3.6); a.ph = R() * 6; } }
          else { const des = b.voa === 2; let ax, ay, az; if (des) { const h = Math.hypot(a.h.x - a.p.x, a.h.z - a.p.z); ax = a.h.x - a.p.x; ay = a.h.y + pe + Math.min(h * .35, 7) - a.p.y; az = a.h.z - a.p.z; const l = Math.hypot(ax, ay, az), sv = Math.min(10, .9 + l * 1.15); if (l < .22) { a.m = 0; a.p.copy(a.h); a.v.set(0, 0, 0); a.w = .4 + R(); a.bic = 0; a.and = 0; a.ny = a.yaw; continue; } const k = 1 / l * sv; ax = (ax * k - a.v.x) * 3.2; ay = (ay * k - a.v.y) * 3.2; az = (az * k - a.v.z) * 3.2; }
            else { const e = a.e * 6.28, g = this.t * .5 + e, rr = 2.6 + 3.4 * ((a.tom * 7) % 1), x = b.c.x + Math.sin(g) * rr, y = b.c.y + Math.sin(g * 1.3 + e) * 1.7, z = b.c.z + Math.cos(g * .9) * rr; ax = x - a.p.x; ay = y - a.p.y; az = z - a.p.z; const l = Math.hypot(ax, ay, az), sv = clamp(4 + l * .9, 7.5, lerp(13, 27, b.j)); ax = (ax / l * sv - a.v.x) * 1.9; ay = (ay / l * sv - a.v.y) * 2.2; az = (az / l * sv - a.v.z) * 1.9; const dx = a.p.x - p.x, dy = a.p.y - p.y, dz = a.p.z - p.z, d = Math.hypot(dx, dy, dz); if (d < 2.6) { const f = (2.6 - d) * 16 / d; ax += dx * f; ay += dy * f; az += dz * f; } }
            if (((a.i + (this.bf | 0)) & 3) === 0) { const d = sdf(a.p.x, a.p.y, a.p.z, n, 6), m = des ? .5 : 3.6; a.ex = a.ey = a.ez = 0; if (d < m) { const f = (m - d) * (des ? 6 : 13); a.ex = n.x * f; a.ey = n.y * f; a.ez = n.z * f; if (d < .15) a.p.addScaledVector(n, .15 - d); } } ax += a.ex || 0; ay += a.ey || 0; az += a.ez || 0; const l = Math.hypot(ax, ay, az), M = 26; if (l > M) { ax *= M / l; ay *= M / l; az *= M / l; } a.v.x += ax * dt; a.v.y += ay * dt; a.v.z += az * dt; a.p.addScaledVector(a.v, dt); const yn = Math.atan2(a.v.x, a.v.z), dy = wrapPi(yn - a.yaw); a.yaw += dy * damp(9, dt); a.bank += (clamp(-dy * 4, -.9, .9) - a.bank) * damp(6, dt); a.pit += ((des && s < 4 ? -.55 : -clamp(a.v.y / Math.max(s, 3), -.8, .8) * .7) - a.pit) * damp(6, dt); const esf = clamp(.32 + (ay * .05 + a.v.y * .12) + (s < 6 ? .5 : 0) + (b.T < 2 ? .5 : 0)), plana = !des && s > 7 && Math.sin(this.t * .9 + a.e * 20) > .55 && a.v.y < 1 ? 0 : 1; a.amp += ((.45 + .6 * esf) * plana - a.amp) * damp(7, dt); a.ph += dt * (30 + 22 * esf); a.fold += (0 - a.fold) * damp(18, dt); a.nod = 0; } }
        const cha = a.m === 0; A[o] = a.p.x - org.x; A[o + 1] = a.p.y + (cha ? pe : a.w > 0 ? pe : 0); A[o + 2] = a.p.z - org.z; A[o + 3] = E; B[o] = a.yaw; B[o + 1] = -a.pit; B[o + 2] = a.bank; B[o + 3] = a.fold; C[o] = a.ph; C[o + 1] = a.amp; C[o + 2] = a.tom; C[o + 3] = a.nod || 0; }
      if (b.voa === 2 && viv && pou === viv) b.voa = 0; }
    this.bf = (this.bf | 0) + 1; this.aA.needsUpdate = this.aB.needsUpdate = this.aC.needsUpdate = true;
  }

  cordoes(dt, p, v, sp, org) {
    const cx = Math.floor(p.x / PX), cz = Math.floor(p.z / PZ), k = cx + ',' + cz + ',' + org.x + ',' + org.z; if (k !== this.cel || this.falta) { // refaz a lista ao mudar de quarteirão
      let b = 5; this.falta = false; const C = [], F = []; for (let r = 0; r < 4; r++) for (let a = -2; a < 3; a++) for (let c = -3; c < 4; c++) { if (Math.max(Math.abs(a), Math.abs(c)) !== r) continue; const q = (cx + a) + ',' + (cz + c); if (!this.enf.has(q) && b-- <= 0 && this.cel) { this.falta = true; continue; } const e = this.enfeites(cx + a, cz + c); C.push(...e.c); F.push(...e.f); }
      this.cel = k; this.cord = C.slice(0, NC); this.band = F.slice(0, this.NF); const NL = this.NL; this.cord.forEach((c, i) => { const s = (B, o, x) => { B.array.set(x, o); }; const a = [c.A.x - org.x, c.A.y, c.A.z - org.z, c.sag], d = [c.B.x - org.x, c.B.y, c.B.z - org.z, i]; s(this.fA, i * 4, a); s(this.fB, i * 4, d); for (let j = 0; j < NL; j++) { const o = i * NL + j; s(this.lA, o * 4, a); s(this.lB, o * 4, d); this.lU.array[o] = (j + .6) / (NL + .2); } }); for (const x of [this.fA, this.fB, this.lA, this.lB, this.lU]) x.needsUpdate = true; this.mF.geometry.instanceCount = this.cord.length; this.mL.geometry.instanceCount = this.cord.length * NL; this.mB.geometry.instanceCount = this.band.length; }
    const W = 3.2 + Math.min(sp, 70) * .10, q = this.n; this.cord.forEach((c, i) => { const ab = q.subVectors(c.B, c.A), L2 = ab.lengthSq(), u = clamp(((p.x - c.A.x) * ab.x + (p.y - c.A.y) * ab.y + (p.z - c.A.z) * ab.z) / L2), s = 4 * u * (1 - u), l = Math.hypot(ab.x, ab.z), hx = -ab.z / l, hz = ab.x / l, dx = p.x - c.A.x - ab.x * u - hx * s * c.x, dy = p.y - c.A.y - ab.y * u + c.sag * s - s * c.y, dz = p.z - c.A.z - ab.z * u - hz * s * c.x, d = Math.hypot(dx, dy, dz);
      if (d < W && sp > 1) { const f = (1 - d / W) * (.35 + s) * dt; c.vx += (v.x * hx + v.z * hz) * f * 5.5; c.vy += (v.y * 2.4 - dy / Math.max(d, .5) * sp * 1.2) * f; c.r = Math.min(.30, c.r + sp * f * .10); c.l = Math.min(1, c.l + sp * f * .35); if (d < 1.1 && !c.toc) { c.toc = 1; this.snd.play('cordao', clamp(.4 + sp / 40)); } } else if (d > W) c.toc = 0;
      if (c.x || c.vx || c.r > .001) { const m = dt / 2; for (let j = 0; j < 2; j++) { c.vx += (-7.5 * c.x - .75 * c.vx) * m; c.x += c.vx * m; c.vy += (-46 * c.y - 1.9 * c.vy) * m; c.y += c.vy * m; } c.x = clamp(c.x, -2.6, 2.6); c.y = clamp(c.y, -1.1, 1.1); c.r *= Math.exp(-1.1 * dt); c.l *= Math.exp(-.8 * dt); if (Math.abs(c.x) + Math.abs(c.vx) + Math.abs(c.vy) + c.r + c.l < .004) c.x = c.vx = c.y = c.vy = c.r = c.l = 0; } this.corda[i].set(c.x, c.y, c.r, c.l); });
    const A = this.bA.array, B = this.bB.array, wx = 4.2 + Math.sin(this.t * .31) * 1.8, wz = 2.6 + Math.cos(this.t * .23) * 2.2; this.band.forEach((f, i) => { const dx = p.x - f.x, dy = p.y - f.y - 4, dz = p.z - f.z, d = Math.hypot(dx, dy, dz), R = 5 + Math.min(sp, 70) * .16; if (d < R && sp > 3) { const k = (1 - d / R) * damp(12, dt); f.wx += (v.x * .75 - f.wx) * k; f.wz += (v.z * .75 - f.wz) * k; if (d < R * .6 && sp > 14 && !f.toc) { f.toc = 1; this.snd.play('pano', clamp(sp / 50)); } } else if (d > R) f.toc = 0; const k = damp(.9, dt); f.wx += (wx - f.wx) * k; f.wz += (wz - f.wz) * k; const o = i * 4; A[o] = f.x - org.x; A[o + 1] = f.y; A[o + 2] = f.z - org.z; A[o + 3] = f.s; B[o] = f.c; B[o + 1] = f.ph; B[o + 2] = f.wx; B[o + 3] = f.wz; }); this.bA.needsUpdate = this.bB.needsUpdate = true;
  }
}
// a que distância os pombos se assustam: a passo quase não ligam
const pl_ = (pl, sp) => pl.mode === 'air' ? 5 + Math.min(sp, 60) * .30 : pl.mode === 'sit' ? 0 : sp < .2 ? .7 : sp < 2 ? 2.1 : 4.6;
