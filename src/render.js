// Pipeline: cena HDR (alfa = profundidade) → nuvens volumétricas → composição → brilho → grão e cor
import * as T from 'three';
import { COMMON, SKY_FS } from './glsl.js';
import { makeNoise } from './noise3d.js';
import { U } from './moods.js';
import { zRio } from './rio.js';
import { fazTexturas, fazZonas, fazAcaso } from './texturas.js';
const FSV = `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
const CLOUD = /* glsl */`
uniform sampler3D uNoise; uniform vec3 uWind, uPl, uPlTail; uniform vec3 uCloudLit, uCloudShade, uCityGlow;
vec3 gM; // manchas grandes: lidas uma vez por passo e reaproveitadas na luz
void manchas(vec2 q){ float big=textureLod(uNoise,vec3(q/30720.+uWind.xz*.03,.37),0.).a*.55+textureLod(uNoise,vec3(q.yx/18432.+uWind.zx*.05,.71),0.).a*.45, gr=textureLod(uNoise,vec3(q/92160.,.11),0.).a; gM=vec3(big,(big-.5)*5200.,(gr-.5)*5200.); } // a torção desfaz a repetição da textura
float mar(vec3 p, float y, float lod, bool fino){ // o mar de nuvens; y é a altitude sobre a curva do planeta
  float h=(y-uAlto.x)/(uAlto.y-uAlto.x); if(h<=0.||h>=1.) return 0.; vec2 q=p.xz+uOrg.xy, to=gM.yz; float big=gM.x, gr=gM.z/5200.+.5;
  float n=textureLod(uNoise,vec3(q.x+to.x,y*1.25,q.y+to.y)/2304.+uWind*.3,lod).r; float cr=.14+1.05*smoothstep(.28,.74,big*.62+n*.44);
  float d=smoothstep(cr,cr-.40,h)*smoothstep(0.,.10,h)*smoothstep(1.-uAlt2.z,1.-uAlt2.z+.24,n*.42+big*.40+gr*.32);
  if(d>.002){ vec3 e=vec3(.72,.62,.5); if(fino&&lod<3.) e=mix(e,textureLod(uNoise,vec3(q.x+to.y*.7,y*1.2,q.y-to.x*.7)/576.+uWind*.7+n*.12,lod+1.).rgb,smoothstep(3.,1.2,lod)); d=clamp((d-(1.-e.g)*.50*(1.-d*.6)-(1.-e.r)*.16)*1.65,0.,1.); }
  return d*uAlto.w;
}
float cd(vec3 p, float lod, bool fine){
  float top=uCloud.x, h=p.y/top; if(h>1.75) return 0.;
  float big=textureLod(uNoise,vec3(p.xz/3072.+uWind.xz*.25,.37),0.).a;
  float n=textureLod(uNoise,vec3(p.x,p.y*1.4,p.z)/768.+uWind,lod).r;
  float crest=1.+(big-.5)*uCloud.y*.9+(n-.5)*uCloud.y*1.25;
  float d=smoothstep(crest,crest-.42,h)*smoothstep(.10,.55,h);
  d*=smoothstep(1.-uCloud.z,1.-uCloud.z+.30,n*.55+big*.62); if(uRio>.5&&p.x<uSerra.x) d*=mix(.10,1.,smoothstep(90.,340.,abs(rioZ(p.z))+(big-.5)*120.)); // o rio abre um corredor na neblina
  if(fine&&d>.002){ vec4 e=textureLod(uNoise,vec3(p.x,p.y*1.25,p.z)/128.+uWind*3.+n*.18,lod+1.); d=clamp((d-(1.-e.g)*.62*(1.-d*.75))*1.5,0.,1.); }
  return d;
}`;
const RAY = /* glsl */`uniform mat4 uInv; vec3 rayDir(vec2 uv){ vec4 a=uInv*vec4(uv*2.-1.,1.,1.); return normalize(a.xyz/a.w); }`; // uInv sem translação
// um valor inválido (NaN ou infinito) num só píxel espalhava-se pelo brilho e escurecia o ecrã; o teste é aos bits porque o Metal pode ignorar isnan
const SAO = `vec3 sao(vec3 c){ uvec3 b=floatBitsToUint(c)&0x7f800000u; return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u?vec3(0):c; }\n`;
const CLOUD_FS = /* glsl */`${COMMON}${RAY}${CLOUD}${SAO}
in vec2 vUv; out vec4 o; uniform sampler2D tScene; uniform float uFrame; uniform vec4 uSteps; uniform vec2 uCRes;
void main(){
  vec3 ro=uCam, rd=rayDir(vUv); float T=1.; vec3 L=vec3(0); float sa=texture(tScene,vUv).a; if(sa>5.96){ vec2 e=1.6/uCRes; sa=min(min(min(sa,texture(tScene,vUv+vec2(e.x,0.)).a),texture(tScene,vUv-vec2(e.x,0.)).a),min(texture(tScene,vUv+vec2(0.,e.y)).a,texture(tScene,vUv-vec2(0.,e.y)).a)); }
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(uFrame,64.),vec2(.06711056,.00583715)))), ph=pow(max(dot(rd,uSunDir),0.),5.);
  if(uAlto.w>.001){ // ---- mar de nuvens
    float a0, a1, B=uAlto.x, A=uAlto.y, y0=ro.y; if(y0>A){ a0=casca(y0,rd.y,A,true); a1=casca(y0,rd.y,B,true); if(a1<0.) a1=casca(y0,rd.y,A,false); } else if(y0<B){ a0=rd.y>-.02?casca(y0,rd.y,B,false):-1.; a1=casca(y0,rd.y,A,false); } else { a0=0.; a1=rd.y<0.?casca(y0,rd.y,B,true):-1.; if(a1<0.) a1=casca(y0,rd.y,A,false); }
    float sm=sa<3e-4?4e5:unpackD(sa); a1=min(a1,sm); if(a0>=0.&&a1>a0){
      float len=min(a1-a0,26000.), ex=mix(1.15,2.6,smoothstep(300.,9000.,len)), pr=0.; float rs=y0<B?smoothstep(-.02,.20,rd.y):1.; vec3 lz=uCloudLit*.86+uSunCol*.10, fr=uCloudShade*.34+uAmbUp*.30+uZenith*.24, bx=uCityGlow*.62;
      for(int i=0;i<20;i++){ float e1=pow((float(i)+1.)/20.,ex)*len, dt=e1-pr, t=a0+pr+dt*j; pr=e1; vec3 p=ro+rd*t; float y=y0+rd.y*t+t*t*(1.-rd.y*rd.y)/(2.*RP), lod=clamp(log2(dt/60.),0.,5.); lod=max(lod,clamp(log2(t/9000.),0.,5.)); if(y<=B||y>=A) continue; manchas(p.xz+uOrg.xy); float d=mar(p,y,lod,true); if(d<=.004) continue;
        if(t<90.){ vec3 ab=uPlTail-uPl; float u=clamp(dot(p-uPl,ab)/max(dot(ab,ab),1e-3),0.,1.), pd=length(p-uPl-ab*u); d*=smoothstep(1.5,16.,pd)*smoothstep(0.,40.,t+4.); }
        float h=clamp((y-B)/(A-B),0.,1.), s1=mar(p+uSunDir*70.,y+uSunDir.y*70.,lod+1.,false), s2=mar(p+uSunDir*210.,y+uSunDir.y*210.,5.,false), sh=exp(-(s1*1.7+s2*2.5))*.88+.12*exp(-(s1+s2)*.4);
        vec3 c=mix(fr,lz,sh*(.12+.88*smoothstep(.08,.70,h)))+uCloudLit*ph*sh*.7+bx*exp(-h*3.4)*(.35+.9*textureLod(uNoise,vec3((p.xz+uOrg.xy)/9216.,.5),0.).a);
        if(uTempo.w>.01){ vec2 q=(p.xz-uCam.xz-uRaio.xz*5200.)/2600.; c+=vec3(.62,.72,1.05)*uTempo.w*3.2*exp(-dot(q,q))*(1.-.6*h); }
        c=mix(hazeColor(rd),c,exp(-t/mix(5200.,70000.,smoothstep(1500.,12000.,y0)))*rs); float q=1.-exp(-d*.021*dt); L+=T*q*c; T*=1.-q; if(T<.012){ T=0.; break; } } }
    if(T<.012||(y0>B&&rd.y>-.01)||uAlt2.x>.99||(y0<=B&&rd.y>=0.&&y0>260.)){ L=sao(L); o=vec4(L,T>=0.&&T<=1.?T:1.); return; }
  }
  vec4 vazio=vec4(sao(L),T); float sc=min(unpackD(sa),2900.);
  float yt=uCloud.x*1.75; float t0=0., t1=sc; 
  if(rd.y<-1e-4){ if(ro.y>yt) t0=(yt-ro.y)/rd.y; t1=min(t1,(0.-ro.y)/rd.y); } else if(rd.y>1e-4){ if(ro.y>yt){ o=vazio; return; } t1=min(t1,(yt-ro.y)/rd.y); } else if(ro.y>yt){ o=vazio; return; }
  if(t0>=t1){ o=vazio; return; }
  int N=uAlto.w>.5?12:int(uSteps.x); float len=t1-t0; float ex=mix(1.25,2.2,clamp((len-150.)/1200.,0.,1.)); float prev=0.;
  vec3 hz=hazeColor(rd);
  for(int i=0;i<N;i++){
    float a=(float(i)+1.)/float(N); float e1=pow(a,ex)*len; float dt=e1-prev; float t=t0+prev+dt*j; prev=e1; 
    vec3 p=ro+rd*t; float lod=clamp(log2(dt/14.),0.,3.); float d=cd(p,lod,true)*(1.-uAlt2.x); { float bx=p.x-uSerra.x; d*=mix(1.,smoothstep(0.,1.,abs(bx)/(bx>0.?1500.:420.)),step(-420.,bx)); } if(p.x>uSerra.x) d*=.30*smoothstep(2850.,1500.,t)*smoothstep(.40,.66,textureLod(uNoise,vec3(p.xz/3072.+uWind.xz*.25,.37),0.).a);
    if(d>.003){
      // as nuvens abrem-se à passagem de quem voa
      vec3 ab=uPlTail-uPl; float u=clamp(dot(p-uPl,ab)/max(dot(ab,ab),1e-3),0.,1.); float pd=length(p-uPl-ab*u); d*=smoothstep(1.2,7.5+u*3.,pd)*smoothstep(0.,16.,t+3.);
      float h=clamp(p.y/(uCloud.x*1.25),0.,1.); float ds=cd(p+uSunDir*26.,lod+.5,false); float sh=exp(-ds*uCloud.w*62.)*.8+exp(-ds*uCloud.w*16.)*.2;
      vec3 c=mix(uCloudShade,uCloudLit,sh*(.35+.65*smoothstep(.15,.95,h))); c+=uCloudLit*ph*sh*1.1+uSunCol*ph*.12*sh;
      vec2 q=vec2(abs(mod(p.x+64.,128.)-64.),abs(mod(p.z+48.,96.)-48.)); float st=exp(-q.x*q.x/260.)+.55*exp(-q.y*q.y/120.)+.10; if(p.x>uSerra.x) st=0.; c+=uCityGlow*st*exp(-p.y/(uCloud.x*.42));
      c=mix(hz,c,hazeT(ro,rd,t)); float a_=1.-exp(-d*uCloud.w*dt); L+=T*a_*c; T*=1.-a_; if(T<.012){ T=0.; break; }
    }
  }
  L=sao(L); o=vec4(L,T>=0.&&T<=1.?T:1.);
}`;
const TAA_FS = /* glsl */`${COMMON}${RAY}
in vec2 vUv; out vec4 o; uniform sampler2D tCur, tHist, tScene; uniform mat4 uPrevVP; uniform vec3 uCamD; uniform vec2 uRes; uniform float uBlend;
void main(){
  vec4 c=texture(tCur,vUv), mn=c, mx=c, av=c; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec4 s=textureLod(tCur,vUv+vec2(x,y)/uRes,0.); mn=min(mn,s); mx=max(mx,s); av+=s; } av/=9.;
  vec3 rd=rayDir(vUv); float sc=unpackD(texture(tScene,vUv).a); float t=uCam.y>uCloud.x?(rd.y<-.02?(uCloud.x-uCam.y)/rd.y:1800.):90.; if(uAlto.w>.01){ float q=uCam.y>uAlto.y?casca(uCam.y,rd.y,mix(uAlto.x,uAlto.y,.6),true):uCam.y>uAlto.x?70.:rd.y>.0?casca(uCam.y,rd.y,uAlto.x,false):t; t=q<0.?90000.:q; if(sc<9e5) t=min(t,sc); } else t=min(min(t,sc),2500.);
  vec4 q=uPrevVP*vec4(rd*t+uCamD,1.); vec2 uv=q.xy/q.w*.5+.5; float b=uBlend; if(q.w<=0.||any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) b=0.;
  vec4 h=texture(tHist,uv); vec4 m=(mx-mn)*.25+.002; h=clamp(h,mn-m,mx+m); o=mix(mix(c,av,.6),h,b);
}`;
const COMP_FS = /* glsl */`${COMMON}${RAY}
in vec2 vUv; out vec4 o; uniform sampler2D tScene, tCloud; uniform vec2 uCRes, uRes; uniform sampler3D uNoise; uniform float uPix; uniform vec3 uWinA, uWinB, uCityGlow; uniform vec4 uWin;
// a cidade vista de muito alto: quarteirões, ruas acesas e o rio, sem um único triângulo
vec3 chao(vec3 rd, vec3 ceu){ float t=casca(uCam.y,rd.y,0.,true); if(t<0.||uCam.x+rd.x*t>uSerra.x) return ceu; vec2 p=uCam.xz+uOrg.zw+rd.xz*t; float f=t*uPix/max(-rd.y,.05); vec2 a=abs(vec2(mod(p.x+64.,128.)-64.,mod(p.y+48.,96.)-48.)); float perto=smoothstep(12.,4.,f);
  float ru=max(smoothstep(9.+f,9.-f,a.x),smoothstep(6.+f,6.-f,a.y)); ru=mix(.24,ru,perto); vec2 ib=floor((p+vec2(64.,48.))/vec2(128.,96.)); vec3 h=h33(ivec3(ib,9)); h=mix(vec3(.5),h,smoothstep(40.,12.,f)); float g=texture(uNoise,vec3(p/18432.,.6)).a; vec2 dt=floor(p/26.); float jn=mix(.5,h31(ivec3(dt,3)),smoothstep(12.,4.,f));
  vec3 pr=(uSunCol*.10*(.5+jn)+uAmbUp*.62+uHorizon*.12)*mix(.10,.24,h.x*.6+jn*.4), c=mix(pr,pr*.45,ru); float tr=.25+1.5*h31(ivec3(floor(p/vec2(128.,384.)),5))*h31(ivec3(floor(p/vec2(512.,96.)),6)); vec3 lu=uLampCol*ru*(.16+.10*jn)*mix(1.,tr,perto)+mix(uWinA,uWinB,h.y)*uWin.x*uWin.y*(1.-ru)*(.05+1.6*h.z*h.z*jn)*.75+uCityGlow*.20; float m1=textureLod(uNoise,vec3(p/2304.,.31),log2(max(f/18.,1.))).r, m2=textureLod(uNoise,vec3(p.yx/900.,.77),log2(max(f/7.,1.))).g; lu*=mix(1.,.25+3.2*smoothstep(.36,.72,m1)*(.35+1.3*m2),1.-perto); c+=lu*(.12+1.5*smoothstep(.34,.60,g));
  if(uRio>.5){ float s=abs(rioZ(p.y)-30.*sin(2.*mod(p.x,3072.)*.0020453)-14.*sin(5.*mod(p.x,3072.)*.0020453)), w=smoothstep(64.+f,64.-f,s); w*=min(1.,130./max(f,1.)); c=mix(c,uHorizon*.45+uZenith*.2,w); c+=uLampCol*.8*smoothstep(12.+f,2.,abs(s-68.))*min(1.,10./max(f,1.)); }
  return mix(ceu,c,hazeT(uCam,rd,t)*exp(-t/90000.)); }
