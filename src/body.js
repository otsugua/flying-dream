// Malhas e materiais da personagem
import * as T from 'three';
import { COMMON } from './glsl.js';
import bin from '../assets/char.bin'; import tOutfit from '../assets/outfit.jpg'; import tOutN from '../assets/outfit_n.jpg'; import tShoes from '../assets/shoes.jpg'; import tSkin from '../assets/skin.webp'; import tHair from '../assets/hair.webp'; import tLash from '../assets/lashes.webp'; import tEyes from '../assets/eyes.png'; import tBrows from '../assets/brows.webp';
import { parse, Rig } from './rig.js'; import { punhos } from './punho.js';
import { Coat } from './cloth.js'; import { U } from './moods.js';
const VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; in vec2 uv; out vec3 vP, vN; out vec2 vU; flat out int vK; out vec3 vL; out float vX; out vec3 vT;
uniform vec4 uHairW; uniform vec3 uFP; out float vH; uniform float uBlink; uniform vec4 uGaze; uniform vec3 uEye[2];
#ifdef EXTRA
in float aX;
#endif
#ifdef MORPH
in vec3 aMorph;
#endif
#ifdef SKIN
uniform vec4 uB[156]; in vec4 aSI, aSW; 
#endif
#ifdef PART
in float aPart;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vH=0.; vL=position; vX=0.; vT=vec3(0);
#ifdef EXTRA
 vX=aX;
#endif
#ifdef MORPH
 p.xyz+=aMorph*MORPH*uBlink;
#endif
#if KIND==4
 { vec3 e=position.x>0.?uEye[0]:uEye[1], d=p.xyz-e; float a=uGaze.x, b=uGaze.y, ca=cos(a), sa=sin(a), cb=cos(b), sb=sin(b); d=vec3(d.x,cb*d.y-sb*d.z,sb*d.y+cb*d.z); d=vec3(ca*d.x+sa*d.z,d.y,-sa*d.x+ca*d.z); p.xyz=e+d; n=vec3(n.x,cb*n.y-sb*n.z,sb*n.y+cb*n.z); n=vec3(ca*n.x+sa*n.z,n.y,-sa*n.x+ca*n.z); }
#endif
#if KIND==3
 { vec3 g=vec3(0,-1,-.25)+normalize(position-vec3(0,1.70,.0))*.35; vT=g-n*dot(g,n); }
#endif
#ifdef PART
 if(aPart>1.5) p.xyz-=n*.020*smoothstep(.42,.60,position.y);
#endif
#ifdef SKIN
 vec4 a=vec4(0),b=vec4(0),c=vec4(0); for(int i=0;i<4;i++){ int k=int(aSI[i]+.5)*3; vH+=aSW[i]*(abs(aSI[i]-uFP.y)<.5?1.:abs(aSI[i]-uFP.z)<.5?.8:0.); a+=uB[k]*aSW[i]; b+=uB[k+1]*aSW[i]; c+=uB[k+2]*aSW[i]; } p=vec4(dot(a,p),dot(b,p),dot(c,p),1.); n=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));
#if KIND==3
 vT=vec3(dot(a.xyz,vT),dot(b.xyz,vT),dot(c.xyz,vT));
#endif
#ifdef EXTRA
#if KIND==3
 { float f=aX*sqrt(aX), ph=uTime*(9.+uHairW.w*20.); vec3 w=uHairW.xyz, q=position*vec3(38.,31.,35.); w+=length(w)*.55*vec3(sin(ph+q.y+q.z),sin(ph*1.31+q.x),cos(ph*.87+q.y)); w-=n*min(dot(w,n)+.15*length(w),0.); p.xyz+=w*f; }
#endif
#endif
#endif
#ifdef PART
 vK=int(aPart+.5);
#else
 vK=0;
#endif
 vec4 w=modelMatrix*p;
#ifdef PART
 if(aPart>1.5) w.xyz+=normalize(w.xyz-uCam)*.085*smoothstep(.40,.56,position.y);
#endif
 vP=w.xyz; vN=n; vU=uv; gl_Position=projectionMatrix*viewMatrix*w;
 // vista de dentro: a câmara só desenha a partir de 12 cm e a manga passa mais perto do que isso. Abaixo de 16 cm a profundidade é comprimida, para o corpo nunca ser cortado
 if(uFP.x>.5&&gl_Position.w<.16) gl_Position.z=-.4483*gl_Position.w-.00828; }`;
const FS = /* glsl */`${COMMON}
in vec3 vP, vN, vL, vT; in vec2 vU; in float vX, vH; uniform vec3 uFP; uniform vec3 uHairC, uWinA, uCityGlow; uniform vec4 uWin; uniform float uPreto;
#define PRETO (uPreto>.5)
 flat in int vK; uniform sampler2D uMap, uNrm; uniform vec3 uCoat, uRim, uFill; out vec4 o; uniform float uRimK;
