// Segredos do sonho: seis coisas impossíveis escondidas na cidade. Cada região tem o seu conjunto; cada ambiente mostra os seus.
import * as T from 'three';
import { COMMON } from './glsl.js'; import { MOODS, U } from './moods.js'; import { sdf, floorAt, extra, piso } from './city.js';
import { clamp, lerp, damp, smooth, wrapPi, hash2, rng } from './util.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), TAU = Math.PI * 2;
export const SEGREDOS = [
  { id: 'porta', nome: 'A porta sem casa', mood: -1, achado: 'Do outro lado há outro sonho.', pista: 'Está num terraço, em qualquer ambiente.', cor: [1, .55, .35] },
  { id: 'baleia', nome: 'A baleia das janelas', mood: 0, achado: 'Alguém mora lá dentro.', pista: 'No Dourado, nada por cima dos prédios.', cor: [1, .8, .5] },
  { id: 'cardume', nome: 'O cardume de luz', mood: 1, achado: 'Gostou de ti. Vai contigo.', pista: 'Na Noite azul, anda pelas avenidas.', cor: [1, .5, .22] },
  { id: 'lua', nome: 'A lua amarrada', mood: 1, achado: 'Bastava alguém lhe tocar.', pista: 'Na Noite azul, presa a um terraço.', cor: [.85, .92, 1] },
  { id: 'jardim', nome: 'O jardim à deriva', mood: 2, achado: 'As folhas caem para cima.', pista: 'Na Névoa verde, pousa na relva.', cor: [1, .74, .68] },
  { id: 'escada', nome: 'A escada para nada', mood: 2, achado: 'A vista era o destino.', pista: 'Na Névoa verde, sobe a pé até ao fim.', cor: [.95, 1, .7] },
];
// ------------------------------------------------------------------ geometria
class Geo {
  constructor() { this.P = []; this.C = []; this.I = []; this.n = 0; }
  p(x, y, z, c) { this.P.push(x, y, z); this.C.push(c[0], c[1], c[2], c[3] || 0); return this.n++; }
  box(x, y, z, w, h, d, c, yaw = 0, rx = 0) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, yaw, 0, 'YXZ')).setPosition(x, y, z), v = V(); for (const [a, b, e] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) { const i = []; for (const [q, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = [0, 0, 0]; k[a] = q; k[b] = r; k[e] = s; v.set(k[0] * w / 2, k[1] * h / 2, k[2] * d / 2).applyMatrix4(m); i.push(this.p(v.x, v.y, v.z, c)); } s > 0 ? this.I.push(i[0], i[1], i[2], i[0], i[2], i[3]) : this.I.push(i[0], i[2], i[1], i[0], i[3], i[2]); } return this; }
  /** anéis: [centro, u, v, cor]; f(ângulo) dá [cos, sin] deformados */
  loft(R, seg = 10, f = null, fecha = true) { const o = this.n; for (const [c, u, v, k] of R) for (let i = 0; i < seg; i++) { const a = i / seg * TAU, [q, s] = f ? f(a) : [Math.cos(a), Math.sin(a)]; this.p(c.x + u.x * q + v.x * s, c.y + u.y * q + v.y * s, c.z + u.z * q + v.z * s, k); } for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg, a = o + r * seg + i, b = o + r * seg + j, c = a + seg, d = b + seg; this.I.push(a, b, c, b, d, c); } if (fecha) for (const r of [0, R.length - 1]) { const [c, , , k] = R[r], m = this.p(c.x, c.y, c.z, k); for (let i = 0; i < seg; i++) { const a = o + r * seg + i, b = o + r * seg + (i + 1) % seg; r ? this.I.push(a, b, m) : this.I.push(b, a, m); } } return this; }
  /** tubo ao longo de pontos, raio r0 a r1 */
  tubo(pts, r0, r1, c, seg = 7) { let q = null; const R = pts.map((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(); if (!q) q = V(Math.abs(t.y) > .9 ? 1 : 0, Math.abs(t.y) > .9 ? 0 : 1, 0).cross(t); q.addScaledVector(t, -q.dot(t)).normalize(); const u = q.clone(), v = t.clone().cross(u), r = lerp(r0, r1, i / (pts.length - 1)); return [p, u.multiplyScalar(r), v.multiplyScalar(r), c]; }); return this.loft(R, seg); }
  fim() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(this.C, 4)); g.setIndex(this.I); g.computeVertexNormals(); return g; }
}
const curva = (pts, n) => new T.CatmullRomCurve3(pts).getPoints(n);
const inst = (geo, at, n) => { const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); for (const k in at) g.setAttribute(k, at[k]); g.instanceCount = n; return g; };
const QUAD = () => { const g = new T.BufferGeometry(); g.setAttribute('aQ', new T.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
// ------------------------------------------------------------------ sombreadores
const NADO = 'float nado(float z,float t){ float a=smoothstep(6.,-24.,z); return a*a*2.5*sin(t*.85+z*.115)+.25*sin(t*.85+.9); }\n';
const nado = (z, t) => { const a = smooth(-6, 24, -z); return a * a * 2.5 * Math.sin(t * .85 + z * .115) + .25 * Math.sin(t * .85 + .9); };
const VS = /* glsl */`${COMMON}${NADO}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
#if K==5
in vec2 aQ; in vec4 iP, iN, iC;
#else
in vec3 position, normal; in vec4 aC;
#endif
#if K==2
in vec4 iP, iD;
#endif
out vec3 vL, vP, vN; out vec4 vC; out vec2 vQ;
void main(){
#if K==5
  vec3 n=normalize(iN.xyz), r=normalize(h33(ivec3(iP.xyz*91.))-.5), a=iN.w>.5?vec3(0,1,0):normalize(cross(r,n)+n*.35), b=normalize(cross(a,r)); vQ=aQ; vC=iC;
  vec3 p=iP.xyz+(b*aQ.x*(iN.w>.5?.13*(1.1-.5*aQ.y):.62)+a*(iN.w>.5?aQ.y+1.:aQ.y))*iP.w; p+=vec3(sin(uTime*1.1+iP.x*.7),.4*sin(uTime*1.7+iP.z),cos(uTime*.9+iP.y))*.05*(iN.w>.5?aQ.y+1.:1.5); vN=mat3(modelMatrix)*n; vL=p;
#else
  vec3 p=position, n=normal; vL=p; vC=aC; vQ=vec2(0);
#endif
#if K==1
  p.y+=nado(p.z,uTime)+pow(aC.w,1.3)*2.7*sin(uTime*.85-.9); vN=mat3(modelMatrix)*n;
#elif K==2
  p.x+=sin(uTime*(9.+iP.w*3.)+iP.w*40.+p.z*5.)*.11*smoothstep(.45,-.6,p.z); vec3 d=normalize(iD.xyz), s=normalize(cross(vec3(0,1,0),d)), u=cross(d,s); vC=vec4(aC.xyz,iP.w); p=iP.xyz+(s*p.x+u*p.y+d*p.z)*iD.w; vN=s*n.x+u*n.y+d*n.z;
#elif K!=5
  vN=mat3(modelMatrix)*n;
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FS = /* glsl */`${COMMON}
in vec3 vL, vP, vN; in vec4 vC; in vec2 vQ; out vec4 o; uniform float uVis, uK; uniform vec3 uRim, uWinA, uWinB, uRight, uCloudLit; uniform sampler3D uNoise; uniform vec3 uPZ, uPH, uPL, uPW;
float cx(float a,float b,float x){ float w=max(fwidth(x),1e-4); return clamp((x-a)/w+.5,0.,1.)*clamp((b-x)/w+.5,0.,1.); }
void main(){
  if(uVis<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=uVis) discard;
#if K==2
  if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=smoothstep(1.2,3.2,length(uCam-vP))) discard;
#endif
  vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; vec3 alb=vC.rgb, em=vec3(0); float ao=1., wrap=.15, rim=.25;
#if K==0
  { float n=texture(uNoise,vL*.13).r, m=texture(uNoise,vL*.9).g; alb*=.62+.55*n+.35*m; em=vC.rgb*max(vC.a,0.);
    if(vC.a<-.5){ float l=smoothstep(uK+.25,uK-.05,vL.y); em=vec3(1.,.80,.48)*l*mix(.10,1.1,step(.5,abs(N.y))*0.+pow(1.-abs(N.y),2.)); alb*=1.+l*.6; } }
#elif K==1
  { float n=texture(uNoise,vL*.045).r, m=texture(uNoise,vL*.21+.3).r, y=vL.y, z=vL.z; float b=smoothstep(-.2,-2.,y+(n-.5)*3.); if(vC.x>.5) b=smoothstep(.1,-.4,normalize(vN).y)*.8;
    alb=mix(vec3(.050,.072,.086)*(.6+.9*m),vec3(.47,.43,.35)*(.8+.4*m),b);
    float pt=smoothstep(.62,.74,texture(uNoise,vL*.95).g); alb=mix(alb,vec3(.30,.33,.33),pt*.22*(1.-b));
    if(vC.x<.5){ float sg=smoothstep(1.,7.,z)*smoothstep(-1.6,-2.8,y), q=vL.x*4.6; N=normalize(N+uRight*0.+vec3(cos(q))*vec3(.35,0.,.35)*sg); alb*=1.-.5*sg*smoothstep(.1,-.95,sin(q));
      float br=smoothstep(.10,.03,abs(y+1.75-.020*(z-14.)*(z-14.)))*step(13.6,z); alb*=1.-.75*br;
      if(z>-12.5&&z<12.5&&y>-1.30&&y<2.30&&abs(vL.x)>1.){ vec2 g=vec2(z/1.25,(y+1.30)/1.2); vec2 f=fract(g); ivec3 id=ivec3(ivec2(floor(g)),vL.x>0.?1:2); float h=h31(id), mol=cx(.17,.83,f.x)*cx(.12,.88,f.y), jan=cx(.25,.75,f.x)*cx(.20,.80,f.y), tr=1.-cx(.47,.53,f.x)*.8; alb=mix(alb,vec3(.17,.16,.14),mol); float ac=step(.34,h); alb=mix(alb,vec3(.02,.03,.04),jan);
        em=mix(vec3(1.,.55,.20),vec3(1.,.80,.50),h31(id+7))*jan*tr*ac*(1.5+.5*(1.-f.y))*(.92+.08*sin(uTime*(1.+h*3.)+h*40.)); }
      float e=length(vec2(z-15.6,(y+.75)*1.15)); if(abs(vL.x)>1.){ alb*=1.-.55*smoothstep(1.,.5,e)*smoothstep(.30,.5,e); if(e<.42){ alb=vec3(.008); em+=vec3(.9)*smoothstep(.12,.05,length(vec2(z-15.74,y+.60))); em+=uCloudLit*.015*smoothstep(.1,.40,e); } } }
    wrap=.35; rim=.55; ao=mix(.7,1.,smoothstep(-4.,1.,y)); }
#elif K==2
  { float rb=.5+.5*cos(vL.z*62.), nv=max(dot(N,V),0.); vec3 c=vC.w>.90?vec3(.55,.80,1.):mix(vec3(1.,.20,.05),vec3(1.,.46,.13),fract(vC.w*7.)); float luz=exp(-dot(vL-vec3(0,0,.08),vL-vec3(0,0,.08))*9.); em=c*(.30+1.9*luz*nv*nv+.35*nv)*mix(.58,1.,rb)+vec3(.9,.62,.30)*luz*nv*nv*nv*.45; if(vC.x>.5) em=c*(.16+.75*smoothstep(-1.,-.4,vL.z))*(.75+.25*cos(vL.y*150.)); if(length(vec2(vL.z-.36,vL.y-.022))<.017) em=vec3(.03,.01,.0); alb=c*.2; }
#elif K==3
  { vec3 d=normalize(vL); float n=texture(uNoise,d*.55+.2).r*.6+texture(uNoise,d*1.7).g*.4, cr=0.; vec3 pn=vec3(0); for(int i=0;i<16;i++){ vec3 c=normalize(h33(ivec3(i,5,9))-.5); float r=.10+.24*pow(h31(ivec3(i,2,4)),2.); vec3 q=d-c; float l=length(q)/r; if(l<1.35){ cr-=smoothstep(1.,.45,l)*.20; cr+=smoothstep(.34,.0,abs(l-1.02))*.10; pn+=q/r*smoothstep(.55,.95,l)*smoothstep(1.35,1.,l)*(l<1.?-1.:1.); } }
    N=normalize(N+pn*.32); vec3 L=normalize(uRight*.92+vec3(0,.35,0)-V*.55); float k=smoothstep(-.12,.34,dot(N,L)+.10+uK*2.); vec3 c=mix(vec3(.40,.45,.56),vec3(1.,.95,.84),smoothstep(.34,.66,n))*(.86+cr*1.3); em=c*(k*(.80-.10*uK)*mix(1.,.72+.28*max(dot(N,V),0.),uK)+.03); alb=vec3(.02); rim=.12; }
#elif K==4
  { vec3 r=-V; r+=vec3(sin(vL.y*2.1+uTime*.9)+sin(vL.x*3.3-uTime*.7),cos(vL.x*2.7+uTime*.8)+sin(vL.y*1.3+uTime*.5),0.)*.006; r=normalize(r); vec3 c=mix(uPH+uPL*.18,uPZ+uPH*.15,smoothstep(0.,.75,r.y)); c=mix(uPL*.55+uPH*.4,c,smoothstep(-.35,.05,r.y));
    for(int i=2;i>=0;i--){ float a=atan(r.x,r.z)*(9.+float(i)*5.)+float(i)*3.7, b=floor(a), h=.02+.34*h31(ivec3(int(b),i,3))*(1.-.18*float(i)), f=fract(a); if(f>.06&&f<.94&&r.y<h){ vec3 p=mix(c,mix(uPH*.35,uPZ*.25,.5),.80-.24*float(i)); vec2 g=vec2(f*8.,r.y*70.); float j=step(.60,h31(ivec3(int(b)*17+int(g.x),int(floor(g.y)),i)))*cx(.2,.8,fract(g.x))*cx(.25,.8,fract(g.y)); c=mix(p+uPW*j*.9,uPL*.5+uPH*.4,smoothstep(-.02,-.30,r.y)); } }
    vec2 b=vec2(1.4-abs(vL.x),min(vL.y-.18,4.98-vL.y)); float e=min(b.x,b.y); em=c*1.15+(uPL*.5+uPW*.5)*exp(-max(e,0.)*7.)*.9; alb=vec3(0); rim=0.; }
#elif K==5
  { if(abs(vQ.x)>(1.-vQ.y*vQ.y)*.95+.02) discard; wrap=.55; ao=mix(.55,1.,vC.a); alb*=.85+.3*h31(ivec3(vC.rgb*900.)); rim=.12; em=vC.rgb*(uAmbUp*.55+uAmbDn*.4)*vC.a*(vC.g>vC.r?.25:1.); }
#endif
  vec3 c=lit(alb,N,vP,ao,wrap)+em+uRim*rim*pow(1.-max(dot(N,V),0.),3.)*(K==4||K==2?0.:1.); o=vec4(c,packD(length(uCam-vP)));
}`;
// luz que se vê ao longe e grãos que sobem (cena aditiva)
const LVS = /* glsl */`${COMMON}
uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uRight, uUp, uO; uniform vec4 uR; in vec2 aQ; in vec4 iS; out vec2 vQ; out float vA, vDist, vT;
void main(){ vQ=aQ; vec3 w; float s; float D=length(uO-uCam);
  if(iS.w<0.){ w=uO+vec3(0,uR.y*.55,0); vDist=length(w-uCam); s=max(uR.x*.9,vDist*.030); vA=smoothstep(40.,150.,vDist)*smoothstep(1500.,700.,vDist)*(.8+.2*sin(uTime*1.7)); vT=1.; w+=(uCam-w)/max(vDist,1.)*min(uR.x*1.2,vDist*.5); vDist=max(vDist-uR.x*1.4,1.); }
  else { float h=fract(iS.y+uTime*(.018+.030*iS.z)); float a=iS.x*6.283+h*2.6+uTime*.07; float r=uR.x*(.35+.75*sqrt(iS.z)); w=uO+vec3(cos(a)*r,h*uR.y,sin(a)*r); vDist=length(w-uCam); s=max(uR.z*(.5+iS.w),vDist*.0011); vA=smoothstep(0.,.12,h)*smoothstep(1.,.6,h)*smoothstep(420.,200.,vDist)*(.55+.45*sin(uTime*(1.+iS.w*2.)+iS.x*50.)); vT=0.; }
  gl_Position=projectionMatrix*viewMatrix*vec4(w+(uRight*aQ.x+uUp*aQ.y)*s,1.); }`;
const LFS = /* glsl */`${COMMON}
in vec2 vQ; in float vA, vDist, vT; uniform sampler2D tScene; uniform vec2 uRes; uniform vec3 uCor; uniform float uVis, uF; out vec4 o;
void main(){ float sd=unpackD(texture(tScene,gl_FragCoord.xy/uRes).a), r=length(vQ); if(r>1.) discard; float a=vT>.5?(exp(-r*r*26.)*.9+exp(-r*4.2)*.16+exp(-abs(vQ.x)*46.)*exp(-abs(vQ.y)*3.4)*.35)*(1.-r)*uF:exp(-r*r*5.)*(1.-r)*1.3; a*=vA*uVis*clamp((sd-vDist)*(vT>.5?.12:1.5)+.5*vT,0.,1.)*exp(-vDist*.0010); o=vec4(uCor*a,0.); }`;

// ------------------------------------------------------------------ colocação
function terraco(tx, tz, { r, min = 60, max = 230, livre = 6, folga = r, evita = 0, teste = null }) { // procura um terraço desimpedido, do centro para fora
  for (const f of [1, .8]) for (let k = 0; k < 620; k++) {
    const a = k * 2.39996, d = 7 * Math.sqrt(k), x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d; if (evita && Math.hypot(x, z + 16) < evita) continue; const y = floorAt(x, z, 700, 0); if (y < min || y > max) continue;
    let ok = true; for (let i = 0; i < 8 && ok; i++) { const b = i * TAU / 8; ok = Math.abs(floorAt(x + Math.cos(b) * r * f, z + Math.sin(b) * r * f, y + 12, 0) - y) < .06; } if (!ok) continue;
    if (sdf(x, y + r * f + .1, z) < r * f - .05) continue; let l = true; for (let h = r + 1; h <= livre && l; h += 4) l = sdf(x, y + h, z) >= Math.min(folga, h) - .05; if (l && (!teste || teste(x, y, z))) return { x, y, z, mau: false };
  } return { x: tx, y: floorAt(tx, tz, 700, 0), z: tz, mau: true };
}
let tent = 0; // se um sítio não servir, tenta outro na imagem seguinte
const REG = 1536, desvio = (rx, rz, i, e = 260) => (rx || rz ? [rx * REG + (hash2(rx, rz, i * 2 + 31 + tent * 100) - .5) * 2 * e, rz * REG + (hash2(rx, rz, i * 2 + 32 + tent * 100) - .5) * 2 * e] : null);

export class Segredos {
  constructor(shared, P, ctx) {
    Object.assign(this, { P, ctx }); this.ach = ctx.store.get('segredos', []); if (!Array.isArray(this.ach)) this.ach = []; this.reg = null; this.fila = []; this.pulso = -1; this.t = 0; this.base = { ...shared }; U.uPulse.value.set(0, 0, 0, -1);
    this.L = SEGREDOS.map((d, i) => { const g = new T.Group(); g.visible = false; g.matrixAutoUpdate = true; P.scene.add(g); const s = { d, i, g, x: 0, y: 0, z: 0, yaw: 0, px: 0, py: 0, pz: 0, pyaw: 0, pronto: false, vis: 0, u: { uVis: { value: 0 }, uK: { value: 0 } }, sol: [], pausa: 0, som: 2 + i, D: 1e9, luz: V(), lr: [4, 10, .12] }; return s; });
    this.fazPorta(this.L[0]); this.fazBaleia(this.L[1]); this.fazCardume(this.L[2]); this.fazLua(this.L[3]); this.fazJardim(this.L[4]); this.fazEscada(this.L[5]); for (const s of this.L) this.fazLuz(s); ctx.ui.segredos(SEGREDOS, this.ach);
  }
  mat(K, s, u = {}) { return new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: { K }, vertexShader: VS, fragmentShader: FS, uniforms: { ...this.base, uPZ: { value: V() }, uPH: { value: V() }, uPL: { value: V() }, uPW: { value: V() }, ...s.u, ...u }, side: T.DoubleSide, blending: T.NoBlending }); }
  add(s, geo, K, u, pai) { const m = new T.Mesh(geo, this.mat(K, s, u)); m.frustumCulled = false; (pai || s.g).add(m); return m; }
  solido(s, x, y, z, w, h, d, yaw = 0, r = 0) { const o = { lx: x, lz: z, a: y, h, yw: yaw, x: 0, z: 0, y0: 0, y1: 0, hw: w / 2, hd: d / 2, r, t: 1, p: 0, c: 1, s: 0, R: Math.hypot(w, d) / 2, dono: s }; s.sol.push(o); return o; }
  assenta(s, f = null) { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); for (const o of s.sol) { o.x = s.x + o.lx * c + o.lz * n; o.z = s.z - o.lx * n + o.lz * c; const y = s.y + o.a + (f ? f(o) : 0); o.y0 = y; o.y1 = y + o.h; o.c = Math.cos(s.yaw + o.yw); o.s = Math.sin(s.yaw + o.yw); } }
  fazLuz(s) { const N = 46, a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); a[3] = -1; const g = inst(QUAD(), { iS: new T.InstancedBufferAttribute(a, 4) }, N); s.lu = { uO: { value: V() }, uR: { value: new T.Vector4(...s.lr, 0) }, uCor: { value: V(...s.d.cor) }, uF: { value: 1 }, uVis: s.u.uVis }; const m = s.lm = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: LVS, fragmentShader: LFS, uniforms: { ...this.base, ...s.lu }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true })); m.frustumCulled = false; m.visible = false; this.P.glow.add(m); }
  // --- a porta: moldura e folha encarnadas, sozinhas num terraço; dentro vê-se o ambiente seguinte
  fazPorta(s) {
    const G = new Geo(), v = [.40, .062, .045], pe = [.30, .28, .25], la = [.62, .42, .16]; G.box(0, .09, 0, 4.6, .18, 2.6, pe); for (const k of [-1, 1]) { G.box(k * 1.58, 2.62, 0, .34, 5, .5, v); G.box(k * 1.58, .42, 0, .48, .5, .64, v); G.box(k * 1.58, 4.85, 0, .46, .2, .62, v); } G.box(0, 5.2, 0, 3.9, .42, .56, v).box(0, 5.48, 0, 4.2, .14, .74, v);
    const f = V(1.4, 0, .1), a = -1.95; const L = (x, y, z, w, h, d, c) => { const q = V(x, 0, z).applyAxisAngle(V(0, 1, 0), a); G.box(f.x + q.x, y, f.z + q.z, w, h, d, c, a); }; L(-1.38, 2.6, 0, 2.76, 4.8, .11, v); for (const [y, h] of [[1.35, 1.7], [3.7, 2.1]]) for (const x of [-.75, -2.0]) for (const k of [-1, 1]) { L(x, y, k * .07, .92, h, .05, v.map((c) => c * 1.25)); L(x, y, k * .10, .66, h - .28, .04, v.map((c) => c * .8)); } for (const k of [-1, 1]) L(-2.58, 2.35, k * .15, .13, .13, .16, la);
    this.add(s, G.fim(), 0); const p = new Geo(); p.box(0, 2.58, 0, 2.8, 4.8, .02, [0, 0, 0]); s.pu = { uPZ: { value: V() }, uPH: { value: V() }, uPL: { value: V() }, uPW: { value: V() } }; this.add(s, p.fim(), 4, s.pu);
    this.solido(s, 0, 0, 0, 4.6, .18, 2.6); for (const k of [-1, 1]) this.solido(s, k * 1.6, 0, 0, .4, 5.4, .55); this.solido(s, 0, 5, 0, 3.9, .55, .6); { const q = V(-1.38, 0, 0).applyAxisAngle(V(0, 1, 0), a); this.solido(s, f.x + q.x, .2, f.z + q.z, 2.76, 4.8, .14, a); } s.lr = [2.6, 7, .07];
    s.poe = (rx, rz) => { const [x, z] = desvio(rx, rz, 0) || [34, 74]; const vira = (x, y, z) => { const a0 = Math.atan2(rx * REG - x, rz * REG - 16 - z); for (const k of [0, .3, -.3, .6, -.6, .9, -.9]) { let l = 1; for (let d = -12; d <= 12 && l; d += 1.5) l = sdf(x + Math.sin(a0 + k) * d, y + 3, z + Math.cos(a0 + k) * d) > 1.7; if (l) { s.yaw = a0 + k; return true; } } return false; }; s.yaw = 0; Object.assign(s, terraco(x, z, { r: 3.2, min: 100, max: 200, livre: 8, evita: 34, teste: vira })); s.lado = 0; };
    s.anda = (dt, pl) => { const n = MOODS[(this.ctx.S.mood + 1) % 3]; s.pu.uPZ.value.set(...n.uZenith); s.pu.uPH.value.set(...n.uHorizon); s.pu.uPL.value.set(...n.uCloudLit); s.pu.uPW.value.set(...n.uWinB); s.lu.uCor.value.set(...n.uCloudLit).multiplyScalar(.9); const c = Math.cos(s.yaw), q = Math.sin(s.yaw), dx = pl.pos.x - s.x, dz = pl.pos.z - s.z, lx = dx * c - dz * q, lz = dx * q + dz * c, ly = pl.pos.y - s.y, l = Math.sign(lz) || 1; const cruza = s.lado && l !== s.lado && Math.abs(lx) < 1.45 && ly > 0 && ly < 5.2 && Math.abs(lz) < 4; s.lado = Math.hypot(dx, dz) < 30 ? l : 0; if (cruza && s.pausa <= 0) { s.pausa = 2.5; this.ctx.S.moodV = 1.7; this.ctx.mood(this.ctx.S.mood + 1); this.ctx.cam.kick = 1; this.acha(s, 1); } };
  }
  // --- a baleia: segue a linha dos telhados; tem janelas acesas no flanco e dá para pousar nas costas
  fazBaleia(s) {
    const t = [0, .08, .2, .35, .5, .65, .78, .88, .95, .985, 1], A = { rx: [.3, .5, 1.35, 2.9, 4.3, 5.1, 5.0, 4.3, 3.0, 1.7, 0], top: [.5, .7, 1.5, 2.8, 3.9, 4.5, 4.4, 3.7, 2.5, 1.4, 0], bot: [.4, .6, 1.3, 2.7, 4.0, 5.0, 5.2, 4.6, 3.2, 1.8, 0], cy: [.6, .5, .4, .2, 0, 0, 0, -.1, -.3, -.4, -.45] };
    const at = (k, u) => { const a = A[k]; let i = 0; while (i < t.length - 2 && u > t[i + 1]) i++; const h = t[i + 1] - t[i], x = clamp((u - t[i]) / h), m = (j) => (j <= 0 ? (a[1] - a[0]) / (t[1] - t[0]) : j >= t.length - 1 ? (a[j] - a[j - 1]) / (t[j] - t[j - 1]) * 2 : (a[j + 1] - a[j - 1]) / (t[j + 1] - t[j - 1])), x2 = x * x, x3 = x2 * x; return Math.max(0, (2 * x3 - 3 * x2 + 1) * a[i] + (x3 - 2 * x2 + x) * h * m(i) + (3 * x2 - 2 * x3) * a[i + 1] + (x3 - x2) * h * m(i + 1)) * (k === 'cy' ? 0 : 1) + (k === 'cy' ? lerp(a[i], a[i + 1], x) : 0); };
    const G = new Geo(), N = 84, SG = 44, o = G.n; for (let r = 0; r <= N; r++) { const u = 1 - Math.pow(1 - r / N, 1.7), z = -23 + 46 * u, rx = at('rx', u), tp = at('top', u), bt = at('bot', u), cy = at('cy', u); for (let i = 0; i < SG; i++) { const a = i / SG * TAU, c = Math.cos(a), n = Math.sin(a); G.p(rx * c, cy + (n > 0 ? tp : bt) * n, z, [0, 0, 0, 0]); } } for (let r = 0; r < N; r++) for (let i = 0; i < SG; i++) { const j = (i + 1) % SG, a = o + r * SG + i, b = o + r * SG + j, c = a + SG, d = b + SG; G.I.push(a, b, c, b, d, c); }
    for (const k of [-1, 1]) { const B = [], F = []; for (let j = 0; j <= 18; j++) { const e = j / 18; B.push([V(k * (3.4 + 11 * e), -2.4 - 1.9 * e, 8.6 - 6.4 * Math.pow(e, 1.35)), V(-.25 * k, 0, 1).multiplyScalar(1.95 * Math.sqrt(1.02 - e * e) * (1 - .25 * e) + .05), V(0, .40 * (1 - .8 * e), 0), [1, e, 0, e]]); F.push([V(k * 6.4 * e, .6 + .4 * e, -21.9 - 3.2 * Math.pow(e, 1.7)), V(-.3 * k, 0, 1).multiplyScalar(1.75 * Math.pow(1.01 - e, .62) + .06), V(0, .24 * (1 - .8 * e), 0), [2, e, 0, 0]]); } G.loft(B, 14); G.loft(F, 12); }
    { const D = []; for (let j = 0; j <= 10; j++) { const e = j / 10; D.push([V(0, 1.9 + 2.1 * e, -8.4 - 1.9 * e), V(0, 0, 1.7 * Math.pow(1.01 - e, .7) + .04), V(.26 * (1 - .75 * e), 0, 0), [2, e, 0, 0]]); } G.loft(D, 12); }
    this.add(s, G.fim(), 1); for (let z = -16; z <= 18; z += 2.6) { const u = (z + 23) / 46, rx = at('rx', u), tp = at('top', u), bt = at('bot', u), cy = at('cy', u); for (const [w, h] of [[.16, .99], [.36, .945], [.72, .69], [.93, .36]]) { const q = this.solido(s, 0, cy - bt * h, z, rx * w * 2, (tp + bt) * h, 2.7); q.zz = z; } }
    s.lr = [11, 16, .12]; const M = 72; s.poe = (rx, rz) => {
      const de = desvio(rx, rz, 1), C = [0, 0], cand = de ? [0, 1, 2, 3, 4].map((k) => [de[0] + (hash2(rx, rz, 50 + k) - .5) * 260, de[1] + (hash2(rx, rz, 60 + k) - .5) * 260, 120 + 50 * hash2(rx, rz, 70 + k)]) : [[30, 190, 120], [0, 210, 130], [60, 230, 140], [-30, 180, 120], [40, 170, 110], [20, 260, 150]]; let best = null; void C;
      for (const [x, z, r] of cand) { const h = []; let m = 0; for (let k = 0; k < M; k++) { const a = k / M * TAU; let y = 60; for (const e of [-11, 0, 11]) y = Math.max(y, floorAt(x + Math.cos(a) * (r + e), z + Math.sin(a) * (r + e), 700, 5)); h.push(y); m += y; } if (!best || m < best.m) best = { x, z, r, h, m }; }
      const { h, r } = best, di = h.map((_, k) => { let y = 0; for (let j = -5; j <= 5; j++) y = Math.max(y, h[(k + j + M) % M]); return y; }); let sm = di; for (let n = 0; n < 5; n++) sm = sm.map((_, k) => { let y = 0; for (let j = -3; j <= 3; j++) y += sm[(k + j + M) % M]; return y / 7; }); const falta = Math.max(...h.map((y, k) => y - sm[k]), 0); s.rota = { x: best.x, z: best.z, r, y: sm.map((y) => y + falta + 15) }; s.f = s.f ?? 3.6; s.anda(0, null, true); };
    s.anda = (dt, pl, ja) => { const R = s.rota, w = 7.5 / R.r; s.f = (s.f + dt * w) % TAU; const al = (f) => { const k = ((f / TAU * M) % M + M) % M, i = k | 0, e = k - i; return lerp(R.y[i % M], R.y[(i + 1) % M], e * e * (3 - 2 * e)); }; s.x = R.x + Math.cos(s.f) * R.r; s.z = R.z + Math.sin(s.f) * R.r; const y = (al(s.f - .1) + al(s.f) * 2 + al(s.f + .1)) / 4; s.incl = Math.atan2(al(s.f + .12) - al(s.f - .12), .24 * R.r) * .8; s.y = y; s.yaw = Math.atan2(-Math.sin(s.f), Math.cos(s.f)); s.g.rotation.set(-s.incl, s.yaw, 0, 'YXZ'); if (ja || !pl) return; const em = pl.mode === 'ground' && this.sobre === s; s.junto = em || (s.D < 21 && pl.mode === 'air') ? (s.junto || 0) + dt * (em ? 3 : 1) : 0; if (s.junto > 2.4 && s.pausa <= 0) this.acha(s); };
    s.alt = (o) => nado(o.zz, U.uTime.value) + o.zz * Math.tan(s.incl || 0);
  }
  // --- o cardume: peixes de papel e luz; dá a volta às avenidas e, se o atravessares, vai atrás de ti
  fazCardume(s) {
    const G = new Geo(), R = []; for (let j = 0; j <= 14; j++) { const e = j / 14, w = Math.pow(Math.sin(Math.PI * Math.pow(e, .72)), .8); R.push([V(0, 0, -.42 + .92 * e), V(.010 + .078 * w, 0, 0), V(0, .012 + .128 * w, 0), [0, 0, 0, 0]]); } G.loft(R, 10); const k = [1, 0, 0, 0]; G.loft([[-.36, .03], [-.50, .055], [-.66, .12], [-.84, .20], [-.98, .235], [-1.0, .20]].map(([z, h]) => [V(0, 0, z), V(.006, 0, 0), V(0, h, 0), k]), 8); G.loft([[.16, .02, .12], [.06, .07, .14], [-.08, .10, .14], [-.24, .05, .09]].map(([z, h, y]) => [V(0, y, z), V(.006, 0, 0), V(0, h, 0), k]), 8); for (const q of [-1, 1]) G.box(q * .14, -.05, .12, .16, .012, .11, k, q * .5);
    const n = s.n = 150; s.iP = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); s.iD = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); const rd = rng(77); s.F = Array.from({ length: n }, (_, i) => ({ p: V(), v: V(), q: i / n * 38 + rd() * 3, a: rd() * TAU, r: .8 + 3.6 * Math.sqrt(rd()), w: (.25 + rd() * .5) * (rd() < .5 ? -1 : 1), e: .6 + rd() * .6, k: rd(), at: rd() * 2.2 })); this.add(s, inst(G.fim(), { iP: s.iP, iD: s.iD }, n), 2);
    s.lr = [7, 8, .07]; s.poe = (rx, rz) => { const [x, z] = desvio(rx, rz, 2) || [0, 96]; let best = null; for (const a of [0, -1, 1]) for (const b of [0, 1, -1]) for (const y of [104, 122]) { const c = { x: Math.round(x / 128 + a) * 128, z: Math.round(z / 96 + b) * 96, y }; let m = 99; for (let q = 0; q < 640; q += 16) { const p = s.rota(q, c); m = Math.min(m, sdf(p.x, p.y, p.z, null, 12)); } if (!best || m > best.m + 1) best = { ...c, m }; } s.c = best; s.segue = 0; s.q = 60; s.tr = []; for (const f of s.F) { f.p.copy(s.rota(s.q - f.q, s.c)); f.p.y += Math.sin(f.a) * f.r; f.v.set(0, 0, 1); } };
    s.rota = (q, c, o = V()) => { const W = 128, H = 192, r = 15, a = W - 2 * r, b = H - 2 * r, k = Math.PI * r / 2, tot = 2 * (a + b) + 4 * k; q = ((q % tot) + tot) % tot; let x, z; const arc = (cx, cz, a0) => { const t = a0 + q / r; x = cx + Math.sin(t) * r; z = cz - Math.cos(t) * r; }; if (q < a) { x = r + q; z = 0; } else if ((q -= a) < k) arc(W - r, r, 0); else if ((q -= k) < b) { x = W; z = r + q; } else if ((q -= b) < k) arc(W - r, H - r, Math.PI / 2); else if ((q -= k) < a) { x = W - r - q; z = H; } else if ((q -= a) < k) arc(r, H - r, Math.PI); else if ((q -= k) < b) { x = 0; z = H - r - q; } else { q -= b; arc(r, r, -Math.PI / 2); } return o.set(c.x + x, c.y + Math.sin((x + z) * .021) * 7, c.z + z); };
    const w = V(), d = V(), h = V(); s.anda = (dt, pl) => {
      const t = U.uTime.value; s.q += dt * 8.5; const T0 = s.tr, u = T0[0]; if (!u || u.distanceToSquared(pl.pos) > .8) { T0.unshift(pl.pos.clone()); if (T0.length > 70) T0.pop(); } if (s.segue > 0) s.segue -= dt; if (s.segue > 0 && pl.pos.distanceTo(s.F[0].p) > 260) s.segue = 0; const seg = s.segue > 0, calmo = 1 - smooth(4, 13, pl.speed); let perto = 0, cx = 0, cy = 0, cz = 0;
      const cv = V(this.P.cam.position.x + this.ctx.org.x, this.P.cam.position.y, this.P.cam.position.z + this.ctx.org.z).sub(pl.pos).multiplyScalar(1.25), cl = Math.max(cv.lengthSq(), .01); const lim = (seg ? Math.max(22, pl.speed * 1.18 + 9) : 15), kk = damp(seg ? 3.2 : 2.2, dt); for (let i = 0; i < s.n; i++) { const f = s.F[i], g = seg && s.segue < 75 - f.at, a = f.a + t * f.w; if (g) { const j = Math.min(T0.length - 1, (f.q * .28) | 0); w.copy(T0[Math.max(0, j)] || pl.pos); const r = 1.1 + f.r * .75, b = f.a + t * (.55 + Math.abs(f.w)) * Math.sign(f.w); h.set(pl.pos.x + Math.cos(b) * (r + 2), pl.pos.y + .3 + Math.sin(f.a * 3 + t * .5) * 2.6, pl.pos.z + Math.sin(b) * (r + 2)); w.x += Math.cos(a) * r; w.y += Math.sin(a) * r * .8; w.z += Math.sin(a * 1.3 + 1) * r; w.addScaledVector(pl.vel, (f.k * .9 - .15) * 8 / Math.max(pl.speed, 8)); w.lerp(h, calmo); } else { s.rota(s.q - f.q, s.c, w); w.x += Math.cos(a) * f.r; w.y += Math.sin(a) * f.r * .8; w.z += Math.cos(a + 1.3) * f.r; }
        d.copy(w).sub(f.p); const l = d.length(); d.multiplyScalar(Math.min(lim, l * 1.9) / (l || 1)); if (g) d.addScaledVector(pl.vel, 1 - calmo); h.copy(f.p).sub(pl.pos); const m = h.length(); if (m < 7) perto++; const af = g ? 1.5 : 3.4; if (m < af) d.addScaledVector(h, (af - m) * 6 / (m || 1)); if (m < 14) { const t = clamp(h.dot(cv) / cl); h.addScaledVector(cv, -t); const e = h.length(); if (e < 2.4) d.addScaledVector(h, (2.4 - e) * 9 / (e || 1)); } f.v.lerp(d, kk); f.p.addScaledVector(f.v, dt); cx += f.p.x; cy += f.p.y; cz += f.p.z; }
      s.x = cx / s.n; s.y = cy / s.n; s.z = cz / s.n; const O = this.ctx.org, P = s.iP.array, D = s.iD.array; for (let i = 0; i < s.n; i++) { const f = s.F[i], k = i * 4; P[k] = f.p.x - O.x; P[k + 1] = f.p.y; P[k + 2] = f.p.z - O.z; P[k + 3] = f.k; D[k] = f.v.x; D[k + 1] = f.v.y * .7; D[k + 2] = f.v.z + 1e-3; D[k + 3] = f.e; } s.iP.needsUpdate = s.iD.needsUpdate = true; if (perto > 5 && !seg && s.pausa <= 0) { s.segue = 75; this.acha(s); } };
  }
  // --- a lua: pequena, amarrada a um terraço; em quarto até alguém lhe tocar
  fazLua(s) {
    const r = s.r = 6.5; this.add(s, (() => { const g = new T.SphereGeometry(r, 56, 36); g.setAttribute('aC', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4)); return g; })(), 3); s.base = new T.Group(); this.P.scene.add(s.base); s.corda = null;
    for (const h of [-.92, -.7, -.4, 0, .4, .7, .88, .985]) { const w = Math.sqrt(1 - Math.min(h * h, .985 * .985)) * r, a = Math.abs(h); this.solido(s, 0, h < 0 ? h * r : -a * r, 0, w * 2, (h < 0 ? -h : a * 2) * r + .01, w * 2, 0, w); } s.lr = [9, 14, .09];
    s.poe = (rx, rz) => { const [x, z] = desvio(rx, rz, 3) || [-70, 90]; const b = terraco(x, z, { r: 2, min: 88, max: 200, livre: 24, folga: 5, evita: 40 }); let L = 26; while (L < 90 && sdf(b.x, b.y + L, b.z, null, 40) < 13) L += 3; Object.assign(s, { mau: b.mau, x: b.x, z: b.z, y: b.y + L, y0: b.y + L, bx: b, yaw: 0 }); for (const c of [...s.base.children]) { c.geometry.dispose(); s.base.remove(c); } const G = new Geo(), pt = []; for (let i = 0; i <= 26; i++) { const e = i / 26; pt.push(V(Math.sin(e * Math.PI) * 1.5 + (1 - e) * .0, e * (L - r + 1.1), Math.sin(e * Math.PI * 2) * .5)); } const co = [.50, .40, .26]; G.tubo(pt, .085, .085, co, 7); for (let i = 0; i < 3; i++) G.box(0, .72 + i * .09, 0, .46, .08, .46, co, i * .5); G.box(0, .5, 0, .30, 1, .30, [.12, .12, .13]).box(0, 1.02, 0, .52, .12, .52, [.12, .12, .13]).box(0, .05, 0, .9, .1, .9, [.12, .12, .13]); this.add(s, G.fim(), 0, {}, s.base); };
    s.anda = (dt, pl) => { s.y = s.y0 + Math.sin(U.uTime.value * .35) * .45; const t = pl.pos.distanceTo(h.set(s.x, s.y, s.z)) < s.r + 1.35; if (t && s.pausa <= 0) { s.cheia = 1; this.acha(s); } if (this.ach[3]) s.cheia = 1; s.u.uK.value += ((s.cheia ? 1 : 0) - s.u.uK.value) * damp(.7, dt); s.base.position.set(s.bx.x - this.ctx.org.x, s.bx.y, s.bx.z - this.ctx.org.z); s.base.visible = s.g.visible; }; const h = V();
  }
  // --- o jardim: um pedaço de relva com uma árvore em flor e um baloiço, a flutuar entre torres
  fazJardim(s) {
    const rd = rng(404), G = new Geo(), te = [.13, .085, .055], ro = [.20, .19, .17], ma = [.115, .075, .055], ra = 8.6; { const R = []; for (let j = 0; j <= 16; j++) { const e = j / 16, r = ra * (j === 0 ? .97 : Math.pow(1 - e, .62) * (1 + .10 * Math.sin(e * 19))) + .05, y = -.25 - 9.5 * Math.pow(e, 1.25); R.push([V(Math.sin(e * 3) * .9 * e, y, Math.cos(e * 4) * .7 * e), V(r, 0, 0), V(0, 0, r), e < .10 ? te : ro]); } G.loft(R, 34, (a) => { const k = 1 + .07 * Math.sin(a * 5 + 1) + .05 * Math.sin(a * 11); return [Math.cos(a) * k, Math.sin(a) * k]; }); }
    { const R = []; for (const [r, y] of [[1.0, -.32], [1.0, -.05], [.93, .0], [.6, .0], [.2, .0], [.01, .0]]) R.push([V(0, y, 0), V(ra * r, 0, 0), V(0, 0, ra * r), [.17, .20, .075]]); G.loft(R, 34, (a) => { const k = 1 + .07 * Math.sin(a * 5 + 1) + .05 * Math.sin(a * 11); return [Math.cos(a) * k, Math.sin(a) * k]; }); }
    for (let i = 0; i < 22; i++) { const a = rd() * TAU, r = ra * (.25 + .6 * rd()), l = 2.5 + rd() * 5, y = -1.5 - 7 * (1 - r / ra); let p = V(Math.cos(a) * r, y, Math.sin(a) * r); const c = [p.clone()]; for (let k = 0; k < 5; k++) { p = p.clone().add(V((rd() - .5) * 1.3, -l / 5, (rd() - .5) * 1.3)); c.push(p); } G.tubo(curva(c, 12), .13, .015, ma, 5); }
    const tr = curva([V(-1.2, -.3, -1), V(-1.1, 1.6, -.9), V(-.5, 3.3, -.6), V(-.7, 5.2, -.9)], 14); G.tubo(tr, .62, .30, ma, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; G.tubo(curva([V(-1.15, .5, -.95), V(-1.15 + Math.cos(a) * .8, .12, -.95 + Math.sin(a) * .8), V(-1.15 + Math.cos(a) * 1.7, -.12, -.95 + Math.sin(a) * 1.7)], 6), .22, .05, ma, 6); }
    const B = []; for (const [x, y, z, r] of [[-3.6, 7.6, -2.4, 2.3], [1.9, 7.9, -2.7, 2.2], [-1.0, 9.2, -.6, 2.7], [-3.0, 7.1, 1.7, 2.0], [1.2, 7.4, 1.4, 1.9], [4.2, 6.5, .2, 1.5]]) { B.push([x, y, z, r]); G.tubo(curva([V(-.6, 4.4, -.75), V(lerp(-.6, x, .45), lerp(4.4, y, .62), lerp(-.75, z, .45)), V(x, y, z)], 9), .24, .05, ma, 7); }
    G.tubo(curva([V(-.6, 4.0, -.7), V(1.6, 4.75, .8), V(4.4, 4.9, 2.7), V(5.6, 5.3, 3.5)], 14), .22, .06, ma, 8); this.add(s, G.fim(), 0);
    s.bal = new T.Group(); s.bal.position.set(3.7, 4.83, 2.2); s.bal.rotation.y = -.6; s.g.add(s.bal); { const b = new Geo(); for (const k of [-.36, .36]) b.box(k, -2.1, 0, .035, 4.2, .035, [.45, .38, .26]); b.box(0, -4.2, 0, .95, .06, .32, [.36, .22, .12]); this.add(s, b.fim(), 0, {}, s.bal); }
    const P = [], N = [], C = []; const fl = [[1.25, .62, .56], [1.35, .86, .74], [1.45, 1.12, .92], [1.10, .42, .42]]; for (const [x, y, z, r] of B) for (let i = 0; i < 520 * r / 2; i++) { const u = rd() * 2 - 1, a = rd() * TAU, q = Math.sqrt(1 - u * u), n = V(Math.cos(a) * q, u, Math.sin(a) * q), k = r * (.55 + .5 * Math.pow(rd(), .5)); P.push(x + n.x * k, y + n.y * k * .72, z + n.z * k, .11 + rd() * .11); N.push(n.x, n.y + .25, n.z, 0); const c = fl[rd() * 4 | 0]; C.push(...c, clamp((k / r - .5) * 2) * (.5 + .5 * smooth(-.8, .5, u))); }
    for (let i = 0; i < 3000; i++) { const a = rd() * TAU, r = ra * .95 * Math.sqrt(rd()); const f = rd() < .03; P.push(Math.cos(a) * r, 0, Math.sin(a) * r, f ? .06 : .06 + rd() * .11); N.push(rd() - .5, 1.4, rd() - .5, 1); const g = .75 + rd() * .6; C.push(...(f ? fl[rd() * 3 | 0] : [.23 * g, .27 * g, .10 * g]), .9); }
    const n = P.length / 4; this.add(s, inst(QUAD(), { iP: new T.InstancedBufferAttribute(new Float32Array(P), 4), iN: new T.InstancedBufferAttribute(new Float32Array(N), 4), iC: new T.InstancedBufferAttribute(new Float32Array(C), 4) }, n), 5);
    this.solido(s, 0, -3, 0, ra * 1.9, 3, ra * 1.9, 0, ra * .95); this.solido(s, 0, -8, 0, ra * 1.0, 6, ra * 1.0, 0, ra * .5); this.solido(s, -1.0, 0, -.85, 1.05, 5, 1.05, 0, .52); s.lr = [7, 17, .10];
    s.poe = (rx, rz) => { const [x, z] = desvio(rx, rz, 4) || [40, 150]; let m = null; for (let k = 0; k < 300; k++) { const a = k * 2.39996, d = 8 * Math.sqrt(k), y = 132 + 34 * hash2(k, rx * 7 + rz, 5), q = { x: x + Math.cos(a) * d, y, z: z + Math.sin(a) * d }; const e = sdf(q.x, q.y, q.z, null, 30); if (!m || e > m.e + 1) m = { ...q, e }; if (e > 17) break; } Object.assign(s, { mau: m.e < 13, x: m.x, y: m.y, z: m.z, y0: m.y, yaw: hash2(rx, rz, 90) * TAU }); };
    s.anda = (dt, pl) => { const t = U.uTime.value; s.y = s.y0 + Math.sin(t * .28) * .7; s.g.rotation.set(0, s.yaw, 0); s.bal.rotation.x = Math.sin(t * 1.35) * .20 + Math.sin(t * .37) * .06; if (pl.mode === 'ground' && this.sobre === s && s.pausa <= 0) this.acha(s); };
  }
  // --- a escada: degraus soltos no ar que se acendem à medida que se sobe a pé
  fazEscada(s) {
    const G = new Geo(), n = 84, h = s.h = .29, R = 3.5, da = .60 / R * .95, pe = [.52, .52, .46, -1]; for (let i = 0; i < n; i++) { const a = i * da, x = Math.sin(a) * R, z = Math.cos(a) * R, y = (i + 1) * h; G.box(x, y - .07, z, .66, .14, 2.0, pe, a); }
    // cada degrau: radial em z local, tangente em x local
    for (let i = 0; i < n; i++) { const a = i * da; this.solido(s, Math.sin(a) * R, (i + 1) * h - .14, Math.cos(a) * R, .66, .14, 2.0, a); } const a = (n + 3.4) * da, X = Math.sin(a) * R, Z = Math.cos(a) * R, Y = s.topo = (n + 1) * h; s.tx = X; s.tz = Z; const c = [.52, .52, .46, 0]; G.loft([[V(X, Y - .24, Z), V(1.9, 0, 0), V(0, 0, 1.9), c], [V(X, Y - .02, Z), V(2.15, 0, 0), V(0, 0, 2.15), c], [V(X, Y, Z), V(2.1, 0, 0), V(0, 0, 2.1), c]], 30); this.solido(s, X, Y - .24, Z, 4.2, .24, 4.2, 0, 2.1);
    const fo = Math.atan2(X, Z), L = (q, y, w) => [X + Math.cos(fo) * q + Math.sin(fo) * w, Y + y, Z - Math.sin(fo) * q + Math.cos(fo) * w], fe = [.05, .055, .05], md = [.26, .15, .08]; for (const [y, w, hh, d] of [[.46, .35, .05, .14], [.46, .52, .05, .14], [.46, .69, .05, .14], [.72, .20, .12, .04], [.90, .17, .12, .04]]) { const p = L(0, y, w - .1); G.box(p[0], p[1], p[2], 1.5, hh, d, md, fo); } for (const k of [-.6, .6]) { let p = L(k, .23, .42); G.box(...p, .06, .46, .42, fe, fo); p = L(k, .70, .10); G.box(...p, .05, .52, .05, fe, fo); } { const p = L(0, 0, .42); this.solido(s, p[0], p[1], p[2], 1.5, .49, .55, fo); }
    { const p = L(1.45, 0, .1); G.tubo([V(p[0], p[1], p[2]), V(p[0], p[1] + 1.6, p[2]), V(p[0], p[1] + 3.1, p[2])], .06, .04, fe, 8); G.box(p[0], p[1] + 3.55, p[2], .52, .06, .52, fe, fo).box(p[0], p[1] + 3.12, p[2], .30, .05, .30, fe, fo).box(p[0], p[1] + .08, p[2], .26, .16, .26, fe, fo); this.solido(s, p[0], p[1], p[2], .16, 3.5, .16, fo); const g = new Geo(); g.box(p[0], p[1] + 3.33, p[2], .30, .38, .30, [1, .80, .46, 1], fo); s.lamp = { value: 0 }; const m = this.add(s, g.fim(), 0); s.lam = m; }
    this.add(s, G.fim(), 0); s.lr = [4.6, 28, .08];
    s.poe = (rx, rz) => { const [x, z] = desvio(rx, rz, 5) || [-60, 60]; Object.assign(s, terraco(x, z, { r: 5.8, min: 98, max: 220, livre: 31, folga: 6.4, evita: 30 })); s.yaw = hash2(rx, rz, 91) * TAU; s.u.uK.value = 0; s.k = 0; };
    s.anda = (dt, pl) => { s.g.rotation.y = s.yaw; const y = pl.feet - s.y; if (pl.mode === 'ground' && this.sobre === s) { if (y <= s.k + 1.3) s.k = Math.max(s.k, y); if (s.k >= s.topo - .05 && s.pausa <= 0) { this.acha(s); s.fim = 1; } } else if (!s.fim && s.D > 70) s.k = 0; if (this.ach[5] && s.fim === undefined) s.fim = 0; s.u.uK.value += ((s.fim ? s.topo + 1 : s.k) - s.u.uK.value) * damp(4, dt); s.lam.visible = !!(s.fim || s.k > s.topo - .3); };
  }
  // ------------------------------------------------------------------ descoberta
  acha(s, leve) { const { snd, ui, store, pl, cam } = this.ctx, novo = !this.ach[s.i]; s.pausa = leve ? 2.5 : 45; this.pulso = 0; this.po = pl.pos.clone(); snd.achou(s.i, novo); if (!novo) return; for (let k = 0; k < SEGREDOS.length; k++) this.ach[k] = this.ach[k] ? 1 : 0; this.ach[s.i] = 1; store.set('segredos', this.ach); cam.shake = Math.max(cam.shake, .12); const n = this.total(); ui.segredo(s.d, n, SEGREDOS.length); ui.segredos(SEGREDOS, this.ach); }
  total() { return this.ach.reduce((a, b) => a + (b ? 1 : 0), 0); }
  vivo(s) { return s.d.mood < 0 || s.d.mood === this.ctx.S.mood || this.total() === SEGREDOS.length; }
  /** antes de mover a pessoa: mexe os segredos, os seus sólidos e quem estiver em cima */
  update(dt) {
    const { pl, org, S, snd, cam } = this.ctx; this.t += dt; const rx = Math.round(pl.pos.x / REG), rz = Math.round(pl.pos.z / REG); if (!this.reg || ((rx !== this.reg[0] || rz !== this.reg[1]) && (Math.abs(pl.pos.x - this.reg[0] * REG) > REG / 2 + 150 || Math.abs(pl.pos.z - this.reg[1] * REG) > REG / 2 + 150))) { this.reg = [rx, rz]; this.fila = this.L.slice(); for (const s of this.L) { s.pronto = false; s.vis = 0; s.cheia = 0; s.tent = 0; } }
    if (this.fila.length) { const s = this.fila.shift(); extra.length = 0; tent = s.tent; s.mau = false; s.poe(...this.reg); if (s.mau && s.tent < 9) { s.tent++; this.fila.push(s); } else s.pronto = true; s.px = s.x; s.py = s.y; s.pz = s.z; s.pyaw = s.yaw; }
    // quem está de pé em cima de um segredo
    this.sobre = null; if (pl.mode === 'ground') { floorAt(pl.pos.x, pl.pos.z, pl.feet + .5, .1); this.sobre = piso.s?.dono || null; } extra.length = 0;
    for (const s of this.L) {
      const v = s.pronto && S.started && this.vivo(s); s.vis = clamp(s.vis + (v ? dt : -dt) / 1.5); s.u.uVis.value = s.vis; s.g.visible = s.vis > .004; s.lm.visible = s.g.visible; if (s.pausa > 0) s.pausa -= dt; if (!s.pronto || !s.g.visible) { if (s.base) s.base.visible = false; continue; }
      s.px = s.x; s.py = s.y; s.pz = s.z; s.pyaw = s.yaw; s.D = Math.hypot(pl.pos.x - s.x, pl.pos.y - s.y, pl.pos.z - s.z); s.anda(dt, pl);
      if (s !== this.L[2]) { s.g.position.set(s.x - org.x, s.y, s.z - org.z); if (!s.i) s.g.rotation.y = s.yaw; }
      if (s.D < 130 && s.vis > .5 && s.sol.length) { this.assenta(s, s.alt); for (const o of s.sol) extra.push(o); }
      if (this.sobre === s && s.vis > .5) { const dy = wrapPi(s.yaw - s.pyaw), c = Math.cos(dy), n = Math.sin(dy), mv = (p) => { const x = p.x - s.px, z = p.z - s.pz; p.x = s.x + x * c + z * n; p.z = s.z - x * n + z * c; }; const ax = pl.pos.x, az = pl.pos.z; mv(pl.pos); for (const p of pl.pes) mv(p); if (s.alt) { const f = floorAt(pl.pos.x, pl.pos.z, pl.feet + .6, .1); if (Math.abs(f - pl.feet) < .6) { pl.feet = f; pl.pos.y = f + pl.stand; } } else { pl.feet += s.y - s.py; pl.pos.y += s.y - s.py; } pl.yaw += dy; cam.yaw += dy; cam.piv.x += pl.pos.x - ax; cam.piv.z += pl.pos.z - az; }
      const b = s.i === 5 ? s.topo * .0 : 0; s.lu.uO.value.set(s.x - org.x, s.y + b - (s.i === 3 ? 7 : s.i === 1 ? 6 : s.i === 2 ? 4 : 0), s.z - org.z); s.lu.uF.value += ((this.ach[s.i] ? .25 : 1) - s.lu.uF.value) * damp(2, dt);
      if ((s.som -= dt) < 0) { s.som = 6 + Math.random() * 5; if (s.D < 460 && s.vis > .6) { const a = wrapPi(Math.atan2(s.x - pl.pos.x, s.z - pl.pos.z) - cam.yaw); snd.chama(s.i, Math.pow(1 - s.D / 460, 1.4), clamp(-Math.sin(a), -.9, .9)); } }
    }
    // onda que acende as janelas à volta
    if (this.pulso >= 0) { this.pulso += dt; const r = this.pulso * 150; U.uPulse.value.set(this.po.x - org.x, this.po.y, this.po.z - org.z, r); if (r > 900) { this.pulso = -1; U.uPulse.value.w = -1; } }
  }
}
