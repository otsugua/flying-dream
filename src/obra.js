// Desenho do rio, das pontes e do metro: materiais, água, esteira de quem voa rente e lotes de peças repetidas
import * as T from 'three';
import { CITY_FS, COMMON } from './glsl.js'; import { VS, FS, letras } from './rua.js'; import { rng, clamp } from './util.js';
import { VIA } from './rio.js';
const H0 = VIA[0].L / 2, H1 = VIA[1].L / 2;
const DECL = /* glsl */`float luzO=0.;`;
const TREM = /* glsl */`
  else if(m==13){ float c=vD.x, s=vD.y, tp=vD.w, p=vD.z; vec3 Nl=vec3(N.x*c-N.z*s,N.y,N.x*s+N.z*c), Vl=vec3(V.x*c-V.z*s,V.y,V.x*s+V.z*c); float y=vL.y, z=vL.z, ax=abs(vL.x); bool fr=tp>.5&&z>${(H0 - .62).toFixed(2)};
    vec3 cr=vec3(.55,.50,.40), az=vec3(.022,.095,.115), co=vec3(.38,.18,.07); alb=mix(az,cr,smoothstep(1.27-f,1.27+f,y)); alb=mix(alb,co,lnh(y-1.27,.04,f)); alb=mix(alb,co,lnh(y-3.04,.018,f)); alb=mix(alb,vec3(.115,.12,.118),smoothstep(3.08-f,3.08+f,y)); alb=mix(vec3(.018),alb,smoothstep(.54-f,.54+f,y)); gl=.85; ru=.05; if(y>3.1){ gl=.15; alb*=.75+.3*step(.12,abs(fract(z/1.02)-.5)*2.); }
    vec3 Li=vec3(1.,.82,.56)*(.42+1.05*uWin.y); float jan=0., ab=0.;
    if(!fr&&abs(Nl.x)>.45){ float q=mod(z+2.55,5.1)-2.55, aq=abs(q); float fim=step(abs(z),7.7); float mo=cx(vec2(aq-1.73,y-2.03),vec2(.80,.60),f)*fim; alb=mix(alb,vec3(.03),mo); jan=cx(vec2(aq-1.73,y-2.03),vec2(.74,.54),f)*fim; jan*=1.-lnh(y-2.32,.014,f);
      float vao=cx(vec2(q,y-1.80),vec2(.70,1.20),f); if(vao>0.){ float o=.67*p, l=aq-o; ab=step(aq,o); vec3 fo=mix(az*1.15,cr*.92,step(1.27,y)); fo=mix(fo,vec3(.03),cx(vec2(l-.34,y-2.0),vec2(.235,.76),f)); float jp=cx(vec2(l-.34,y-2.0),vec2(.205,.73),f); fo*=1.-.8*lnh(l,.010,f); alb=mix(alb,fo,vao); alb*=1.-.6*vao*smoothstep(.66,.70,aq); jan=mix(jan,max(jp*(1.-ab),ab),vao); }
      if(jan>0.){ float sx=sign(Nl.x), t=(-sx*1.30-vL.x)/(abs(Vl.x)<.02?-sx*.02:Vl.x); vec3 h=vL+Vl*t; vec3 ic=vec3(.40,.37,.30); float pf=1.; if(h.y>3.02||h.y<.62){ float yy=h.y<.62?.62:3.02; t=(yy-vL.y)/Vl.y; h=vL+Vl*t; ic=h.y<1.?vec3(.10,.085,.07):vec3(.46,.44,.38); if(h.y>1.) ic+=vec3(3.2)*smoothstep(.10,.07,abs(abs(h.x)-.62)); } else { float q2=mod(h.z+2.55,5.1)-2.55; float w2=cx(vec2(abs(q2)-1.73,h.y-2.03),vec2(.74,.54),.02); ic=mix(ic,uHorizon*.25/max(Li,vec3(.2)),w2); ic=mix(ic,vec3(.04,.13,.14),step(h.y,1.55)*step(1.0,abs(q2))); }
        vec3 b=vL+Vl*((-sx*.55-vL.x)/(abs(Vl.x)<.02?-sx*.02:Vl.x)); float ba=smoothstep(1.635,1.605,b.y)*smoothstep(.30,.26,abs(fract(b.z/.86)-.5))*step(.95,abs(mod(b.z+2.55,5.1)-2.55)); ic=mix(ic,vec3(.030,.095,.105),ba*step(.62,b.y)); vec3 v=vL+Vl*((-vL.x)/(abs(Vl.x)<.02?-sx*.02:Vl.x)); ic=mix(ic,vec3(.62,.55,.40),smoothstep(.026,.016,abs(mod(v.z,2.55)-1.27))*step(v.y,3.)*step(.62,v.y)); 
        alb=mix(alb,vec3(.004),jan); em=ic*Li*jan; gl=mix(gl,ab>.5?0.:1.,jan); ru=.02; } }
    else if(fr){ float vd=cx(vec2(vL.x,y-2.10),vec2(1.14,.62),f); alb=mix(alb,vec3(.02),cx(vec2(vL.x,y-2.10),vec2(1.20,.68),f)); alb=mix(alb,vec3(.006),vd); em+=Li*vd*(.05+.10*smoothstep(1.7,2.6,y)); float lm=lnh(ax,.02,f)*vd; alb=mix(alb,vec3(.03),lm); float sg=cx(vec2(vL.x,y-2.93),vec2(.66,.115),f); alb=mix(alb,vec3(.01),sg); em+=vec3(1.,.50,.10)*letra(vec2(vL.x/1.3+.5,(y-2.80)/.26),36.+floor(vI.y*7.99)).r*2.4*sg; float r=length(vec2(ax-.80,y-.98)); float fo=smoothstep(.15+f,.15-f,r); alb=mix(alb,vec3(.5),fo); em+=(tp<1.5?vec3(1.,.92,.74)*7.:vec3(1.,.03,.02)*3.)*smoothstep(.13,.02,r); alb=mix(alb,co,lnh(y-1.27,.04,f)*(1.-fo)); }
    nev=.55; ao=1.; }
  else if(m==14){ float c=vD.x, s=vD.y, tp=mod(vD.w,4.); vec3 Vl=vec3(V.x*c-V.z*s,V.y,V.x*s+V.z*c); vec3 Lc=vD.w>3.5?vec3(1.,.16,.5):vec3(.15,.85,1.); float y=vL.y, z=vL.z, h=${H1.toFixed(2)}, ax=abs(vL.x); bool po=tp>.5; float nz=po?smoothstep(h-6.4,h-.4,z):0.; alb=mix(vec3(.030,.033,.042),vec3(.30,.315,.34),smoothstep(.80,.95,y)); alb=mix(alb,vec3(.035,.038,.048),smoothstep(2.62,2.70,y)); gl=1.; ru=.03; alb*=1.-.6*lnh(mod(z+1.,4.2)-2.1,.012,f);
    float lim=po?h-4.7:h-.35, y0=mix(1.50,1.35,nz), jan=smoothstep(y0,y0+f*2.,y)*smoothstep(2.42,2.42-f*2.,y)*step(-h+.35,z)*smoothstep(lim,lim-.1,z-(y-1.5)*.9); vec3 Li=vec3(.62,.86,1.)*(.55+.5*uWin.y); if(jan>0.){ float sx=sign(vL.x); vec3 b=vL+Vl*((-sx*1.2-vL.x)/(abs(Vl.x)<.03?-sx*.03:Vl.x)), a=vL+Vl*((sx*.4-vL.x)/(abs(Vl.x)<.03?-sx*.03:Vl.x)); vec3 ic=mix(vec3(.16,.20,.25),vec3(.9,.95,1.)*1.5,smoothstep(2.55,2.75,b.y)); ic=mix(ic,vec3(.03,.035,.05),step(b.y,1.25)); float as=smoothstep(.27,.23,abs(fract(a.z/1.1)-.5))*step(a.y,1.86); ic=mix(ic,vec3(.03,.035,.05)+Lc*.10,as); alb=mix(alb,vec3(.004),jan); em=ic*Li*jan; ru=.01; }
    if(po){ float vi=smoothstep(h-4.55,h-4.6+.2,z-(y-1.4)*1.1)*smoothstep(.95+f,1.05+f,y+(z-h+4.6)*.10); alb=mix(alb,vec3(.006),vi); float ba=lnh(y-.78-.02*(h-z),.045,f)*smoothstep(h-3.4,h-2.6,z); em+=(tp<1.5?vec3(.85,.95,1.)*5.:vec3(1.,.04,.05)*4.)*ba; }
    em+=Lc*3.4*(lnh(y-1.20,.035,f)*(1.-nz*.9)+lnh(y-2.56,.022,f)*step(z,po?h-4.6:h)); nev=.4; ao=1.; }`;