vec3 bump(vec3 N, vec3 m, float k){ vec3 dx=dFdx(vP), dy=dFdy(vP); vec2 ux=dFdx(vU), uy=dFdy(vU); vec3 a=cross(dy,N), b=cross(N,dx), t=a*ux.x+b*uy.x, s=a*ux.y+b*uy.y; float q=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-12)); return normalize(mat3(t*q,s*q,N)*vec3(m.xy*k,m.z)); }
// reflexos: céu, horizonte, luz das nuvens em baixo; nas lentes, também o recorte da cidade com janelas
vec3 ceu(vec3 r, bool cidade){ vec3 s=mix(uHorizon*.9+uCityGlow*.22+uAmbUp*.25,uZenith*.8+uAmbUp*.35,smoothstep(-.02,.65,r.y))+uGlowCol*pow(max(dot(r,normalize(uSunDir)),0.),7.); vec3 b=mix(uAmbDn*.5+uBounce*.10,uBounce*.75+uAmbDn*.4,smoothstep(.0,-.6,r.y)); if(!cidade) return mix(b,s,smoothstep(-.12,.16,r.y));
  float a=atan(r.x,r.z)*6.5, i=floor(a), h=.04+.46*h31(ivec3(int(i),3,1)); h*=smoothstep(.0,.10,fract(a))*smoothstep(1.,.90,fract(a)); float m=smoothstep(h+.02,h-.02,r.y); float w=r.y*15.; float j=step(.66,h31(ivec3(int(i),int(floor(w)),7)))*smoothstep(.12,.25,fract(a))*smoothstep(.88,.75,fract(a))*smoothstep(.25,.4,fract(w))*smoothstep(.95,.8,fract(w))*smoothstep(-.25,.02,r.y); return mix(s,b*.45+uWinA*uWin.x*.30*j,m); }
