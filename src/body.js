// Malhas e materiais da personagem
import * as T from 'three';
import { COMMON } from './glsl.js';
import bin from '../assets/char.bin'; import tOutfit from '../assets/outfit.jpg'; import tOutN from '../assets/outfit_n.jpg'; import tShoes from '../assets/shoes.jpg'; import tSkin from '../assets/skin.webp'; import tHair from '../assets/hair.webp'; import tLash from '../assets/lashes.webp'; import tEyes from '../assets/eyes.png'; import tBrows from '../assets/brows.webp'; import tSkinM from '../assets/skin_m.webp'; import tHairM from '../assets/hair_m.webp'; import tBrowsM from '../assets/brows_m.webp'; import tHoodN from '../assets/hoodie_n.jpg'; import tGanga from '../assets/ganga.jpg'; import tHeroi from '../assets/heroi.webp'; import tHeroiN from '../assets/heroi_n.webp';
import { parse, corpo, Rig } from './rig.js'; import { punhos } from './punho.js';
import { Coat, Capa } from './cloth.js'; import { Soltos } from './soltos.js'; import { U } from './moods.js';
const VS = /* glsl */`${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec2 uv; out vec3 vP, vN; out vec2 vU; flat out int vK; out vec3 vL; out float vX, vD; out vec3 vT;
uniform vec4 uHairW, uVn; uniform vec3 uFP; out float vH; uniform float uBlink, uEsc, uMus; uniform vec4 uGaze; uniform vec3 uEye[2];
#ifdef PACK
in vec4 position, normal;
#else
in vec3 position, normal;
#endif
#ifdef EXTRA
in float aX;
#endif
#ifdef MORPH
in vec3 aMorph;
#endif
#ifdef SKIN
uniform vec4 uB[OSSOS]; in vec4 aSI, aSW; 
#endif
#ifdef PART
in float aPart;
#endif
void main(){
#ifdef PACK
 vec4 p=vec4(position.xyz+vec3(0,.9,0),1.); vec3 n=normal.xyz; float solto=max(normal.w,0.), mus=position.w*MUSC;
#else
 vec4 p=vec4(position,1.); vec3 n=normal; float solto=0., mus=0.;
#endif
 vec3 q0=p.xyz; vH=0.; vL=q0/uEsc; vX=0.; vD=0.; vT=vec3(0);
#ifdef EXTRA
 vX=aX;
#endif
#ifdef MORPH
 p.xyz+=aMorph*MORPH*uBlink;
#endif
#if KIND==4
 { vec3 e=q0.x>0.?uEye[0]:uEye[1], d=p.xyz-e; float a=uGaze.x, b=uGaze.y, ca=cos(a), sa=sin(a), cb=cos(b), sb=sin(b); d=vec3(d.x,cb*d.y-sb*d.z,sb*d.y+cb*d.z); d=vec3(ca*d.x+sa*d.z,d.y,-sa*d.x+ca*d.z); p.xyz=e+d; n=vec3(n.x,cb*n.y-sb*n.z,sb*n.y+cb*n.z); n=vec3(ca*n.x+sa*n.z,n.y,-sa*n.x+ca*n.z); }
#endif
#if KIND==3
 { vec3 g=vec3(0,-1,-.25)+normalize(vL-vec3(0,1.70,.0))*.35; vT=g-n*dot(g,n); }
#endif
#if defined(PART) && KIND==1
 if(aPart>1.5) p.xyz-=n*.020*smoothstep(.42,.60,vL.y);
#endif
#ifdef SKIN
 // quaterniões duais: a pele roda à volta da articulação sem afunilar; o músculo incha com o esforço
 vec4 d0=vec4(0), d1=vec4(0), r0=uB[int(aSI.x+.5)*3]; vec3 ex=vec3(0), pl=vec3(0), nl=vec3(0); for(int i=0;i<4;i++) ex+=uB[int(aSI[i]+.5)*3+2].xyz*aSW[i]; p.xyz+=n*mus*ex.x*uMus; vD=ex.y;
 #define GIRA(q,v) ((v)+2.*cross((q).xyz,cross((q).xyz,(v))+(q).w*(v)))
 for(int i=0;i<4;i++){ int k=int(aSI[i]+.5)*3; float w=aSW[i]; vH+=w*(abs(aSI[i]-uFP.y)<.5?1.:abs(aSI[i]-uFP.z)<.5?.8:0.); vec4 q=uB[k], e=uB[k+1]; pl+=w*(GIRA(q,p.xyz)+2.*(q.w*e.xyz-e.w*q.xyz+cross(q.xyz,e.xyz))); nl+=w*GIRA(q,n); if(dot(q,r0)<0.) w=-w; d0+=q*w; d1+=e*w; }
 { float l=1./length(d0); d0*=l; d1*=l; } p.xyz=mix(pl,GIRA(d0,p.xyz)+2.*(d0.w*d1.xyz-d1.w*d0.xyz+cross(d0.xyz,d1.xyz)),ex.z); n=normalize(mix(nl,GIRA(d0,n),ex.z));
#if KIND==3
 vT=GIRA(d0,vT);
#endif
#ifdef PACK
 // vento na roupa: encosta-se ao corpo do lado de onde sopra, enche e bate do outro
 if(solto>.01){ float W=length(uVn.xyz); vec3 d=uVn.xyz/max(W,1e-3); float f=dot(n,d), s=smoothstep(.5,15.,W); const vec3 k1=vec3(21.,29.,17.), k2=vec3(-15.,41.,27.); float a1=dot(q0,k1)-uVn.w, a2=dot(q0,k2)-uVn.w*1.37+1.7, amp=solto*(.0012+.0125*s)*smoothstep(-.55,.55,f)*min(1.,W*.12); p.xyz+=n*((sin(a1)*.6+sin(a2)*.4)*amp+solto*s*(f>0.?.017*f:.010*f)); vec3 g=GIRA(d0,(k1*cos(a1)*.6+k2*cos(a2)*.4)*amp); n=normalize(n-(g-n*dot(g,n))); }
#endif
#ifdef EXTRA
#if KIND==3
 { float f=aX*sqrt(aX), ph=uTime*(9.+uHairW.w*20.); vec3 w=uHairW.xyz, q=q0*vec3(38.,31.,35.); w+=length(w)*.55*vec3(sin(ph+q.y+q.z),sin(ph*1.31+q.x),cos(ph*.87+q.y)); w-=n*min(dot(w,n)+.15*length(w),0.); p.xyz+=w*f; }
#endif
#endif
#endif
#ifdef PART
 vK=int(aPart+.5);
#else
 vK=0;
#endif
 vec4 w=modelMatrix*p;
#if defined(PART) && KIND==1
 if(aPart>1.5) w.xyz+=normalize(w.xyz-uCam)*.085*smoothstep(.40,.56,vL.y);
#endif
 vP=w.xyz; vN=n; vU=uv; gl_Position=projectionMatrix*viewMatrix*w;
 // vista de dentro: a câmara só desenha a partir de 12 cm e a manga passa mais perto do que isso. Abaixo de 16 cm a profundidade é comprimida, para o corpo nunca ser cortado
 if(uFP.x>.5&&gl_Position.w<.16) gl_Position.z=-.4483*gl_Position.w-.00828; }`;