const CORPO = (trem) => /* glsl */`
  vec3 an=abs(N), Ta=vec3(1,0,0), Tb=vec3(0,1,0); vec2 tu=vP.xy; if(an.y>.62){ tu=vP.xz; Tb=vec3(0,0,1); } else if(an.x>an.z){ tu=vP.zy; Ta=vec3(0,0,1); } vec4 tx=vec4(0.); float noite=.25+1.3*uWin.y; if(N.y<-.4) ao*=.72; if(vP.y<0.) ao=.85;
  luzO=${trem ? 'lampField(vP)' : 'vD.x>0.?(vP.y>vD.x*pow(cos(clamp(rioZ(vP.z),-134.,134.)*.0117223),2.)-.25?lampAv(vP-vec3(0.,vD.x*pow(cos(clamp(rioZ(vP.z),-134.,134.)*.0117223),2.),0.)):.5*lampField(vP)):lampField(vP)'};
  if(m==1){ tx=mt(5.,tu/4.); vec4 t2=mt(5.,tu.yx/12.); alb*=tx.z*(.62+.42*t2.z); float x=abs(vL.x), k=lnh(x-4.5,.07,f)*step(.5,fract(vP.z/6.))+lnh(x-8.55,.06,f); alb=mix(alb,vec3(.60),clamp(k,0.,1.)*.62*tx.z); alb=mix(alb,vec3(.55,.36,.08),lnh(x-.18,.07,f)*.7*tx.z); alb*=1.-.6*lnh(mod(vP.z,32.)-16.,.05,f); gl=.02; }
  else if(m==2){ tx=mt(6.,tu/4.); alb*=tx.z; gl=.02; }
  else if(m==3){ tx=mt(3.,tu/4.); vec4 t2=mt(11.,tu/8.); alb*=(.62+.42*tx.z)*(.80+.24*t2.z); alb=mix(alb,vec3(.13,.055,.028)*t2.z,tx.a*.55+.35*smoothstep(.62,.80,t2.z*.5+.25*n2(vP.xz*.9+vP.y))); if(dist<45.){ vec2 rv=abs(fract(tu*2.)-.5); float r=length(vec2(.5)-rv-.07); alb*=1.+.35*smoothstep(.06,.04,r)*smoothstep(45.,25.,dist); } gl=.26; ru=.24; }
  else if(m==4){ tx=mt(2.,tu/4.); vec4 t2=mt(0.,tu/16.); alb*=tx.z*(.72+.34*t2.z); if(vP.y<-1.){ float al=smoothstep(-3.6,-5.2,vP.y+(n2(vec2(tu.x*.8,1.))-.5)*1.6); alb=mix(alb,vec3(.020,.030,.016)*(.6+.8*tx.z),al*.88); alb*=1.-.25*smoothstep(.35,.75,n2(vec2(tu.x*.9,vP.y*.06))); gl=max(gl*.2,al*.5); ru=.25; } else gl=.03; }
  else if(m==5){ tx=mt(0.,tu/4.); vec4 t2=mt(0.,tu.yx/16.); alb*=tx.z*(.74+.30*t2.z); if(an.y<.62) alb*=1.-.34*smoothstep(.42,.80,n2(vec2(tu.x*1.3,vP.y*.09+3.))); gl=.03; }
  else if(m==6){ alb*=.9; gl=.9; ru=.12; nev=.2; }
  else if(m==7){ em=vC.rgb*noite*3.4; alb=vC.rgb*.3; gl=.1; nev=0.; }
  else if(m==8){ tx=mt(7.,tu/2.); alb*=tx.z*1.1; gl=.12; }
  else if(m==9){ vec3 t=letra(vU,vC.r*64.+floor(fract(vD.y*3.7)*7.99)); alb=mix(vec3(.018,.045,.085),vec3(.86,.85,.78),t.r); em=alb*noite*.55; gl=.4; ru=.08; nev=0.; }
  else if(m==10){ tx=mt(10.,tu/2.); alb*=tx.z*1.05; float x=abs(abs(vU.x)-2.1), d=abs(fract(vU.y/.64)-.5)*.64; float so=smoothstep(.13+f,.13-f,d)*step(x,1.22); alb=mix(alb,vec3(.25,.235,.21)*mt(0.,tu/2.).z,so); gl=.02; }
  else if(m==11){ alb*=.35; gl=1.; ru=.02; em=uAmbUp*.12+vC.rgb*uCyber.x*.12; }
  else if(m==15){ em=vC.rgb*4.2; alb=vC.rgb*.1; nev=0.; }
  else if(m==16){ float d=vC.r>.5?-1.:1.; float u=fract((vP.z*d)/96.-uTime*.62); float pu=pow(u,9.)+.0*u; em=vC.rgb*(.55+5.5*pu); alb=vC.rgb*.1; nev=0.; }${trem ? TREM : ''}
  if(m<12&&tx.w+tx.z>0.) N=normalize(N+(Ta*tx.x+Tb*tx.y)*.55*smoothstep(140.,40.,dist));`;