void main(){
#if KIND<2
  if(uFP.x>.5&&vH>.40) discard;
#endif
  vec3 V=normalize(uCam-vP), N=normalize(vN); float ao=1., rough=.9, wrap=.25, rim=1., cov=1., lum=.5, couro=0.; vec3 alb; bool back=!gl_FrontFacing;
#if KIND==0
  { vec4 t=texture(uMap,vU); alb=pow(t.rgb,vec3(2.2))*vec3(.74,.76,.76); alb=mix(alb,vec3(dot(alb,vec3(.4,.5,.1)))*vec3(1.10,.99,.89),.42); alb*=mix(vec3(1.),uHairC*2.6+.10,smoothstep(.45,1.,vX)*.7); ao=1.-.25*vX; wrap=.55; rough=.70; rim=.5; }
#elif KIND==1
  { float g=texture(uMap,vU).g; vec3 nm=texture(uNrm,vU).xyz*2.-1.; if(back) N=-N; N=bump(N,nm,PRETO?.85:1.1); float d=pow(g,2.2)*2.2;
    if(vK==0){ alb=uCoat*clamp(d*1.15,.18,1.7); if(back){ alb*=.32; } } else if(vK==1){ alb=vec3(.56,.52,.45)*clamp(.35+d*.55,.2,1.2); if((abs(vL.x)>.10||vL.z<.05)&&vL.y<1.41){ alb=uCoat*.9; rim=.3; } } else { rim=.45; alb=vec3(.045,.050,.066)*clamp(.4+d*.9,.3,2.); } 
    float wv=n2(vU*vec2(900.,900.)); alb*=.88+.24*wv; if(vK<2){ float ap=smoothstep(.15,.05,length(vec2((abs(vL.x)-.19)*.8,vL.y-1.31))); rim*=1.-.95*ap; ao*=1.-.4*ap; }
    if(PRETO){ if(vK==0){ alb=back?vec3(.0165,.0165,.0190)*(.8+.3*wv):vec3(.0135,.0135,.0155)*clamp(.45+d*.5,.35,1.5); couro=back?0.:.42; rough=.60; if(back) rim*=.10; } else if(vK==1){ bool fora=(abs(vL.x)>.10||vL.z<.05)&&vL.y<1.41; alb=vec3(.0085,.0085,.0095)*(.7+.6*wv); rim=fora?.2:.45; rough=.85; } else { alb=vec3(.0105,.0105,.0125)*clamp(.5+d*.5,.4,1.4); rim=.55; rough=.75; couro=.18; } } }
#elif KIND==2
  { alb=pow(texture(uMap,vU).rgb,vec3(2.2))*.62; rough=.4; if(PRETO){ alb=vec3(.010)+dot(alb,vec3(.33))*.06; rough=.30; couro=.8; } }
#elif KIND==3
  { vec4 t=texture(uMap,vU); float a=clamp(t.a*1.25,0.,1.);
#ifdef PONTAS
    
#ifdef LASH
    if(a<.03) discard; cov=a;
#else
    if(a<.03||a>=.62) discard; cov=a/.62;
#endif

#else
    if(a<.62) discard;
#endif
    if(dot(N,V)<0.) N=-N; lum=t.r; float g=n2(vL.xz*vec2(70.,55.)+vL.y*31.); alb=uHairC*mix(.35,1.55,lum)*(.82+.36*g); N=normalize(N+normalize(vT)*(lum-.5)*.9); wrap=.45; rough=1.; rim=.42; ao=mix(.42,1.,lum)*mix(.62,1.,smoothstep(1.50,1.68,vL.y))*mix(.75,1.,vX); }
#elif KIND==4
  { alb=pow(texture(uMap,vU).rgb,vec3(2.2)); rough=.1; }
#elif KIND==6
  { if(dot(N,V)<0.) N=-N; float s=abs(vU.y-.5); alb=uCoat*.62*(.85+.3*n2(vU*vec2(620.,60.)))*mix(.7,1.,smoothstep(.0,.03,abs(s-.38))); rough=.7; if(PRETO){ alb=vec3(.0105,.0105,.0120)*mix(.6,1.,smoothstep(.0,.03,abs(s-.38))); rough=.50; couro=.5; } }
#elif KIND==7
  { if(dot(N,V)<0.) N=-N; alb=vec3(.006); rough=.18; rim=.5; }
#else
  { if(back) N=-N; float wv=n2(vU*vec2(620.,380.)); float c=vU.x*36.; alb=uCoat*1.42*(.80+.3*wv)*mix(.86,1.,n2(vU*vec2(14.,3.))); 
    float hem=smoothstep(.985,.975,vU.y)*smoothstep(.0,.012,vU.x)*smoothstep(1.,.988,vU.x); alb*=mix(.72,1.,hem); alb*=mix(.62,1.,smoothstep(.005,.022,vU.y)); if(back) alb*=.30; ao=back?.55:1.;
    if(PRETO){ alb=back?vec3(.0175,.0175,.0205)*(.72+.45*step(.5,fract((vU.x+abs(fract(vU.y*14.)-.5)*.10)*90.))*.5+.2*wv)*mix(.6,1.,hem):vec3(.0135,.0135,.0155)*(.8+.3*wv); alb=mix(vec3(.115,.120,.130),alb,smoothstep(.0,1.,hem)); rough=.60; couro=back?0.:.42; if(back) rim*=.10; } }
#endif
  if(couro>.5){ float g=n2(vU*vec2(260.,210.)), v2=n2(vU*vec2(31.,17.)+7.); vec3 q=vec3(n2(vP.yz*9.+vU*20.),n2(vP.zx*9.+vU*23.+3.),n2(vP.xy*9.+vU*19.+9.))-.5; N=normalize(N+q*.05+(g-.5)*.05*V.yzx+(v2-.5)*.06*V.zxy); }
  vec3 c=lit(alb,N,vP,ao,wrap); float vis=mix(mix(smoothstep(10.,190.,vP.y),1.,.35),1.-uSerra.z,step(uSerra.x,vP.x));
  float fr=pow(1.-max(dot(N,V),0.),3.2); vec3 rimC=uRim; if(PRETO&&KIND!=0){ fr*=.34; rimC=mix(vec3(dot(uRim,vec3(.3,.55,.15))),uRim,.35); } vec3 L=normalize(uSunDir); float tr=pow(max(dot(-V,L),0.),2.);
  c+=rimC*fr*(.10+.55*tr*vis+.28*max(N.y,0.)+.30*max(dot(N,L)*.5+.5,0.)*vis)*rim*ao;
  c+=alb*uFill*(.35+.65*max(dot(N,V),0.))*ao;
  vec3 H=normalize(V+L); float sp=pow(max(dot(N,H),0.),mix(90.,10.,rough))*(1.-rough)*.9*(couro>0.?.22:1.); c+=uSunCol*sp*vis*ao; c+=uAmbUp*fr*(1.-rough)*.6;
  if(couro>0.){ float f=.045+.34*pow(1.-max(dot(N,V),0.),4.); c+=ceu(reflect(-V,N),false)*f*couro*ao; c+=uSunCol*pow(max(dot(N,H),0.),42.)*.13*couro*vis*ao; }
#if KIND==7
  { vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.), f=vX>.5?.20+.80*pow(1.-nv,4.):.07+.22*pow(1.-nv,4.); c+=ceu(R,vX>.5)*f+uSunCol*pow(max(dot(N,H),0.),vX>.5?700.:60.)*(vX>.5?2.5:.12)*vis; }
