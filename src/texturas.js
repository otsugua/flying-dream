// Materiais: 14 texturas repetíveis geradas na GPU ao arrancar. RG = relevo (normal), B = tom, A = máscara própria de cada material
import * as T from 'three'; import { zona } from './eletrica.js';
export const MAT = { BETAO: 0, TIJOLO: 1, PEDRA: 2, METAL: 3, BETUME: 4, ASFALTO: 5, LAJE: 6, MADEIRA: 7, RELVA: 8, CASCA: 9, GRAVILHA: 10, REBOCO: 11, SUJO: 12, CHAO: 13 };
const FS = /* glsl */`precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform int uL; uniform float uPx;
uint hu(uvec2 v){ v=v*1664525u+1013904223u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; v.x+=v.y*1664525u; v.y+=v.x*1664525u; v^=v>>16u; return v.x^(v.y<<7); }
float h(vec2 p, float per, float s){ p=mod(p,per)+s*131.; return float(hu(uvec2(p+.5))>>8u)/16777215.; }
float h2(vec2 p, vec2 per, float s){ p=mod(p,per)+s*131.; return float(hu(uvec2(p+.5))>>8u)/16777215.; }
float vn(vec2 u, vec2 c, float s){ vec2 p=u*c, i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i,c,s),h2(i+vec2(1,0),c,s),f.x),mix(h2(i+vec2(0,1),c,s),h2(i+vec2(1,1),c,s),f.x),f.y); }
float fb(vec2 u, vec2 c, float s, int n){ float a=.5,t=0.,w=0.; for(int i=0;i<n;i++){ t+=a*vn(u,c,s+float(i)*7.); w+=a; a*=.55; c*=2.; } return t/w; }
vec3 cel(vec2 u, float c, float s){ vec2 p=u*c, i=floor(p); float m=9., n=9., id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=i+vec2(x,y); vec2 q=g+vec2(h(g,c,s),h(g,c,s+1.))*.8+.1-p; float d=length(q); if(d<m){ n=m; m=d; id=h(g,c,s+2.); } else n=min(n,d); } return vec3(m,n,id); }
float fenda(vec2 u, float c, float s, float w){ vec2 q=u+(vec2(fb(u,vec2(c*2.),s+3.,3),fb(u,vec2(c*2.),s+5.,3))-.5)*.22; vec3 k=cel(q,c,s); float e=k.y-k.x; return smoothstep(w,0.,e)*smoothstep(.42,.62,vn(u,vec2(c),s+9.)); }
float ed(float x, float n){ x=fract(x*n); return min(x,1.-x)/n; } // distância à junta mais próxima
vec3 M(vec2 u){ // altura, tom, máscara
  if(uL==0){ float a=fb(u,vec2(5.),1.,5), b=fb(u,vec2(48.),2.,3); vec3 k=cel(u,38.,3.); float poro=smoothstep(.20,.08,k.x)*step(.72,k.z); float j=min(ed(u.x,2.),ed(u.y,2.)); float jt=smoothstep(.0045,.002,j); vec2 f=abs(fract(u*vec2(4.,4.))-.5); float an=length(f)*.25; float furo=smoothstep(.0095,.007,an)*step(.5,h(floor(u*4.),4.,4.)+.35); vec2 pn=floor(u*2.); return vec3(a*.35+b*.22-poro*.5-jt*.8-furo*1.1,.86+(a-.5)*.55+(b-.5)*.22+(h(pn,2.,5.)-.5)*.14-poro*.25-jt*.30-furo*.45,fb(u*vec2(1.,1.),vec2(3.,2.),6.,4)); }
  if(uL==1){ vec2 g=vec2(8.,16.); float r=floor(u.y*g.y); vec2 q=vec2(u.x*g.x+mod(r,2.)*.5,u.y*g.y), i=vec2(floor(q.x),r), f=fract(q); vec2 sz=vec2(.24,.075); vec2 e=min(f,1.-f)*sz; e+=(fb(u,vec2(64.),1.,2)-.5)*.004; float b=smoothstep(.0035,.0085,min(e.x,e.y)); float t=h2(i,g,2.), t2=h2(i,g,3.); float a=fb(u,vec2(40.,80.),4.,3), poro=smoothstep(.62,.75,vn(u,vec2(150.),5.)); return vec3(b*(1.+(t2-.5)*.35)+a*.18-poro*.12*b,mix(.92+(a-.5)*.3,.72+t*.52+(a-.5)*.4-step(.93,t2)*.34-poro*.1,b),b); }
  if(uL==2){ vec2 g=vec2(2.,4.); float r=floor(u.y*g.y); vec2 q=vec2(u.x*g.x+mod(r,2.)*.5,u.y*g.y), i=vec2(floor(q.x),r), f=fract(q); vec2 e=min(f,1.-f)*vec2(1.2,.6); float j=smoothstep(.003,.012,min(e.x,e.y)); float v=fb(u+h2(i,g,8.),vec2(3.,26.),1.,4), a=fb(u,vec2(30.),2.,3), po=smoothstep(.63,.74,fb(u,vec2(20.,90.),3.,2)); return vec3(j*.9+a*.16-po*.30,.88+(h2(i,g,4.)-.5)*.20+(v-.5)*.42+(a-.5)*.16-po*.22-(1.-j)*.34,v); }
  if(uL==3){ float br=vn(u,vec2(220.,3.),1.)*.6+vn(u,vec2(440.,5.),2.)*.4, d=fb(u,vec2(3.),3.,3); float j=min(ed(u.x,2.),ed(u.y,1.)); float jt=smoothstep(.006,.003,j); vec2 rv=vec2(ed(u.x,2.)-.018,abs(fract(u.y*14.)-.5)/14.); float rb=smoothstep(.0055,.003,length(rv)); float fer=smoothstep(.62,.92,fb(u,vec2(3.,2.),5.,5))*vn(u,vec2(90.,20.),8.); return vec3(d*.7+br*.05+rb*.7-jt*.9,.88+(br-.5)*.22+(d-.5)*.22-jt*.4+rb*.1-fer*.12,fer); }
  if(uL==4){ float g=fb(u,vec2(160.),1.,2), a=fb(u,vec2(5.),2.,4); float w=(vn(u,vec2(24.,4.),3.)-.5)*.010; float s=fract(u.y*4.+w*4.); float ab=smoothstep(.0,.02,s)*smoothstep(.14,.10,s); float tar=smoothstep(.022,.010,abs(s-.12+(vn(u,vec2(40.,4.),4.)-.5)*.03)); vec2 pc=floor(u*vec2(3.,4.)); float rem=step(.80,h2(pc,vec2(3.,4.),6.)); vec2 pf=fract(u*vec2(3.,4.)); vec2 pe=min(pf,1.-pf)-.12-(vn(u,vec2(20.),7.)-.5)*.06; float rm=rem*smoothstep(.0,.03,min(pe.x,pe.y)); return vec3(g*.22+a*.35+ab*.35+rm*.4,.86+(g-.5)*.5+(a-.5)*.5-tar*.42-rm*.22+(h(vec2(floor(u.y*4.),0.),4.,9.)-.5)*.16,a); }
  if(uL==5){ vec3 k=cel(u,72.,1.), k2=cel(u,130.,4.); float a=fb(u,vec2(4.),2.,4); float p1=smoothstep(.46,.30,k.x), p2=smoothstep(.45,.28,k2.x); float f=max(fenda(u,3.,5.,.030),fenda(u,6.,11.,.022)*.7); return vec3(p1*.45+p2*.25-f*1.5+a*.3,.80+(k.z-.5)*.52*p1+(k2.z-.5)*.30*p2+(a-.5)*.42-f*.62,f); }
  if(uL==6){ vec2 i=floor(u*3.), f=fract(u*3.); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); float lasca=(vn(u,vec2(36.),1.)-.45)*.05; float b=smoothstep(.008,.026,e-max(lasca,0.)); float g=fb(u,vec2(120.),2.,2), a=fb(u,vec2(6.),3.,4); vec3 k=cel(u,15.,6.); float goma=smoothstep(.16,.13,k.x)*step(.80,k.z); float t=h(i,3.,4.); float fe=fenda(u,2.,8.,.018)*step(.55,h(i,3.,12.)); return vec3(b*(1.+(t-.5)*.4)+g*.10+goma*.15-fe*.8,.88+(t-.5)*.26+(a-.5)*.42+(g-.5)*.28-(1.-b)*.42-goma*.32-fe*.3,b); }
  if(uL==7){ float n=9., i=floor(u.x*n), f=fract(u.x*n); float gp=smoothstep(.02,.07,min(f,1.-f)); float t=h2(vec2(i,0.),vec2(n,1.),1.); vec2 q=u+vec2((vn(u,vec2(9.,3.),2.)-.5)*.03,t); float v=fb(q,vec2(90.,3.),3.,3), l=fb(q,vec2(180.,8.),5.,2); return vec3(gp*.9+v*.35,.72+t*.42+(v-.5)*.6+(l-.5)*.24-(1.-gp)*.5,gp); }
  if(uL==8){ float a=fb(u,vec2(7.),1.,4), b=vn(u+vec2(vn(u,vec2(40.),7.)*.02,0.),vec2(170.,46.),2.), c=vn(u+vec2(0.,vn(u,vec2(40.),8.)*.02),vec2(60.,190.),3.); float l=max(b,c); vec3 k=cel(u,20.,5.); float tr=smoothstep(.30,.1,k.x)*step(.9,k.z); return vec3(l*.9+a*.5,.55+l*.62+(a-.5)*.7,tr); }
  if(uL==9){ vec2 q=u+vec2((fb(u,vec2(5.,4.),1.,3)-.5)*.16,0.); float r=abs(vn(q,vec2(13.,3.),2.)*2.-1.), r2=abs(vn(q,vec2(30.,8.),3.)*2.-1.); float k=smoothstep(.0,.5,r)*.7+smoothstep(0.,.5,r2)*.3; float a=fb(u,vec2(40.),4.,3); return vec3(k*1.2+a*.2,.48+k*.62+(a-.5)*.35,k); }
  if(uL==10){ vec3 k=cel(u,44.,1.), q=cel(u+.37,70.,5.); float s=sqrt(max(0.,1.-k.x*k.x*2.6)), s2=sqrt(max(0.,1.-q.x*q.x*2.6)); float a=fb(u,vec2(5.),3.,3); return vec3(max(s,s2*.8)*1.1,.46+.42*max(s,s2*.75)+(k.z-.5)*.46+(a-.5)*.3,k.z); }
  // em baixo, só máscaras (sem relevo): as duas últimas devolvem quatro valores em S()
  float a=fb(u,vec2(4.),1.,5), b=fb(u,vec2(70.),2.,3), sc=fb(u,vec2(11.,9.),3.,4), cai=smoothstep(.735,.755,fb(u,vec2(4.,5.),7.,5)), f=fenda(u,2.,5.,.014); return vec3(b*.30+sc*.35-cai*.7-f*.9,.90+(a-.5)*.42+(b-.5)*.16-cai*.20-f*.34,cai);
}
vec4 S(vec2 u){
  if(uL==12){ // paredes e chapa: escorridos, manchas, falhas, grão
    float dr=0.; for(int k=0;k<2;k++){ float n=k==0?34.:71., x=u.x*n+(vn(u,vec2(6.,9.),20.+float(k))-.5)*.9, i=floor(x), s=h2(vec2(i,0.),vec2(n,1.),21.+float(k)), l=.10+.75*s*s, y=fract(u.y+h2(vec2(i,1.),vec2(n,2.),23.)); dr=max(dr,smoothstep(.5,.12,abs(fract(x)-.5))*smoothstep(1.-l,1.,y)*step(.35,s)*(k==0?1.:.7)); }
    float g=fb(u,vec2(5.),31.,6), g2=fb(u,vec2(26.),32.,3), p=fb(u,vec2(6.,7.),33.,5), e=max(smoothstep(.585,.60,p+.05*(vn(u,vec2(90.),34.)-.5)),fenda(u,3.,35.,.016)); return vec4(dr*(.5+.7*g2),clamp((g-.5)*1.9+.5+(g2-.5)*.30,0.,1.),e,clamp(.5+(h(floor(u*170.),170.,36.)-.5)*.55+(fb(u,vec2(44.),37.,3)-.5)*1.3,0.,1.)); }
  // chão: fendas, óleo, papéis e folhas, musgo
  float f=max(fenda(u,3.,41.,.020),max(fenda(u,7.,42.,.016)*.8,fenda(u,13.,43.,.022)*.55*smoothstep(.5,.6,fb(u,vec2(3.),44.,3)))); vec3 k=cel(u,6.,45.); float ol=smoothstep(.40,.05,k.x+(vn(u,vec2(30.),46.)-.5)*.22)*step(.45,k.z); ol=max(ol,smoothstep(.56,.70,fb(u,vec2(5.),47.,5))*.7);
  float li=0.; for(int j=0;j<2;j++){ float c=j==0?26.:41.; vec2 q=u*c, i=floor(q); float r=h(i,c,50.+float(j)); if(r<.80) continue; vec2 d=fract(q)-.5-(vec2(h(i,c,52.),h(i,c,53.))-.5)*.4; float an=h(i,c,54.)*6.28; d=vec2(d.x*cos(an)-d.y*sin(an),d.x*sin(an)+d.y*cos(an)); float w=.10+.14*h(i,c,55.); if(abs(d.x)<w&&abs(d.y)<w*(.45+.5*h(i,c,56.))) li=.35+.65*h(i,c,57.); }
  return vec4(f,ol,li,clamp((fb(u,vec2(6.),61.,6)-.5)*2.4+.5,0.,1.));
}
void main(){ if(uL>=12){ o=S(vUv); return; } vec3 c=M(vUv); float s=uL==10||uL==5?1.4:uL==8||uL==9?1.8:uL==4||uL==3?1.6:2.2; vec2 n=vec2(M(vUv-vec2(uPx,0.)).x-M(vUv+vec2(uPx,0.)).x,M(vUv-vec2(0.,uPx)).x-M(vUv+vec2(0.,uPx)).x)*s*.5; float l=length(n); n*=min(1.,.92/max(l,1e-4)); o=vec4(n*.5+.5,clamp(c.y*.5,0.,1.),clamp(c.z,0.,1.)); }`;
export function fazTexturas(R, N = 512) {
  const n = 14, rt = new T.WebGLArrayRenderTarget(N, N, n, { depthBuffer: false, type: T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: false, anisotropy: Math.min(4, R.capabilities.getMaxAnisotropy()) });
  const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float; in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS, uniforms: { uL: { value: 0 }, uPx: { value: 1 / N } }, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), q = new T.Mesh(g, m), s = new T.Scene(), c = new T.Camera(); q.frustumCulled = false; s.add(q);
  for (let i = 0; i < n; i++) { rt.texture.generateMipmaps = i === n - 1; m.uniforms.uL.value = i; R.setRenderTarget(rt, i); R.render(s, c); } R.setRenderTarget(null); g.dispose(); m.dispose(); return rt.texture;
}

/** cor do clarão dos néons por zona, em 3072 x 3072 m (o período das contas de zona()) */
export function fazZonas(N = 96) {
  const d = new Uint8Array(N * N * 4), S = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, A = [1, .10, .24], B = [.05, .55, .80], C = [1, .34, .07];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [a, b] = zona((i + .5) / N * 3072, (j + .5) / N * 3072), p = S(.34, .72, a), q = S(.62, .98, b) * .75; for (let k = 0; k < 3; k++) { const c = A[k] + (B[k] - A[k]) * p; d[(j * N + i) * 4 + k] = Math.round((c + (C[k] - c) * q) * 255); } d[(j * N + i) * 4 + 3] = 255; }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
/** números ao acaso, sempre os mesmos */
let AC = null;
export function acaso(N = 256) { if (AC) return AC;
  let a = 0x9e3779b9; const d = AC = new Uint8Array(N * N * 4), R = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 24); }; for (let i = 0; i < d.length; i++) d[i] = R(); return d;
}
export function fazAcaso(N = 256) {
  const t = new T.DataTexture(acaso(N), N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
