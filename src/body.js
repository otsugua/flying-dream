// A personagem: esculpida em tools/pessoa, com uma pintura (cor) e um relevo (normais e sombra de contacto). A bainha da t-shirt é tecido simulado
import * as T from 'three';
import { COMMON } from './glsl.js';
import bin from '../assets/pessoa.bin'; import tinta from '../assets/pessoa.webp'; import relevo from '../assets/pessoa_r.webp';
import { parse, Rig } from './rig.js'; import { Bainha } from './bainha.js'; import { U } from './moods.js';
// materiais por vértice: 0 pele, 1 t-shirt, 2 ganga, 3 ténis, 4 relógio, 5 olhos
const VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uVn, uOlho; uniform vec3 uFP, uOC; in vec2 uv; out vec3 vP, vN, vL; out vec2 vU; out float vH; flat out int vM;
#ifdef SKIN
uniform vec4 uB[OSSOS]; in vec4 position, normal, aSI, aSW; in float aM;
#else
in vec3 position, normal;
#endif
#define GIRA(q,v) ((v)+2.*cross((q).xyz,cross((q).xyz,(v))+(q).w*(v)))
vec3 rx(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c); }
vec3 ry(vec3 v, float a){ float c=cos(a), s=sin(a); return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c); }
void main(){ vH=0.; vec3 p, n=normal.xyz; vU=uv;
#ifdef SKIN
 vec3 q0=position.xyz+vec3(0,.9,0); p=q0; vM=int(aM+.5); float solto=max(normal.w,0.); vec3 oc=vec3(sign(p.x)*uOC.x,uOC.yz);
 if(vM==5){ p=oc+ry(rx(p-oc,uOlho.y),uOlho.x); n=ry(rx(n,uOlho.y),uOlho.x); } else if(vM==0&&solto>.01){ float a=uOlho.z*solto*.74-uOlho.y*-.35*solto; p=oc+rx(p-oc,a); n=rx(n,a); solto=0.; } // o olho roda na órbita; a pálpebra desce sobre ele
 // quaterniões duais: a pele roda à volta da articulação sem afunilar; nos ombros e na anca mistura-se com a soma simples
 vec4 d0=vec4(0), d1=vec4(0), r0=uB[int(aSI.x+.5)*3]; float k0=0.; vec3 pl=vec3(0), nl=vec3(0);
 for(int i=0;i<4;i++){ int k=int(aSI[i]+.5)*3; float w=aSW[i]; vH+=w*(abs(aSI[i]-uFP.y)<.5?1.:abs(aSI[i]-uFP.z)<.5?.8:0.); vec4 q=uB[k], e=uB[k+1]; k0+=w*uB[k+2].z; pl+=w*(GIRA(q,p)+2.*(q.w*e.xyz-e.w*q.xyz+cross(q.xyz,e.xyz))); nl+=w*GIRA(q,n); if(dot(q,r0)<0.) w=-w; d0+=q*w; d1+=e*w; }
 { float l=1./length(d0); d0*=l; d1*=l; } p=mix(pl,GIRA(d0,p)+2.*(d0.w*d1.xyz-d1.w*d0.xyz+cross(d0.xyz,d1.xyz)),k0); n=normalize(mix(nl,GIRA(d0,n),k0));
 // vento: a roupa encosta-se ao corpo do lado de onde sopra, enche e bate do outro
 if(vM==0&&abs(q0.x)<.24&&q0.y>1.03&&q0.y<1.30){ vM=6; p-=n*.010; } // a barriga por trás da costura recolhe-se e tem a cor da camisola
 if(vM==1) solto*=smoothstep(1.072,1.17,q0.y); // junto à costura da bainha não mexe, para não abrir
 if(solto>.01){ float W=length(uVn.xyz); vec3 d=uVn.xyz/max(W,1e-3); float f=dot(n,d), s=smoothstep(.5,15.,W); float a1=dot(q0,vec3(21.,29.,17.))-uVn.w, a2=dot(q0,vec3(-15.,41.,27.))-uVn.w*1.37+1.7; p+=n*((sin(a1)*.6+sin(a2)*.4)*solto*(.0010+.0085*s)*smoothstep(-.55,.55,f)*min(1.,W*.12)+solto*s*(f>0.?.016*f:.004*f)); }
#else
 p=position; vM=1;
#endif
 vL=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=n; gl_Position=projectionMatrix*viewMatrix*w;
 #ifdef SKIN
 if(vM==4)
#endif
 { float q=max(gl_Position.w-(vM==4?.004:.012*clamp(float(gl_VertexID/COLUNAS-1)*.5,0.,1.)),.13); gl_Position.z=(projectionMatrix[3][2]/q-projectionMatrix[2][2])*gl_Position.w; } // a bainha ganha por um centímetro às calças que tapa, e a pulseira ao pulso
 // vista de dentro: a câmara só desenha a partir de 12 cm e o braço passa mais perto do que isso. Abaixo de 16 cm a profundidade é comprimida, para o corpo nunca ser cortado
 if(uFP.x>.5&&gl_Position.w<.16) gl_Position.z=-.4483*gl_Position.w-.00828; }`;
const FS = /* glsl */`${COMMON}
in vec3 vP, vN, vL; in vec2 vU; in float vH; flat in int vM; uniform vec3 uFP, uRim, uFill, uCityGlow; uniform sampler2D uMap, uRel; out vec4 o;
// reflexos: céu, horizonte, luz das nuvens em baixo
vec3 ceu(vec3 r){ vec3 s=mix(uHorizon*.9+uCityGlow*.22+uAmbUp*.25,uZenith*.8+uAmbUp*.35,smoothstep(-.02,.65,r.y))+uGlowCol*pow(max(dot(r,normalize(uSunDir)),0.),7.), b=mix(uAmbDn*.5+uBounce*.10,uBounce*.75+uAmbDn*.4,smoothstep(.0,-.6,r.y)); return mix(b,s,smoothstep(-.12,.16,r.y)); }
void main(){ if(uFP.x>.5&&vH>.40) discard; bool back=!gl_FrontFacing; vec3 V=normalize(uCam-vP), N=normalize(vN+vec3(0.,1e-5,0.)), g=N; float gv=dot(N,V); if(vM!=1&&back&&gv>-.35) back=false; if(!back&&gv<0.) N=g=normalize(g-V*gv*1.03); /* dobra apertada: a face vê-se mas a normal já deu a volta */ vec3 r=texture(uRel,vU).rgb; int m=vM; float ao=r.z;
  if(back) N=-N; else { // relevo: o referencial da pintura sai das derivadas, como no gerador
    vec3 d1=dFdx(vL), d2=dFdy(vL); vec2 u1=dFdx(vU), u2=dFdy(vU); vec3 p2=cross(d2,g), p1=cross(g,d1), t=p2*u1.x+p1*u2.x, b=p2*u1.y+p1*u2.y; float h=max(dot(t,t),dot(b,b)); vec2 q=r.xy*2.-1.; if(h>1e-24) N=normalize((t*q.x+b*q.y)*inversesqrt(h)*(dot(cross(d1,d2),g)<0.?-1.:1.)+g*sqrt(max(1.-dot(q,q),.04))); }
  vec3 alb=pow(texture(uMap,vU).rgb,vec3(2.2)); float rough=.92, wrap=.28, rim=.45, esp=0.; if(m==6){ m=1; alb=vec3(.40,.39,.33); ao=.95; N=g; } if(back) ao=min(ao,.45);
  if(m==0){ rough=.68; wrap=.45; rim=.42; } else if(m==2) rough=.86; else if(m==3) rough=.72; else if(m==4){ rough=.30; esp=.55; } else if(m==5){ rough=.12; esp=.30; wrap=.5; rim=.1; }
  ao=mix(1.,ao,.80); vec3 c=lit(alb,N,vP,ao,wrap), L=normalize(uSunDir), H=normalize(V+L); float nv=clamp(dot(N,V),0.,1.), vis=mix(smoothstep(10.,190.,vP.y),1.,.35), fr=pow(1.-nv,3.2)*smoothstep(-.35,-.02,gv), tr=pow(max(dot(-V,L),0.),2.); vec3 rimC=uRim; if(m!=0){ fr*=.75; rimC=mix(vec3(dot(uRim,vec3(.3,.55,.15))),uRim,.45); }
  c+=rimC*fr*(.10+.55*tr*vis+.28*max(N.y,0.)+.30*max(dot(N,L)*.5+.5,0.)*vis)*rim*ao;
  if(m==1) c+=alb*uSunCol*vis*max(dot(-N,L),0.)*.12*ao; // o sol atravessa um pouco o algodão
  c+=alb*uFill*(.35+.65*nv)*ao; { float nh=max(dot(N,H),0.); c+=uSunCol*pow(nh,mix(90.,8.,rough))*(1.-rough)*(1.-rough)*(m==0?.95:.7)*vis*ao; } c+=uAmbUp*fr*(1.-rough)*.6*ao;
  if(m==0){ float d=dot(N,L); c+=alb*vec3(1.,.30,.16)*uSunCol*vis*.18*smoothstep(-.45,.05,d)*smoothstep(.55,.0,d)+alb*vec3(1.,.42,.28)*uAmbUp*fr*.5; } // a luz entra na pele e sai vermelha na passagem para a sombra
  if(esp>0.){ vec3 R=reflect(-V,N); c+=ceu(R)*(esp*.35+(1.-esp*.35)*pow(1.-nv,4.))*(m==5?.55:1.)*ao+uSunCol*pow(max(dot(N,H),0.),m==5?420.:120.)*(m==5?2.4:1.2)*vis; }
  c+=alb*uLampCol*lampField(vP)*.8*mix(1.,ao,.6); o=vec4(c,packD(length(uCam-vP))); }`;
const SFS = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }';
/** o relevo vem em três painéis de cinzento (normal em x, em y, e sombra de contacto): junta-os numa só textura */
async function lerRelevo(url) {
  const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }), l = im.width, a = im.height / 3, c = document.createElement('canvas'); c.width = l; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const s = g.getImageData(0, 0, l, im.height).data, d = new Uint8Array(l * a * 4), n = l * a * 4; for (let i = 0; i < n; i += 4) { d[i] = s[i]; d[i + 1] = s[i + n]; d[i + 2] = s[i + 2 * n]; d[i + 3] = 255; }
  const t = new T.DataTexture(d, l, a, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export async function makeBody() {
  const j = parse(bin), rig = new Rig(j), { get, corpo: M } = j, group = new T.Group(), ix = rig.ix, [tex, rel] = await Promise.all([new T.TextureLoader().loadAsync(tinta), lerRelevo(relevo)]); tex.anisotropy = 4; tex.colorSpace = T.NoColorSpace; tex.flipY = false;
  const face = { uVn: { value: new T.Vector4() }, uOlho: { value: new T.Vector4() }, uFP: { value: new T.Vector3(0, ix.Head, ix.Neck) }, uOC: { value: new T.Vector3(...j.olhos) } }, uniforms = { ...U, ...face, uB: { value: rig.dq }, uMap: { value: tex }, uRel: { value: rel } }, meshes = [];
  const mat = (fs, defines, o) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: fs, defines, uniforms, side: T.DoubleSide, blending: T.NoBlending, ...o }), par = (d) => [mat(FS, d), mat(SFS, d, { depthTest: false, depthWrite: false })], PELE = par({ SKIN: 1, OSSOS: rig.n * 3, COLUNAS: 1 });
  const poe = (g, [main, sh]) => { const m = new T.Mesh(g, main); m.frustumCulled = false; m.renderOrder = -5; Object.assign(m.userData, { main, sh }); group.add(m); meshes.push(m); return m; };
  const at = { position: [M.pos, 4, true], normal: [M.nrm, 4, true], uv: [M.uv, 2, true], aSI: [M.si, 4], aSW: [M.sw, 4, true], aM: [M.mat, 1], index: [M.idx, 1] }; for (const k in at) { const [d, n, z] = at[k]; at[k] = new T.BufferAttribute(get(d), n, !!z); }
  // do pescoço para baixo, e a cabeça à parte: vista de dentro, só existe para a sombra
  const troco = (a, n) => { const g = new T.BufferGeometry(); for (const k in at) if (k === 'index') g.setIndex(at[k]); else g.setAttribute(k, at[k]); g.setDrawRange(a, n); return g; }; poe(troco(0, M.nc), PELE); const cab = poe(troco(M.nc, M.idx[1] - M.nc), PELE), bainha = new Bainha(rig, j); poe(bainha.geo, par({ COLUNAS: bainha.NC + 1 }));
  const dentro = (v, f) => { if (!v) return f(); cab.visible = false; face.uFP.value.x = 1; f(); face.uFP.value.x = 0; cab.visible = true; };
  const aquecer = () => meshes.flatMap((m) => [[m.geometry, m.userData.main, 0], [m.geometry, m.userData.sh, 0]]);
  return { rig, bainha, group, meshes, face, dentro, aquecer };
}