#endif
#if KIND==4
  c+=pow(max(dot(reflect(-V,N),normalize(vec3(.2,.7,.6))),0.),60.)*uAmbUp*4.;
#endif
#if KIND==0
  { float d=dot(N,L); c+=alb*vec3(1.,.30,.16)*uSunCol*vis*ao*.20*smoothstep(-.45,.05,d)*smoothstep(.55,.0,d); c+=alb*vec3(1.,.42,.28)*uAmbUp*fr*.5; }
#endif
#if KIND==3 && defined(FIO)
  { vec3 T1=normalize(normalize(vT)+N*(lum-.5)*.5); float a=dot(T1,H), k=sqrt(max(1.-a*a,0.)), up=dot(T1,normalize(V+vec3(0,1,0))), k2=sqrt(max(1.-up*up,0.)); float s1=pow(k,90.), s2=pow(k,16.);
    c+=(uSunCol*vis*(s1*.05+s2*.55*uHairC*2.)+uAmbUp*(pow(k2,40.)*.05+pow(k2,8.)*.35*uHairC*2.))*lum*ao*clamp(dot(N,V)+.35,0.,1.); }
#endif
  c+=alb*uLampCol*lampField(vP)*.8;
#ifdef PONTAS
  o=vec4(c,cov);
#else
  o=vec4(c,packD(length(uCam-vP)));