const VIAGL = /* glsl */`{ float zl=iB.x+p.z, w=0., yy=0., dy=0., dx=0.; if(iB.z<.5){ float t=clamp(zl/268.,0.,1.), e=t*t*(3.-2.*t), q=6.*t*(1.-t)*.47761; w=128.*(iB.y>0.?e:1.-e); dx=iB.y*q; } else { float a=zl*.0020453077; yy=23.+6.*sin(4.*a)+2.*sin(9.*a+1.); if(p.y<-20.) p.y=p.y<-60.?-yy:p.y+99.-5.-5.6; }
 if(p.y<.01&&iB.z<.5) p.y=-iB.w; float l=1./sqrt(1.+dx*dx); vec2 fw=vec2(dx,1.)*l; p=vec3(w+p.x*fw.y,p.y+yy,p.z-p.x*fw.x); n=vec3(n.x*fw.y+n.z*fw.x,n.y,-n.x*fw.x+n.z*fw.y); }`;
/** variantes: fixo (iB.x altura da rampa, iB.y semente), via (dobra-se com a linha), trem (iB: inclinação, semente, portas, tipo) */
export function materiais(shared) {
  const tex = { uLetras: { value: letras() } }, mk = (d) => { const o = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS(d), fragmentShader: FS(d), uniforms: { ...shared, ...tex }, blending: T.NoBlending, side: T.DoubleSide }); return o; };
  return { fixo: mk({ decl: DECL, corpo: 'if(m==0){}' + CORPO(false).replace('if(m==1)', 'if(m==1)'), vs: 'vD=vec4(iB.x,iB.y,0.,0.);' }), via: mk({ decl: DECL, corpo: CORPO(false), vs: 'vD=vec4(0.,iB.y,0.,0.);' + VIAGL }), trem: mk({ decl: DECL, corpo: CORPO(true), vs: 'p.y+=p.z*iB.x; vD=vec4(c,s,iB.z,iB.w);' }) };
}
/** peças repetidas: guarda todas, envia só as que estão à vista */
export class Lote {
  constructor(g, n, mat, par, raio, { cx = 0, cy = 0, cz = 0, ordem = 0, longe = 1e9 } = {}) {
    const o = new T.InstancedBufferGeometry(); for (const k in g) k === 'index' ? o.setIndex(g.index) : o.setAttribute(k, g[k]); this.at = ['iA', 'iB'].map((k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); o.setAttribute(k, a); return a; }); o.instanceCount = 0;
    this.m = new T.Mesh(o, mat); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = ordem; par.add(this.m); Object.assign(this, { n, raio, cx, cy, cz, longe, k: 0, D: new Float32Array(n * 8) });
  }
  limpa() { this.k = 0; }
  poe(a, b, c, d, e, f, g, h) { if (this.k >= this.n) return; const D = this.D, i = this.k++ * 8; D[i] = a; D[i + 1] = b; D[i + 2] = c; D[i + 3] = d; D[i + 4] = e; D[i + 5] = f; D[i + 6] = g; D[i + 7] = h; }
  ve(F, c) { const D = this.D, A = this.at[0].array, B = this.at[1].array; let j = 0; for (let i = 0; i < this.k; i++) { const o = i * 8, x = D[o] + this.cx, y = D[o + 1] + this.cy, z = D[o + 2] + this.cz; let v = this.longe > 1e8 || (x - c.x) ** 2 + (z - c.z) ** 2 < this.longe ** 2; for (let q = 0; q < 5 && v; q++) v = F[q].normal.x * x + F[q].normal.y * y + F[q].normal.z * z + F[q].constant > -this.raio; if (!v) continue; for (let q = 0; q < 4; q++) { A[j * 4 + q] = D[o + q]; B[j * 4 + q] = D[o + 4 + q]; } j++; }
    this.m.geometry.instanceCount = j; this.m.visible = j > 0; if (j) for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, j * 4); a.needsUpdate = true; } }
}
// ---- água
const cab = CITY_FS.slice(0, CITY_FS.indexOf('void main(){')).replace(/in vec3 vN;[^\n]*\n/, '\n');
export const AGUA_VS = /* glsl */`${COMMON} uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const AGUA_FS = cab + /* glsl */`
uniform sampler2D uOndas, uSky; uniform float uPx; uniform vec3 uDisc;
vec2 on(vec2 u){ return texture(uOndas,u).xy*2.-1.; }
// o que a água vê: céu, as duas filas de prédios de cada margem, o cais, a ponte seguinte e os candeeiros
vec3 pano(vec3 P, vec3 R, float dist, out float ceu){
  float s=rioZ(P.z), sg=R.z<0.?-1.:1., az=max(abs(R.z),.002); vec3 hz=hazeColor(R), c=hz; ceu=1.; float a=mod(P.x,3072.)*.0020453077, ei=30.*sin(2.*a)+14.*sin(5.*a), db=max(62.+6.*sin(3.*a+1.)-sg*(s-ei),.0);
  for(int k=1;k>=0;k--){ float t=((k==0?154.:250.)-s*sg)/az; if(t>2400.) continue; vec3 h=P+R*t; vec4 H=texture(uSky,vec2(h.x/3072.,.25))*400.; float top=sg>0.?(k==0?H.r:H.g):(k==0?H.b:H.a), e=.6+t*.004; float b=smoothstep(top+e,top-e,h.y); if(b<=0.) continue;
    float fo=(dist+t)*uPx; vec2 w=vec2(h.x/3.2,h.y/3.7); vec3 q=h33(ivec3(floor(w),k*31+7)); vec2 wf=abs(fract(w)-.5); float bl=h31(ivec3(floor(h.x/24.),k,5)); float lo=smoothstep(1.6,.5,fo), sa=step(q.x,uWin.y*(.45+1.1*bl))*step(wf.x,.36)*step(wf.y,.34); vec3 wc=q.z<.5?uWinA:q.z<.86?uWinB:uWinC;
    vec3 p=lit(vec3(.20,.19,.17)*(.7+.6*bl),vec3(0.,0.,-sg),h,.9,.1)*mix(.75,1.,step(wf.x,.36)); p+=uWin.x*mix(uWin.y*(.45+1.1*bl)*.36*(uWinA*.5+uWinB*.5),sa*wc*(.3+q.y),lo)*.62; c=mix(c,mix(hz,p,hazeT(P,R,t)),b); ceu*=1.-b; }
  { vec4 Q=texelFetch(uSky,ivec2(int(mod(P.x,3072.)/4.),1),0); float dx=R.x>0.?Q.r:Q.g, t=dx/max(abs(R.x),.002); if(t<1100.){ vec3 h=P+R*t; float s2=rioZ(h.z), Hh=(R.x>0.?Q.b:Q.a); if(abs(s2)<134.){ float su=step(10.99,Hh)*step(Hh,11.01), hh=Hh*pow(cos(s2*.0117223),2.), e=.25+t*.003; float d=smoothstep(1.3+e,1.3-e,abs(h.y-hh+.6)); d=max(d,su*smoothstep(2.4+e,2.4-e,abs(abs(s2)-56.))*step(h.y,58.)); vec3 pc=lit(vec3(.12,.11,.10),vec3(-sign(R.x),0.,0.),h,.8,.1); float hzt=hazeT(P,R,t); c=mix(c,mix(hz,pc,hzt),d); ceu*=1.-d; float lz=mod(h.z,32.)-16., w=.5+t*.010; c+=uLampCol*hzt*exp(-lz*lz/(w*w)-pow((h.y-hh-7.6)/(w*1.6),2.))*3.2; } } }
  { float t=db/az, y=P.y+R.y*t; if(y<.95){ vec3 h=P+R*t; c=lit(vec3(.27,.25,.21)*mix(.35,1.,smoothstep(-5.,-2.8,y)),vec3(0.,0.,-sg),h,.8,.1); ceu=0.; } }
  { float t=(db+4.1)/az; vec3 h=P+R*t; float lx=mod(h.x,32.)-16., w=.32+t*.012; c+=uLampCol*exp(-lx*lx/(w*w)-pow((h.y-7.7)/(.8+w*2.6),2.))*5.5*min(1.,2.2/(w+.6)); }
  return c; }
