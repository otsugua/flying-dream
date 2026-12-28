// A personagem: uma malha de poucos polígonos com uma só textura pintada (tools/jogador.py) e as abas do sobretudo em tecido simulado
import * as T from 'three';
import { COMMON } from './glsl.js';
import bin from '../assets/jogador.bin'; import tinta from '../assets/jogador.webp';
import { parse, Rig } from './rig.js'; import { Coat } from './cloth.js'; import { U } from './moods.js';
// materiais por vértice: 0 pele, 1 casaco, 2 tecido, 3 sapatos, 4 cabelo, 5 armação, 6 lentes, 7 cinto
const VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uHairW, uVn, uAba; uniform vec3 uFP; in vec2 uv; out vec3 vP, vN, vL; out vec2 vU, vF; out float vH; flat out int vM;
#ifdef SKIN
uniform vec4 uB[OSSOS]; in vec4 position, normal, aSI, aSW; in float aM;
#else
in vec3 position, normal;
#endif
#define GIRA(q,v) ((v)+2.*cross((q).xyz,cross((q).xyz,(v))+(q).w*(v)))
void main(){ vH=0.; vec3 p, n=normal.xyz;
#ifdef SKIN
 // quaterniões duais: a pele roda à volta da articulação sem afunilar; nos ombros e na anca mistura-se com a soma simples
 vec3 q0=position.xyz+vec3(0,.9,0); p=q0; vM=int(aM+.5); vU=vF=uv; vec4 d0=vec4(0), d1=vec4(0), r0=uB[int(aSI.x+.5)*3]; float k0=0.; vec3 pl=vec3(0), nl=vec3(0);
 for(int i=0;i<4;i++){ int k=int(aSI[i]+.5)*3; float w=aSW[i]; vH+=w*(abs(aSI[i]-uFP.y)<.5?1.:abs(aSI[i]-uFP.z)<.5?.8:0.); vec4 q=uB[k], e=uB[k+1]; k0+=w*uB[k+2].z; pl+=w*(GIRA(q,p)+2.*(q.w*e.xyz-e.w*q.xyz+cross(q.xyz,e.xyz))); nl+=w*GIRA(q,n); if(dot(q,r0)<0.) w=-w; d0+=q*w; d1+=e*w; }
 { float l=1./length(d0); d0*=l; d1*=l; } p=mix(pl,GIRA(d0,p)+2.*(d0.w*d1.xyz-d1.w*d0.xyz+cross(d0.xyz,d1.xyz)),k0); n=normalize(mix(nl,GIRA(d0,n),k0));
 // vento: a roupa encosta-se ao corpo do lado de onde sopra, enche e bate do outro; as pontas do cabelo vão atrás
 float solto=max(normal.w,0.); if(vM==4){ float f=solto*sqrt(solto)*.5, ph=uTime*(9.+uHairW.w*20.); vec3 w=uHairW.xyz, q=q0*vec3(38.,31.,35.); w+=length(w)*.55*vec3(sin(ph+q.y+q.z),sin(ph*1.31+q.x),cos(ph*.87+q.y)); w-=n*min(dot(w,n)+.15*length(w),0.); p+=w*f; }
 else if(solto>.01){ float W=length(uVn.xyz); vec3 d=uVn.xyz/max(W,1e-3); float f=dot(n,d), s=smoothstep(.5,15.,W); float a1=dot(q0,vec3(21.,29.,17.))-uVn.w, a2=dot(q0,vec3(-15.,41.,27.))-uVn.w*1.37+1.7; p+=n*((sin(a1)*.6+sin(a2)*.4)*solto*(.0012+.0125*s)*smoothstep(-.55,.55,f)*min(1.,W*.12)+solto*s*(f>0.?.017*f:.010*f)); }
#else
 p=position; vM=1; vec2 c=.004+uv*.992; vU=uAba.xy+c*uAba.zw; vF=vU+vec2(uAba.z,0.);
#endif
 vL=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w;
 // vista de dentro: a câmara só desenha a partir de 12 cm e a manga passa mais perto do que isso. Abaixo de 16 cm a profundidade é comprimida, para o corpo nunca ser cortado
 if(uFP.x>.5&&gl_Position.w<.16) gl_Position.z=-.4483*gl_Position.w-.00828; }`;
const FS = /* glsl */`${COMMON}
in vec3 vP, vN, vL; in vec2 vU, vF; in float vH; flat in int vM; uniform vec3 uFP, uRim, uFill, uWinA, uCityGlow; uniform vec4 uWin; uniform sampler2D uMap; out vec4 o;
// reflexos: céu, horizonte, luz das nuvens em baixo; nas lentes, também o recorte da cidade com janelas
vec3 ceu(vec3 r, bool cidade){ vec3 s=mix(uHorizon*.9+uCityGlow*.22+uAmbUp*.25,uZenith*.8+uAmbUp*.35,smoothstep(-.02,.65,r.y))+uGlowCol*pow(max(dot(r,normalize(uSunDir)),0.),7.); vec3 b=mix(uAmbDn*.5+uBounce*.10,uBounce*.75+uAmbDn*.4,smoothstep(.0,-.6,r.y)); if(!cidade) return mix(b,s,smoothstep(-.12,.16,r.y));
  float a=atan(r.x,r.z)*6.5, i=floor(a), h=.04+.46*h31(ivec3(int(i),3,1)); h*=smoothstep(.0,.10,fract(a))*smoothstep(1.,.90,fract(a)); float m=smoothstep(h+.02,h-.02,r.y); float w=r.y*15.; float j=step(.66,h31(ivec3(int(i),int(floor(w)),7)))*smoothstep(.12,.25,fract(a))*smoothstep(.88,.75,fract(a))*smoothstep(.25,.4,fract(w))*smoothstep(.95,.8,fract(w))*smoothstep(-.25,.02,r.y); return mix(s,b*.45+uWinA*uWin.x*.30*j,m); }
