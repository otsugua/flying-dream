// Pipeline: cena HDR (alfa = profundidade) → nuvens volumétricas → composição → brilho → grão e cor
import * as T from 'three';
import { COMMON, SKY_FS } from './glsl.js';
import { makeNoise } from './noise3d.js';
import { U } from './moods.js';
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
  vec3 ro=uCam, rd=rayDir(vUv); float T=1.; vec3 L=vec3(0); float sa=texture(tScene,vUv).a; if(sa>.86){ vec2 e=1.6/uCRes; sa=min(min(min(sa,texture(tScene,vUv+vec2(e.x,0.)).a),texture(tScene,vUv-vec2(e.x,0.)).a),min(texture(tScene,vUv+vec2(0.,e.y)).a,texture(tScene,vUv-vec2(0.,e.y)).a)); }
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
vec3 comp(vec4 s, vec3 rd){
  float a=s.a, dist=unpackD(a); vec3 c=s.rgb; if(a>2e-4){ float T=hazeT(uCam,rd,dist); c=mix(hazeColor(rd),c,T); if(uAlto.w>0.&&dist>400.&&rd.y<0.&&uCam.x+rd.x*dist<uSerra.x){ float k=max(uAlt2.x,uAlto.w*(uRio>.5?smoothstep(1750.,2300.,dist):smoothstep(1150.,1480.,dist))); if(k>0.) c=mix(c,chao(rd,hazeColor(rd)),k); } }
  else if(uAlto.w>0.&&rd.y<0.) c=mix(c,chao(rd,c),smoothstep(0.,.6,uAlto.w));
  if(uCyber.x>.001){ float d=min(dist,900.); vec3 g=neonG(uCam+rd*d*.22)*.30+neonG(uCam+rd*d*.55)*.34+neonG(uCam+rd*d*.95)*.36; c+=g*(1.-exp(-d*.0052))*uCyber.z; }
  vec2 p=vUv*uCRes-.5; vec2 i=floor(p), f=p-i; vec4 acc=vec4(0); float w=0.;
  for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec2 u=(i+vec2(x,y)+.5)/uCRes; float b=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y); float ta=texture(tScene,u).a, da=abs(ta-a)/(a+.002); if(ta>.86&&a<.86) da=.3; float k=(b+1e-3)/(.03+da); acc+=texture(tCloud,u)*k; w+=k; }
  acc/=w; acc=mix(vec4(0,0,0,1),acc,smoothstep(5.,14.,dist)); return c*acc.a+acc.rgb;
}
void main(){
  vec4 s=texture(tScene,vUv); vec3 rd=rayDir(vUv); vec2 e=1./uRes; vec4 lo=s, hi=s;
  for(int k=0;k<4;k++){ vec2 d=k==0?vec2(1,1):k==1?vec2(-1,1):k==2?vec2(1,-1):vec2(-1,-1); vec4 q=texture(tScene,vUv+d*e); if(q.a<lo.a) lo=q; if(q.a>hi.a) hi=q; }
  // contornos: o MSAA mistura cor e profundidade; separa as duas camadas antes de aplicar névoa e nuvens
  float r=hi.a-lo.a, m=.12*r; if(r>.10*hi.a+.004&&s.a>lo.a+m&&s.a<hi.a-m) o=vec4(mix(comp(lo,rd),comp(hi,rd),(s.a-lo.a)/r),s.a); else o=vec4(comp(s,rd),s.a);
}`;
const DOWN_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec2 uTx; uniform float uFirst;
vec3 S(vec2 d){ vec3 c=texture(tSrc,vUv+d*uTx).rgb; if(uFirst>.5) c=sao(c); c=min(c,vec3(40.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c/=1.+l*.18; } return c; }
void main(){ vec3 c=S(vec2(0))*4.+S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)); c+=(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,2))+S(vec2(0,-2)))*.5; o=vec4(c/10.,1.); }`;
const UP_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tSrc, tBase; uniform vec2 uTx; uniform float uK;
void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture(tSrc,vUv+vec2(x,y)*uTx).rgb*w; } o=vec4(mix(texture(tBase,vUv).rgb,c/16.,uK),1.); }`;
const RAYS_FS = `in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec3 uSp; uniform float uFrame;
void main(){ vec2 d=(uSp.xy-vUv)/22.; float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec2 u=vUv+d*j; vec3 c=vec3(0); float w=1.; for(int i=0;i<20;i++){ vec4 s=texture(tSrc,u); c+=min(sao(s.rgb),vec3(6.))*(1.-smoothstep(.012,.05,s.a))*w; w*=.94; u+=d; } o=vec4(c/20.*uSp.z,1.); }`;
const FINAL_FS = /* glsl */`
in vec2 vUv; out vec4 o; uniform sampler2D tHdr, tBloom, tRays; uniform vec4 uGrade, uBloom, uFx; uniform vec3 uLift, uGain; uniform float uTime, uSpeed, uFade, uAspect; uniform vec2 uRes;
vec3 tm(vec3 x){ const float A=.22,B=.30,C=.10,D=.20,E=.012,F=.30; x*=1.9; vec3 n=((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F; const float W=9.; const float wd=((W*(A*W+C*B)+D*E)/(W*(A*W+B)+D*F))-E/F; return n/wd; }
float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec2 c=vUv-.5; float r2=dot(c*vec2(uAspect,1.),c*vec2(uAspect,1.)); vec3 col;
  float ca=.0011+uSpeed*.0016*r2*2.; vec2 dv=c*ca*2.;
  if(uSpeed>.02){ col=vec3(0); float j=hs(gl_FragCoord.xy+fract(uTime)*61.); for(int i=0;i<7;i++){ float k=(float(i)+j)/7.; vec2 u=vUv-c*k*uSpeed*.036*smoothstep(.05,.6,r2); col+=vec3(texture(tHdr,u+dv).r,texture(tHdr,u).g,texture(tHdr,u-dv).b); } col/=7.; }
  else col=vec3(texture(tHdr,vUv+dv).r,texture(tHdr,vUv).g,texture(tHdr,vUv-dv).b);
  col=max(sao(col),0.); vec3 bl=texture(tBloom,vUv).rgb; col=mix(col,bl,uBloom.x)+bl*bl/(1.+bl)*.25*uBloom.y; col+=texture(tRays,vUv).rgb*uFx.x;
  col*=uGrade.x; col=tm(col); 
  float l=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(l),col,uGrade.y); col=col*uGain+uLift*(1.-col); 
  col=mix(col,col*col*(3.-2.*col),uGrade.w);
  col*=1.-uFx.z*.42*smoothstep(.12,.95,r2); 
  col=pow(max(col,0.),vec3(1./2.2)); l=dot(col,vec3(.3,.6,.1));
  float t=floor(uTime*18.); float g=hs(gl_FragCoord.xy*.75+t*17.3)+hs(floor(gl_FragCoord.xy*.5)+t*7.1)-1.; col+=g*uFx.y*(1.-.45*l)*(.35+1.1*sqrt(max(l,0.)));
  col*=uFade; o=vec4(col,1.);
}`;
const mat = (fs, u, o = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;\n' + FSV, fragmentShader: (fs.includes('precision highp') ? '' : 'precision highp float; precision highp sampler3D;\n') + fs, uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending, ...o });

export class Pipeline {
  constructor(canvas) {
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    R.autoClear = false; R.outputColorSpace = T.LinearSRGBColorSpace; R.toneMapping = T.NoToneMapping; R.info.autoReset = false;
    this.noise = makeNoise(64);
    this.cam = new T.PerspectiveCamera(62, 1, .12, 60000); this.scene = new T.Scene(); this.glow = new T.Scene(); this.scene.matrixWorldAutoUpdate = true;
    const V = (v) => ({ value: v }); const W = this.w = { uWind: V(new T.Vector3()), uPl: V(new T.Vector3(0, -999, 0)), uPlTail: V(new T.Vector3(0, -999, 1)) };
    Object.assign(U, { uCam: V(new T.Vector3()), uTime: V(0), uNoise: V(this.noise), uMat: V(fazTexturas(R)), uZona: V(fazZonas()), uAcaso: V(fazAcaso()), uShMap: V(null), uShMat: V(new T.Matrix4()), uShP: V(new T.Vector4()) });
    this.inv = V(new T.Matrix4()); this.frame = V(0); this.tS = V(null); this.tC = V(null); this.res = V(new T.Vector2()); this.cres = V(new T.Vector2()); this.prevVP = new T.Matrix4(); this.prevCam = new T.Vector3();
    this.tri = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.tri.frustumCulled = false; this.fs = new T.Scene(); this.fs.add(this.tri); this.fcam = new T.Camera();
    const sky = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: `precision highp float; in vec3 position; uniform mat4 uInv; out vec3 vD; void main(){ vec4 a=uInv*vec4(position.xy,1.,1.); vD=a.xyz/a.w; gl_Position=vec4(position.xy,1.,1.); }`, fragmentShader: SKY_FS, uniforms: { ...U, uInv: this.inv }, depthWrite: false, depthFunc: T.LessEqualDepth, blending: T.NoBlending }));
    sky.frustumCulled = false; sky.renderOrder = 10; this.scene.add(sky); this.ceu = sky;
    this.mCloud = mat(CLOUD_FS, { ...U, ...W, uInv: this.inv, tScene: this.tS, uCRes: this.cres, uFrame: this.frame, uSteps: V(new T.Vector4(26, 0, 0, 0)) });
    this.mTaa = mat(TAA_FS, { ...U, uInv: this.inv, tCur: V(null), tHist: V(null), tScene: this.tS, uPrevVP: V(new T.Matrix4()), uCamD: V(new T.Vector3()), uRes: this.cres, uBlend: V(0) });
    this.mComp = mat(COMP_FS, { ...U, uInv: this.inv, tScene: this.tS, tCloud: this.tC, uCRes: this.cres, uRes: this.res, uPix: V(.001) });
    this.mDown = mat(SAO + DOWN_FS, { tSrc: V(null), uTx: V(new T.Vector2()), uFirst: V(0) }); this.mUp = mat(UP_FS, { tSrc: V(null), tBase: V(null), uTx: V(new T.Vector2()), uK: V(.6) });
    this.mRays = mat(SAO + RAYS_FS, { tSrc: V(null), uSp: V(new T.Vector3()), uFrame: this.frame });
    this.mFinal = mat(SAO + FINAL_FS, { ...U, tHdr: V(null), tBloom: V(null), tRays: V(null), uSpeed: V(0), uFade: V(1), uAspect: V(1), uRes: this.res });
    this.lightU = { tScene: this.tS, tCloud: this.tC, uRes: this.res, uRight: V(new T.Vector3()), uUp: V(new T.Vector3()), uPx: V(.001) };
    this.quality = { cloud: 3, steps: 26, samples: 4 }; this.scale = 1; this.fade = 1; this.speed = 0;
  }
  resize(w, h, dpr) {
    const R = this.R, pw = Math.max(2, Math.round(w * dpr * this.scale)), ph = Math.max(2, Math.round(h * dpr * this.scale)), q = this.quality; this.css = [w, h, dpr];
    R.setPixelRatio(1); R.setSize(pw, ph, false); this.pw = pw; this.ph = ph; for (const t of this.rts || []) t.dispose();
    const rt = (w, h, o = {}) => { const t = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o }); this.rts.push(t); return t; }; this.rts = [];
    this.rtS = rt(pw, ph, { depthBuffer: true, samples: q.samples }); const cw = Math.ceil(pw / q.cloud), ch = Math.ceil(ph / q.cloud); this.rtC = rt(cw, ch); this.rtH = [rt(cw, ch), rt(cw, ch)]; this.rtHdr = rt(pw, ph);
    this.bl = []; this.bu = []; let a = pw >> 1, b = ph >> 1; for (let i = 0; i < 6; i++) { this.bl.push(rt(a, b)); this.bu.push(rt(a, b)); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); } this.rtR = rt(pw >> 2, ph >> 2);
    this.res.value.set(pw, ph); this.cres.value.set(cw, ch); this.cam.aspect = pw / ph; this.mTaa.uniforms.uBlend.value = 0; this.reset = true;
  }
  pass(m, target) { this.tri.material = m; this.R.setRenderTarget(target); this.R.render(this.fs, this.fcam); }
  render(shift) {
    const R = this.R, c = this.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(true); c.matrixWorldInverse.copy(c.matrixWorld).invert(); R.info.reset();
    U.uCam.value.copy(c.position); const rot = new T.Matrix4().extractRotation(c.matrixWorld), vp = new T.Matrix4().multiplyMatrices(c.projectionMatrix, new T.Matrix4().copy(rot).transpose()); this.inv.value.copy(vp).invert();
    this.frame.value = (this.frame.value + 1) % 4096; const e = c.matrixWorld.elements; this.lightU.uRight.value.set(e[0], e[1], e[2]); this.lightU.uUp.value.set(e[4], e[5], e[6]); this.lightU.uPx.value = this.mComp.uniforms.uPix.value = 2 * Math.tan(c.fov * Math.PI / 360) / this.ph;
    this.mCloud.uniforms.uSteps.value.x = Math.round(this.quality.steps * (1 - .25 * U.uCyber.value.x)); this.antes?.();
    R.setRenderTarget(this.rtS); R.setClearColor(0, 1); R.clear(true, true, false); R.render(this.scene, c); this.calls = R.info.render.calls; this.tris = R.info.render.triangles;
    this.tS.value = this.rtS.texture; this.pass(this.mCloud, this.rtC);
    const t = this.mTaa.uniforms; t.tCur.value = this.rtC.texture; t.tHist.value = this.rtH[0].texture; t.uPrevVP.value.copy(this.prevVP); t.uCamD.value.copy(c.position).sub(this.prevCam); if (shift) t.uCamD.value.add(shift); t.uBlend.value = this.reset ? 0 : .88; this.reset = false;
    this.pass(this.mTaa, this.rtH[1]); this.rtH.reverse(); this.prevVP.copy(vp); this.prevCam.copy(c.position); this.tC.value = this.rtH[0].texture;
    this.pass(this.mComp, this.rtHdr); R.setRenderTarget(this.rtHdr); R.render(this.glow, c);
    let src = this.rtHdr; for (let i = 0; i < 6; i++) { const m = this.mDown.uniforms; m.tSrc.value = src.texture; m.uTx.value.set(1 / src.width, 1 / src.height); m.uFirst.value = i ? 0 : 1; this.pass(this.mDown, this.bl[i]); src = this.bl[i]; }
    let up = this.bl[5]; for (let i = 4; i >= 0; i--) { const m = this.mUp.uniforms; m.tSrc.value = up.texture; m.tBase.value = this.bl[i].texture; m.uTx.value.set(1 / up.width, 1 / up.height); m.uK.value = .62; this.pass(this.mUp, this.bu[i]); up = this.bu[i]; }
    const s = U.uSunDir.value.clone().applyMatrix4(vp), z = -(U.uSunDir.value.dot(new T.Vector3(e[8], e[9], e[10]))); const sp = this.mRays.uniforms.uSp.value; if (z > .05) { const q = new T.Vector4(U.uSunDir.value.x, U.uSunDir.value.y, U.uSunDir.value.z, 0).applyMatrix4(vp); sp.set(q.x / q.w * .5 + .5, q.y / q.w * .5 + .5, Math.min(1, (z - .05) * 2)); } else sp.set(.5, .5, 0); void s;
    this.mRays.uniforms.tSrc.value = this.rtHdr.texture; this.pass(this.mRays, this.rtR);
    const f = this.mFinal.uniforms; f.tHdr.value = this.rtHdr.texture; f.tBloom.value = this.bu[0].texture; f.tRays.value = this.rtR.texture; f.uSpeed.value = this.speed; f.uFade.value = this.fade; f.uAspect.value = this.pw / this.ph; this.pass(this.mFinal, null);
  }
}