// sombras e reflexos calculados a metade da resolução (SOM_FS, REF_FS): cada ponto só aceita os vizinhos que estão à mesma distância
uniform sampler2D tSom, tRef; uniform vec2 uMRes; uniform vec4 uPos;
vec3 luzDaImagem(vec3 c, vec3 rd, float dist){
  vec2 p=vUv*uMRes-.5, i=floor(p), f=p-i; vec2 s=vec2(0.); float w=0.;
  for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 u=(i+vec2(x,y)+.5)/uMRes; vec4 q=texture(tSom,u); float k=((x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)+2e-3)/(.03+abs(unpackD(q.b)-dist)/dist); s+=q.rg*k; w+=k; }
 s/=w; c*=mix(vec3(1.),mix(vec3(s.x),vec3(1.),clamp(c*.55,0.,.6)),uPos.x); c*=1.-s.y*uPos.y;
  // reflexos: só no chão e na água, e juntando 4x4 vizinhos, que é o que o asfalto rugoso faz à luz
  if(uPos.z>0.&&dist<260.&&uCam.y+rd.y*dist<.12){ vec4 e=vec4(0.); w=0.; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 u=vUv+(vec2(x,y)*2.-1.)*vec2(.85,1.35)/uMRes; float k=1./(.05+abs(unpackD(texture(tSom,u).b)-dist)/dist); e+=texture(tRef,u)*k; w+=k; } e*=uPos.z/w; c=c*(1.-e.a)+e.rgb; }
  return c; }
