// A personagem: uma das pessoas da rua, a mesma malha e a mesma roupa pintada, com mais nitidez e mãos com dedos (tools/pessoa.py)
import * as T from 'three';
import { COMMON } from './glsl.js';
import bin from '../assets/pessoa.bin'; import tinta from '../assets/pessoa.webp';
import { parse, Rig } from './rig.js'; import { U } from './moods.js';
// materiais por vértice: 0 pele, 1 camisola, 2 calças, 3 sapatos, 4 cabelo
const VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uVn, uB[OSSOS]; uniform vec3 uFP; in vec4 position, normal, aSI, aSW; in float aM; in vec2 uv; out vec3 vP, vN; out vec2 vU; out float vH, vM;
#define GIRA(q,v) ((v)+2.*cross((q).xyz,cross((q).xyz,(v))+(q).w*(v)))
void main(){ vH=0.; vec3 q0=position.xyz+vec3(0,.9,0), p=q0, n=normal.xyz; vU=uv; vM=aM;
 // quaterniões duais: a pele roda à volta da articulação sem afunilar; nos ombros e na anca mistura-se com a soma simples
 vec4 d0=vec4(0), d1=vec4(0), r0=uB[int(aSI.x+.5)*3]; float k0=0.; vec3 pl=vec3(0), nl=vec3(0);
 for(int i=0;i<4;i++){ int k=int(aSI[i]+.5)*3; float w=aSW[i]; vH+=w*(abs(aSI[i]-uFP.y)<.5?1.:abs(aSI[i]-uFP.z)<.5?.8:0.); vec4 q=uB[k], e=uB[k+1]; k0+=w*uB[k+2].z; pl+=w*(GIRA(q,p)+2.*(q.w*e.xyz-e.w*q.xyz+cross(q.xyz,e.xyz))); nl+=w*GIRA(q,n); if(dot(q,r0)<0.) w=-w; d0+=q*w; d1+=e*w; }
 { float l=1./length(d0); d0*=l; d1*=l; } p=mix(pl,GIRA(d0,p)+2.*(d0.w*d1.xyz-d1.w*d0.xyz+cross(d0.xyz,d1.xyz)),k0); n=normalize(mix(nl,GIRA(d0,n),k0));
 // vento: a roupa encosta-se ao corpo do lado de onde sopra, enche e bate do outro
 float solto=max(normal.w,0.); if(solto>.01){ float W=length(uVn.xyz); vec3 d=uVn.xyz/max(W,1e-3); float f=dot(n,d), s=smoothstep(.5,15.,W); float a1=dot(q0,vec3(21.,29.,17.))-uVn.w, a2=dot(q0,vec3(-15.,41.,27.))-uVn.w*1.37+1.7; p+=n*((sin(a1)*.6+sin(a2)*.4)*solto*(.0010+.0100*s)*smoothstep(-.55,.55,f)*min(1.,W*.12)+solto*s*(f>0.?.020*f:.004*f)); }
 vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w;
 // vista de dentro: a câmara só desenha a partir de 12 cm e o braço passa mais perto do que isso. Abaixo de 16 cm a profundidade é comprimida, para o corpo nunca ser cortado
 if(uFP.x>.5&&gl_Position.w<.16) gl_Position.z=-.4483*gl_Position.w-.00828; }`;
const FS = /* glsl */`${COMMON}
in vec3 vP, vN; in vec2 vU; in float vH, vM; uniform vec3 uFP, uRim, uFill; uniform sampler2D uMap; out vec4 o;
void main(){ if(uFP.x>.5&&vH>.40) discard; bool back=!gl_FrontFacing; vec3 V=normalize(uCam-vP), N=normalize(vN+vec3(0.,1e-5,0.)), F=cross(dFdx(vP),dFdy(vP)); if(back) N=-N; float lf=length(F); if(lf>1e-12){ F*=(dot(F,V)<0.?-1.:1.)/lf; N=normalize(N*.62+F*.38); } // as faces notam-se, como em quem anda na rua
  vec3 alb=pow(texture(uMap,vU).rgb,vec3(2.2)); bool pele=vM<.5; float ao=back?.45:1., la=dot(alb,vec3(.3,.55,.15)), claro=smoothstep(.006,.06,la), rough=pele?mix(.93,.74,claro):vM>2.5&&vM<3.5?.62:.90, rim=pele?.42:.45;
  vec3 c=lit(alb,N,vP,ao,pele?.45:.28), L=normalize(uSunDir), H=normalize(V+L); float nv=clamp(dot(N,V),0.,1.), vis=mix(smoothstep(10.,190.,vP.y),1.,.35), fr=pow(1.-nv,3.2), tr=pow(max(dot(-V,L),0.),2.); vec3 rimC=uRim; if(!pele){ fr*=.6; rimC=mix(vec3(dot(uRim,vec3(.3,.55,.15))),uRim,.45); } else { fr*=.10+.55*claro; rimC*=mix(vec3(1.),alb/max(la,.004),.55); } // o cabelo rapado não brilha
  c+=rimC*fr*(.10+.55*tr*vis+.28*max(N.y,0.)+.30*max(dot(N,L)*.5+.5,0.)*vis)*rim*ao;
  c+=alb*uFill*(.35+.65*nv)*ao+uSunCol*pow(max(dot(N,H),0.),mix(90.,8.,rough))*(1.-rough)*(1.-rough)*.8*vis*ao+uAmbUp*fr*(1.-rough)*.6*ao;
  if(pele){ float d=dot(N,L); c+=alb*vec3(1.,.30,.16)*uSunCol*vis*.07*smoothstep(-.45,.05,d)*smoothstep(.55,.0,d)+alb*vec3(1.,.42,.28)*uAmbUp*fr*.5; } // a luz entra na pele e sai vermelha na passagem para a sombra
  c+=alb*uLampCol*lampField(vP)*.8; if(uFP.x>1.5) c*=mix(.42,.85,smoothstep(.0,.6,uSunCol.r)); o=vec4(c,packD(length(uCam-vP))); }`;
const SFS = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }';
export async function makeBody() {
  const j = parse(bin), rig = new Rig(j), { get, corpo: M } = j, group = new T.Group(), ix = rig.ix, tex = await new T.TextureLoader().loadAsync(tinta); tex.anisotropy = 4; tex.colorSpace = T.NoColorSpace; tex.flipY = false;
  const face = { uVn: { value: new T.Vector4() }, uFP: { value: new T.Vector3(0, ix.Head, ix.Neck) } }, uniforms = { ...U, ...face, uB: { value: rig.dq }, uMap: { value: tex } }, meshes = [], defines = { OSSOS: rig.n * 3 };
  const mat = (fs, o) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: fs, defines, uniforms, side: T.DoubleSide, blending: T.NoBlending, ...o }), main = mat(FS), sh = mat(SFS, { depthTest: false, depthWrite: false });
  const at = { position: [M.pos, 4, true], normal: [M.nrm, 4, true], uv: [M.uv, 2, true], aSI: [M.si, 4], aSW: [M.sw, 4, true], aM: [M.mat, 1], index: [M.idx, 1] }; for (const k in at) { const [d, n, z] = at[k]; at[k] = new T.BufferAttribute(get(d), n, !!z); }
  // do pescoço para baixo, e a cabeça à parte: vista de dentro, só existe para a sombra
  const troco = (a, n) => { const g = new T.BufferGeometry(); for (const k in at) if (k === 'index') g.setIndex(at[k]); else g.setAttribute(k, at[k]); g.setDrawRange(a, n); const m = new T.Mesh(g, main); m.frustumCulled = false; m.renderOrder = -5; Object.assign(m.userData, { main, sh }); group.add(m); meshes.push(m); return m; }; troco(0, M.nc); const cab = troco(M.nc, M.idx[1] - M.nc);
  const dentro = (v, f) => { if (!v) return f(); cab.visible = false; face.uFP.value.x = face.carro ? 2 : 1; f(); face.uFP.value.x = 0; cab.visible = true; };
  const aquecer = () => meshes.flatMap((m) => [[m.geometry, main, 0], [m.geometry, sh, 0]]);
  return { rig, group, meshes, face, dentro, aquecer };
}