#endif
}`;
export async function makeBody() {
  const data = parse(bin), rig = new Rig(data), coat = new Coat(rig, data), group = new T.Group(); const L = new T.TextureLoader(); const tex = async (u) => { const t = await L.loadAsync(u); t.anisotropy = 4; t.colorSpace = T.NoColorSpace; return t; };
  const [o, on, sh, sk, h, e, bw, ls] = await Promise.all([tOutfit, tOutN, tShoes, tSkin, tHair, tEyes, tBrows, tLash].map(tex)); const face = { uHairW: { value: new T.Vector4() }, uBlink: { value: 0 }, uGaze: { value: new T.Vector4() }, uEye: { value: data.eye.map((v) => new T.Vector3(...v)) }, uHairC: { value: new T.Vector3(.050, .034, .024) }, uPreto: { value: 0 }, uFP: { value: new T.Vector3(0, rig.ix.Head, rig.ix.Neck) } }; const B = { value: rig.mats }; const white = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); white.needsUpdate = true;
  const shadowMats = []; const mk = (kind, map, nrm, def, side) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, defines: { KIND: kind, ...def }, uniforms: { ...U, ...face, uB: B, uMap: { value: map }, uNrm: { value: nrm || white } }, side: side ?? T.FrontSide, ...(def.PONTAS ? { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } : { blending: T.NoBlending }) });
  const SFS = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }'; const meshes = []; const S = { SKIN: 1 };
  const add = (g, m, late) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.renderOrder = late ? -4 : -5; x.userData.main = m; x.userData.sh = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: SFS, defines: m.defines, uniforms: m.uniforms, side: T.DoubleSide, depthTest: false, depthWrite: false }); group.add(x); meshes.push(x); shadowMats.push(x); return x; };
  const geo = (d) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(data.get(d.pos), 3)); g.setAttribute('normal', new T.BufferAttribute(data.get(d.nrm), 3, true)); g.setAttribute('uv', new T.BufferAttribute(data.get(d.uv), 2)); g.setAttribute('aSI', new T.BufferAttribute(data.get(d.si), 4)); g.setAttribute('aSW', new T.BufferAttribute(data.get(d.sw), 4, true)); if (d.x) g.setAttribute('aX', new T.BufferAttribute(data.get(d.x), 1, true)); if (d.morph) g.setAttribute('aMorph', new T.BufferAttribute(data.get(d.morph), 3, true)); if (d.part) g.setAttribute('aPart', new T.BufferAttribute(data.get(d.part), 1)); g.setIndex(new T.BufferAttribute(data.get(d.idx), 1)); return g; };
  const belt = () => { // cinto: esconde a passagem entre a parte de cima (pele) e as abas (tecido simulado)
    const r = data.ring, n = r.n, rp = data.get(r.pos), si = data.get(r.si), sw = data.get(r.sw), O = data.meshes.outfit, op = data.get(O.pos), pt = data.get(O.part), R = 4, H = [-.022, -.016, .030, .036], D = [.004, .012, .012, .002], P = [], S0 = [], W0 = [], UV = [], ix = [];
    const rad = new Float32Array(n); for (let i = 0; i < n; i++) { const x = rp[i * 3], z = rp[i * 3 + 2] - r.cz, l = Math.hypot(x, z); let m = l; for (let k = 0; k < pt.length; k++) { if (pt[k] > .5) continue; const y = op[k * 3 + 1]; if (y < 1.0 || y > 1.085) continue; const a = op[k * 3], b = op[k * 3 + 2] - r.cz, q = Math.hypot(a, b); if ((a * x + b * z) / (q * l) > .994 && q < l + .05) m = Math.max(m, q); } rad[i] = m / l; }
    for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) { const f = (rad[Math.max(0, i - 1)] + rad[i] * 2 + rad[Math.min(n - 1, i + 1)]) / 4, x = rp[i * 3] * f, z = (rp[i * 3 + 2] - r.cz) * f, l = Math.hypot(x, z), g = 1 + D[j] / l; P.push(x * g, 1.035 + H[j], z * g + r.cz); for (let k = 0; k < 4; k++) { S0.push(si[i * 4 + k]); W0.push(sw[i * 4 + k]); } UV.push(i / (n - 1), j / (R - 1)); if (j < R - 1 && i < n - 1) { const a = j * n + i, c = a + n; ix.push(a, a + 1, c, a + 1, c + 1, c); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('aSI', new T.Float32BufferAttribute(S0, 4)); g.setAttribute('aSW', new T.Float32BufferAttribute(W0, 4)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const M = data.meshes, pun = punhos(rig, data); const MO = data.mb.toFixed(4); add(geo(M.skin), mk(0, sk, 0, { ...S, EXTRA: 1, MORPH: MO })); add(geo(M.outfit), mk(1, o, on, { ...S, PART: 1 }, T.DoubleSide)); add(geo(M.fill), mk(1, o, on, { ...S, PART: 1 }, T.DoubleSide)); add(pun, mk(1, o, on, S, T.DoubleSide)); add(geo(M.shoes), mk(2, sh, 0, S)); const hg = geo(M.hair); add(hg, mk(3, h, 0, { ...S, EXTRA: 1, FIO: 1 }, T.DoubleSide)); const lg = geo(M.lashes); add(belt(), mk(6, white, 0, { SKIN: 1 }, T.DoubleSide)); add(geo(M.eyes), mk(4, e, 0, S));  add(coat.geo, mk(5, white, 0, {}, T.DoubleSide)); add(hg, mk(3, h, 0, { ...S, EXTRA: 1, FIO: 1, PONTAS: 1 }, T.DoubleSide), 1); add(lg, mk(3, ls, 0, { ...S, FIO: 1, MORPH: MO, LASH: 1, PONTAS: 1 }, T.DoubleSide), 1); add(geo(M.brows), mk(3, bw, 0, { ...S, FIO: 1, LASH: 1, PONTAS: 1 }, T.DoubleSide), 1);
  const longo = new Coat(rig, data, .74, .70, 5, .08), abas = [meshes.find((m) => m.geometry === coat.geo), add(longo.geo, mk(5, white, 0, {}, T.DoubleSide))], oc = add(geo(M.oculos), mk(7, white, 0, { ...S, EXTRA: 1 }, T.DoubleSide));
  /** 0: sobretudo amarelo; 1: preto mate, por fora e por dentro, duas abas atrás e óculos angulares */
  const vestir = (i) => { const p = i === 1; face.uPreto.value = p ? 1 : 0; face.uHairC.value.set(...(p ? [.026, .020, .017] : [.050, .034, .024])); face.assenta = 1; abas[0].visible = !p; abas[1].visible = p; oc.visible = p; const c = p ? longo : coat; c.first = true; return c; }; vestir(0);
  /** vista de dentro: a cabeça só existe para a sombra */
  const cab = meshes.filter((m) => [3, 4, 7].includes(m.userData.main.defines.KIND)), dentro = (v, f) => { if (!v) return f(); const q = cab.map((m) => m.visible); for (const m of cab) m.visible = false; face.uFP.value.x = 1; f(); face.uFP.value.x = 0; cab.forEach((m, i) => { m.visible = q[i]; }); };
  return { rig, coat, group, meshes, face, vestir, dentro };
}