vec3 comp(vec4 s, vec3 rd){
  float a=s.a, dist=unpackD(a); vec3 c=s.rgb; if(a>2e-4){ if(uPos.x+uPos.y+uPos.z>0.&&dist<900.) c=luzDaImagem(c,rd,dist); float T=hazeT(uCam,rd,dist); c=mix(hazeColor(rd),c,T); if(uAlto.w>0.&&dist>400.&&rd.y<0.&&uCam.x+rd.x*dist<uSerra.x){ float k=max(uAlt2.x,uAlto.w*(uRio>.5?smoothstep(1750.,2300.,dist):smoothstep(1150.,1480.,dist))); if(k>0.) c=mix(c,chao(rd,hazeColor(rd)),k); } }
  else if(uAlto.w>0.&&rd.y<0.) c=mix(c,chao(rd,c),smoothstep(0.,.6,uAlto.w));
  if(uCyber.x>.001){ float d=min(dist,900.); vec3 g=neonG(uCam+rd*d*.22)*.30+neonG(uCam+rd*d*.55)*.34+neonG(uCam+rd*d*.95)*.36; c+=g*(1.-exp(-d*.0052))*uCyber.z; }
  vec2 p=vUv*uCRes-.5; vec2 i=floor(p), f=p-i; vec4 acc=vec4(0); float w=0.;
  for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 u=(i+vec2(x,y)+.5)/uCRes; float b=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); float ta=texture(tScene,u).a, da=abs(ta-a)/(a+.002); if(ta>5.96&&a<5.96) da=.3; float k=(b+1e-3)/(.03+da); acc+=texture(tCloud,u)*k; w+=k; }
  acc/=w; acc=mix(vec4(0,0,0,1),acc,smoothstep(5.,14.,dist)); return c*acc.a+acc.rgb;
}
void main(){ vec4 s=texture(tScene,vUv); o=vec4(comp(s,rayDir(vUv)),s.a); }`;
// Reconstrução temporal: a cena é desenhada com menos pontos, cada imagem deslocada uma fração de ponto; aqui juntam-se as
// anteriores, seguindo o movimento, até à resolução do ecrã. tCur: cor + profundidade; tHist: cor + peso acumulado.
// luz tirada da própria imagem. uPos: x cantos escuros, y sombras de contacto, z reflexos
const IMG = /* glsl */`${COMMON}${RAY}
in vec2 vUv; out vec4 o; uniform sampler2D tScene; uniform vec2 uRes; uniform float uPix, uQuadro; uniform mat4 uVP; uniform vec4 uPos;
float ig(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float fd(vec2 u){ return unpackD(texelFetch(tScene,ivec2(u*uRes),0).a); }
vec3 em(vec2 u){ u=(floor(u*uRes)+.5)/uRes; return rayDir(u)*fd(u); }
vec3 normalD(vec2 u, vec3 P){ vec2 e=1./uRes; vec3 a=em(u+vec2(e.x,0.))-P, b=P-em(u-vec2(e.x,0.)), c=em(u+vec2(0.,e.y))-P, d=P-em(u-vec2(0.,e.y)); vec3 X=dot(a,a)<dot(b,b)?a:b, Y=dot(c,c)<dot(d,d)?c:d; return normalize(cross(X,Y)); }
bool fora(vec4 h, vec2 u){ return h.w<=0.||any(lessThan(u,vec2(0.)))||any(greaterThanEqual(u,vec2(1.))); }`;
const SOM_FS = /* glsl */`${IMG}
float cantos(vec2 u0, vec3 P, vec3 N, float dist, float j){ // quanto céu está tapado à volta de cada ponto: 8 leituras em espiral
  float r=min(.55+.030*dist,9.), px=min(r/(dist*uPix),uRes.y*.16); if(px<2.) return 1.; float s=0.; for(int i=0;i<8;i++){ float k=(float(i)+fract(j*7.13+.5))/8., a=(float(i)*2.4+j*6.2832); vec2 u=clamp(u0+vec2(cos(a),sin(a))*px*(k*k*.92+.05)/uRes,vec2(0.),vec2(.9999)); vec3 v=em(u)-P; float d2=dot(v,v); s+=max(0.,dot(v,N)/sqrt(d2+1e-5)-.10)*smoothstep(r*r*1.6,r*r*.1,d2); }
  return clamp(1.-s/8.*2.1,0.,1.); }
float contacto(vec3 P, vec3 N, float dist, float j){ // um passeio curto em direção ao sol
  if(dot(N,uSunDir)<.04) return 0.; float L=min(.7+.055*dist,14.); vec3 O=P+N*(.012+.0022*dist); for(int i=0;i<9;i++){ float t=L*pow((float(i)+j)/9.,1.6)+.02; vec3 Q=O+uSunDir*t; vec4 h=uVP*vec4(Q,1.); vec2 u=h.xy/h.w*.5+.5; if(fora(h,u)) break; float g=length(Q)-fd(u); if(g>.012+.0016*dist&&g<.35+t*.5+.006*dist) return 1.-.6*t/L; }
  return 0.; }
void main(){ vec2 u=(floor(vUv*uRes)+.5)/uRes; float a=texelFetch(tScene,ivec2(u*uRes),0).a, dist=unpackD(a); o=vec4(1.,0.,a,1.); if(a<=2e-4||dist>900.) return;
  vec3 rd=rayDir(u), P=rd*dist, N=normalD(u,P); if(dot(N,rd)>0.) N=-N; float j=ig(gl_FragCoord.xy+5.588238*mod(uQuadro,64.)), lo=smoothstep(900.,500.,dist);
  if(uPos.x>0.) o.x=mix(1.,cantos(u,P,N,dist,j),lo);
  if(uPos.y>0.&&dist>6.){ float q=dot(uSunCol,vec3(.3,.5,.2)), k=q/(q+dot(uAmbUp+uAmbDn,vec3(.3,.5,.2))*1.6)*smoothstep(.15,.5,q); if(k>.05) o.y=contacto(P,N,dist,j)*k*lo*smoothstep(6.,10.,dist); } }`;
const REF_FS = /* glsl */`${IMG}
vec4 espelho(vec3 P, vec3 R, float j){ // segue o raio refletido pela imagem até bater em alguma coisa
  float t=.25, ta=0.; for(int i=0;i<16;i++){ t=.28*pow(1.48,float(i)+j); vec3 Q=P+R*t; vec4 h=uVP*vec4(Q,1.); vec2 u=h.xy/h.w*.5+.5; if(fora(h,u)) break; float g=length(Q)-fd(u); if(g>0.&&g<(t-ta)*1.6+.4){ for(int k=0;k<5;k++){ float m=(ta+t)*.5; Q=P+R*m; h=uVP*vec4(Q,1.); u=h.xy/h.w*.5+.5; if(length(Q)>fd(u)) t=m; else ta=m; } vec4 s=textureLod(tScene,u,0.); if(s.a<2e-4) break; vec2 q=min(u,1.-u); return vec4(min(s.rgb,vec3(5.)),smoothstep(0.,.10,q.x)*smoothstep(0.,.07,q.y)*smoothstep(140.,70.,t)); } ta=t; } return vec4(0.); }
void main(){ o=vec4(0.); vec2 u=(floor(vUv*uRes)+.5)/uRes; float dist=fd(u); if(dist>260.) return; vec3 rd=rayDir(u), P=rd*dist; if(rd.y>-.002||uCam.x+P.x>=uSerra.x) return;
  float y=P.y+uCam.y, w=uTempo.y*(1.-uTempo.z), F=0.; vec2 p=P.xz+uCam.xz; bool rua=abs(y)<.10&&w>.02, rio=uRio>.5&&y<-5.&&abs(rioZ(p.y))<70.; if(!rua&&!rio) return; vec3 N=normalD(u,P), M=vec3(0.,1.,0.); float j=ig(gl_FragCoord.xy+5.588238*mod(uQuadro,64.)), g=1.-max(-rd.y,0.); vec2 z=vec2(fract(j*17.3),fract(j*31.7))-.5;
  if(rio){ vec2 q=(vec2(n2(p*.9+uTime*.5),n2(p*.9-uTime*.4+7.))-.5)*.07+(vec2(n2(p*2.3-uTime*.9),n2(p*2.3+uTime))-.5)*.03+z*.012; M=normalize(vec3(q.x,1.,q.y)); F=(.05+.95*g*g*g)*.85; }
  else if(abs(N.y)>.9){ float wet=smoothstep(.45-.38*w,.70-.30*w,n2(p*.23)+.25*n2(p*.11)); wet=max(wet,w*.42); float l=smoothstep(90.,12.,dist); vec2 q=((vec2(n2(p*1.3),n2(p*1.3+40.))-.5)*mix(.05,.010,wet)+(vec2(n2(p*3.+uTime*1.7),n2(p*3.-uTime*1.7+9.))-.5)*.016*uTempo.x)*l+z*vec2(.007,.018)*(1.6-wet); M=normalize(vec3(q.x,1.,q.y)); F=(.13+.87*g*g*g)*(.10+.90*wet); }
  F*=smoothstep(260.,190.,dist); if(F<.01) return; vec3 R=reflect(rd,M); R.y=abs(R.y); vec4 e=espelho(P+vec3(0.,.02,0.),R,j); e.a*=F; o=vec4(e.rgb*e.a,e.a); }`;
const TAAU_FS = /* glsl */`${COMMON}
in vec2 vUv; out vec4 o; uniform sampler2D tCur, tHist; uniform vec2 uIn, uOut, uHis, uJit; uniform mat4 uInvN, uPrevVP, uCorpo; uniform vec3 uCamD; uniform vec4 uCorpoC; uniform float uChao, uGuarda;
float mx3(vec3 c){ return max(c.r,max(c.g,c.b)); }
vec3 cod(vec3 c){ c/=1.+mx3(c); return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25))); }
vec3 dec(vec3 y){ vec3 c=clamp(vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z),0.,.985); return c/(1.-mx3(c)); }
vec4 hist(vec2 uv){ // Catmull-Rom em 5 leituras
  vec2 p=uv*uHis, c=floor(p-.5)+.5, f=p-c, w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f), w12=w1+w2, t0=(c-1.)/uHis, t3=(c+2.)/uHis, t12=(c+w2/w12)/uHis;
  vec4 a=texture(tHist,vec2(t12.x,t0.y))*(w12.x*w0.y), b=texture(tHist,vec2(t0.x,t12.y))*(w0.x*w12.y), m=texture(tHist,t12), d=texture(tHist,vec2(t3.x,t12.y))*(w3.x*w12.y), e=texture(tHist,vec2(t12.x,t3.y))*(w12.x*w3.y);
  float k=w12.x*w12.y, s=w12.x*w0.y+w0.x*w12.y+k+w3.x*w12.y+w12.x*w3.y; return vec4(max((a+b+m*k+d+e).rgb/s,0.),m.a); }