void main(){
  gNe=vec3(0.); vec3 V=vP-uCam; float dist=length(V); V/=dist; vec2 p=vP.xz; float r=-rioR(p), f=max(fwidth(p.x),fwidth(p.y)), ve=uCeu.z; vec2 co=vec2(1.,.15)*uTime;
  vec2 n=on(p/48.-co*.012)*.55+on(p.yx/24.+co.yx*.021+.37)*.45; if(f<1.) n+=(on(p/8.-co*.055+.7)*.42+on(p.yx/3.+co.yx*.12)*.30*smoothstep(.10,.02,f))*smoothstep(1.,.2,f); float am=mix(.050,.185,clamp(ve,0.,1.))*(1.+.5*uTempo.x);
  vec3 N=vec3(-n.x*am,1.,-n.y*am); if(dist<70.) N+=ondas(p,.0)*.34*smoothstep(70.,40.,dist); if(uTempo.x>.01&&dist<46.) N+=vec3(gotas(p),0.).xzy*.55*smoothstep(.12,.02,f); 
  float gz=max(-V.y,.0); N.xz*=mix(.45,1.,smoothstep(.0,.35,gz)); N=normalize(N); float cr=clamp(on(p/48.-co*.012+.2).x*.5+.5,0.,1.);
  float so=1.; { float ix=floor((p.x+64.)/128.); if(comPonte(p.x)) so=mix(.45,1.,smoothstep(11.,17.,abs(p.x-ix*128.))); }
  vec3 R=reflect(V,N); R.y=abs(R.y)+.004; R=normalize(R); float ceu, fr=.022+.978*pow(1.-clamp(dot(-V,N),0.,1.),5.); fr=min(fr,.90);
  vec3 fu=mix(vec3(.010,.034,.034),vec3(.034,.056,.040),exp(-max(r,0.)*.10))*(.8+.5*cr); float sh=shadow(vP); vec3 col=lit(fu*2.0,vec3(0,1,0),vec3(vP.x,40.,vP.z),mix(.5,1.,sh),.3)*so*(1.-fr)+pano(vP,R,dist,ceu)*fr*mix(.6,1.,so);
  float sp=max(dot(R,uSunDir),0.); col+=(uSunCol*pow(sp,340.)*5.+uSunCol*pow(sp,40.)*.22+uDisc*pow(sp,1400.)*.8)*ceu*(fr*1.6+.05); if(uTempo.w>.01) col+=vec3(.6,.7,.95)*uTempo.w*fr*.8;
  if(dist<95.&&uLuz[0].w>0.){ vec3 dl, sl; luzes(vP,N,R,.10,dl,sl); col+=sl*(fr*2.2+.04)*smoothstep(95.,60.,dist)+dl*fu; }
  // espuma junto aos muros e crista das ondas com vento
  float es=0.; if(f<1.2){ vec4 t=mt(10.,p/6.+co*.006), t2=mt(11.,p.yx/12.-co*.004); es=smoothstep(.9,.0,r-.15+.5*sin(uTime*.9+p.x*.31)*.4)*smoothstep(.75,1.15,t.z*t2.z+.18)*.55; es+=smoothstep(.62,.95,ve)*smoothstep(.72,.95,cr)*smoothstep(.95,1.25,t.z*t2.z+.12)*.35; }
  vec3 al=vec3(.62,.66,.66); if(uTempo.z>.003){ float g=n2(p*.21)*.55+n2(p*.67+3.)*.3+n2(p*2.3)*.12, k=smoothstep(.60,.64,g+.34*exp(-max(r,0.)*.055)+.16*uTempo.z-.10)*smoothstep(.25,.75,uTempo.z); float bd=smoothstep(.60,.66,g+.34*exp(-max(r,0.)*.055)+.16*uTempo.z-.13); es=max(es,k*(.75+.25*bd)); al=mix(al,vec3(.60,.66,.72),k); }
  if(es>0.) col=mix(col,lit(al,normalize(mix(vec3(0,1,0),N,.6)),vec3(vP.x,max(vP.y,20.),vP.z),1.,.4)+al*uLampCol*lampField(vP)*.8,clamp(es,0.,1.));
  o=vec4(col*uTint,packD(dist)); }`;
export function texOndas(N = 256) { const R = rng(4711), L = []; for (let i = 0; i < 46; i++) { const a = (R() - .5) * 2.4 + (i % 5 === 0 ? 1.5 : 0), k = 2 + 26 * R() ** 1.7, x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k); if (!x && !y) continue; const l = Math.hypot(x, y); L.push([x, y, R() * 6.2832, 1 / l ** 1.15]); }
  const gx = new Float32Array(N * N), gy = new Float32Array(N * N), T2 = Math.PI * 2 / N, S = new Float32Array(N); for (let i = 0; i < N; i++) S[i] = Math.sin(i * T2); for (const [x, y, f, a] of L) { const cf = Math.cos(f), sf = Math.sin(f); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = (((x * i + y * j) % N) + N) % N, s = S[q], c = S[(q + N / 4) % N], d = (c * cf - s * sf) * a; gx[j * N + i] += d * x; gy[j * N + i] += d * y; } }
  let m = 0; for (let i = 0; i < N * N; i++) m += gx[i] ** 2 + gy[i] ** 2; m = Math.sqrt(m / N / N / 2) * 2.9; const D = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { D[i * 4] = 127.5 + 127.5 * clamp(gx[i] / m, -1, 1); D[i * 4 + 1] = 127.5 + 127.5 * clamp(gy[i] / m, -1, 1); D[i * 4 + 3] = 255; }
  const t = new T.DataTexture(D, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
// ---- esteira: fita de espuma que fica na água atrás de quem passa rente
export const EST_VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; in vec4 aE; in vec4 aF; out vec3 vP; out vec4 vE; void main(){ float t=max(uTime-aE.w,0.); vec2 d=aF.xy; float w=(.35+aF.w*.9)+t*(.9+1.3*aF.w); vec3 p=vec3(aE.x-d.y*aE.z*w,-5.955,aE.y+d.x*aE.z*w); vP=p; vE=vec4(aE.z,t,aF.z,aF.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
export const EST_FS = cab.replace('out vec4 o;', 'out vec4 o; in vec4 vE;') + /* glsl */`void main(){ gNe=vec3(0.); float t=vE.y, dist=length(vP-uCam); vec4 a=mt(10.,vP.xz/5.), b=mt(11.,vP.zx/9.), c0=mt(8.,(vP.xz+vP.zx*.4)/3.); float g=n2(vP.xz*.55)*.6+n2(vP.xz*1.9+7.)*.4, x=abs(vE.x)+(g-.5)*(.20+.10*t); float br=smoothstep(.17,.0,abs(x-.80)), ce=smoothstep(.62,.0,x); float k=br*.80*exp(-t*.75)*smoothstep(.0,.35,t+.15)+ce*exp(-t*1.25); k*=vE.w*vE.z; float re=g*.62+(1.-a.z*b.z*c0.z)*.75; k=smoothstep(re-.10,re+.26,k*1.35); k*=.86*smoothstep(0.,.10,t)*smoothstep(6.5,3.5,t); if(k<.01) discard; o=vec4((lit(vec3(.72,.76,.76),vec3(0,1,0),vec3(vP.x,40.,vP.z),1.,.4)+vec3(.7)*uLampCol*lampField(vP)*.8+uHorizon*.10)*uTint,k); }`;
export const SOMV_FS = /* glsl */`precision highp float; in vec2 vQ; out vec4 o; void main(){ float x=abs(vQ.x); o=vec4(vec3(1.-.42*smoothstep(1.,.15,x)),1.); }`;
export const SOMV_VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; in vec2 aQ; in vec4 iA, iB; out vec2 vQ; void main(){ vec3 p=vec3(aQ.x*6.8,.03,aQ.y), n=vec3(0,1,0); ${VIAGL.replace(/yy=23[^;]*;/, 'yy=0.;').replace('if(p.y<.01&&iB.z<.5) p.y=-iB.w;', '')} vQ=vec2(aQ.x,aQ.y); vec3 w=iA.xyz+p; w.y+=length(w-uCam)*.0008; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const FAR_VS = /* glsl */`${COMMON} uniform mat4 viewMatrix, projectionMatrix; uniform vec3 uRight, uUp; uniform float uPx; in vec2 aQ; in vec4 iA, iB; out vec2 vQ; out vec3 vC, vW; out float vDist; void main(){ vec3 w=iA.xyz, v=w-uCam; float d=length(v), fa=dot(-v/d,vec3(sin(iA.w),0.,cos(iA.w))); float s=max(iB.w,d*uPx*3.); vC=iB.rgb*smoothstep(-.05,.55,fa)*pow(iB.w/s,.8)*mix(.16,1.,smoothstep(6.,60.,d)); vQ=aQ; vW=w; vDist=d; gl_Position=projectionMatrix*viewMatrix*vec4(w+(uRight*aQ.x+uUp*aQ.y)*s,1.); }`;
export const FAR_FS = /* glsl */`${COMMON} in vec2 vQ; in vec3 vC, vW; in float vDist; uniform sampler2D tScene, tCloud; uniform vec2 uRes; out vec4 o; void main(){ vec2 uv=gl_FragCoord.xy/uRes; float r=dot(vQ,vQ); if(r>1.||unpackD(texture(tScene,uv).a)<vDist-1.6) discard; o=vec4(vC*(exp(-r*16.)*1.2+exp(-r*3.2)*.22*(1.-r))*hazeT(uCam,(vW-uCam)/vDist,vDist)*texture(tCloud,uv).a,0.); }`;