const FS = /* glsl */`${COMMON}
in vec3 vP, vN, vL, vT; in vec2 vU; in float vX, vH, vD; uniform vec3 uFP; uniform float uHeroi, uPe, uRabo; uniform vec3 uHairC, uWinA, uCityGlow; uniform vec4 uWin; uniform float uPreto;
#define PRETO (uPreto>.5)
 flat in int vK; uniform sampler2D uMap, uNrm; uniform vec3 uCoat, uRim, uFill; out vec4 o; uniform float uRimK;
vec3 bump(vec3 N, vec3 m, float k){ vec3 dx=dFdx(vP), dy=dFdy(vP); vec2 ux=dFdx(vU), uy=dFdy(vU); vec3 a=cross(dy,N), b=cross(N,dx), t=a*ux.x+b*uy.x, s=a*ux.y+b*uy.y; float q=inversesqrt(max(max(dot(t,t),dot(s,s)),1e-12)); return normalize(mat3(t*q,s*q,N)*vec3(m.xy*k,m.z)); }
// relevo a partir de uma altura em metros
vec3 relevo(vec3 N, float h){ vec3 dx=dFdx(vP), dy=dFdy(vP), a=cross(dy,N), b=cross(N,dx); float d=dot(dx,a); return normalize(abs(d)*N-sign(d)*(dFdx(h)*a+dFdy(h)*b)+N*1e-12); }
// reflexos: céu, horizonte, luz das nuvens em baixo; nas lentes, também o recorte da cidade com janelas
vec3 ceu(vec3 r, bool cidade){ vec3 s=mix(uHorizon*.9+uCityGlow*.22+uAmbUp*.25,uZenith*.8+uAmbUp*.35,smoothstep(-.02,.65,r.y))+uGlowCol*pow(max(dot(r,normalize(uSunDir)),0.),7.); vec3 b=mix(uAmbDn*.5+uBounce*.10,uBounce*.75+uAmbDn*.4,smoothstep(.0,-.6,r.y)); if(!cidade) return mix(b,s,smoothstep(-.12,.16,r.y));
  float a=atan(r.x,r.z)*6.5, i=floor(a), h=.04+.46*h31(ivec3(int(i),3,1)); h*=smoothstep(.0,.10,fract(a))*smoothstep(1.,.90,fract(a)); float m=smoothstep(h+.02,h-.02,r.y); float w=r.y*15.; float j=step(.66,h31(ivec3(int(i),int(floor(w)),7)))*smoothstep(.12,.25,fract(a))*smoothstep(.88,.75,fract(a))*smoothstep(.25,.4,fract(w))*smoothstep(.95,.8,fract(w))*smoothstep(-.25,.02,r.y); return mix(s,b*.45+uWinA*uWin.x*.30*j,m); }
void main(){
#if KIND<2||KIND==8||KIND==11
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
    if(dot(N,V)<0.) N=-N; lum=t.r; float g=n2(vL.xz*vec2(70.,55.)+vL.y*31.); alb=uHairC*mix(.35,1.55,lum)*(.82+.36*g); N=normalize(N+normalize(vT)*(lum-.5)*.9); wrap=.45; rough=1.; rim=.42; float rb=uRabo*smoothstep(-.055,-.085,vL.z)*smoothstep(1.70,1.60,vL.y); alb*=1.+.85*rb; ao=mix(.42,1.,lum)*mix(.62,1.,max(rb,smoothstep(1.50,1.68,vL.y)))*mix(.75,1.,max(rb,vX)); }
#elif KIND==4
  { alb=pow(texture(uMap,vU).rgb,vec3(2.2)); rough=.1; }
#elif KIND==6
  { if(dot(N,V)<0.) N=-N; float s=abs(vU.y-.5); if(uHeroi>.5){ alb=vK==1?vec3(.55,.30,.065):vec3(.0100,.118,.120)*(.8+.2*n2(vU*vec2(300.,40.))); rough=vK==1?.25:.6; couro=vK==1?.9:.2; } else alb=uCoat*.62*(.85+.3*n2(vU*vec2(620.,60.)))*mix(.7,1.,smoothstep(.0,.03,abs(s-.38))); rough=.7; if(PRETO){ alb=vec3(.0105,.0105,.0120)*mix(.6,1.,smoothstep(.0,.03,abs(s-.38))); rough=.50; couro=.5; } }
#elif KIND==8
  { // algodão: canelado nos punhos e na bainha, felpa no resto, forro do capuz mais claro
    float k=dot(uCoat,vec3(.33))/.171; vec3 cor=vec3(.205,.046,.030); if(back) N=-N; if(vK==0) N=bump(N,texture(uNrm,vU).xyz*2.-1.,1.05+1.1*vD); float fe=n2(vL.xy*vec2(420.,390.)+vL.z*300.), me=n2(vL.xy*vec2(47.,95.)+vL.z*60.); alb=cor*k*(.80+.24*fe+.16*me); rough=.95; wrap=.40; rim=.9;
    if(vK==0){ float ax=smoothstep(.10,.03,length(vec2((abs(vL.x)-.19)*.8,vL.y-1.30))); ao*=1.-.35*ax; ao*=mix(.62,1.,smoothstep(.49,.64,vX)); { float k_=smoothstep(.50,.66,vX); rim*=k_; ao*=.72+.28*k_; } if(back){ alb*=.35; ao*=.6; } }
    else if(vK>3){ float a=vU.x*(vK==4?30.:104.), w=fwidth(a), g=(.5+.5*cos(a*6.2832))*smoothstep(.75,.25,w)+.5*smoothstep(.25,.75,w); N=relevo(N,g*(vK==4?.0010:.0013)*smoothstep(.75,.25,w)); alb=cor*k*(1.0+.22*fe)*mix(.66,1.12,g); ao*=smoothstep(.0,.25,vU.y)*.35+.65; if(back) alb*=.4; }
    else if(vK==1){ if(!back&&vX>.30){ alb*=1.12; } float bo=min(vU.x,1.-vU.x); alb*=1.-.40*smoothstep(.0,1.,smoothstep(.006,.0,abs(vU.y-.93)))*step(.5,vX); if(back) ao*=.72; }
    else if(vK==2){ vec2 e=min(vU,1.-vU); float d=min(e.x*.30,e.y*.18); alb*=1.-.42*smoothstep(.0012,.0,abs(d-.0052))-.2*smoothstep(.002,.0,d); }
    else { if(vU.y<.085) discard; alb=vec3(.60,.57,.52)*(.70+.30*sin(vU.y*150.+vU.x*12.6)); rough=.8; } }
#elif KIND==9
  { float l=1.-vU.y; vec3 t=pow(texture(uMap,vec2(vU.x*1.33565,1.-(l*1536.-628.)/908.)).rgb,vec3(2.2)); if(back) N=-N; N=bump(N,texture(uNrm,vU).xyz*2.-1.,.9+1.3*vD); float sj=n2(vec2(vL.x*900.+vL.y*900.,(vL.y-vL.x)*260.)); alb=t*vec3(.80,.86,.98)*(.90+.20*sj)*1.05; rough=.9; rim=.55; float h=(vX-.5)*.12+.018; alb*=1.-.35*smoothstep(.0016,.0,abs(h-.018))-.3*smoothstep(.004,.0,h); if(back) alb*=.4; ao*=mix(.72,1.,smoothstep(.0,.05,abs(vL.x)))*.35+.65; }
#elif KIND==10
  { bool so=vL.y<.0335; if(back) N=-N; float cz=n2(vL.xz*420.+vL.y*300.);
    if(vK==1){ alb=vec3(.50,.48,.44)*(.85+.15*cos(vL.y*900.)*smoothstep(1.5,.5,fwidth(vL.y*900.))); rough=.95; if(uHeroi>.5){ if(vL.y>.118) discard; alb=vec3(.60,.545,.44); } }
    else { float bc=smoothstep(.185,.205,vL.z), sl=smoothstep(.0345,.0335,vL.y); vec3 cano=vec3(.030,.034,.042)*(.8+.4*cz), sola=vec3(.62,.60,.55); float dx=abs(abs(vL.x)-uPe), at=smoothstep(.056,.062,vL.y)*smoothstep(.062,.070,vL.z)*smoothstep(.160,.152,vL.z)*smoothstep(.0255,.0235,dx), fz=vL.z*68.+dx*26.*(mod(floor(vL.z*34.),2.)*2.-1.), cd=smoothstep(.27,.20,abs(fract(vL.z*68.)-.5)); float ft=smoothstep(.0028,.0012,abs(vL.y-.062-smoothstep(.02,.12,vL.z)*.0))*0.; alb=mix(cano,vec3(.60,.58,.53),at*cd); N=relevo(N,at*cd*.0016); alb=mix(alb,sola*.9,bc*.92); rough=.75;
      if(uHeroi>.5){ alb=mix(vec3(.60,.545,.44),vec3(.030,.034,.040),smoothstep(.052,.050,vL.y)*(1.-bc)); alb=mix(alb,vec3(.60,.33,.075),smoothstep(.0022,.0012,abs(vL.y-.053))); sola=vec3(.035,.038,.043); rough=.45; couro=.35; }
      float ri=.5+.5*cos(vL.y*1500.); alb=mix(alb,sola*(.86+.14*ri*smoothstep(1.5,.6,fwidth(vL.y*1500.))),sl); alb*=1.-.45*smoothstep(.0014,.0,abs(vL.y-.0342)); if(sl>.5) rough=.6; } }
#elif KIND==11
  { if(vX<.5) discard; vec3 t=pow(texture(uMap,vU).rgb,vec3(2.2)); if(back) N=-N; N=bump(N,texture(uNrm,vU).xyz*2.-1.,1.); vec2 g=vL.xy*vec2(620.,620.)+vL.z*vec2(400.,-400.); float w=max(fwidth(g.x),fwidth(g.y)), h=(sin(g.x)*sin(g.y))*smoothstep(1.6,.5,w); float ou=smoothstep(.12,.30,t.r-t.b)*smoothstep(.75,.45,t.g); alb=t*(1.+.10*h)*1.02; if(back) alb*=.3; rough=.62; couro=.16+.45*ou; rim=.75; wrap=.3; // pregas finas onde o tecido se dobra
    float pr=sin(vL.y*210.+sin(vL.x*60.)*1.6)*smoothstep(.35,.9,vD); N=relevo(N,pr*.0006); }
#elif KIND==12
  { if(back) N=-N; float wv=n2(vU*vec2(560.,900.)), dr=n2(vU*vec2(46.,5.)); alb=back?vec3(.40,.315,.175)*(.72+.25*wv+.12*dr):vec3(.0095,.088,.092)*(.78+.24*wv+.22*dr); float hem=smoothstep(.0,.014,vU.x)*smoothstep(1.,.986,vU.x)*smoothstep(1.,.984,vU.y); alb=mix(vec3(.50,.29,.075),alb,smoothstep(.3,.6,hem)); rough=.55; couro=.20; wrap=.35; ao=back?.72:1.; ao*=mix(.6,1.,smoothstep(.0,.05,vU.y)); }
#elif KIND==7
  { if(dot(N,V)<0.) N=-N; alb=vec3(.006); rough=.18; rim=.5; }
#else
  { if(back) N=-N; float wv=n2(vU*vec2(620.,380.)); float c=vU.x*36.; alb=uCoat*1.42*(.80+.3*wv)*mix(.86,1.,n2(vU*vec2(14.,3.))); 
    float hem=smoothstep(.985,.975,vU.y)*smoothstep(.0,.012,vU.x)*smoothstep(1.,.988,vU.x); alb*=mix(.72,1.,hem); alb*=mix(.62,1.,smoothstep(.005,.022,vU.y)); if(back) alb*=.46; ao=back?.80:1.;
    if(PRETO){ alb=back?vec3(.0175,.0175,.0205)*(.72+.45*step(.5,fract((vU.x+abs(fract(vU.y*14.)-.5)*.10)*90.))*.5+.2*wv)*mix(.6,1.,hem):vec3(.0135,.0135,.0155)*(.8+.3*wv); alb=mix(vec3(.115,.120,.130),alb,smoothstep(.0,1.,hem)); rough=.60; couro=back?0.:.42; if(back) rim*=.10; } }
#endif
  if(couro>.5){ float g=n2(vU*vec2(260.,210.)), v2=n2(vU*vec2(31.,17.)+7.); vec3 q=vec3(n2(vP.yz*9.+vU*20.),n2(vP.zx*9.+vU*23.+3.),n2(vP.xy*9.+vU*19.+9.))-.5; N=normalize(N+q*.05+(g-.5)*.05*V.yzx+(v2-.5)*.06*V.zxy); }
  vec3 c=lit(alb,N,vP,ao,wrap); float vis=mix(smoothstep(10.,190.,vP.y),1.,.35);
  float fr=pow(1.-max(dot(N,V),0.),3.2); vec3 rimC=uRim;
#if KIND==8 || KIND==9
  fr*=.68*smoothstep(-.34,.14,dot(N,V)); // numa dobra, um ponto virado de costas não é contorno
#endif
  if(PRETO&&KIND!=0){ fr*=.34; rimC=mix(vec3(dot(uRim,vec3(.3,.55,.15))),uRim,.35); } vec3 L=normalize(uSunDir); float tr=pow(max(dot(-V,L),0.),2.);
  c+=rimC*fr*(.10+.55*tr*vis+.28*max(N.y,0.)+.30*max(dot(N,L)*.5+.5,0.)*vis)*rim*ao;
#if KIND==5 || KIND==12
  c+=alb*uSunCol*vis*max(dot(-N,L),0.)*(PRETO?.10:back?.42:.10)*ao; // o sol atravessa um pouco o tecido
#endif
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
  const bruto = parse(bin), D = [corpo(bruto, 0), corpo(bruto, 1)], R = D.map((d) => new Rig(d)), get = bruto.get, group = new T.Group(), M = bruto.meshes, ix = R[0].ix; const L = new T.TextureLoader(), tex = async (u) => { const t = await L.loadAsync(u); t.anisotropy = 4; t.colorSpace = T.NoColorSpace; return t; };
  const [o, on, sh, sk, h, e, bw, ls, skM, hM, bwM, hn, gg, he, hen] = await Promise.all([tOutfit, tOutN, tShoes, tSkin, tHair, tEyes, tBrows, tLash, tSkinM, tHairM, tBrowsM, tHoodN, tGanga, tHeroi, tHeroiN].map(tex)); const white = new T.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); white.needsUpdate = true;
  const esc = [1, D[1].ring.y / D[0].ring.y], pes = R.map((g, i) => (g.head[ix.LeftFoot].x + g.head[ix.LeftToeBase].x) / 2 / esc[i]), olhos = D.map((d) => d.eye.map((v) => new T.Vector3(...v)));
  const face = { uHairW: { value: new T.Vector4() }, uVn: { value: new T.Vector4() }, uBlink: { value: 0 }, uGaze: { value: new T.Vector4() }, uEye: { value: olhos[0] }, uHairC: { value: new T.Vector3(.050, .034, .024) }, uPreto: { value: 0 }, uHeroi: { value: 0 }, uFP: { value: new T.Vector3(0, ix.Head, ix.Neck) }, uEsc: { value: 1 }, uMus: { value: .55 }, uPe: { value: pes[0] }, uRabo: { value: 0 } }, B = { value: R[0].dq };
  const mk = (kind, map, nrm, def, side) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: FS, defines: { KIND: kind, OSSOS: R[0].n * 3, MUSC: bruto.mus.toFixed(4), ...def }, uniforms: { ...U, ...face, uB: B, uMap: { value: map }, uNrm: { value: nrm || white } }, side: side ?? T.FrontSide, ...(def.PONTAS ? { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } : { blending: T.NoBlending }) });
  const SFS = 'precision highp float; out vec4 o; void main(){ o=vec4(1.); }', meshes = [], S = { SKIN: 1, PACK: 1 }, DS = T.DoubleSide;
  /** g: geometria de cada corpo; fatos: em que roupas aparece; mapas: textura de cada corpo */
  const add = (g, m, { late, fatos, mapas, cab } = {}) => { const x = new T.Mesh(g[0], m); x.frustumCulled = false; x.renderOrder = late ? -4 : -5; Object.assign(x.userData, { g, fatos, mapas, cab, main: m }); x.userData.sh = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: SFS, defines: m.defines, uniforms: m.uniforms, side: DS, depthTest: false, depthWrite: false }); group.add(x); meshes.push(x); return x; };
  const guard = new Map(), at = (d, n, norm = false) => { const k = d[0] + '/' + n; if (!guard.has(k)) guard.set(k, new T.BufferAttribute(get(d), n, norm)); return guard.get(k); };
  const geo = (d, troca) => [0, 1].map((s) => { const E = d.s[s] || d.s[1 - s], g = new T.BufferGeometry(), X = troca?.[s]; g.setAttribute('position', X ? X.pos : at(E.pos, 4, true)); g.setAttribute('normal', at(E.nrm, 4, true)); g.setAttribute('uv', at(d.uv, 2, true)); g.setAttribute('aSI', X ? X.si : at(d.si, 4)); g.setAttribute('aSW', X ? X.sw : at(d.sw, 4, true)); if (d.x) g.setAttribute('aX', at(E.x || d.x, 1, true)); g.userData.corte = d.corte; if (E.morph) g.setAttribute('aMorph', at(E.morph, 3, true)); if (d.part) g.setAttribute('aPart', at(d.part, 1)); g.setIndex(at(d.idx, 1)); return g; });
  const junta = (g, p) => { const n = g.attributes.position.count; g.setAttribute('aPart', new T.BufferAttribute(new Uint8Array(n).fill(p), 1)); return g; };
  // casaco comprido: os remates das mangas e o cinto calculam-se sobre a malha de cada corpo
  const casaco = D.map((d, s) => { const O = M.outfit, a = get(O.s[s].pos), n = a.length / 4, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = a[i * 4] / 32767; P[i * 3 + 1] = a[i * 4 + 1] / 32767 + .9; P[i * 3 + 2] = a[i * 4 + 2] / 32767; } const c = { P, UV: Float32Array.from(get(O.uv), (v) => v / 65535), SI: get(O.si).slice(), SW: get(O.sw).slice(), pt: get(O.part) }; c.punho = punhos(R[s], c); const q = new Int16Array(a); for (let i = 0; i < n; i++) { q[i * 4] = P[i * 3] * 32767; q[i * 4 + 1] = (P[i * 3 + 1] - .9) * 32767; q[i * 4 + 2] = P[i * 3 + 2] * 32767; } c.troca = { pos: new T.BufferAttribute(q, 4, true), si: new T.BufferAttribute(c.SI, 4), sw: new T.BufferAttribute(c.SW, 4, true) }; return c; });
  const cinto = (d, c) => { // esconde a passagem entre a parte de cima (pele) e as abas (tecido simulado)
    const r = d.ring, n = r.n, rp = get(r.pos), si = get(r.si), sw = get(r.sw), op = c.P, pt = c.pt, R_ = 4, H = [-.022, -.016, .030, .036], E = [.004, .012, .012, .002], P = [], S0 = [], W0 = [], UV = [], id = [];
    const rad = new Float32Array(n); for (let i = 0; i < n; i++) { const x = rp[i * 3], z = rp[i * 3 + 2] - r.cz, l = Math.hypot(x, z); let m = l; for (let k = 0; k < pt.length; k++) { if (pt[k] > .5) continue; const y = op[k * 3 + 1] - r.y; if (y < -.035 || y > .05) continue; const a = op[k * 3], b = op[k * 3 + 2] - r.cz, q = Math.hypot(a, b); if ((a * x + b * z) / (q * l) > .994 && q < l + .05) m = Math.max(m, q); } rad[i] = m / l; }
    for (let j = 0; j < R_; j++) for (let i = 0; i < n; i++) { const f = (rad[Math.max(0, i - 1)] + rad[i] * 2 + rad[Math.min(n - 1, i + 1)]) / 4, x = rp[i * 3] * f, z = (rp[i * 3 + 2] - r.cz) * f, l = Math.hypot(x, z), g = 1 + E[j] / l; P.push(x * g, r.y + H[j], z * g + r.cz); for (let k = 0; k < 4; k++) { S0.push(si[i * 4 + k]); W0.push(sw[i * 4 + k]); } UV.push(i / (n - 1), j / (R_ - 1)); if (j < R_ - 1 && i < n - 1) { const a = j * n + i, c2 = a + n; id.push(a, a + 1, c2, a + 1, c2 + 1, c2); } }
    return faz(P, UV, S0, W0, id); };
  const faz = (P, UV, S0, W0, id, part) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('aSI', new T.Float32BufferAttribute(S0, 4)); g.setAttribute('aSW', new T.Float32BufferAttribute(W0, 4)); g.setAttribute('aPart', new T.BufferAttribute(new Uint8Array(part || P.length / 3), 1)); g.setIndex(id); g.computeVertexNormals(); return g; };
  /** gola da capa: rolo de tecido ao longo da linha onde prende, com um fecho dourado em cada ponta */
  const gola = (d) => {
    const c = d.capa, n = c.n, p = get(c.pos), nn = get(c.nor), si = get(c.si), sw = get(c.sw), P = [], UV = [], S0 = [], W0 = [], id = [], part = [], K = 7, v = (a, i) => new T.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]), poe = (q, i, a, b, k) => { P.push(q.x, q.y, q.z); UV.push(a, b); part.push(k); for (let m = 0; m < 4; m++) { S0.push(si[i * 4 + m]); W0.push(sw[i * 4 + m]); } };
    for (let i = 0; i < n; i++) { const t = v(p, Math.min(n - 1, i + 1)).sub(v(p, Math.max(0, i - 1))).normalize(), N = v(nn, i).normalize(), b = new T.Vector3().crossVectors(t, N).normalize(), g = .0135 * (.55 + .45 * Math.sin(Math.PI * i / (n - 1))); for (let k = 0; k < K; k++) { const a = k / (K - 1) * 2 * Math.PI; poe(v(p, i).addScaledVector(N, .002 + g * .62 * Math.cos(a)).addScaledVector(b, g * Math.sin(a)), i, i / (n - 1), k / (K - 1), 0); if (i < n - 1 && k < K - 1) { const q = i * K + k; id.push(q, q + K, q + 1, q + 1, q + K, q + K + 1); } } }
    for (const i of [0, n - 1]) { const N = v(nn, i).normalize(), a0 = new T.Vector3().crossVectors(N, new T.Vector3(0, 1, 0)).normalize(), b0 = new T.Vector3().crossVectors(N, a0), o0 = P.length / 3, G = 16, A = [[0, .0125], [.0075, .0115], [.0205, .0085], [.0235, .003], [.024, -.004]]; for (const [r, h] of A) for (let k = 0; k < G; k++) { const a = k / G * 2 * Math.PI; poe(v(p, i).addScaledVector(N, h).addScaledVector(a0, Math.cos(a) * r).addScaledVector(b0, Math.sin(a) * r), i, k / G, r * 40, 1); } for (let j = 0; j < A.length - 1; j++) for (let k = 0; k < G; k++) { const q = o0 + j * G + k, w = o0 + j * G + (k + 1) % G; id.push(q, w, q + G, w, w + G, q + G); } }
    return faz(P, UV, S0, W0, id, part); };
  const MO = bruto.mb.toFixed(4), F = 'PACK', X = { ...S, EXTRA: 1 }, SP = { SKIN: 1, PART: 1 }; void F;
  add(geo(M.skin), mk(0, sk, 0, { ...X, MORPH: MO }), { mapas: [sk, skM] }); const mO = mk(1, o, on, { ...S, PART: 1 }, DS); add(geo(M.outfit, casaco.map((c) => c.troca)), mO, { fatos: [1, 2] }); add(geo(M.fill), mk(1, o, on, { ...S, PART: 1 }, DS), { fatos: [1, 2] }); add(casaco.map((c) => c.punho), mk(1, o, on, { SKIN: 1 }, DS), { fatos: [1, 2] }); add(geo(M.shoes), mk(2, sh, 0, S), { fatos: [1, 2] });
  add(D.map((d, s) => cinto(d, casaco[s])), mk(6, white, 0, SP, DS), { fatos: [1, 2] }); add(geo(M.eyes), mk(4, e, 0, S), { cab: 1 }); add(geo(M.oculos), mk(7, white, 0, X, DS), { fatos: [2], cab: 1 });
  // hoodie, ganga e ténis
  const mH = mk(8, white, hn, { ...X, PART: 1 }, DS), rou = (d, p) => { const g = geo(d); for (const q of g) { if (!d.part) junta(q, p); if (!q.attributes.aX) q.setAttribute('aX', new T.BufferAttribute(new Uint8Array(q.attributes.position.count).fill(255), 1, true)); } return g; };
  add(rou(M.hoodie, 0), mH, { fatos: [0] }); add(rou(M.canelado, 4), mH, { fatos: [0] }); add(rou(M.capuz, 1), mH, { fatos: [0], cab: 1 }); add(rou(M.bolso, 2), mH, { fatos: [0] }); add(rou(M.cordoes, 3), mH, { fatos: [0], cab: 1 }); add(geo(M.ganga), mk(9, gg, hn, X, DS), { fatos: [0] }); add(geo(M.tenis), mk(10, white, 0, { ...S, PART: 1 }, DS), { fatos: [0, 3] });
  add(geo(M.heroi), mk(11, he, hen, X, DS), { fatos: [3] }); add(D.map(gola), mk(6, white, 0, SP, DS), { fatos: [3] });
  // tecidos simulados
  const abas = D.map((d, s) => [new Coat(R[s], d), new Coat(R[s], d, .74, .70, 5, .08), new Capa(R[s], d)]); [[1, 5], [2, 5], [3, 12]].forEach(([f, k], i) => add(abas.map((a) => a[i].geo), mk(k, white, 0, {}, DS), { fatos: [f] }));
  // cabelo, pestanas e sobrancelhas
  const cb = [geo(M.cabeloh)[0], geo(M.cabelom)[1]], sb = [geo(M.browsh)[0], geo(M.browsm)[1]], fio = { ...S, FIO: 1 }; add(cb, mk(3, h, 0, { ...fio, EXTRA: 1 }, DS), { mapas: [h, hM], cab: 1 }); add(cb, mk(3, h, 0, { ...fio, EXTRA: 1, PONTAS: 1 }, DS), { late: 1, mapas: [h, hM], cab: 1 }); add(geo(M.lashes), mk(3, ls, 0, { ...fio, MORPH: MO, LASH: 1, PONTAS: 1 }, DS), { late: 1, cab: 1 }); add(sb, mk(3, bw, 0, { ...fio, LASH: 1, PONTAS: 1 }, DS), { late: 1, mapas: [bw, bwM], cab: 1 });
  const soltos = D.map((d, s) => new Soltos(R[s], d)), est = { s: 0, f: 0 }, COR = [[[.050, .034, .024], [.026, .020, .017]], [[.078, .042, .022], [.034, .022, .016]]];
  /** fato: 0 hoodie e ganga, 1 sobretudo amarelo, 2 sobretudo preto, 3 herói; sexo: 0 homem, 1 mulher. Devolve o esqueleto e os tecidos a simular */
  const vestir = (f = est.f, s = est.s) => {
    est.f = f; est.s = s; B.value = R[s].dq; face.uEye.value = olhos[s]; face.uEsc.value = esc[s]; face.uPe.value = pes[s]; face.uRabo.value = s; face.uPreto.value = f === 2 ? 1 : 0; face.uHeroi.value = f === 3 ? 1 : 0; face.uHairC.value.set(...COR[s][f === 2 ? 1 : 0]); face.uMus.value = [.18, .15, .15, s ? .55 : .85][f];
    for (const m of meshes) { const u = m.userData; m.geometry = u.g[s]; { const c = m.geometry.userData.corte; if (c) m.geometry.setDrawRange(0, f ? Infinity : c); } m.visible = !u.fatos || u.fatos.includes(f); if (u.mapas) u.main.uniforms.uMap.value = u.mapas[s]; } const c = f ? abas[s][f - 1] : null; if (c) c.first = true; soltos[s].first = true; return { rig: R[s], coat: c, soltos: soltos[s] }; };
  const v0 = vestir(0, 0);
  /** vista de dentro: a cabeça, o capuz e o cabelo só existem para a sombra */
  const cab = meshes.filter((m) => m.userData.cab), dentro = (v, f) => { if (!v) return f(); const q = cab.map((m) => m.visible); for (const m of cab) m.visible = false; face.uFP.value.x = 1; f(); face.uFP.value.x = 0; cab.forEach((m, i) => { m.visible = q[i]; }); };
  /** tudo o que tem de estar compilado antes de se voar, em qualquer roupa */
  const aquecer = () => meshes.flatMap((m) => [[m.geometry, m.userData.main, 0], [m.geometry, m.userData.sh, 0]]);
  return { ...v0, group, meshes, face, vestir, dentro, aquecer, est };
}