void main(){
  vec2 p=vUv*uIn+uJit, c=floor(p), lim=uIn-1.; float r2=uOut.x/uIn.x; r2*=r2; vec3 m1=vec3(0.), m2=vec3(0.), la=vec3(0.), es=vec3(0.); float wl=0., we=0., pr=-1., cf=0.; vec2 q=p; vec3 lo=vec3(9.), hi=vec3(-9.), ex=c.x-p.x+vec3(-.5,.5,1.5), ey=c.y-p.y+vec3(-.5,.5,1.5); ex*=ex; ey*=ey; vec3 ax=exp(-1.6*ex), ay=exp(-1.6*ey), bx3=exp(-1.5*r2*ex), by3=exp(-1.5*r2*ey);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 i=c+vec2(x,y); vec4 s=texelFetch(tCur,ivec2(clamp(i,vec2(0.),lim)),0); vec3 k=cod(s.rgb); float a=ax[x+1]*ay[y+1], b=bx3[x+1]*by3[y+1]; la+=k*a; wl+=a; es+=k*b; we+=b; cf=max(cf,b); m1+=k; m2+=k*k; if(s.a>pr){ pr=s.a; q=i+.5; } lo=min(lo,k); hi=max(hi,k); }
  la/=wl; es/=max(we,1e-5);
  // para onde olhava este ponto na imagem anterior: usa o vizinho mais próximo de quem vê, para os contornos virem inteiros
  vec2 uq=(q-uJit)/uIn; vec4 v=uInvN*vec4(uq*2.-1.,1.,1.); vec3 rel=normalize(v.xyz/v.w)*min(unpackD(pr),4e5), an=rel+uCamD; vec3 dc=rel-uCorpoC.xyz; if(dot(dc,dc)<uCorpoC.w&&rel.y+uCam.y>uChao) an=(uCorpo*vec4(rel,1.)).xyz;
  vec4 h4=uPrevVP*vec4(an,1.); vec2 mv=h4.xy/h4.w*.5+.5-uq, uv=vUv+mv; float vel=length(mv*uOut); bool fora=h4.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)));
  vec4 h=vec4(0.); if(!fora) h=hist(uv); float W=fora?0.:h.a*16.*uGuarda;
  vec3 hc=cod(h.rgb), md=m1/9., sg=sqrt(max(m2/9.-md*md,0.)); float g=mix(1.75,1.25,smoothstep(.5,16.,vel)); vec3 bx=sg*g+vec3(.0015+.02*md.x,.0015,.0015), a=md-bx, b=min(md+bx,hi+sg*.4+.01); b=max(a,b); vec3 e=(b-a)*.5, ce=(a+b)*.5, dv=hc-ce; vec3 z=abs(dv)/max(e,vec3(1e-4)); float ma=mx3(z); if(ma>1.) hc=ce+dv/ma;
  W*=mix(1.,.45,smoothstep(1.2,5.,ma)); float cap=mix(16.,8.,smoothstep(.2,30.,vel)); W=min(W,cap);
  vec3 cur=mix(la,es,smoothstep(1.6,5.,W)); cf=max(cf,.10*smoothstep(2.,0.,W)+.02); if(W<.5) cf=max(cf,.6); float k=cf/(W+cf); vec3 f=dec(mix(hc,cur,k)); o=vec4(f,min(W+cf,cap)/16.);
}`;
const DOWN_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uTx; uniform float uFirst;
vec3 S(vec2 d){ vec3 c=texture(tSrc,vUv+d*uTx).rgb; if(uFirst>.5) c=sao(c); c=min(c,vec3(40.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c/=1.+l*.18; } return c; }
void main(){ vec3 c=S(vec2(0))*4.+S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)); c+=(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,2))+S(vec2(0,-2)))*.5; o=vec4(c/10.,1.); }`;
// junta os níveis do brilho numa só passagem. Cada um lê-se com uma curva suave (B-spline cúbica em 4 leituras), para não se verem os quadrados
const UP_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tB0, tB1, tB2, tB3, tB4; uniform float uW[5];
vec3 S(sampler2D t){ vec2 r=vec2(textureSize(t,0)), p=vUv*r-.5, i=floor(p), f=p-i, g=1.-f, w0=g*g*g/6., w1=(4.+f*f*(3.*f-6.))/6., w3=f*f*f/6., w2=1.-w0-w1-w3, a=w0+w1, b=w2+w3, u=(i-.5+w1/a)/r, v=(i+1.5+w3/b)/r; return (textureLod(t,u,0.).rgb*a.x+textureLod(t,vec2(v.x,u.y),0.).rgb*b.x)*a.y+(textureLod(t,vec2(u.x,v.y),0.).rgb*a.x+textureLod(t,v,0.).rgb*b.x)*b.y; }
void main(){ o=vec4(texture(tB0,vUv).rgb*uW[0]+S(tB1)*uW[1]+S(tB2)*uW[2]+S(tB3)*uW[3]+S(tB4)*uW[4],1.); }`;
const RAYS_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec3 uSp; uniform float uFrame;
void main(){ vec2 d=(uSp.xy-vUv)/22.; float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec2 u=vUv+d*j; vec3 c=vec3(0); float w=1.; for(int i=0;i<20;i++){ vec4 s=texture(tSrc,u); c+=min(sao(s.rgb),vec3(6.))*(1.-smoothstep(.012,.05,s.a))*w; w*=.94; u+=d; } o=vec4(c/20.*uSp.z,1.); }`;
// a um quarto da resolução: halo quente e riscas das luzes fortes; no alfa, a claridade média à volta de cada ponto
const LUZ_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tM, tL, tR; uniform vec4 uPosC; uniform float uRai;
float mx3(vec3 c){ return max(c.r,max(c.g,c.b)); }
vec3 B3(sampler2D t, vec2 uv){ vec2 r=vec2(textureSize(t,0)), p=uv*r-.5, i=floor(p), f=p-i, g=1.-f, w0=g*g*g/6., w1=(4.+f*f*(3.*f-6.))/6., w3=f*f*f/6., w2=1.-w0-w1-w3, a=w0+w1, b=w2+w3, u=(i-.5+w1/a)/r, v=(i+1.5+w3/b)/r; return (textureLod(t,u,0.).rgb*a.x+textureLod(t,vec2(v.x,u.y),0.).rgb*b.x)*a.y+(textureLod(t,vec2(u.x,v.y),0.).rgb*a.x+textureLod(t,v,0.).rgb*b.x)*b.y; }
void main(){ vec3 s=vec3(0.); if(uPosC.x>0.){ vec3 h=B3(tM,vUv); float l=mx3(h); s+=vec3(1.,.30,.09)*l*smoothstep(.55,2.6,l)*.20*uPosC.x; }
  if(uPosC.y>0.){ vec3 r=vec3(0.); float w=0.; for(int i=-7;i<=7;i++){ if(i==0) continue; float x=float(i), k=exp(-abs(x)*.34); vec3 q=texture(tM,vUv+vec2(x*.021+sign(x)*.004,0.)).rgb; q*=smoothstep(.9,3.2,mx3(q)); r+=q*k; w+=k; } s+=r/w*vec3(.67,.85,1.21)*.55*uPosC.y; }
  if(uRai>0.) s+=B3(tR,vUv)*uRai; // os raios vêm com ruído, a um oitavo: a curva suave tira-lhes a trama
  o=vec4(s,dot(B3(tL,vUv),vec3(.25,.6,.15))); }`;
const FINAL_FS = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tHdr, tBloom, tRays; uniform vec4 uGrade, uBloom, uFx; uniform vec3 uLift, uGain; uniform float uTime, uSpeed, uFade, uAspect, uNitidez, uTemF, uTemR; uniform sampler2D tFx; uniform vec2 uRes; uniform sampler2D tL; uniform vec4 uPosB, uPosC; // uPosB: relevo local, nitidez, grão, cor; uPosC: halo quente, riscas, raios de sol
float mx3(vec3 c){ return max(c.r,max(c.g,c.b)); }
vec3 apC(vec3 c){ c=max(c,0.)*1.9; return sqrt(c/(1.+mx3(c))); } vec3 apI(vec3 c){ c*=c; return c/max(1.-mx3(c),.004)/1.9; }
// nitidez que se adapta: onde já há contraste puxa menos, e nunca passa do que existe à volta
vec3 nitido(vec2 u, vec2 e, float k){ vec3 m=apC(texture(tHdr,u).rgb), a=apC(texture(tHdr,u+vec2(e.x,0.)).rgb), b=apC(texture(tHdr,u-vec2(e.x,0.)).rgb), c=apC(texture(tHdr,u+vec2(0.,e.y)).rgb), d=apC(texture(tHdr,u-vec2(0.,e.y)).rgb); vec3 lo=min(min(a,b),min(c,d)), hi=max(max(a,b),max(c,d)); vec3 q=max(-lo/(4.*hi+1e-3),(1.-hi)/(4.*lo-4.-1e-3)); float w=max(-.1875,min(max(q.r,max(q.g,q.b)),0.))*k; float n=abs((a.g+b.g+c.g+d.g)*.25-m.g)/max(max(hi.g,m.g)-min(lo.g,m.g),1e-3); w*=1.-.5*clamp(n,0.,1.); return apI(clamp((m+(a+b+c+d)*w)/(1.+4.*w),0.,.997)); }
vec3 tm(vec3 x){ const float A=.22,B=.30,C=.10,D=.20,E=.012,F=.30; x*=1.9; vec3 n=((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F; const float W=9.; const float wd=((W*(A*W+C*B)+D*E)/(W*(A*W+B)+D*F))-E/F; return n/wd; }
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 c=vUv-.5; float r2=dot(c*vec2(uAspect,1.),c*vec2(uAspect,1.)); vec3 col;
  float ca=mix(.0011,.0007*smoothstep(.10,.9,r2),step(.001,uPosB.y))+uSpeed*.0016*r2*2.; vec2 dv=c*ca*2., e=1./uRes;
  float ra=smoothstep(.05,.6,r2)*uSpeed*.036, px=length(c*uRes)*ra;
  if(px>.6){ int n=px<8.?4:8; float fn=float(n); vec3 w=vec3(0.); col=vec3(0.); float j=hs(gl_FragCoord.xy+fract(uTime)*61.); for(int i=0;i<n;i++){ float k=(float(i)+j)/fn, s=float(i)/(fn-1.); vec3 q=i==0?vec3(.35,1.,.35):vec3(.25+1.5*(1.-s),1.,.25+1.5*s); vec2 u=vUv-c*k*ra+dv*(1.-2.*s); col+=texture(tHdr,u).rgb*q; w+=q; } col/=w;
    float cn=smoothstep(.30,.02,r2*uSpeed); if(cn>.01){ const vec3 L=vec3(.25,.6,.15); vec3 m=texture(tHdr,vUv).rgb; float a=dot(texture(tHdr,vUv+vec2(e.x,0.)).rgb,L), b=dot(texture(tHdr,vUv-vec2(e.x,0.)).rgb,L), g=dot(texture(tHdr,vUv+vec2(0.,e.y)).rgb,L), d=dot(texture(tHdr,vUv-vec2(0.,e.y)).rgb,L), l0=dot(m,L), l1=clamp(l0+(l0*4.-a-b-g-d)*uNitidez*1.3,min(l0,min(min(a,b),min(g,d))),max(l0,max(max(a,b),max(g,d)))); col*=mix(1.,(l1+1e-4)/(l0+1e-4),cn); }
    if(px<3.&&uPosB.y>0.) col=mix(nitido(vUv,e,uPosB.y),col,smoothstep(.6,3.,px)); }
  else if(uPosB.y>0.){ col=nitido(vUv,e,uPosB.y); if(ca*uRes.x*sqrt(r2)>.4){ col.r+=texture(tHdr,vUv+dv).r-texture(tHdr,vUv).r; col.b+=texture(tHdr,vUv-dv).b-texture(tHdr,vUv).b; col=max(col,0.); } }
  else { vec3 m=texture(tHdr,vUv).rgb; col=vec3(texture(tHdr,vUv+dv).r,m.g,texture(tHdr,vUv-dv).b);
    // nitidez contida: só até ao que já existe à volta, para não criar halos
    vec3 n1=texture(tHdr,vUv+vec2(e.x,0.)).rgb, n2=texture(tHdr,vUv-vec2(e.x,0.)).rgb, n3=texture(tHdr,vUv+vec2(0.,e.y)).rgb, n4=texture(tHdr,vUv-vec2(0.,e.y)).rgb; const vec3 L=vec3(.25,.6,.15); float a=dot(n1,L), b=dot(n2,L), g=dot(n3,L), d=dot(n4,L), l0=dot(m,L), lo=min(l0,min(min(a,b),min(g,d))), hi=max(l0,max(max(a,b),max(g,d))); float l1=clamp(l0+(l0*4.-a-b-g-d)*uNitidez,lo,hi); col*=(l1+1e-4)/(l0+1e-4); }
  if(uTemF>.5) col+=texture(tFx,vUv).rgb;
  col=max(sao(col),0.); vec3 bl=texture(tBloom,vUv).rgb; col=mix(col,bl,uBloom.x)+bl*bl/(1.+bl)*.25*uBloom.y; if(uTemR>.5) col+=texture(tRays,vUv).rgb*uFx.x;
  vec4 lu=vec4(0.); if(uPosB.x+uPosC.x+uPosC.y+uPosC.z>0.) lu=texture(tL,vUv);
  if(uPosB.x>0.){ float b=lu.a*1.15, l=dot(col,vec3(.25,.6,.15)), q=log2((l+.012)/(b+.012)); col*=exp2(clamp(q,-2.,2.)*uPosB.x*(q<0.?.24:.40)/(1.+abs(q)*.55)); } // relevo local: afasta cada zona da média à sua volta
  col+=lu.rgb;
  col*=uGrade.x; col=tm(col); 
  float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uGrade.y); col=col*uGain+uLift*(1.-col); 
  col=mix(col,col*col*(3.-2.*col),uGrade.w);
  if(uPosB.w>0.){ float y=dot(col,vec3(.2126,.7152,.0722)); vec3 cc=mix(vec3(y),col,1.06); cc=mix(cc,cc*cc*(3.-2.*cc),.34*smoothstep(.02,.30,y)); cc+=vec3(-.010,.003,.016)*(1.-smoothstep(0.,.42,y))*smoothstep(0.,.08,y)+vec3(.010,.002,-.006)*smoothstep(.45,.95,y); cc=max(cc,0.); col=mix(col,cc,uPosB.w); } // sombras frias, luzes quentes
  col*=1.-uFx.z*.42*smoothstep(.12,.95,r2); 
  col=pow(max(col,0.),vec3(1./2.2)); l=dot(col,vec3(.3,.6,.1));
  float t=floor(uTime*18.); float g=hs(gl_FragCoord.xy*.75+t*17.3)+hs(floor(gl_FragCoord.xy*.5)+t*7.1)-1.; if(uPosB.z>0.) g=mix(g,hs(gl_FragCoord.xy+t*17.3)-.5,.85); col+=g*uFx.y*(1.-.62*uPosB.z)*(1.-.45*l)*(.35+1.1*sqrt(max(l,0.)));
  col*=uFade; o=vec4(col,1.);
}`;
const mat = (fs, u, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;\n' + FSV, fragmentShader: (fs.includes('precision highp') ? '' : 'precision highp float; precision highp sampler3D;\n') + fs, uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending, ...o });

/** efeitos ligados de origem: quase não pesam */
export const LEVES = { nitidez: .85, grao: 1, relevo: 1, cor: 1, halo: 1, riscas: .6, raios: 1 }, PESADOS = { cantos: 1, contacto: 1, reflexos: 1 };
export class Pipeline {
  constructor(canvas) {
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    R.autoClear = false; R.outputColorSpace = T.LinearSRGBColorSpace; R.toneMapping = T.NoToneMapping; R.info.autoReset = false;
    this.noise = makeNoise(64);
    this.cam = new T.PerspectiveCamera(62, 1, .12, 60000); this.scene = new T.Scene(); this.glow = new T.Scene(); this.fx = new T.Scene(); // fx: chuva, neve e riscos, rápidos demais para se juntarem entre imagens this.scene.matrixWorldAutoUpdate = true;
    const V = (v) => ({ value: v }); const W = this.w = { uWind: V(new T.Vector3()), uPl: V(new T.Vector3(0, -999, 0)), uPlTail: V(new T.Vector3(0, -999, 1)) };
    Object.assign(U, { uNit: V(new T.Vector2(1, 0)), uCam: V(new T.Vector3()), uTime: V(0), uNoise: V(this.noise), uMat: V(fazTexturas(R)), uZona: V(fazZonas()), uAcaso: V(fazAcaso()), uShMap: V(null), uShMat: V(new T.Matrix4()), uShP: V(new T.Vector4()) });
    this.inv = V(new T.Matrix4()); this.invN = V(new T.Matrix4()); this.frame = V(0); this.nj = 0; this.jit = new T.Vector2(); this.desvio = new T.Vector2(); this.corpo = { M: new T.Matrix4(), A: new T.Matrix4(), c: new T.Vector4(0, -9999, 0, 0), chao: -1e4, set: false }; this.tS = V(null); this.tC = V(null); this.res = V(new T.Vector2()); this.cres = V(new T.Vector2()); this.prevVP = new T.Matrix4(); this.prevCam = new T.Vector3();
    this.tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.tri.frustumCulled = false; this.fs = new T.Scene(); this.fs.add(this.tri); this.fcam = new T.Camera();
    const sky = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: `precision highp float; in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ vec4 a=uInv*vec4(position.xy,1.,1.); vD=a.xyz/a.w; gl_Position=vec4(position.xy,1.,1.); }`, fragmentShader: SKY_FS, uniforms: { ...U, uInv: this.inv }, depthWrite: false, depthFunc: T.LessEqualDepth, blending: T.NoBlending }));
    sky.frustumCulled = false; sky.renderOrder = 10; this.scene.add(sky); this.ceu = sky;
    this.mCloud = mat(CLOUD_FS, { ...U, ...W, uInv: this.inv, tScene: this.tS, uCRes: this.cres, uFrame: this.frame, uSteps: V(new T.Vector4(26, 0, 0, 0)) });
    this.mTaa = mat(TAA_FS, { ...U, uInv: this.inv, tCur: V(null), tHist: V(null), tScene: this.tS, uPrevVP: V(new T.Matrix4()), uCamD: V(new T.Vector3()), uRes: this.cres, uBlend: V(0) });
    this.mTemp = mat(TAAU_FS, { ...U, tCur: V(null), tHist: V(null), uIn: this.res, uOut: V(new T.Vector2()), uHis: V(new T.Vector2()), uJit: V(this.jit), uInvN: this.invN, uPrevVP: V(new T.Matrix4()), uCorpo: V(this.corpo.M), uCamD: V(new T.Vector3()), uCorpoC: V(this.corpo.c), uChao: V(0), uGuarda: V(0) });
    this.mComp = mat(COMP_FS, { ...U, uInv: this.inv, tScene: this.tS, tCloud: this.tC, uCRes: this.cres, uRes: this.res, uPix: V(.001), uPos: V(new T.Vector4()), tSom: V(null), tRef: V(null), uMRes: V(new T.Vector2()) });
    { const q = { ...U, uInv: this.inv, tScene: this.tS, uRes: this.res, uPix: this.mComp.uniforms.uPix, uVP: V(new T.Matrix4()), uPos: V(new T.Vector4()), uQuadro: this.frame }; this.mSom = mat(SOM_FS, q); this.mRef = mat(REF_FS, q); }
    this.mDown = mat(SAO + DOWN_FS, { tSrc: V(null), uTx: V(new T.Vector2()), uFirst: V(0) }); this.mUp = mat(UP_FS, { tB0: V(null), tB1: V(null), tB2: V(null), tB3: V(null), tB4: V(null), uW: V([.6150, .1463, .0907, .0562, .0918]) });
    this.mLuz = mat(LUZ_FS, { tM: V(null), tL: V(null), tR: V(null), uRai: V(0), uPosC: V(new T.Vector4()) });
    this.mRays = mat(SAO + RAYS_FS, { tSrc: V(null), uSp: V(new T.Vector3()), uFrame: this.frame });
    this.mFinal = mat(SAO + FINAL_FS, { ...U, tHdr: V(null), tBloom: V(null), tRays: V(null), uSpeed: V(0), uFade: V(1), uAspect: V(1), uRes: this.mTemp.uniforms.uOut, uNitidez: V(.22), uTemF: V(0), uTemR: V(0), tFx: V(null), tL: V(null), uPosB: V(new T.Vector4()), uPosC: this.mLuz.uniforms.uPosC });
    this.lightU = { tScene: this.tS, tCloud: this.tC, uRes: this.res, uRight: V(new T.Vector3()), uUp: V(new T.Vector3()), uPx: V(.001) };
    this.quality = { cloud: 3, steps: 26 }; this.scale = .6; this.saida = 1; this.fade = 1; this.luz = 1; this.speed = 0; this.niveis = new Map(); this.saidas = new Map();
    // a composição é a primeira peça da cena das luzes: fica tudo numa só passagem
    this.efeitos({ ...LEVES, ...PESADOS });
    { const q = new T.Mesh(this.tri.geometry, this.mComp); q.frustumCulled = false; q.renderOrder = -1e6; this.glow.add(q); }
  }
  alvo(w, h, L, o = {}) { const t = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o }); L.push(t); return t; }
  /** tamanho do ecrã: refaz tudo. A resolução interna muda-se com escala(), que não deita nada fora */
  resize(w, h, dpr) {
    const R = this.R, pw = Math.max(2, Math.round(w * dpr)), ph = Math.max(2, Math.round(h * dpr)); this.css = [w, h, dpr]; R.setPixelRatio(1); R.setSize(pw, ph, false); this.ow = pw; this.oh = ph;
    for (const M of [this.niveis, this.saidas]) { for (const n of M.values()) for (const t of n.L) t.dispose(); M.clear(); }
    this.cam.aspect = pw / ph; this.reset = true; this.novo = true; this.hist = this.n = null; this.escala(this.scale, this.saida);
  }
  /** tamanho da imagem reconstruída, em fração do ecrã. A história continua: lê-se a do tamanho anterior na primeira imagem */
  poeSaida(o) {
    const w = Math.max(2, Math.round(this.ow * o)), h = Math.max(2, Math.round(this.oh * o)), k = w + 'x' + h; this.saida = o; let n = this.saidas.get(k);
    if (!n) { const L = [], bl = [], bu = []; n = { L, rtT: [this.alvo(w, h, L), this.alvo(w, h, L)], bl, bu, rtR: this.alvo(w >> 3, h >> 3, L) }; let a = w >> 2, b = h >> 2; for (let i = 0; i < 5; i++) { bl.push(this.alvo(a, b, L)); if (!i) bu.push(this.alvo(a, b, L), this.alvo(a, b, L)); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } this.saidas.set(k, n); if (this.saidas.size > 2) { const [v, x] = [...this.saidas].find(([, x]) => x !== n && !x.rtT.includes(this.hist)); for (const t of x.L) t.dispose(); this.saidas.delete(v); } }
    if (this.rtT === n.rtT) return; this.rtT = n.rtT; this.bl = n.bl; this.bu = n.bu; this.rtR = n.rtR; this.hist ||= n.rtT[0]; this.mTemp.uniforms.uOut.value.set(w, h); this.mFinal.uniforms.uNitidez.value = o < .99 ? .34 : .22;
  }
  /** s: pontos desenhados, em fração do ecrã; o: tamanho reconstruído. Cada nível guarda as suas imagens, por isso voltar a um já usado não custa nada */
  escala(s, o = this.saida) {
    this.poeSaida(o);
    const w = Math.max(2, Math.round(this.ow * s)), h = Math.max(2, Math.round(this.oh * s)), q = this.quality, k = w + 'x' + h + '/' + q.cloud; this.scale = s; let n = this.niveis.get(k);
    if (!n) { const L = [], cw = Math.ceil(w / q.cloud), ch = Math.ceil(h / q.cloud); n = { L, w, h, cw, ch, rtS: this.alvo(w, h, L, { depthBuffer: true }), rtC: this.alvo(cw, ch, L), rtH: [this.alvo(cw, ch, L), this.alvo(cw, ch, L)], rtHdr: this.alvo(w, h, L), rtF: this.alvo(w, h, L), rtO: this.alvo((w + 1) >> 1, (h + 1) >> 1, L), rtE: this.alvo((w + 1) >> 1, (h + 1) >> 1, L) }; this.niveis.set(k, n); if (this.niveis.size > 3) { const [v, o] = [...this.niveis].find(([, x]) => x !== n && x !== this.n); for (const t of o.L) t.dispose(); this.niveis.delete(v); } } else { this.niveis.delete(k); this.niveis.set(k, n); }
    if (this.n === n) return; this.n = n; this.pw = w; this.ph = h; this.rtS = n.rtS; this.rtC = n.rtC; this.rtH = n.rtH; this.rtHdr = n.rtHdr; this.rtF = n.rtF; this.rtO = n.rtO; this.rtE = n.rtE; this.mComp.uniforms.uMRes.value.set(n.rtO.width, n.rtO.height); this.res.value.set(w, h); this.cres.value.set(n.cw, n.ch); this.reset = true;
    const r = Math.min(1, s / o); U.uNit.value.set(Math.min(1, r * 1.08), Math.max(-1, Math.log2(r) * .8)); this.fases = Math.min(32, Math.max(8, Math.round(9 / (r * r))));
  }
  /** desenha uma vez cada material, num canto minúsculo e com o formato certo, para nada se compilar nem enviar a meio do voo */
  async aquece(extra, passo) {
    const R = this.R, vistos = new Set(), F = [[], [], []], junta = (g, m, i) => { for (const q of Array.isArray(m) ? m : [m]) { const k = q.uuid + Object.keys(g.attributes).join() + (g.index ? 1 : 0); if (!vistos.has(k)) { vistos.add(k); F[i].push([g, q]); } } };
    [this.scene, this.glow, this.fx].forEach((s, i) => s.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) junta(o.geometry, o.material, i); })); for (const [g, m, i] of extra) junta(g, m, i);
    const c = this.cam, A = [this.rtS, this.rtHdr, this.rtF], S = F.map((L) => { const s = new T.Scene(); s.matrixWorldAutoUpdate = false; for (const [g, m] of L) { const o = new T.Mesh(g, m); o.frustumCulled = false; s.add(o); } return s; }); c.updateMatrixWorld(true);
    // a textura que se está a pintar não pode ser lida ao mesmo tempo: usa a de um alvo parado
    const t0 = this.tS.value, t1 = this.tC.value; this.tS.value = this.rtT[1].texture; this.tC.value = this.rtC.texture;
    for (const s of S) R.compile(s, c); await new Promise((r) => setTimeout(r)); const pronto = () => { const e = R.extensions.get('KHR_parallel_shader_compile'); return !e || R.info.programs.every((p) => p.isReady()); }; for (let i = 0; i < 400 && !pronto(); i++) { passo?.(R.info.programs.filter((p) => p.isReady()).length / R.info.programs.length); await new Promise((r) => setTimeout(r, 16)); }
    const Z = []; for (let i = 0; i < 3; i++) { const v = A[i].viewport.clone(); A[i].viewport.set(0, 0, 4, 4); A[i].scissor.set(0, 0, 4, 4); A[i].scissorTest = true; const T0 = performance.now(); let t = T0;
      for (const o of S[i].children.slice()) { const g = o.geometry, n = g.instanceCount, d = g.drawRange.count; if (n === 0) g.instanceCount = 1; if (d === 0) g.drawRange.count = 3; for (const q of S[i].children) q.visible = q === o; R.setRenderTarget(A[i]); R.render(S[i], c); if (n === 0) g.instanceCount = 0; if (d === 0) g.drawRange.count = 0; if (performance.now() - t > 24) { await new Promise((r) => setTimeout(r)); t = performance.now(); } }
      A[i].viewport.copy(v); A[i].scissor.copy(v); A[i].scissorTest = false; Z.push(S[i].children.length); }
    this.tS.value = t0; this.tC.value = t1; { const t = A[1]; t.viewport.set(0, 0, 4, 4); for (const m of [this.mRays, this.mSom, this.mRef]) this.pass(m, t); t.viewport.set(0, 0, t.width, t.height); } R.setRenderTarget(null); return Z; // os raios, as sombras e os reflexos só se desenham às vezes: prepará-los já
  }
  /** movimento de quem voa entre duas imagens: o ponto do corpo visto agora, onde estava antes. m: matriz 3x4 do osso da anca */
  segue(g, m, chao) { const c = this.corpo, A = this._a ||= new T.Matrix4(); A.set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], m[9], m[10], m[11], 0, 0, 0, 1); (this._g ||= new T.Matrix4()).makeTranslation(g.x, g.y, g.z); A.premultiply(this._g); c.B = A; c.p = g; c.chao = chao; }
  /** efeitos de imagem, cada um de 0 a 1 */
  efeitos(o = {}) { this.ef = o; const g = (k) => o[k] || 0; this.mSom.uniforms.uPos.value.set(g('cantos'), g('contacto'), g('reflexos'), 0); this.mFinal.uniforms.uPosB.value.set(g('relevo'), g('nitidez'), g('grao'), g('cor')); this.mFinal.uniforms.uPosC.value.set(g('halo'), g('riscas'), g('raios'), 0); }
  /** passagem de ecrã inteiro. Limpar antes não é para apagar: nas GPU por blocos evita ler da memória a imagem antiga */
  pass(m, target) { const R = this.R; this.tri.material = m; R.setRenderTarget(target); R.clear(true, false, false); R.render(this.fs, this.fcam); }
  render(shift) {
    const R = this.R, c = this.cam; c.updateProjectionMatrix(); if (this.desvio.x || this.desvio.y) { c.projectionMatrix.elements[8] -= this.desvio.x; c.projectionMatrix.elements[9] -= this.desvio.y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); } c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); R.info.reset();
    // deslocamento desta imagem, em pontos internos (sequência de Halton)
    const hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; }; this.nj = this.nj % this.fases + 1; const jx = hal(this.nj, 2) - .5, jy = hal(this.nj, 3) - .5; this.jit.set(jx, jy); const pE = c.projectionMatrix.elements, rot = new T.Matrix4().extractRotation(c.matrixWorld), rotI = new T.Matrix4().copy(rot).transpose(), vpN = new T.Matrix4().multiplyMatrices(c.projectionMatrix, rotI); this.invN.value.copy(vpN).invert(); pE[8] -= 2 * jx / this.pw; pE[9] -= 2 * jy / this.ph; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    U.uCam.value.copy(c.position); const vp = new T.Matrix4().multiplyMatrices(c.projectionMatrix, rotI); this.inv.value.copy(vp).invert(); this.mSom.uniforms.uVP.value.copy(vp);
    this.frame.value = (this.frame.value + 1) % 4096; const e = c.matrixWorld.elements; this.lightU.uRight.value.set(e[0], e[1], e[2]); this.lightU.uUp.value.set(e[4], e[5], e[6]); this.lightU.uPx.value = this.mComp.uniforms.uPix.value = 2 * Math.tan(c.fov * Math.PI / 360) / this.ph;
    this.mCloud.uniforms.uSteps.value.x = Math.round(this.quality.steps * (1 - .25 * U.uCyber.value.x)); this.antes?.();
    R.setRenderTarget(this.rtS); R.setClearColor(0, 1); R.clear(true, true, false); R.render(this.scene, c); this.calls = R.info.render.calls; this.tris = R.info.render.triangles;
    { const gl = R.getContext(); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); } // ninguém volta a ler esta profundidade: não gastar memória a guardá-la
    this.tS.value = this.rtS.texture; this.pass(this.mCloud, this.rtC);
    const t = this.mTaa.uniforms; t.tCur.value = this.rtC.texture; t.tHist.value = this.rtH[0].texture; const D = this._d ||= new T.Vector3(); D.copy(c.position).sub(this.prevCam); if (shift) D.add(shift); const novo = this.novo || D.lengthSq() > 1e4; t.uPrevVP.value.copy(this.prevVP); t.uCamD.value.copy(D); t.uBlend.value = this.reset ? 0 : .88; this.reset = false;
    this.pass(this.mTaa, this.rtH[1]); this.rtH.reverse(); this.tC.value = this.rtH[0].texture;
    // sombras e reflexos: com a força a zero, ou sem nada molhado por perto, as passagens nem se fazem
    { const e = this.mSom.uniforms.uPos.value, q = this.mComp.uniforms, k = this.luz, T3 = U.uTempo.value, p = c.position, comO = k > 0 && e.x + e.y > 0, comE = k > 0 && e.z > 0 && p.y < 262 && p.x < U.uSerra.value.x + 260 && (T3.y * (1 - T3.z) > .02 || U.uRio.value > .5 && Math.abs(zRio(p.z + U.uOrg.value.w)) < 340);
      q.uPos.value.set(e.x * k, e.y * k, comE ? e.z * k : 0, 0); q.tSom.value = this.rtO.texture; q.tRef.value = this.rtE.texture; if (comO || comE) this.pass(this.mSom, this.rtO); if (comE) this.pass(this.mRef, this.rtE); }
    R.setRenderTarget(this.rtHdr); R.clear(true, false, false); R.render(this.glow, c);
    // junta esta imagem às anteriores, à resolução do ecrã
    { const u = this.mTemp.uniforms, k = this.corpo; u.tCur.value = this.rtHdr.texture; u.tHist.value = this.hist.texture; u.uHis.value.set(this.hist.width, this.hist.height); if (this.hist === this.rtT[1]) this.rtT.reverse(); u.uPrevVP.value.copy(this.prevVP); u.uCamD.value.copy(D); u.uGuarda.value = novo ? 0 : 1; u.uChao.value = k.chao;
      if (k.B) { const p = c.position; if (!k.set) k.A.copy(k.B); if (shift) { k.A.elements[12] -= shift.x; k.A.elements[14] -= shift.z; } const q = this.prevCam, sx = shift ? shift.x : 0, sz = shift ? shift.z : 0, T1 = this._t1 ||= new T.Matrix4(), T2 = this._t2 ||= new T.Matrix4(); T1.makeTranslation(-(q.x - sx), -q.y, -(q.z - sz)); T2.makeTranslation(p.x, p.y, p.z); k.M.copy(T1).multiply(k.A).multiply(this._bi = (this._bi || new T.Matrix4()).copy(k.B).invert()).multiply(T2); k.c.set(k.p.x - p.x, k.p.y - p.y, k.p.z - p.z, 1.35 * 1.35); k.A.copy(k.B); k.set = true; }
      this.pass(this.mTemp, this.rtT[1]); this.rtT.reverse(); this.hist = this.rtT[0]; this.novo = false; this.prevVP.copy(vpN); this.prevCam.copy(c.position); }
    // chuva, neve e riscos: por cima, sem se juntarem entre imagens
    const temF = this.fx.children.some((q) => q.visible); if (temF) { R.setRenderTarget(this.rtF); R.setClearColor(0, 0); R.clear(true, false, false); R.render(this.fx, c); }
    // brilho: começa logo num quarto da resolução (cada leitura junta 2x2 pontos, por isso não salta nenhum)
    let src = this.rtT[0]; for (let i = 0; i < 5; i++) { const m = this.mDown.uniforms, e = i ? 1 : 2; m.tSrc.value = src.texture; m.uTx.value.set(e / src.width, e / src.height); m.uFirst.value = i ? 0 : 1; this.pass(this.mDown, this.bl[i]); src = this.bl[i]; }
    for (let i = 0; i < 5; i++) this.mUp.uniforms['tB' + i].value = this.bl[i].texture; this.pass(this.mUp, this.bu[0]);
    const s = U.uSunDir.value.clone().applyMatrix4(vp), z = -(U.uSunDir.value.dot(new T.Vector3(e[8], e[9], e[10]))); const sp = this.mRays.uniforms.uSp.value; if (z > .05) { const q = new T.Vector4(U.uSunDir.value.x, U.uSunDir.value.y, U.uSunDir.value.z, 0).applyMatrix4(vp); sp.set(q.x / q.w * .5 + .5, q.y / q.w * .5 + .5, Math.min(1, (z - .05) * 2)); } else sp.set(.5, .5, 0); void s;
    // raios de sol: sem sol à frente, ou tapado pelo tempo, a passagem não daria nada
    const comR = sp.z > 0 && U.uFx.value.x > .004; if (comR) { this.mRays.uniforms.tSrc.value = this.rtHdr.texture; this.pass(this.mRays, this.rtR); } const pc = this.mFinal.uniforms.uPosC.value; this.mFinal.uniforms.uTemR.value = comR && !pc.z ? 1 : 0;
    if (pc.x + pc.y + pc.z + this.mFinal.uniforms.uPosB.value.x > 0) { const l = this.mLuz.uniforms; l.tM.value = this.bl[1].texture; l.tL.value = this.bl[4].texture; l.tR.value = this.rtR.texture; l.uRai.value = comR && pc.z ? U.uFx.value.x * (1 + 1.6 * pc.z) : 0; this.pass(this.mLuz, this.bu[1]); }
    const f = this.mFinal.uniforms; f.tHdr.value = this.rtT[0].texture; f.uTemF.value = temF ? 1 : 0; f.tFx.value = this.rtF.texture; f.tBloom.value = this.bu[0].texture; f.tRays.value = this.rtR.texture; f.uSpeed.value = this.speed; f.uFade.value = this.fade; f.uAspect.value = this.ow / this.oh; f.tL.value = this.bu[1].texture; this.pass(this.mFinal, null);
  }
}
