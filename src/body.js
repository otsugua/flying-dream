// Malhas e materiais da personagem
import * as T from 'three';
import { COMMON } from './glsl.js';
import bin from '../assets/char.bin'; import tOutfit from '../assets/outfit.jpg'; import tOutN from '../assets/outfit_n.jpg'; import tShoes from '../assets/shoes.jpg'; import tSkin from '../assets/skin.jpg'; import tHair from '../assets/hair.png'; import tEyes from '../assets/eyes.png'; import tBrows from '../assets/brows.png';
import { parse, Rig } from './rig.js'; import { Coat } from './cloth.js'; import { U } from './moods.js';
const VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position, normal; in vec2 uv; out vec3 vP, vN; out vec2 vU; flat out int vK; out vec3 vL;
#ifdef SKIN
uniform vec4 uB[156]; in vec4 aSI, aSW; 
#endif
#ifdef PART
in float aPart;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vL=position;
#ifdef PART
 if(aPart>1.5) p.xyz-=n*.020*smoothstep(.42,.60,position.y);
#endif
#ifdef SKIN
 vec4 a=vec4(0),b=vec4(0),c=vec4(0); for(int i=0;i<4;i++){ int k=int(aSI[i]+.5)*3; a+=uB[k]*aSW[i]; b+=uB[k+1]*aSW[i]; c+=uB[k+2]*aSW[i]; } p=vec4(dot(a,p),dot(b,p),dot(c,p),1.); n=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));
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
 vP=w.xyz; vN=n; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = /* glsl */`${COMMON}
in vec3 vP, vN, vL; in vec2 vU; flat in int vK; uniform sampler2D uMap, uNrm; uniform vec3 uCoat, uRim, uFill; out vec4 o; uniform float uRimK;
vec3 bump(vec3 N, vec3 m, float k){ vec3 dx=dFdx(vP), dy=dFdy(vP); vec2 ux=dFdx(vU), uy=dFdy(vU); vec3 a=cross(dy,N), b=cross(N,dx), t=a*ux.x+b*uy.x, s=a*ux.y+b*uy.y; float q=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-12)); return normalize(mat3(t*q,s*q,N)*vec3(m.xy*k,m.z)); }
void main(){
  vec3 V=normalize(uCam-vP), N=normalize(vN); float ao=1., rough=.9, wrap=.25, rim=1.; vec3 alb; bool back=!gl_FrontFacing;
#if KIND==0
  { vec4 t=texture(uMap,vU); alb=pow(t.rgb,vec3(2.2))*vec3(.70,.74,.76); wrap=.35; rough=.5; rim=.7; }
#elif KIND==1
  { float g=texture(uMap,vU).g; vec3 nm=texture(uNrm,vU).xyz*2.-1.; if(back) N=-N; N=bump(N,nm,1.1); float d=pow(g,2.2)*2.2;
    if(vK==0){ alb=uCoat*clamp(d*1.15,.18,1.7); if(back){ alb*=.32; } } else if(vK==1){ alb=vec3(.56,.52,.45)*clamp(.35+d*.55,.2,1.2); if((abs(vL.x)>.10||vL.z<.05)&&vL.y<1.41){ alb=uCoat*.9; rim=.3; } } else { rim=.45; alb=vec3(.045,.050,.066)*clamp(.4+d*.9,.3,2.); } 
    float wv=n2(vU*vec2(900.,900.)); alb*=.88+.24*wv; if(vK<2){ float ap=smoothstep(.15,.05,length(vec2((abs(vL.x)-.19)*.8,vL.y-1.31))); rim*=1.-.95*ap; ao*=1.-.4*ap; } }
#elif KIND==2
  { alb=pow(texture(uMap,vU).rgb,vec3(2.2))*.62; rough=.4; }
#elif KIND==3
  { vec4 t=texture(uMap,vU); if(t.a<.38) discard; alb=pow(t.rgb,vec3(2.2))*vec3(.42,.38,.36); if(dot(N,V)<0.) N=-N; wrap=.4; rough=.45; ao=mix(.6,1.,smoothstep(1.52,1.72,vL.y)); }
#elif KIND==4
  { alb=pow(texture(uMap,vU).rgb,vec3(2.2)); rough=.1; }
#elif KIND==6
  { if(dot(N,V)<0.) N=-N; float s=abs(vU.y-.5); alb=uCoat*.62*(.85+.3*n2(vU*vec2(620.,60.)))*mix(.7,1.,smoothstep(.0,.03,abs(s-.38))); rough=.7; }
#else
  { if(back) N=-N; float wv=n2(vU*vec2(620.,380.)); float c=vU.x*36.; alb=uCoat*1.12*(.80+.3*wv)*mix(.86,1.,n2(vU*vec2(14.,3.))); 
    float hem=smoothstep(.985,.975,vU.y)*smoothstep(.0,.012,vU.x)*smoothstep(1.,.988,vU.x); alb*=mix(.72,1.,hem); alb*=mix(.62,1.,smoothstep(.005,.022,vU.y)); if(back) alb*=.30; ao=back?.55:1.; }
#endif
  vec3 c=lit(alb,N,vP,ao,wrap); float vis=mix(smoothstep(10.,190.,vP.y),1.,.35);
  float fr=pow(1.-max(dot(N,V),0.),3.2); vec3 L=normalize(uSunDir); float tr=pow(max(dot(-V,L),0.),2.);
  c+=uRim*fr*(.10+.55*tr*vis+.28*max(N.y,0.)+.30*max(dot(N,L)*.5+.5,0.)*vis)*rim*ao;
  c+=alb*uFill*(.35+.65*max(dot(N,V),0.))*ao;
  vec3 H=normalize(V+L); float sp=pow(max(dot(N,H),0.),mix(90.,10.,rough))*(1.-rough)*.9; c+=uSunCol*sp*vis*ao; c+=uAmbUp*fr*(1.-rough)*.6;
#if KIND==4
  c+=pow(max(dot(reflect(-V,N),normalize(vec3(.2,.7,.6))),0.),60.)*uAmbUp*4.;
#endif
  c+=alb*uLampCol*lampField(vP)*.8; o=vec4(c,packD(length(uCam-vP))); }`;