void main(){ if(uFP.x>.5&&vH>.40) discard; bool back=!gl_FrontFacing; vec3 V=normalize(uCam-vP), N=normalize(vN), F=cross(dFdx(vL),dFdy(vL)); if(back) N=-N; F=normalize(F)*(dot(F,V)<0.?-1.:1.); N=normalize(N*.56+F*.44);
  vec3 alb=pow(texture(uMap,back?vF:vU).rgb,vec3(2.2)); int m=vM; float ao=1., rough=.80, wrap=.25, rim=.55, couro=0.;
  if(m==0){ rough=.70; wrap=.50; rim=.5; } else if(m==1){ rough=.60; couro=back?0.:.34; if(back){ rim=.10; ao=.80; } } else if(m==3){ rough=.40; couro=.42; } else if(m==4){ rough=.65; wrap=.45; rim=.42; } else if(m>4&&m<7){ rough=.18; rim=.5; } else if(m==7){ rough=.5; couro=.45; }
  vec3 c=lit(alb,N,vP,ao,wrap), L=normalize(uSunDir), H=normalize(V+L); float nv=max(dot(N,V),0.), vis=mix(smoothstep(10.,190.,vP.y),1.,.35), fr=pow(1.-nv,3.2), tr=pow(max(dot(-V,L),0.),2.); vec3 rimC=uRim; if(m!=0){ fr*=.40; rimC=mix(vec3(dot(uRim,vec3(.3,.55,.15))),uRim,.35); }
  c+=rimC*fr*(.10+.55*tr*vis+.28*max(N.y,0.)+.30*max(dot(N,L)*.5+.5,0.)*vis)*rim*ao;
#ifndef SKIN
  c+=alb*uSunCol*vis*max(dot(-N,L),0.)*.10*ao; // o sol atravessa um pouco o tecido
#endif
  c+=alb*uFill*(.35+.65*nv)*ao; c+=uSunCol*pow(max(dot(N,H),0.),mix(90.,10.,rough))*(1.-rough)*.9*(couro>0.?.22:1.)*(m==4?uSunCol*0.+alb*9.:vec3(1.))*vis*ao; c+=uAmbUp*fr*(1.-rough)*.6;
  if(couro>0.){ float lu=.35+dot(alb,vec3(14.)); c+=ceu(reflect(-V,N),false)*(.045+.30*pow(1.-nv,4.))*couro*min(lu,1.5)*ao+uSunCol*pow(max(dot(N,H),0.),42.)*.12*couro*vis*ao; }
  if(m==5||m==6){ bool le=m==6; float f=le?.20+.80*pow(1.-nv,4.):.07+.22*pow(1.-nv,4.); c+=ceu(reflect(-V,N),le)*f+uSunCol*pow(max(dot(N,H),0.),le?500.:60.)*(le?2.5:.12)*vis; }
  if(m==0){ float d=dot(N,L); c+=alb*vec3(1.,.30,.16)*uSunCol*vis*.16*smoothstep(-.45,.05,d)*smoothstep(.55,.0,d)+alb*vec3(1.,.42,.28)*uAmbUp*fr*.5; }
  c+=alb*uLampCol*lampField(vP)*.8; o=vec4(c,packD(length(uCam-vP))); }`;
const SFS = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }';
export async function makeBody() {
  const j = parse(bin), rig = new Rig(j), { get, corpo: M, aba } = j, group = new T.Group(), ix = rig.ix, tex = await new T.TextureLoader().loadAsync(tinta); tex.anisotropy = 4; tex.colorSpace = T.NoColorSpace; tex.flipY = false;
  const face = { uHairW: { value: new T.Vector4() }, uVn: { value: new T.Vector4() }, uFP: { value: new T.Vector3(0, ix.Head, ix.Neck) }, uAba: { value: new T.Vector4(0, aba[0], aba[1], 1 - aba[0]) } }, uniforms = { ...U, ...face, uB: { value: rig.dq }, uMap: { value: tex } }, meshes = [];
  const mat = (fs, defines, o) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: fs, defines, uniforms, side: T.DoubleSide, blending: T.NoBlending, ...o }), par = (d) => [mat(FS, d), mat(SFS, d, { depthTest: false, depthWrite: false })], PELE = par({ SKIN: 1, OSSOS: rig.n * 3 });
  const poe = (g, [main, sh]) => { const m = new T.Mesh(g, main); m.frustumCulled = false; m.renderOrder = -5; Object.assign(m.userData, { main, sh }); group.add(m); meshes.push(m); return m; };
  const at = { position: [M.pos, 4, true], normal: [M.nrm, 4, true], uv: [M.uv, 2, true], aSI: [M.si, 4], aSW: [M.sw, 4, true], aM: [M.mat, 1], index: [M.idx, 1] }; for (const k in at) { const [d, n, z] = at[k]; at[k] = new T.BufferAttribute(get(d), n, !!z); }
  // do pescoço para baixo, e a cabeça à parte: vista de dentro, só existe para a sombra
  const troco = (a, n) => { const g = new T.BufferGeometry(); for (const k in at) if (k === 'index') g.setIndex(at[k]); else g.setAttribute(k, at[k]); g.setDrawRange(a, n); return g; }; poe(troco(0, M.nc), PELE); const cab = poe(troco(M.nc, M.idx[1] - M.nc), PELE), coat = new Coat(rig, j, .74, .70, 5, .08); poe(coat.geo, par({}));
  const dentro = (v, f) => { if (!v) return f(); cab.visible = false; face.uFP.value.x = 1; f(); face.uFP.value.x = 0; cab.visible = true; };
  const aquecer = () => meshes.flatMap((m) => [[m.geometry, m.userData.main, 0], [m.geometry, m.userData.sh, 0]]);
  return { rig, coat, group, meshes, face, dentro, aquecer };
}