export async function makeBody() {
  const data = parse(bin), rig = new Rig(data), coat = new Coat(rig, data), group = new T.Group(); const L = new T.TextureLoader(); const tex = async (u) => { const t = await L.loadAsync(u); t.anisotropy = 4; t.colorSpace = T.NoColorSpace; return t; };
  const [o, on, sh, sk, h, e, bw] = await Promise.all([tOutfit, tOutN, tShoes, tSkin, tHair, tEyes, tBrows].map(tex)); const B = { value: rig.mats }; const white = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); white.needsUpdate = true;
  const shadowMats = []; const mk = (kind, map, nrm, def, side) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, defines: { KIND: kind, ...def }, uniforms: { ...U, uB: B, uMap: { value: map }, uNrm: { value: nrm || white } }, side: side ?? T.FrontSide, blending: T.NoBlending });
  const SFS = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }'; const meshes = []; const S = { SKIN: 1 };
  const add = (g, m) => { const x = new T.Mesh(g, m); x.frustumCulled = false; x.renderOrder = -5; x.userData.main = m; x.userData.sh = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: SFS, defines: m.defines, uniforms: m.uniforms, side: T.DoubleSide, depthTest: false, depthWrite: false }); group.add(x); meshes.push(x); shadowMats.push(x); return x; };
  const geo = (d) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(data.get(d.pos), 3)); g.setAttribute('normal', new T.BufferAttribute(data.get(d.nrm), 3, true)); g.setAttribute('uv', new T.BufferAttribute(data.get(d.uv), 2)); g.setAttribute('aSI', new T.BufferAttribute(data.get(d.si), 4)); g.setAttribute('aSW', new T.BufferAttribute(data.get(d.sw), 4, true)); if (d.part) g.setAttribute('aPart', new T.BufferAttribute(data.get(d.part), 1)); g.setIndex(new T.BufferAttribute(data.get(d.idx), 1)); return g; };
  const belt = () => { // cinto: esconde a passagem entre a parte de cima (pele) e as abas (tecido simulado)
    const r = data.ring, n = r.n, rp = data.get(r.pos), si = data.get(r.si), sw = data.get(r.sw), O = data.meshes.outfit, op = data.get(O.pos), pt = data.get(O.part), R = 4, H = [-.022, -.016, .030, .036], D = [.004, .012, .012, .002], P = [], S0 = [], W0 = [], UV = [], ix = [];
    const rad = new Float32Array(n); for (let i = 0; i < n; i++) { const x = rp[i * 3], z = rp[i * 3 + 2] - r.cz, l = Math.hypot(x, z); let m = l; for (let k = 0; k < pt.length; k++) { if (pt[k] > .5) continue; const y = op[k * 3 + 1]; if (y < 1.0 || y > 1.085) continue; const a = op[k * 3], b = op[k * 3 + 2] - r.cz, q = Math.hypot(a, b); if ((a * x + b * z) / (q * l) > .994 && q < l + .05) m = Math.max(m, q); } rad[i] = m / l; }
    for (let j = 0; j < R; j++) for (let i = 0; i < n; i++) { const f = (rad[Math.max(0, i - 1)] + rad[i] * 2 + rad[Math.min(n - 1, i + 1)]) / 4, x = rp[i * 3] * f, z = (rp[i * 3 + 2] - r.cz) * f, l = Math.hypot(x, z), g = 1 + D[j] / l; P.push(x * g, 1.035 + H[j], z * g + r.cz); for (let k = 0; k < 4; k++) { S0.push(si[i * 4 + k]); W0.push(sw[i * 4 + k]); } UV.push(i / (n - 1), j / (R - 1)); if (j < R - 1 && i < n - 1) { const a = j * n + i, c = a + n; ix.push(a, a + 1, c, a + 1, c + 1, c); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('aSI', new T.Float32BufferAttribute(S0, 4)); g.setAttribute('aSW', new T.Float32BufferAttribute(W0, 4)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const M = data.meshes; add(geo(M.skin), mk(0, sk, 0, S)); add(geo(M.outfit), mk(1, o, on, { ...S, PART: 1 }, T.DoubleSide)); add(geo(M.fill), mk(1, o, on, { ...S, PART: 1 }, T.DoubleSide)); add(geo(M.shoes), mk(2, sh, 0, S)); add(geo(M.hair), mk(3, h, 0, S, T.DoubleSide)); add(belt(), mk(6, white, 0, { SKIN: 1 }, T.DoubleSide)); add(geo(M.eyes), mk(4, e, 0, S)); add(geo(M.brows), mk(3, bw, 0, S, T.DoubleSide)); add(coat.geo, mk(5, white, 0, {}, T.DoubleSide));
  return { rig, coat, group, meshes };
}
