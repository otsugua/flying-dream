// GLSL partilhado: ruído, atmosfera, luz
import { AVPONTE } from './rio.js'; import { LOJAS } from './ritmo.js'; import { LUZ_GLSL } from './montras.js';
export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray;
uniform vec3 uCam; uniform float uTime; uniform vec2 uNit; // uNit: escala interna (os filtros contam com a resolução final) e ajuste do nível das texturas
uniform vec3 uSunDir, uSunCol, uZenith, uHorizon, uGlowCol, uAmbUp, uAmbDn, uBounce;
uniform vec4 uHaze;   // densidade base, densidade junto ao solo, altura de escala, início
uniform vec4 uCloud;  // topo, amplitude, cobertura, densidade
uniform vec3 uLampCol;
uniform vec4 uTempo, uCeu; uniform vec3 uRaio; // chuva, molhado, neve no chão, relâmpago | nuvens, escuridão, vento, neve no ar | direção do raio
uniform vec4 uCyber; // cidade elétrica: quanto, altura do clarão, força na névoa, brilho dos painéis
uniform vec4 uCrep, uCrepA, uCrepB, uCrepC; // dia e noite (dia.js): direção do sol no plano, força do crepúsculo, sol que chega à rua | faixas de cor (a quarta parcela é a força)
uniform vec3 uFim; uniform float uNeonD; // onde a cidade se esbate (1/distância) | força dos néons, que de dia quase não se notam
vec3 ledC(float i){ int k=int(i+.5); return k==0?vec3(.10,.80,1.):k==1?vec3(1.,.10,.52):k==2?vec3(1.,.15,.11):k==3?vec3(1.,.50,.10):k==4?vec3(.10,1.,.62):k==5?vec3(.45,.28,1.):vec3(.75,.90,1.); }
float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
#define smoothstep ss
uniform sampler2D uAcaso; // 256 x 256 números ao acaso: uma leitura em vez de dezenas de multiplicações inteiras
ivec2 onde(ivec3 p){ return ivec2(p.x+p.z*73+(p.z>>3),p.y+p.z*151+(p.z>>7))&255; }
float h31(ivec3 p){ return texelFetch(uAcaso,onde(p),0).r; }
vec3 h33(ivec3 p){ return texelFetch(uAcaso,onde(p),0).gba; }
float n2(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.-2.*f); return textureLod(uAcaso,(i+f+.5)/256.,0.).r; } // ruído suave: o filtro da textura faz a mistura
uniform vec2 uOrg; uniform float uLonge; // origem flutuante | quanto se vê da cidade pintada ao longe, que aparece com a altitude
// distância no alfa de 16 bits: o erro cresce com a distância (2 mm a 4 m, 2 cm a 50 m, meio metro a 1 km). O céu é zero
float packD(float d){ return 100./(d+.5); }
float unpackD(float a){ return 100./max(a,2e-5)-.5; }
vec3 hazeColor(vec3 d){
  float s=max(dot(d,uSunDir),0.);
  float y=clamp(d.y,0.,1.), up=pow(y,.55);
  vec3 c=mix(uHorizon,uZenith,up);
  if(uCrep.z>.004){ // crepúsculo: laranja rente ao horizonte, rosa por cima e, do lado contrário, a sombra da terra com a faixa rosada
    float a=.5+.5*dot(d.xz,uCrep.xy)/max(length(d.xz),.25), a2=a*a, h1=(y-.20)/.17, h2=(y-.17)/.085, bx=exp(min(d.y,0.)*4.); // bx: a olhar para baixo há menos ar aceso pelo meio
    c=mix(c,uCrepC.rgb,uCrepC.w*exp(-h2*h2)*(1.-a)*(1.-a)); c*=1.-.30*uCrepC.w*(1.-a)*(1.-a)*exp(-y*16.);
    c=mix(c,uCrepB.rgb,uCrepB.w*exp(-h1*h1)*(.12+.88*a2)*.80);
    c=mix(c,uCrepA.rgb,uCrepA.w*bx*exp(-y*(9.5-3.*a2))*(.05+.95*a2*a2));
  }
  return c+uGlowCol*(pow(s,6.)*.35+pow(s,48.)*.6);
}
// neblina analítica: exponencial em altura + base
float hazeT(vec3 ro, vec3 rd, float t){
  t=max(t-uHaze.w,0.);
  float k=1./uHaze.z, y=max(ro.y,0.), a=exp(-y*k), b=rd.y*k*t;
  float gnd=uHaze.y*a*t*(abs(b)>1e-3?(1.-exp(-clamp(b,-30.,30.)))/b:1.);
  float q=uFim.x*t;
  // com o ar limpo, a cidade só se esbate perto de onde deixa de ser desenhada
  return exp(-uHaze.x*t-min(gnd,30.)-min(q*q*q,30.));
}
// candeeiros periódicos (avenidas ao longo de z, ruas ao longo de x)
uniform float uRio; // 1 na cidade que tem rio
float rioZ(float z){ return mod(z+912.,3072.)-1536.; } // distância ao meio da faixa do rio
float rioR(vec2 p){ float a=mod(p.x,3072.)*.0020453077, s=rioZ(p.y)-30.*sin(2.*a)-14.*sin(5.*a); float d=-sign(s)*(60.*cos(2.*a)+70.*cos(5.*a))*.00204531-18.*cos(3.*a+1.)*.00204531; return (abs(s)-62.-6.*sin(3.*a+1.))/sqrt(1.+d*d); } // a mesma conta está em rio.js (margem)
bool comPonte(float x){ return ((${AVPONTE}u>>uint(mod(floor((x+64.)/128.),24.)))&1u)==1u; }
float gQ=1.; uniform vec4 uApaga; // quarteirão sem luz: meio (x, z) e quanto se apagou
float luzQ(vec2 p){ if(uApaga.z<.001) return 1.; vec2 q=abs(p-uApaga.xy)-vec2(64.,48.); return 1.-uApaga.z*smoothstep(.6,-.6,max(q.x,q.y)); }
float lampAv(vec3 p){
  vec2 q=vec2(abs(mod(p.x+64.,128.)-64.),mod(p.z,96.)); float s=0.;
  float dz=abs(mod(p.z-16.+16.,32.)-16.), dx=q.x-9.6; float h=7.5-min(p.y,6.);
  float r=(dx*dx+dz*dz)/(h*h+4.); s+=1./((1.+r)*(1.+r)); dx=q.x+9.6; r=(dx*dx+dz*dz)/(h*h+4.); s+=1./((1.+r)*(1.+r));
  float z2=min(q.y,96.-q.y), x2=abs(mod(p.x-16.+16.,32.)-16.); 
  dz=z2-5.2; r=(x2*x2+dz*dz)/(h*h+4.); s+=1./((1.+r)*(1.+r));
  return s*exp(-max(p.y-3.,0.)*.11);
}
float lampF(vec3 p){ if(uRio>.5&&abs(rioZ(p.z))<134.){ float r=rioR(p.xz)-4.1, x=mod(p.x,32.)-16., h=7.5-min(p.y,6.); r=(x*x+r*r)/(h*h+4.); return exp(-max(p.y-3.,0.)*.11)/((1.+r)*(1.+r)); } return lampAv(p); }
uniform vec4 uFar, uFarD; // faróis do carro que se conduz: sítio e força | direção no plano, meia distância entre eles
float farol(vec3 p){ vec3 d=p-uFar.xyz; float z=dot(d.xz,uFarD.xy); if(z<.05||z>58.) return 0.; float x=d.x*uFarD.y-d.z*uFarD.x, s=z*.25+.32, e=x-uFarD.z, g=x+uFarD.z; float b=exp(-e*e/(s*s))+exp(-g*g/(s*s))+.22*exp(-x*x/(s*s*7.)); return uFar.w*b*smoothstep(.05,2.6,z)*smoothstep(58.,24.,z)/(1.+z*z*.0035)*smoothstep(.55+z*.05,-.05,d.y); }
float lampField(vec3 p){ return (uFar.w>0.?farol(p):0.)+lampF(p)*luzQ(p.xz); }
// clarão dos néons rente às ruas; muda de cor de zona para zona (igual a zona() em eletrica.js)
uniform sampler2D uZona; // cor por zona, calculada uma vez em texturas.js; repete-se a cada 3072 m
vec3 neonG(vec3 p){ if(uCyber.x<.001) return vec3(0.); return textureLod(uZona,p.xz/3072.,0.).rgb*uCyber.x*uNeonD*exp(-max(p.y,0.)/max(uCyber.y,1.))*luzQ(p.xz); }
#ifndef NEON
#define NEON neonG(p)
#endif
// dentro de uma sala ou de uma carruagem a luz é a de lá: uSala centro e seno/cosseno da frente, uSalaD meias medidas e alturas, uSalaL cor e se há sala
uniform vec4 uSala, uSalaD, uSalaL, uVao, uVaoN;
bool naSala(vec3 p, out float z){ z=0.; if(uSalaL.w<.5) return false; vec2 q=p.xz-uSala.xy; float x=q.x*uSala.w-q.y*uSala.z; z=q.x*uSala.z+q.y*uSala.w; return p.y>uSalaD.z&&p.y<uSalaD.w&&abs(x)<uSalaD.x&&abs(z)<uSalaD.y; }
vec3 lit(vec3 alb, vec3 N, vec3 p, float ao, float wrap){
  float zs; bool sl=naSala(p,zs); if(sl&&uSalaL.w<1.5) return alb*(uSalaL.rgb*(.34+.46*max(N.y,0.)+.26*(1.-abs(N.y)))+(uAmbUp*.55+uHorizon*.25+uBounce*.2)*exp(-(uSalaD.y-zs)*.38)*.7)*ao;
  float vis=mix(smoothstep(10.,190.,p.y),1.,.18+uCrep.w);
  float sun=max((dot(N,uSunDir)+wrap)/(1.+wrap),0.)*vis;
  vec3 amb=mix(uAmbDn,uAmbUp,N.y*.5+.5)*mix(.55,1.,smoothstep(0.,110.,p.y));
  float g=exp(-abs(p.y-uCloud.x)*.014); amb+=uBounce*g*(.62-.38*N.y)+NEON*(.26-.12*N.y);
  if(sl) amb+=uSalaL.rgb*(.34+.42*max(N.y,0.)+.22*(1.-abs(N.y))); // num terraço, a luz das lâmpadas junta-se à da rua
  return alb*(uSunCol*sun+amb*ao);
}
`;
/** quanto de um halo se vê, medido em 9 pontos da profundidade: os tapados nem chegam a ser pintados */
export const VISIVEL = /* glsl */`
uniform sampler2D tScene, tCloud;
float visivel(mat4 VP, vec3 w, vec2 s, float d, float folga, out float nuv){ float v=0.; nuv=1.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec4 c=VP*vec4(w+uRight*float(x)*s.x*.6+uUp*float(y)*s.y*.6,1.); if(c.w<.1){ v+=1.; continue; } vec2 u=clamp(c.xy/c.w*.5+.5,0.,1.); v+=step(d-folga,unpackD(textureLod(tScene,u,0.).a)); if(x==0&&y==0) nuv=textureLod(tCloud,u,0.).a; } return v/9.; }
`;
export const CITY_VS = /* glsl */`
${COMMON}
uniform mat4 modelViewMatrix, projectionMatrix, modelMatrix;
in vec4 aC; // canto (sx,sz) e normal do arco (nx,nz)
in vec4 aF; // y(0/1), recuo(0/1), elevação(0/1), tipo de face
in vec2 aU; // índice de face, t
in vec4 iA, iB, iC; // xyz yaw | w h d r | taper estilo semente parapeito
out vec3 vP; out vec3 vN; out vec2 vU; flat out vec4 vI; flat out vec4 vS; out vec2 vL;
uniform vec2 uCorte; // peças pequenas demais para se verem à distância a que estão: tamanho mínimo por metro
float grande(vec4 b, float s){ float m=max(b.x,b.z), k=sqrt(b.y*m); return s>17.5?k*.6:s>16.5?k:s>14.5&&s<15.5?k*3.:max(k,sqrt(b.x*b.z)); } // a mesma conta está em cityview.js (tam)
void style(int s, float seed, out vec4 a);
void main(){
  { float dc=max(0.,length((modelMatrix*vec4(iA.x,iA.y+iB.y*.5,iA.z,1.)).xyz-uCam)-.5*max(iB.x,max(iB.y,iB.z))); if(grande(iB,iC.y)<dc*uCorte.x*(1.+dc*uCorte.y)){ gl_Position=vec4(2.,2.,2.,1.); return; } }
  float y=aF.x, tap=mix(1.,iC.x,y); float ins=aF.y*min(.45,min(iB.x,iB.z)*.2);
  float mis=iC.y>18.5&&iC.y<19.5?min(iB.y*.9,.4*min(iB.x,iB.z)):0.; // cornijas: a face da frente recua em baixo, para não haver buraco visto da rua
  vec2 hf=iB.xz*.5*tap-ins-mis*(1.-y); float r=min(max(iB.w*tap-ins,0.),min(hf.x,hf.y));
  vec2 l=aC.xy*(hf-r)+aC.zw*r; float c=cos(iA.w), s=sin(iA.w);
  float yy=iA.y+y*iB.y+aF.z*iC.w;
  vec3 w=vec3(iA.x+l.x*c+l.y*s, yy, iA.z-l.x*s+l.y*c);
  vec4 wp=modelMatrix*vec4(w,1.); vP=wp.xyz;
  vec2 n=aC.zw; if(aF.w>2.5) n=-n;
  float slope=((1.-iC.x)*.5*(abs(n.x)*iB.x+abs(n.y)*iB.z)-mis)/max(iB.y,.01);
  vec3 N=aF.w<.5?normalize(vec3(n.x,slope,n.y)):aF.w<2.5?vec3(0,1,0):aF.w>3.5?vec3(0,-1,0):vec3(n.x,0,n.y);
  vN=vec3(N.x*c+N.z*s,N.y,-N.x*s+N.z*c);
  int st=int(iC.y+.5); vec4 a; style(st,iC.z,a);
  vec2 h0=iB.xz*.5; float r0=min(iB.w,min(h0.x,h0.y)); float fi=aU.x; bool arc=mod(fi,2.)>.5;
  float len=arc?1.5708*r0:2.*(mod(fi,4.)<.5?h0.x-r0:h0.y-r0); float nc=max(1.,floor(len/a.x+.5));
  vU=vec2(aU.y*nc+fi*64.,yy); vI=vec4(iC.y,iC.z,len/nc,iA.y+iB.y); vS=vec4(iB.xz,iC.w,iA.y); vL=l;
  if(aF.w<.5&&iA.y<.1&&iC.x>.99&&abs(iA.w)<.001&&iC.y<5.5){ vec2 q=vec2(mod(wp.x,128.),mod(wp.z,96.)); float fo=n.x>.7?113.-q.x:n.x<-.7?q.x-15.:n.y>.7?86.-q.y:n.y<-.7?q.y-10.:0.; if(fo>6.) vS.z=77.; } // traseiras, viradas para dentro do quarteirão: sem lojas
  gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
}
void style(int s, float seed, out vec4 a){ // largura de célula, pé-direito
  a=vec4(3.,3.7,0,0);
  if(s==0) a.xy=vec2(1.65,3.9); else if(s==1) a.xy=vec2(mix(2.7,3.6,fract(seed*7.)),3.6); else if(s==2) a.xy=vec2(mix(2.3,3.1,fract(seed*5.)),3.7);
  else if(s==3) a.xy=vec2(3.2,3.8); else if(s==4) a.xy=vec2(2.9,3.5); else if(s==5) a.xy=vec2(4.4,4.1); else if(s==16) a.xy=vec2(mix(2.5,3.1,fract(seed*7.)),4.1); else if(s==18) a.xy=vec2(9.,2.);
}
`;
export const CITY_FS = /* glsl */`
precision highp float;
#define NEON gNe
vec3 gNe;
${COMMON}
in vec3 vP; in vec3 vN; in vec2 vU; flat in vec4 vI; flat in vec4 vS; in vec2 vL;
uniform vec4 uWin;     // intensidade, fração acesa, saturação, brilho interior
uniform vec3 uWinA, uWinB, uWinC; uniform vec3 uTint; uniform float uDetail;
uniform sampler2DArray uMat;
vec4 mt(float l, vec2 u){ vec4 t=texture(uMat,vec3(u,l),uNit.y); t.xy=t.xy*2.-1.; t.z*=2.; return t; } // relevo, tom (média ~0,9) e máscara
vec4 mtg(float l, vec2 u, vec2 dx, vec2 dy){ vec4 t=textureGrad(uMat,vec3(u,l),dx,dy); t.xy=t.xy*2.-1.; t.z*=2.; return t; }
vec4 suq(float l, vec2 p, vec2 e, vec2 o, float n){ return textureGrad(uMat,vec3((floor(p*n)+.5)/n/e+o,l),dFdx(p)/e*uNit.x,dFdy(p)/e*uNit.x); } // lida em quadrados de 1/n m: textura grossa, de propósito
vec4 su(float l, vec2 u){ return texture(uMat,vec3(u,l),uNit.y); } // sujidade: 12 = escorridos, manchas, falhas, grão | 13 = fendas, óleo, lixo, musgo
uniform vec4 uPeg[24]; // pegadas na neve
// gotas a cair nas poças: anéis que nascem em células aleatórias
vec2 gotas(vec2 p){ vec2 n=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.3:3.1)+float(k)*7.3; ivec2 i=ivec2(floor(q)); float h=h31(ivec3(i,k+40)), t=uTime*1.7+h*9.; vec3 r=h33(ivec3(i,int(floor(t))+k*50)); if(r.z>uTempo.x*.95) continue; vec2 d=fract(q)-.25-.5*r.xy; float l=length(d), a=fract(t), e=l-a*.42; n+=d/max(l,.03)*sin(e*46.)*exp(-e*e*260.)*(1.-a); } return n; }
// camada de neve: devolve cobertura e altera cor e relevo; b = quanto o sítio a segura (0..1)
float neva(vec3 P, float dist, float b, inout vec3 alb, inout vec3 N, float lim){ if(uTempo.z<=.003) return 0.; vec4 t=texture(uMat,vec3(P.xz/5.3,11.)), t2=texture(uMat,vec3(P.xz/1.9+.4,0.)); float m=t.z*.5+n2(P.xz*.31)*.5; float c=smoothstep(0.,.30,uTempo.z*1.45*b-m*.75); vec3 br=vec3(.66,.69,.74)*(.80+.42*t2.z); float pe=0.; vec2 pn=vec2(0.);
  if(dist<24.&&c>.3) for(int i=0;i<24;i++){ vec4 g=uPeg[i]; if(abs(g.y-P.y)>.4) continue; vec2 q=P.xz-g.xz; if(dot(q,q)>.06) continue; float cs=cos(g.w), sn=sin(g.w); q=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs); float r=min(length(q/vec2(.052,.085)-vec2(0.,.65)),length(q/vec2(.040,.055)+vec2(0.,1.35))); float d=smoothstep(1.15,.85,r); pe=max(pe,d); pn+=q*smoothstep(1.5,1.,r)*smoothstep(.6,1.,r)*9.; }
  float br2=step(.992,h31(ivec3(P*90.)))*(1.-smoothstep(3.,12.,dist)); br=br*(1.-pe*.42)+br2*.5; alb=mix(alb,br,c*lim); N=normalize(mix(N,normalize(vec3((t2.xy*2.-1.)*.16+(t.xy*2.-1.)*.20,1.).xzy+vec3(pn.x,0.,pn.y)),c*lim)); return c*lim; }
vec3 rel(vec3 N, vec3 T, vec3 B, vec2 n, float k){ return normalize(N+(T*n.x+B*n.y)*k); }
uniform sampler2D uShMap; uniform mat4 uShMat; uniform vec4 uShP;
out vec4 o;
uniform vec4 uOnda[8]; uniform vec4 uTrem; // ondas nas poças (x,z,início,força) e vidros a tremer (x,y,z,força)
vec3 ondas(vec2 p, float f){ vec2 n=vec2(0.); float k=smoothstep(.30,.06,f); if(k>0.) for(int i=0;i<8;i++){ vec4 w=uOnda[i]; float a=uTime-w.z; if(a>3.||w.w<=0.) continue; vec2 q=p-w.xy; float r=length(q), c=.25+a*3.1, e=r-c; if(abs(e)>2.6) continue; n+=q/max(r,.15)*sin(e*8.5)*exp(-e*e*.9)*exp(-a*1.25)*w.w; } return vec3(n.x,0.,n.y)*k; }
float pulse(float x, float w, float f){ // cobertura filtrada de uma janela centrada na célula
  float a=.5-w*.5; vec2 e=vec2(x-f*.5,x+f*.5); vec2 I=floor(e)*w+clamp(fract(e)-a,0.,w); return clamp((I.y-I.x)/f,0.,1.);
}
// ---- lojas: a mesma conta de ritmo.js (lojaDe, aberta). Devolve género, quanta gente, quanto está aberta; a = números ao acaso da loja
uniform vec4 uHora, uLj[48]; // hora | por lugar de sorteio: género + gente, abertura, duração, quantas abrem hoje
${LUZ_GLSL(LOJAS)}
vec3 loja(int ix, float seed, out vec4 a){ a=texelFetch(uAcaso,onde(ivec3(ix,0,int(seed*8191.)+5)),0); vec4 L=uLj[int(a.r*47.99)]; float tp=floor(L.x), oc=fract(L.x); if(a.a<.11) return vec3(tp,0.,0.); if(L.y<0.) return vec3(tp,oc,1.); if(a.g>=L.w) return vec3(tp,0.,0.); float d=mod(uHora.x-L.y-(a.g-.5)*.7,24.), n=L.z+(a.b-.5)*.8; return vec3(tp,oc,clamp(min(d,n-d)*20.,0.,1.)); }
vec3 estore(float y, vec4 a, float fw, vec4 suj){ float f=fw/.118, w=y/.118, on=mix(.5+.5*cos(w*6.2832),.5,clamp(f*1.5-.25,0.,1.)), k=fract(a.b*7.3); vec3 b=k<.30?vec3(.30,.305,.30):k<.48?vec3(.16,.21,.19):k<.64?vec3(.115,.15,.20):k<.80?vec3(.33,.285,.20):vec3(.22,.085,.060); return b*(.80+.36*suj.a)*(.52+.58*on)*(1.-.45*suj.r); }
#ifndef LONGE
uniform sampler2DArray uMont;
#endif
vec4 room(ivec2 id, int s, float seed){ // rgb emissão, a = acesa
  int sd=int(seed*8191.); vec3 h=h33(ivec3(id,sd)); 
  float row=h31(ivec3(id.y,sd,91)), seg=h31(ivec3((id.x+id.y*3)>>2,id.y,sd+17)), bld=fract(seed*31.7);
  float p=(uWin.y*gQ)*mix(.55,1.5,bld); p*=mix(.35,1.6,step(.42,row)); p=mix(p,step(1.-p*.8,seg),(s==3||s==5)?.7:s==0?.5:.2);
  float on=step(h.x,p); float k=.22+h.y*h.y*1.55; float c=fract(seed*13.1);
  vec3 col=c<.5?uWinA:c<.86?uWinB:uWinC; if(h.z>.8) col=uWinB; else if(h.z<.1) col=uWinA; 
  return vec4(col*k*on,on);
}
uniform vec4 uLuz[8], uLuzC[8]; // néons, semáforos e piscas: posição+força, cor+meia altura
void luzes(vec3 P, vec3 N, vec3 R, float ru, out vec3 dif, out vec3 esp){ dif=esp=vec3(0.); for(int i=0;i<8;i++){ float k=uLuz[i].w; if(k<=0.) break; vec3 q=uLuz[i].xyz-P; float d2=dot(q,q); dif+=uLuzC[i].rgb*k*max(dot(N,q)/sqrt(d2)+.15,0.)*2.1/(d2+2.5); float t=max(dot(q.xz,R.xz),0.)/max(dot(R.xz,R.xz),.002); vec3 x=R*t-q; float dy=max(abs(x.y)-uLuzC[i].w,0.); float s=.05+ru*.5+t*t*(.0008+ru*.010); esp+=uLuzC[i].rgb*k*exp(-dot(x.xz,x.xz)/s-dy*dy/(s*6.+.5))*1.6; } }
vec3 skyRefl(vec3 r){ // reflexo: céu + silhueta vaga da cidade
  vec3 c=hazeColor(normalize(vec3(r.x,abs(r.y)+.02,r.z)));
  float az=atan(r.x,r.z)*9.; float h=.05+.30*n2(vec2(az*1.7,5.3)); float sk=smoothstep(h+.10,h-.08,r.y); 
  c=mix(c,mix(uAmbDn*.6,uBounce,.35)*.7+uHorizon*.25,sk*.8);
  if(uCyber.x>.001){ float z=az*1.3, i=floor(z), f=abs(fract(z)-.5); vec3 q=h33(ivec3(int(i),154,3)); /* 154: dá reflexos de várias cores nas quatro direções das ruas */ float tp=.05+.5*q.y*q.y, wd=.05+.20*q.x*q.x; vec3 L=ledC(q.z<.38?0.:q.z<.62?1.:q.z<.76?2.:q.z<.88?3.:6.); c+=(L*.85+.05)*exp(-f*f/(wd*wd))*smoothstep(tp,tp*.2,abs(r.y))*step(.30,q.x)*(.16+.42*q.y)*uCyber.x; }
  return c;
}
float shadow(vec3 p){
  if(uShP.w<=0.) return 1.; vec4 q=uShMat*vec4(p,1.); vec3 u=q.xyz*.5+.5; if(any(lessThan(u.xy,vec2(.01)))||any(greaterThan(u.xy,vec2(.99)))) return 1.;
  float h=max(uShP.y-p.y,0.), b=(.6+h*.35)/256., s=0.; float a=h31(ivec3(gl_FragCoord.xy,1))*6.28; vec2 d=vec2(cos(a),sin(a))*b;
  for(int i=0;i<6;i++){ s+=texture(uShMap,u.xy+d*(.35+float(i)*.18)).r; d=mat2(-.737,.675,-.675,-.737)*d; } s/=6.;
  return 1.-s*uShP.w*exp(-h*.09);
}
void main(){ gQ=luzQ(vP.xz);
  gNe=neonG(vP); vec3 vT=vec3(-vN.z,0.,vN.x);
  vec3 V=vP-uCam; float dist=length(V); V/=dist; vec3 N=normalize(vN); int s=int(vI.x+.5); float seed=vI.y;
  vec3 alb=vec3(.3), em=vec3(0); float rough=1., ao=1., spec=0.;
  float var=n2(vP.xz*.35+vP.y*.21)*.5+n2(vP.xz*.07-vP.y*.05)*.5;
  bool cl=s==16; if((s<=5||cl) && abs(N.y)<.6){
    float fh=cl?4.1:s==0?3.9:s==1?3.6:s==2?3.7:s==3?3.8:s==4?3.5:4.1; vec2 w; float dep; vec3 wall; float span=0., gloss=.5; float q=fract(seed*17.3);
    if(s==0){ w=vec2(.90,.66); dep=.10; wall=mix(vec3(.07,.08,.095),vec3(.16,.17,.18),q); gloss=1.; }
    else if(s==1){ w=vec2(.58,.55); dep=.42; wall=mix(vec3(.42,.41,.39),vec3(.24,.24,.25),q); }
    else if(s==2){ w=vec2(.56,1.); dep=.55; wall=mix(vec3(.44,.39,.32),vec3(.27,.255,.24),q); span=.36; }
    else if(s==3){ w=vec2(1.,.50); dep=.35; wall=mix(vec3(.34,.34,.35),vec3(.19,.185,.18),q); gloss=.8; }
    else if(cl){ w=vec2(.42,.60); dep=.34; float t=fract(seed*61.7); wall=t<.24?vec3(.47,.42,.32):t<.40?vec3(.50,.385,.21):t<.54?vec3(.45,.31,.24):t<.68?vec3(.40,.405,.385):t<.80?vec3(.36,.39,.33):vec3(.43,.40,.35); gloss=.6; }
    else if(s==4){ w=min(vS.x,vS.y)<1.5?vec2(.001):vec2(.40,.56); dep=.26; wall=mix(vec3(.30,.16,.11),vec3(.38,.29,.21),q); }
    else { w=vec2(.94,.74); dep=.2; wall=vec3(.05,.052,.058); gloss=1.; }
    if(uCyber.x>.001) wall=mix(wall,wall*vec3(.52,.55,.63),uCyber.x);
    // material da parede: cada prédio tem o seu, com cor própria
    float ml=0.; vec2 mu=vec2(vU.x*vI.z,vU.y); float esc=2.4, tom=fract(seed*61.7), kr=.55; vec3 pedra=vec3(.40,.375,.33), arg=vec3(.30,.29,.27);
    if(s==1){ ml=tom<.36?0.:tom<.70?11.:2.; wall=mix(wall,tom<.36?vec3(.36,.36,.355):tom<.53?vec3(.47,.36,.26):tom<.70?vec3(.44,.41,.33):vec3(.43,.39,.32),.72); esc=ml<1.?3.6:ml>10.?4.2:2.4; }
    else if(s==2){ ml=tom<.62?2.:0.; wall=mix(wall,tom<.3?vec3(.47,.40,.30):tom<.62?vec3(.39,.375,.35):vec3(.33,.33,.335),.6); esc=ml<1.?3.6:2.4; }
    else if(s==3){ ml=tom<.45?0.:tom<.75?3.:2.; esc=ml<1.?3.8:ml>2.5?3.2:2.4; kr=ml>2.5?.35:.55; }
    else if(s==4){ ml=1.; esc=1.92; wall=tom<.40?vec3(.36,.155,.095):tom<.62?vec3(.42,.25,.155):tom<.80?vec3(.27,.135,.10):vec3(.40,.34,.26); arg=wall.r>.38?vec3(.33,.31,.28):vec3(.27,.255,.235); kr=.75; }
    else if(cl){ ml=tom>.80||tom<.12?2.:11.; esc=ml<3.?2.4:4.6; kr=.5; pedra=vec3(.47,.44,.375); }
    else { ml=3.; esc=3.2; kr=.3; }
    if(uCyber.x>.001){ float k=uCyber.x; wall=mix(wall,wall*vec3(.46,.49,.57),k); pedra*=1.-.55*k; arg*=1.-.6*k; } vec2 dmx=dFdx(mu)/1.9, dmy=dFdy(mu)/1.9; vec4 mPar=mt(ml,ml==1.?mu/vec2(1.92,1.20):mu/esc); vec4 mEsc=mt(0.,vec2(mu.x*.137+seed*7.,mu.y*.0115+seed*3.)); // mEsc: escorridos verticais, a mesma textura muito esticada
    if(ml==1.) wall=mix(arg,wall,mPar.a); wall*=mPar.z*1.10; if(ml>10.) wall=mix(wall,mix(wall*.72,vec3(.27,.24,.21),.5)*mPar.z,mPar.a*.55*smoothstep(.35,.62,mEsc.a));
    float esco=smoothstep(.50,.78,mEsc.a); wall*=1.-esco*(.16+.22*smoothstep(26.,0.,vI.w-vU.y)); wall*=mix(vec3(.80,.77,.72),vec3(1.),smoothstep(0.,7.+6.*mEsc.a,vU.y));
    float ida=fract(seed*43.1); // quanto o prédio está gasto
#ifdef LONGE
    wall=mix(wall*(.90-.12*ida),vec3(dot(wall,vec3(.32)))*vec3(.92,.96,.95),.26);
#else
    { vec4 sj=suq(12.,mu,vec2(6.3,7.1),seed*vec2(5.,3.),30.), s2=su(12.,mu/vec2(27.,23.)+seed*vec2(3.,9.)); float pe=smoothstep(11.,0.,vU.y); wall=mix(wall,vec3(dot(wall,vec3(.32)))*vec3(.92,.96,.95),.26); wall*=.86+.44*sj.a; wall*=1.-sj.r*(.34+.34*ida); wall*=1.-.42*smoothstep(.50,.86,s2.g)*(.4+.6*ida);
      if(ml!=3.){ float fa=sj.b*smoothstep(.46-.16*ida-.10*pe,.56,s2.g); wall=mix(wall,ml==1.?vec3(.30,.285,.25)*mPar.z:wall*.62+vec3(.045,.040,.034),fa*.72); } else wall=mix(wall,vec3(.17,.075,.035)*(.6+.8*sj.a),smoothstep(.60,.76,sj.g*.6+s2.g*.5)*.6*ida);
      wall=mix(wall,vec3(.050,.062,.034)*(.6+.9*sj.a),smoothstep(.52,.78,sj.g+.40*smoothstep(2.6,0.,vU.y)-.12)*smoothstep(4.5,0.,vU.y)*.72); }
#endif
    vec3 Nw=rel(N,normalize(vT),vec3(0,1,0),mPar.xy,kr); wall*=1.-uTempo.y*(.20+.22*esco);
    if(uTempo.z>.003) wall=mix(wall,vec3(.62,.65,.70),uTempo.z*(.30*smoothstep(.45,.80,mEsc.a+.25*mPar.z-.25)+.75*smoothstep(1.1,.0,vU.y-(.1+mEsc.a*.5))));
    float cw=vI.z; vec2 c=vec2(vU.x,vU.y/fh); if(cl){ vec2 qc=vS.xy*.5-abs(vL); float ca=max(qc.x,qc.y), fy=fwidth(vU.y)+.004, sil=fract(vU.y/.56), jt=smoothstep(.06,.02+fy,min(sil,1.-sil)*.56)*clamp(1.6-fy*14.,0.,1.); float emb=smoothstep(4.12+fy,4.10-fy,vU.y), lg=mod(floor(vU.y/.56),2.)>.5?.95:.62; float cu=vI.w-vU.y>.3?smoothstep(lg+.02,lg-.02,ca)*step(.5,min(vS.x,vS.y))*clamp(1.5-fy*6.,0.,1.):0.; vec3 pe=pedra*mPar.z*(.92+.16*tom); wall=mix(wall,pe,max(cu,emb*.72)); wall*=1.-.42*jt*max(cu,emb); float fx=max(smoothstep(.13+fy,.13-fy,abs(vU.y-4.28)),max(smoothstep(.09+fy,.09-fy,abs(vU.y-12.42)),smoothstep(.30+fy,.30-fy,abs(vI.w-vU.y-.30)))); wall=mix(wall,pe*1.12,fx); wall*=1.-.35*smoothstep(.0,-.25,vU.y-4.15)*smoothstep(-.7,-.25,vU.y-4.15); }
    bool nob=cl&&seed>1.5, cego=vS.z>70.&&vU.y<fh, shop=vU.y<5.2&&vS.w<1.&&vS.z<70.&&!nob; if(shop){ c=vec2(floor(vU.x/64.)*64.+fract(vU.x/64.)*64.*.5,vU.y/5.2); cw*=2.; fh=5.2; w=vec2(.9,.72); dep=.35; span=0.; }
    if(cego){ float hj=h31(ivec3(floor(vU.x),int(seed*977.),5)); w=hj>.80?vec2(.30,.17):vec2(.0001); span=0.; dep=.16; if(ml==3.){ float tj=fract(seed*7.7); wall=tj<.4?vec3(.27,.125,.085):tj<.7?vec3(.25,.24,.22):vec3(.31,.27,.21); vec4 mt2=mt(tj<.4?1.:0.,tj<.4?mu/vec2(1.92,1.20):mu/3.6); if(tj<.4) wall=mix(vec3(.24,.23,.21),wall,mt2.a); wall*=mt2.z*(.75+.4*mEsc.a)*mix(1.,.55,uCyber.x); } wall*=mix(.50,1.,smoothstep(0.,.55,vU.y))*mix(1.,.74,smoothstep(1.25,1.18,vU.y)); }
    vec2 fw=max(vec2(fwidth(vU.x)*(shop?.5:1.),fwidth(vU.y)/fh)*uNit.x,1e-4); fw=min(fw,vec2(8.));
    ivec2 id=ivec2(floor(c)); vec2 f=fract(c);
    // último piso: friso sem janelas
    float top=smoothstep(.9,1.3,(vI.w-vU.y)/1.); 
    float cov=pulse(c.x,w.x,fw.x)*pulse(c.y,w.y,fw.y)*top; float fine=1.-smoothstep(.10,.34,max(fw.x,fw.y)); fine*=uDetail;
    // iluminação das janelas com nível de detalhe hierárquico (evita cintilação ao longe)
    vec2 L=max(log2(fw*1.35),0.); vec4 rm;
    if(max(L.x,L.y)<=0.) rm=room(id,s,seed);
    else { ivec2 l0=ivec2(floor(L)); vec2 t=fract(L); vec4 a=room(ivec2(id.x>>l0.x,id.y>>l0.y),s,seed), b=room(ivec2(id.x>>(l0.x+1),id.y>>l0.y),s,seed);
      rm=mix(a,b,t.x); if(L.y>0.){ a=room(ivec2(id.x>>l0.x,id.y>>(l0.y+1)),s,seed); b=room(ivec2(id.x>>(l0.x+1),id.y>>(l0.y+1)),s,seed); rm=mix(rm,mix(a,b,t.x),t.y); } }
    vec4 la=vec4(0.); vec3 lj=vec3(0.,0.,1.); if(shop){ lj=loja(id.x,seed,la); rm.rgb=LUZL[int(lj.x)]*(1.05+.35*la.b)*smoothstep(0.,.3,lj.z); }
    rm.rgb*=gQ;
    vec3 E1=lit(vec3(1.),N,vP,1.,.1); // luz que chega à fachada: uma conta para parede, vidro, caixilho e pano entre janelas
    float fres=.04+.96*pow(1.-max(dot(-V,N),0.),5.); float tr=0.; vec3 Nt=N; if(uTrem.w>.01){ vec3 q=vP-uTrem.xyz; tr=uTrem.w*exp(-dot(q,q)*.007); if(tr>.004){ Nt=normalize(N+tr*.16*vec3(sin(uTime*61.+float(id.x)*2.7+vP.y*2.3),sin(uTime*73.+float(id.y)*1.9+vP.x*1.1),cos(uTime*57.+float(id.x+id.y)*3.1))); fres=min(1.,fres+tr*.30); rm.rgb*=1.-tr*.45*step(.5,h31(ivec3(id,int(uTime*22.)))); } } if(fine>.5) Nt=normalize(Nt+vec3(h31(ivec3(id,1))-.5,h31(ivec3(id,2))-.5,0.)*.015); vec3 Rf=reflect(V,Nt);
    vec3 glassA=vec3(.02,.025,.03);
    // --- plano médio/longe
    float spd=span>0.?pulse(c.y+.5,span,fw.y):0.;
    vec3 ceuR=skyRefl(Rf), refl=ceuR*(fres*1.1+.10*gloss), colFar=vec3(0.);
#ifdef LONGE
    vec3 Ew=E1;
#else
    vec3 Ew=lit(vec3(1.),Nw,vP,1.,.1);
#endif
    if(fine<.999){ vec3 wl=wall*(.80+.36*var)*Ew; vec3 gl=refl+glassA*E1+rm.rgb*(uWin.x*gQ)*(1.-spd)*(shop?.42:1.); if(shop&&lj.z<1.) gl=mix(gl,estore(vU.y,la,9.,vec4(.2,0.,0.,.5))*Ew,smoothstep(lj.z-.1,lj.z+.1,f.y)); if(spd>0.) gl=mix(gl,wall*.55*E1,spd); if(uTempo.y>.01) wl+=refl*uTempo.y*.30; colFar=mix(wl,gl,cov); }
    vec3 col=colFar;
#ifndef LONGE
    if(fine>0.){ // --- perto: vão recuado e quarto em paralaxe
      vec3 T=normalize(vT); vec3 vt=vec3(dot(V,T),V.y,dot(V,N)); vt.z=min(vt.z,-.02);
      vec2 m=vec2(cw,fh); vec2 p=(f-.5)*m, hw=w*m*.5; if(span>0.) hw.y=1e3; if(w.x>=.999) hw.x=1e3;
      vec2 e=hw-abs(p); bool arq=cl&&(shop||nob&&id.y==0||id.y==1&&fract(seed*19.1)<.55); if(arq&&p.y>hw.y-hw.x*(shop?.55:1.)){ float ra=hw.x, ka=shop?.55:1.; e.y=hw.y-ra*ka+ka*sqrt(max(ra*ra-p.x*p.x,0.))-p.y; } vec2 pj=p; float topo=hw.y, dx=0.; if(shop){ dx=(la.b<.5?-1.:1.)*(hw.x-.72); if(abs(p.x-dx)<.56&&p.y<2.60-m.y*.5&&vS.w>-.5){ p-=vec2(dx,1.36-m.y*.5); hw=vec2(.56,1.20); e=hw-abs(p); arq=false; } } // porta
      vec2 aw=fw*m; float in_=clamp(e.x/aw.x+.5,0.,1.)*clamp(e.y/aw.y+.5,0.,1.)*top;
      // sombra de contacto na parede e juntas
      float joint=smoothstep(.0,.03+fw.y,abs(f.y-.02)); vec3 wc=wall*(.80+.36*var)*mix(.88,1.,joint); vec3 Nc=Nw;
      if(!shop&&(s==4||s==1)){ // verga e peitoril de pedra, com sujidade a escorrer por baixo
        vec2 q=abs(p)-hw; vec4 t2=mtg(2.,mu/1.9+seed,dmx,dmy); float ver=step(q.x,.10)*step(0.,p.y-hw.y)*step(p.y-hw.y,s==4?.26:.12), pei=step(q.x,.09)*step(p.y+hw.y,0.)*step(-.11,p.y+hw.y); float k=max(ver,pei)*clamp(1.4-aw.y*6.,0.,1.); vec3 pc=pedra*t2.z*(.85+.3*tom); pc*=1.+pei*.25*smoothstep(-.05,0.,p.y+hw.y)-ver*.12; wc=mix(wc,pc,k); Nc=normalize(mix(Nc,rel(N,normalize(vT),vec3(0,1,0),t2.xy,.4),k)); float sj=smoothstep(-.11,-.13,p.y+hw.y)*smoothstep(-1.1,-.12,p.y+hw.y)*smoothstep(.06,-.05,q.x)*(.35+.65*mEsc.a); wc*=1.-sj*.34; wc=mix(wc,vec3(.70,.73,.78),uTempo.z*pei*smoothstep(-.075,-.05,p.y+hw.y)); }
      if(cl&&!shop){ // molduras, frontões alternados no andar nobre e varandas de ferro
        vec2 t2=vec2(0.); vec3 pc=pedra*(.95+.1*tom)*mix(.9,1.1,mPar.z); float ka=clamp(1.5-aw.y*7.,0.,1.); vec2 q=abs(p)-hw; float mo=step(max(q.x,q.y),.17); if(arq&&p.y>hw.y-hw.x) mo=step(length(vec2(p.x,p.y-hw.y+hw.x)),hw.x+.17); float fr0=0.; if(id.y==1&&!arq){ float al=p.y-hw.y-.17; float ti=(id.x&1)==0?.42*(1.-abs(p.x)/(hw.x+.30)):.36*sqrt(max(0.,1.-pow(p.x/(hw.x+.30),2.))); fr0=step(0.,al)*step(al,.12+ti)*step(abs(p.x),hw.x+.30); float ve=step(.10,al)*step(al,ti-.02)*step(abs(p.x),hw.x+.12); pc*=1.-.32*ve*fr0; } else { float al=p.y-hw.y-.17; fr0=step(0.,al)*step(al,.13)*step(abs(p.x),hw.x+.28); } float pei=step(q.x,.26)*step(p.y+hw.y,0.)*step(-.16,p.y+hw.y); float k=max(max(mo,fr0),pei)*ka*step(0.,max(q.x,q.y)+(arq?9.:0.)); wc=mix(wc,pc,k); float so=step(q.x,.30)*smoothstep(-.42,-.17,p.y+hw.y)*step(p.y+hw.y,-.16)+step(abs(p.x),hw.x+.17)*smoothstep(-.14,0.,p.y-hw.y-.0)*0.; wc*=1.-.38*so*ka; wc=mix(wc,vec3(.70,.73,.78),uTempo.z*max(pei,0.)*smoothstep(-.09,-.05,p.y+hw.y)); }
      if(s==0||s==5){ wc+=.02; }
      if(shop){ float fa=p.y-hw.y; vec3 fc=h33(ivec3(id.x>>1,int(seed*77.),5)); vec3 cc=fc.x<.3?vec3(.07,.10,.09):fc.x<.55?vec3(.17,.05,.04):fc.x<.8?vec3(.05,.07,.13):vec3(.20,.15,.07); wc=mix(wc,cc*mPar.z,step(0.,fa)*.9); wc*=mix(1.,.55,smoothstep(.05,.0,abs(fa-.03))); } vec3 wn=wc*(dot(Nc-Nw,Nc-Nw)<1e-6?Ew:lit(vec3(1.),Nc,vP,1.,.1));
      float tg=dep/-vt.z; vec2 p2=p+vt.xy*tg; vec2 over=abs(p2)-hw; vec3 inside;
      if(max(over.x,over.y)>0.){ // ombreira
        vec2 tt=(sign(vt.xy)*hw-p)/(abs(vt.xy)+1e-5)*sign(vt.xy); tt=max(tt,0.); if(abs(vt.x)<1e-4) tt.x=1e5; if(abs(vt.y)<1e-4) tt.y=1e5; bool sx=tt.x<tt.y; vec3 rn=sx?-sign(vt.x)*T:vec3(0,-sign(vt.y),0);
        float dd=clamp(min(tt.x,tt.y)*-vt.z/dep,0.,1.); inside=lit(wall*(.8+.3*var),rn,vP,mix(.75,.4,dd),.1)+rm.rgb*(uWin.x*gQ)*.12*dd;
      } else {
        float g2=span>0.?step(abs(abs(fract((vU.y+vt.y*tg)/fh)-.0)-.0),0.):0.; float fy=fract((vU.y+vt.y*tg)/fh); 
        bool sp=span>0.&&(fy<span*.5||fy>1.-span*.5);
        if(sp){ inside=wall*.42*(.85+.3*var)*E1; float l=smoothstep(.0,.04,abs(fy-span*.5))*smoothstep(0.,.04,abs(fy-1.+span*.5)); inside*=mix(.6,1.,l); }
        else {
#ifdef SALA
          if(shop&&uVao.w>0.&&dot(N.xz,uVaoN.xy)>.9&&abs(dot(vP.xz-uVao.xy,vec2(uVaoN.y,-uVaoN.x)))<cw*.5&&in_>=.5){ vec2 fv=hw-abs(p2); bool po=hw.x<.57; if((po||min(fv.x,fv.y)>.05)&&h31(ivec3(gl_FragCoord.xy,int(uTime*61.)&1023))<uVao.w*(po?1.:1.-.8*fres)) discard; }
#endif
          if(shop){ // loja: fundo pintado, móveis, gente e montra em planos, uns à frente dos outros
            float hr=4.6, y0=.16, k0=-1./vt.z, lod=max(0.,log2(max(aw.x,aw.y)*75.3)-.35); vec2 q0=vec2(pj.x+vt.x*tg,clamp(fy*fh,y0+.01,hr-.01)), dv=vt.xy*k0; vec3 E=rm.rgb*(uWin.x*gQ), Ad=uAmbUp*.22+uBounce*.10; float ly=lj.x*4.; vec4 ac=vec4(0.);
            if(lod<5.2) for(int i=0;i<3;i++){ float d=i==0?.45:i==1?1.75:2.45; vec2 h=q0+dv*d; if(abs(h.x)>cw*.5||h.y<y0||h.y>hr) continue; float u=.5-h.x/6.8, v=1.-(h.y-y0)/3.4; if(i==1){ if(u<0.||u>1.||lj.y<=0.) continue; float sl=floor(u*4.), r1=fract(la.b*13.7+sl*.381+la.r*5.1); if(r1>lj.y) continue; u+=.0035*sin(uTime*(.45+.5*r1)+sl*2.1+la.g*30.)*(1.-v); }
              vec4 t=textureLod(uMont,vec3(u,v,ly+(i==0?3.:i==1?2.:1.)),lod); if(i==0) t.a*=smoothstep(.62,.78,abs(h.x-dx)); t.rgb*=t.rgb*(E*mix(1.25,.95,d/4.5)+Ad*exp(-d*.45)); ac+=vec4(t.rgb*t.a,t.a)*(1.-ac.a); if(ac.a>.98) break; }
            if(ac.a<.98){ vec3 iv=1./vec3(abs(vt.x)<1e-4?1e4:vt.x,abs(vt.y)<1e-4?1e4:vt.y,vt.z); float tx=((vt.x>0.?cw*.5:-cw*.5)-q0.x)*iv.x, ty=((vt.y>0.?hr:y0)-q0.y)*iv.y, tz=-4.5*iv.z, tm=min(tx,min(ty,tz)); vec3 hp=vec3(q0+vt.xy*tm,-vt.z*tm); vec3 ic; float em=0.;
              if(tm==tz){ float vq=1.-(hp.y-y0)/3.4; vec4 t=textureLod(uMont,vec3(.5-hp.x/6.8,vq,ly),vq<.004?max(lod,4.):lod); ic=t.rgb*t.rgb; em=1.-t.a; }
              else if(tm==tx){ vec4 t=textureLod(uMont,vec3((vt.x>0.?.03:.97)+hp.z*.02,1.-(hp.y-y0)/3.4,ly),max(lod,4.)); ic=t.rgb*t.rgb*.85; }
              else if(vt.y>0.){ ic=vec3(.42)*(elL(lj.x)?.35:1.); vec2 lp=abs(fract(vec2(hp.x/1.9,hp.z/1.5+.2))-.5); em=step(lp.x,.30)*step(lp.y,.07)*.35; }
              else { vec2 g=floor(hp.xz/.42); float xd=mod(g.x+g.y,2.), kd=clamp(1.4-aw.y*9.,0.,1.); bool lad=ladL(lj.x); ic=lad?mix(vec3(.30),mix(vec3(.10,.10,.11),vec3(.50,.48,.44),xd),kd):vec3(.27,.16,.09)*(.8+.3*fract(floor(hp.x/.16)*.618)); }
              ac.rgb+=(ic*(E*mix(1.2,.72,clamp(hp.z/4.5,0.,1.))*(1.+em*6.)+Ad*exp(-hp.z*.45)))*(1.-ac.a); }
            inside=ac.rgb*(1.-fres)+ceuR*(fres+.05*gloss)+pow(max(dot(Rf,uSunDir),0.),220.)*uSunCol*2.*gloss;
            vec2 fr=min(hw-abs(p2),vec2(9.)); float frame=smoothstep(.05,.05+aw.x*.7,min(fr.x,fr.y)); if(hw.x<.57){ frame*=smoothstep(.035,.035+aw.y*.7,abs(p2.y+.42)); frame=max(frame,0.); } inside=mix((la.r<.5?vec3(.045,.05,.05):vec3(.16,.085,.04))*(.8+.2*mPar.z)*E1,inside,frame);
          } else {
          // quarto: caixa com profundidade; duas células por divisão
          float rw=cw*(shop?1.:2.), rd=4.5; vec2 q0=vec2((f.x+float(id.x&1)*(shop?0.:1.))*cw+vt.x*tg, fy*fh); if(span>0.||s==3||s==0) q0.x=mod(q0.x+float(id.x&1)*0.,rw); q0.x=clamp(q0.x,.01,rw-.01); q0.y=clamp(q0.y,.01,fh-.01);
          ivec2 rid=ivec2(shop?id.x:(id.x>>1),id.y); vec3 rh=h33(ivec3(rid,int(seed*911.)+3));
          vec3 inv=1./vec3(abs(vt.x)<1e-4?(vt.x<0.?-1e-4:1e-4):vt.x,abs(vt.y)<1e-4?(vt.y<0.?-1e-4:1e-4):vt.y,vt.z); float tx=((vt.x>0.?rw:0.)-q0.x)*inv.x, ty=((vt.y>0.?fh:0.)-q0.y)*inv.y, tz=-rd*inv.z; float tm=min(tx,min(ty,tz)); vec3 hp=vec3(q0+vt.xy*tm,-vt.z*tm);
          vec3 ic; if(tm==tz){ ic=mix(vec3(.55,.5,.44),vec3(.4,.45,.5),rh.x); vec2 pc=abs(hp.xy-vec2(rw*(.3+.4*rh.y),fh*.55)); if(pc.x<rw*.13&&pc.y<fh*.14) ic*=.35+rh.z; if(hp.y<fh*.27&&abs(hp.x-rw*rh.z)<rw*.28) ic*=.3; }
          else if(tm==ty) { ic=vt.y>0.?vec3(.8):vec3(.22,.17,.13)*(.7+rh.x); if(vt.y>0.){ vec2 lp=abs(fract(vec2(hp.x/rw*2.,hp.z/1.6))-.5); ic+=step(lp.x,.22)*step(lp.y,.12)*5.; } } else ic=vec3(.45,.42,.38)*(.7+.5*rh.y);
          ic*=mix(1.15,.45,clamp(hp.z/rd,0.,1.)); 
          float bl=rh.z>.55?step(1.-fract(rh.x*7.)*.8,(fy-.5+w.y*.5)/w.y+.02):0.; vec3 bc=vec3(.75,.68,.58)*(.8+.2*sin(fy*fh*70.));
          vec3 E=rm.rgb*(uWin.x*gQ); inside=mix(ic*(E*.95+uAmbUp*.10),bc*(E*.62+uAmbUp*.2),bl);
          vec3 rv=ceuR; inside=inside*(1.-fres)+rv*(fres+.05*gloss)+pow(max(dot(Rf,uSunDir),0.),220.)*uSunCol*2.*gloss;
          vec2 fr=min(hw-abs(p2),vec2(9.)); float frame=smoothstep(.05,.05+aw.x*.7,min(fr.x,fr.y)); if(w.x>=.999){ float mx=abs(fract(c.x+vt.x*tg/cw)-.5); frame*=smoothstep(.02,.02+fw.x,.5-mx); }
          if(cl&&!shop){ frame*=smoothstep(.025,.025+aw.x*.7,abs(p2.x)); frame*=smoothstep(.022,.022+aw.y*.7,abs(p2.y-hw.y*.34)); }
          if(!shop) inside=mix(mix(vec3(.10,.105,.11),cl?vec3(.42,.41,.37):vec3(.30,.29,.27),cl?step(.3,fract(seed*23.7)):step(.6,fract(seed*23.7)))*(.8+.2*mPar.z)*E1*.8,inside,frame);
          }
        }
      }
      if(cl&&!shop&&(id.y==1||id.y==4&&vI.w-vU.y>1.5||fract(seed*31.3)<.35&&(id.x+id.y)%3==0)){ // guarda de ferro à frente do vão
        float gy=p.y+hw.y, gx=abs(p.x)-hw.x-.24, fg=aw.x*.8+.003; if(gx<0.&&gy<1.02&&gy>-.12){ float ba=smoothstep(.017+fg,.017-fg,abs(fract(p.x/.125)-.5)*.125)*min(1.,.03/fg), arab=smoothstep(.02+fg,.02-fg,abs(length(vec2(fract(p.x/.25)-.5,(gy-.42)/.25))*.25-.085))*step(abs(gy-.42),.12); float gr=max(max(ba,arab)*step(.0,gy),max(smoothstep(.028+fg,.028-fg,abs(gy-.99)),smoothstep(.022+fg,.022-fg,abs(gy-.05)))); float la=step(gy,0.); vec3 fe=vec3(.022)*Ew; inside=mix(inside,fe,gr); wn=mix(wn,fe,gr); wn=mix(wn,pedra*Ew*(1.-.4*smoothstep(0.,-.12,gy)),la); inside=mix(inside,pedra*Ew,la); } }
      if(shop&&lj.z<1.){ float yb=mix(.16-m.y*.5,topo,lj.z), h=pj.y-yb; if(h>0.){ inside=estore(h,la,aw.y,mEsc)*Ew*mix(.45,1.,smoothstep(0.,.05,h-.07))*mix(.5,1.,smoothstep(0.,.5,topo-pj.y)); } else inside*=mix(.55,1.,smoothstep(0.,-.5,h)); }
      col=mix(colFar,mix(wn,inside,in_),fine);
    }
#endif
    // sujidade e luz da rua
    col*=mix(.72,1.,smoothstep(0.,14.,vU.y)); vec3 stc=uLampCol*lampField(vP); col+=mix(wall,vec3(.08),cov)*stc*max(.35,.6-N.y);
    float ed=smoothstep(0.,.9,vI.w-vU.y); col*=mix(1.12,1.,ed);
    o=vec4(col*uTint,packD(dist)); return;
  }
  // superfícies horizontais, máquinas, props
  vec3 P=vP; float fd=1.-smoothstep(20.,90.,dist); vec4 tz=vec4(0.,0.,.9,.5); float kz=.6; vec3 Tz=vec3(1,0,0), Bz=vec3(0,0,1); vec2 uz=P.xz; if(abs(N.y)<.5){ Tz=normalize(vT); Bz=vec3(0,1,0); uz=vec2(vU.x*vI.z,P.y); }
  if(N.y<-.5&&s!=15&&s!=8){ // lado de baixo do que está suspenso: painéis escuros com juntas e, na Elétrica, focos embutidos
    tz=mt(s==14||s==6||s==12?3.:0.,uz/3.1); kz=.45; float cy=uCyber.x; alb=mix(vec3(.25,.24,.225),vec3(.075,.079,.090),cy)*tz.z*(.8+.4*var); vec2 hb=vS.xy*.5-abs(vL), g=vL/vec2(3.4,3.4)+.5, gf=fract(g); float bo=min(hb.x,hb.y), e=min(min(gf.x,1.-gf.x),min(gf.y,1.-gf.y))*3.4, fw=fwidth(vL.x)+fwidth(vL.y)+1e-3; float gr=step(3.,min(vS.x,vS.y));
    alb*=1.-.6*gr*smoothstep(.05+fw,.02,e)*clamp(1.-fw*3.,0.,1.); alb*=mix(1.,.62,gr*smoothstep(.9,.5,bo)); vec3 h=h33(ivec3(ivec2(floor(g)),int(seed*991.)+3)); if(gr>.5&&bo>1.2&&h.x>.62){ float rr=length(gf-.5)*3.4, k=min(1.,.16/fw); em+=(h.y<.7?uWinA:uWinB)*(uWin.x*gQ)*(smoothstep(.17+fw,.15,rr)*2.6*k+exp(-rr*rr*1.6)*.05)*mix(.25,1.,cy); }
  } else if(s<=5||s==13||cl){
    if(s==13||N.y<.5){ tz=mt(N.y<.5?0.:6.,uz/(N.y<.5?3.6:3.6)); alb=(N.y<.5?vec3(.25,.245,.235):vec3(.24,.23,.215))*tz.z; }
    else { float q=fract(seed*9.7); if(q<.42){ tz=mt(4.,fract(seed*3.)<.5?uz/5.2:uz.yx/5.2); alb=mix(vec3(.105,.105,.112),vec3(.20,.195,.185),fract(seed*5.3))*tz.z; kz=.8; } else if(q<.74){ tz=mt(10.,uz/2.3); vec4 t2=mt(0.,uz/17.+seed); alb=mix(vec3(.30,.285,.255),vec3(.235,.235,.235),fract(seed*4.1))*tz.z*(.70+.6*t2.a); kz=.9; } else { tz=mt(6.,uz/3.); alb=vec3(.27,.26,.24)*tz.z; } }
    { vec4 t2=mt(0.,uz/23.+seed*5.); alb*=(.66+.62*t2.a)*(.80+.36*var); } if(N.y>.5){ vec2 b=vS.xy*.5-abs(vL); float e=min(b.x,b.y); ao=mix(.55,1.,smoothstep(.3,1.6,e)); if(vS.z<.01) ao=1.; }
    if(N.y>.5){ float wet=smoothstep(.52-.34*uTempo.y,.75-.30*uTempo.y,n2(P.xz*.16+seed*40.)); wet=max(wet,uTempo.y*.35)*(1.-uTempo.z); alb*=mix(1.,.5,wet); spec=wet*mix(.8,1.7,uTempo.y); }
  } else if(s==6){ tz=mt(3.,uz/2.4); kz=.3; float l=fract(P.y/.42); float a=1.-smoothstep(.1,.5,fwidth(P.y/.42)); alb=vec3(.2,.205,.21)*mix(.7,mix(.32,1.1,smoothstep(.25,.6,l)),a*step(abs(N.y),.5))*tz.z; alb=mix(alb,vec3(.20,.095,.045),tz.a*.45); }
  else if(s==8){ em=uLampCol*7.*gQ; }
  else if(s==15){ float i=floor(seed*8.); vec3 L=ledC(i); alb=vec3(.02); em=(L*2.4+.35)*(.92+.08*sin(uTime*1.3+vS.w*.31+vS.x))*max(uCyber.x,.15)*gQ; float f=max(fwidth(P.y),fwidth(uz.x)); em*=mix(.72+.42*step(.10,fract(P.y*.42+uz.x*.42)),1.,smoothstep(.2,.9,f)); if(abs(N.y)>.5){ vec2 b=vS.xy*.5-abs(vL); em*=smoothstep(.75,.55,min(b.x,b.y)); } /* uma fita é só o contorno: o tampo de uma peça larga fica escuro */ }
  else if(s==17){ // telhados antigos: ardósia, zinco com juntas ou telha de barro
    float q=seed, inc=max(length(N.xz),.2), hy=(P.y-vS.w)/inc; vec2 g=vec2(vU.x*vI.z,hy); if(N.y>.92) g=P.xz; vec2 ft=fwidth(g); if(q<.30){ g/=vec2(.32,.24); } else if(q<.62) g/=vec2(.62,3.4); else g/=vec2(.26,.38); vec2 fg=max(fwidth(g),1e-3); float ff=1.-smoothstep(.25,.9,max(fg.x,fg.y)); float li=floor(g.y); if(q<.30) g.x+=.5*mod(li,2.); vec2 e=fract(g); float h=h31(ivec3(int(floor(g.x)),int(li),int(seed*991.))); vec4 t2=mt(0.,uz/9.+seed); 
    if(q<.30){ alb=mix(vec3(.088,.098,.118),vec3(.150,.155,.170),mix(.5,h,ff))*(.80+.5*t2.a); alb*=1.-ff*(.55*smoothstep(.16,.0,e.y)+.35*smoothstep(.06,.0,min(e.x,1.-e.x))); alb=mix(alb,vec3(.10,.125,.075),.35*smoothstep(.55,.8,t2.a)); spec=.22; }
    else if(q<.62){ alb=vec3(.300,.325,.345)*(.72+.5*t2.a); float j=smoothstep(.10,.03,min(e.x,1.-e.x)); alb*=1.+ff*(.28*j-.30*smoothstep(.16,.10,min(e.x,1.-e.x))*(1.-j)); spec=.35; }
    else { float on=sin(e.x*3.1416); alb=mix(vec3(.34,.135,.066),vec3(.47,.235,.120),mix(.5,h,ff))*(.72+.5*t2.a)*mix(.86,mix(.45,1.12,on),ff); alb*=1.-ff*.5*smoothstep(.20,.0,e.y); alb=mix(alb,vec3(.17,.16,.10),.45*smoothstep(.52,.80,t2.a)); }
    kz=.2; }
  else if(s==18){ // lucarna: caixilho, vidro e cobertura de zinco
    if(N.y>.5) alb=vec3(.27,.29,.31); else { float v=(P.y-vS.w)/(vI.w-vS.w), u=fract(vU.x)-.5, L=vI.z; vec2 q=vec2(abs(u)*L,v*(vI.w-vS.w)); float fw=fwidth(P.y)+.004; vec2 hw=vec2(min(L*.5-.30,.52),.70), p=vec2(u*L,q.y-1.02); vec2 e=hw-abs(p); if(p.y>hw.y-hw.x*.6) e.y=hw.y-hw.x*.6+.6*sqrt(max(hw.x*hw.x-p.x*p.x,0.))-p.y; float in_=clamp(min(e.x,e.y)/fw+.5,0.,1.); alb=vec3(.43,.41,.36)*(.85+.2*var); if(v>.90) alb=vec3(.24,.26,.28); alb*=1.-.45*smoothstep(.07,.0,abs(v-.90))*step(v,.90); float cx1=smoothstep(.03-fw,.03+fw,min(abs(p.x),abs(p.y-.12))); vec3 h=h33(ivec3(floor(vP.xz*.7),int(seed*997.))); float ac=step(h.x,(uWin.y*gQ)*.8); vec3 R=reflect(V,N); vec3 vi=skyRefl(R)*(.06+.7*pow(1.-max(dot(-V,N),0.),5.))+vec3(.008); alb=mix(alb,mix(vec3(.40,.39,.35),vec3(.012),cx1),in_); em+=(vi+(h.y<.5?uWinA:uWinB)*(uWin.x*gQ)*ac*(.35+h.z*.9))*in_*cx1; } }
  else if(s==19){ tz=mt(2.,uz/2.4); float t=fract(seed*61.7); alb=(t<.5?vec3(.44,.405,.33):vec3(.42,.405,.375))*tz.z; vec4 t2=mt(0.,uz/7.+seed); alb*=.72+.45*t2.a; if(N.y<.5){ float v=(P.y-vS.w)/(vI.w-vS.w); float lab=smoothstep(.68,.72,v); alb*=mix(.62,1.1,lab); float x=vU.x*vI.z, f=fwidth(x); alb*=1.-.45*smoothstep(.45,.55,fract(x/.42))*step(v,.45)*(1.-smoothstep(.1,.4,f)); N=normalize(mix(N,vec3(N.x,.06,N.z),lab)); } }
  else if(s==14){ float ho=step(.5,N.y); vec2 g=uz/vec2(3.1,2.3); ivec2 gi=ivec2(floor(g)); vec2 gf=fract(g); vec3 h=h33(ivec3(gi,int(seed*999.)+7)); vec2 f=fwidth(g)+1e-4; float ff=1.-smoothstep(.12,.5,max(f.x,f.y)); tz=mt(3.,uz/2.3); alb=mix(vec3(.050,.053,.060),vec3(.135,.135,.142),h.x*h.x)*tz.z; alb=mix(alb,vec3(.13,.055,.028)*tz.z,tz.a*.7); vec2 e=min(gf,1.-gf)*vec2(3.1,2.3); float ju=smoothstep(.10,.03,min(e.x,e.y)); alb*=1.-.65*ju*ff; kz=.5;
    if(ho<.5&&ff>.01){ if(h.y>.74){ float l=fract(P.y*5.2); alb*=mix(1.,.28+1.1*l,ff*step(.22,min(e.x,e.y))); } else if(h.y<.17){ float x=(gf.x-.5)*3.1; float r=mod(x+.36,.72)-.36; float t=sqrt(max(0.,1.-pow(r/.30,2.))); Tz=normalize(vT); alb=mix(alb,mix(vec3(.10,.10,.11),vec3(.20,.09,.05),step(.6,h.z))*(.25+.95*t),ff*step(abs(r),.30)*step(abs(x),1.3)); } else if(h.y<.30){ vec2 q=abs(gf-.5)*vec2(3.1,2.3); float j=step(q.x,.95)*step(q.y,.52); vec3 c=h.z<.45?uWinB:h.z<.8?uWinA:ledC(floor(h.x*6.99)); em+=c*(uWin.x*gQ)*j*(.25+.75*h.x)*.8*(.55+.45*step(.18,fract(gf.y*7.))); } }
    if(ho<.5&&h.z>.90){ vec2 q=(gf-vec2(.5,.8))*vec2(3.1,2.3); float r=length(q); em+=ledC(floor(h.x*6.99))*(exp(-r*r*90.)*7.*ff+(1.-ff)*.10); } spec=.2; }
  else if(s==10){ float a=atan(vL.x,vL.y); tz=mt(7.,N.y>.5?P.xz/1.4:vec2(a*.955,P.y/2.6)); alb=vec3(.27,.175,.105)*tz.z; float ar=fract(P.y/.72); float cinta=smoothstep(.93,.94,ar)*step(N.y,.5); alb=mix(alb,vec3(.10,.10,.105),cinta); alb*=1.-.35*smoothstep(.75,.93,ar)*(1.-cinta)*step(N.y,.5); }
  else if(s==11){ tz=mt(8.,uz/2.7); vec4 t2=mt(8.,uz.yx/11.3); alb=mix(vec3(.045,.080,.028),vec3(.115,.135,.045),clamp(var*.7+t2.z*.35,0.,1.))*tz.z*1.25; vec2 q=abs(vL); float path=max(smoothstep(2.4,2.1,min(q.x,q.y)),smoothstep(1.4,1.1,abs(length(q)-15.))); vec4 t3=mt(10.,uz/1.7); alb=mix(alb,vec3(.33,.285,.22)*t3.z,path); tz=mix(tz,t3,path); }
  else if(s==12){ tz=mt(3.,uz/1.9+seed); kz=.35; alb=mix(vec3(.16,.165,.175),vec3(.36,.36,.35),fract(seed*7.)*.8)*(.75+.4*var)*tz.z; alb=mix(alb,vec3(.23,.11,.05)*tz.z,tz.a*.55); spec=.25;
    if(vS.x>1.&&vS.y>1.&&dist<130.){ if(N.y>.5){ vec2 cl=vec2(vS.x>vS.y*1.5?(abs(vL.x)-vS.x*.25):vL.x,vL.y); float R=min(vS.x>vS.y*1.5?vS.x*.5:vS.x,vS.y)*.40, r=length(cl); float g=smoothstep(R+.02,R-.02,r); float an=atan(cl.y,cl.x)+uTime*2.4*(.6+fract(seed*31.)); float pa=smoothstep(.1,.35,abs(fract(an*.6366)-.5)); alb=mix(alb,mix(vec3(.02),vec3(.11),pa),g); alb=mix(alb,vec3(.30),g*max(smoothstep(.012,.004,abs(fract(r*9.)-.5)/9.),smoothstep(.10*R,.06*R,r))); alb=mix(alb,vec3(.13),smoothstep(.05,.02,abs(r-R))); }
      else if(P.y-vS.w>.18&&vI.w-P.y>.16){ float l=fract(P.y*11.); alb*=mix(1.,.42+.85*l,1.-smoothstep(.2,.8,fwidth(P.y*11.))); } } }
  else { tz=mt(0.,uz/3.6); alb=vec3(.36,.35,.33)*tz.z; }
  vec3 Np=rel(N,Tz,Bz,tz.xy,kz); if(uTempo.y>.01) alb*=1.-.25*uTempo.y; if(N.y>.5&&uTempo.z>.003){ float k=neva(P,dist,s==12||s==8?.85:1.,alb,Np,1.); spec*=1.-k; ao=mix(ao,1.,k*.6); }
  vec3 col=lit(alb,Np,P,ao*mix(.42,1.,shadow(P)),.1)*mix(.8,1.,shadow(P));
  float fr=pow(1.-max(dot(-V,N),0.),5.); if(spec>0.) { vec3 M=N.y>.5&&dist<60.?normalize(N+ondas(P.xz,max(fwidth(P.x),fwidth(P.z)))*spec*.38+(uTempo.x>.01&&dist<34.?vec3(gotas(P.xz),0.).xzy*spec*.5:vec3(0.))):N; vec3 r=reflect(V,M); if(N.y>.5) r.y=abs(r.y); fr=mix(fr,pow(1.-max(dot(-V,M),0.),5.),step(.5,N.y)); col+=skyRefl(r)*(fr*.9+.04)*spec*mix(.5,1.,shadow(P)); }
  col+=alb*uLampCol*lampField(P)*(.4+.6*max(N.y,0.));
  o=vec4((col+em)*uTint,packD(dist));
}
`;
export const GROUND_VS = /* glsl */`
${COMMON}
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; in vec3 position; out vec3 vP;
void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }
`;
export const GROUND_FS = CITY_FS.slice(0, CITY_FS.indexOf('void main(){')).replace(/in vec3 vN;[^\n]*\n/, '\n') + /* glsl */`
#ifdef BECO
in vec2 vQ; flat in vec4 vI; // vQ: a través e ao longo do beco; vI: eixo, género, semente, largura
#endif
float ln(float d,float w,float f){ return clamp((w-abs(d))/f+.5,0.,1.)*min(1.,2.*w/f+.0); }
void main(){
  gNe=neonG(vP);
  vec3 V=vP-uCam; float dist=length(V); V/=dist; vec3 N=vec3(0,1,0); vec2 p=vP.xz; vec2 fw=max(fwidth(p),vec2(1e-3)); float f=max(fw.x,fw.y);
  vec2 c=vec2(mod(p.x+64.,128.)-64.,mod(p.y+48.,96.)-48.); vec2 a=abs(c); // distância aos eixos
  float rz=rioZ(p.y), rr=99., dp=a.x; bool fr_=uRio>.5&&abs(rz)<144., jar=fr_&&abs(rz)<134., cp=false; if(fr_){ cp=comPonte(p.x); if(!cp||jar) a.x=max(a.x,16.); if(jar){ a.y=40.; rr=rioR(p); } }
  float big=n2(p*.11); vec4 ta=mt(5.,p/4.), tl=mt(6.,p/4.5), tb=mt(0.,p/31.); vec4 tc=mt(5.,p.yx/13.7+.31);
  vec3 asph=vec3(.071,.069,.066)*ta.z*(.62+.42*tc.z)*(.70+.6*tb.a); vec3 side=vec3(.215,.207,.192)*tl.z*(.72+.5*tb.a);
  { vec2 rc=floor(p/vec2(5.3,9.1)); vec3 rh=h33(ivec3(rc,9)); vec2 rf=abs(p-(rc+.5)*vec2(5.3,9.1)-(rh.xy-.5)*vec2(1.5,3.)); vec2 rs=vec2(.7+rh.x*1.0,.9+rh.y*2.2); float rm=step(.66,rh.z)*smoothstep(.04+f,0.,max(rf.x-rs.x,rf.y-rs.y)); float bd=rm*smoothstep(-.14,-.05,max(rf.x-rs.x,rf.y-rs.y)); asph=mix(asph,vec3(.043,.043,.047)*ta.z,rm*.85)*(1.-bd*.5); } // remendos de alcatrão
  float relva=0.; if(jar){ vec4 tg=mt(8.,p/3.), t2=mt(8.,p.yx/12.), tr=mt(10.,p/2.); float cam=smoothstep(1.75,1.45,abs(rr-13.6-2.2*sin(p.x*.0327249))); float laj=smoothstep(8.35,8.05,rr); vec3 g=mix(vec3(.045,.080,.028),vec3(.115,.135,.045),clamp(big*.7+t2.z*.35,0.,1.))*tg.z*1.25; g=mix(g,vec3(.33,.285,.22)*tr.z,cam); side=mix(g,mix(side,vec3(.33,.32,.30)*tl.z,smoothstep(.18,.12,abs(rr-8.2))),laj); relva=1.-laj; tl.xy=mix(mix(tg.xy,tr.xy,cam),tl.xy,laj); if(cp) side*=mix(.42,1.,smoothstep(11.,19.,dp)); }
  float poca=0., becoK=0.;
#ifdef BECO
  { float al=abs(vQ.x), hw=vI.w*.5; vec4 g1=su(13.,p/9.3+vI.z*3.), g2=su(13.,p.yx/2.9+vI.z*7.); vec3 b=asph*(1.05+.35*g1.a); // alcatrão velho, rachado, com uma caleira ao meio
    if(vI.y>.5&&vI.y<1.5){ vec2 q=p*vec2(5.2,5.2); q.x+=.5*mod(floor(q.y),2.); vec2 e=abs(fract(q)-.5); float jt=smoothstep(.34,.47,max(e.x,e.y))*clamp(1.4-f*7.,0.,1.); float h=h31(ivec3(floor(q),2)); b=mix(vec3(.13,.125,.115)*(.62+.66*h)*tl.z,vec3(.030,.029,.026),jt*.85); }
    float ca=smoothstep(.24+f,.24-f,al); b=mix(b,vec3(.135,.13,.12)*tl.z*(1.-.45*smoothstep(.44,.49,abs(fract(vQ.y/1.2)-.5))),ca*.8); b*=1.-.6*smoothstep(.05+f,.0,abs(al-.25));
    b*=1.-.62*g1.r*g2.g-.35*g2.r; b=mix(b,vec3(.050,.056,.032)*(.5+.9*g2.a),smoothstep(.50,.95,g2.a*.55+.62*smoothstep(hw-.8,hw,al)-.12)*.7); // óleo e musgo
    poca=smoothstep(.50,.60,n2(p*.42+vI.z*31.)+.30*exp(-al*al*2.2)-.06)*step(al,hw+.2); b*=mix(.50,1.,smoothstep(hw+.1,hw-.9,al)); side=b; becoK=1.; tl=mix(tl,tc,.6); }
#endif
  float road=max(smoothstep(10.6,10.5-f,a.x),smoothstep(6.1,6.0-f,a.y)); vec3 alb=mix(side,asph,road);
  float inter=step(a.x,10.5)*step(a.y,6.); float m=0., y=0.;
  if(a.y>10.5){ y+=ln(a.x-.18,.07,fw.x); m+=ln(a.x-3.6,.07,fw.x)*step(.5,fract(p.y/6.))+ln(a.x-7.1,.07,fw.x)*step(.5,fract(p.y/6.)); }
  if(a.y>6.6&&a.y<9.6&&a.x<10.) m+=ln(mod(p.x,1.2)-.6,.3,fw.x);
  if(a.x>15.5){ y+=ln(a.y,.08,fw.y); } if(a.x>11.2&&a.x<14.2&&a.y<5.6) m+=ln(mod(p.y,1.2)-.6,.3,fw.y);
  if(a.y>10.&&a.y<10.45&&a.x<10.) m+=.8;
  float wear=.55+.45*big; wear*=smoothstep(.50,.80,ta.z+.12*tb.a)*(1.-ta.a*.8); alb=mix(alb,vec3(.62)*(.8+.2*ta.z),clamp(m,0.,1.)*wear*.9); alb=mix(alb,vec3(.55,.36,.08)*(.8+.2*ta.z),clamp(y,0.,1.)*wear);
  { vec4 sc=suq(13.,p,vec2(6.7),vec2(0.),34.), sd=su(13.,p.yx/23.+.37); float pt=clamp(1.25-f*7.,0.,1.), bd=max(smoothstep(1.7,.0,abs(a.x-10.4))*step(5.6,a.y),smoothstep(1.5,.0,abs(a.y-5.9))*step(10.2,a.x)), pa=smoothstep(1.5,.0,max(15.-a.x,10.-a.y))*(1.-road), k=1.-relva-.55*step(.001,becoK); // bermas e rodapés juntam mais
    alb=mix(alb,vec3(dot(alb,vec3(.32)))*vec3(.96,.99,.97),.30*k); alb*=1.-.72*sc.r*pt*k; alb*=1.-(.18+.50*road)*sc.g*smoothstep(.30,.62,sd.g+.35)*k; alb*=mix(1.,.72+.62*smoothstep(.30,.70,sd.g*.5+sd.b*.5),road); alb*=mix(1.,.80+.62*sd.a,.75*k); alb=mix(alb,vec3(.060,.068,.036)*(.6+.9*sc.a),k*smoothstep(.56,.80,sc.a*.60+sd.a*.45+.20*max(bd,pa)-.10)*max(max(bd,pa)*.80,(1.-road)*.12));
    float li=step(.2,sc.b)*pt*k*smoothstep(.40,.54,sd.a*.6+.62*max(bd,pa)+.12*(1.-road)); vec3 lc=sc.b<.55?vec3(.17,.105,.045):sc.b<.74?vec3(.24,.17,.07):sc.b<.90?vec3(.40,.39,.35):vec3(.30,.07,.05); alb=mix(alb,lc*(.75+.5*sd.b),li*.88); }
  vec3 Ng=rel(vec3(0,1,0),vec3(1,0,0),vec3(0,0,1),mix(tl.xy,ta.xy,road),.6);
  if(dist<90.){ // tampas de saneamento e sarjetas
    vec2 tq=vec2(a.x-5.35,mod(p.y+7.,48.)-24.); float r=length(tq); if(r<.45&&road>.5){ float an=atan(tq.y,tq.x); float d=smoothstep(.45,.43,r); float rl=max(smoothstep(.25,.45,abs(fract(r*13.)-.5)),step(.86,fract(an*2.546))); vec3 fe=vec3(.095,.088,.082)*(.6+.75*rl)*ta.z; alb=mix(alb,fe,d); alb*=1.-.6*smoothstep(.03,.0,abs(r-.40)); }
    vec2 sq=vec2(a.x-10.18,abs(mod(p.y,32.)-16.)); if(abs(sq.x)<.24&&sq.y<.5){ alb=mix(vec3(.10,.095,.09),vec3(.006),step(.42,fract(p.y*9.))*step(abs(sq.x),.20)); } }
  float curb=ln(a.x-10.62,.13,fw.x)*step(6.,a.y)+ln(a.y-6.12,.13,fw.y)*step(10.5,a.x); alb=mix(alb,vec3(.33,.32,.30)*tl.z*mix(1.,.6,smoothstep(.47,.5,abs(fract((a.x>10.4&&a.x<10.9?p.y:p.x)/1.2)-.5))),clamp(curb,0.,1.)); alb*=1.-.35*road*max(smoothstep(.55,.0,abs(a.x-10.35))*step(6.,a.y),smoothstep(.55,0.,abs(a.y-5.85))*step(10.5,a.x));
  float wet=smoothstep(.45-.38*uTempo.y,.70-.30*uTempo.y,n2(p*.23)+.25*big)*mix(uTempo.y*.55,mix(.30,1.,smoothstep(.0,.30,uTempo.y)),road)*(1.-.8*relva); wet=max(wet,uTempo.y*.42*(1.-.7*relva)); wet=max(wet,poca*(.72+.28*uTempo.y)); float kn=neva(vP,dist,mix(1.,.93,road),alb,Ng,1.); wet*=1.-kn; alb*=mix(1.,.5,wet); float sh=shadow(vP);
  vec3 col=lit(alb,normalize(mix(Ng,N,wet*.7)),vP,mix(.42,1.,sh),.1)+alb*uLampCol*lampField(vP)*2.2*mix(.4,1.,sh); if(uFar.w>0.) col+=alb*vec3(.45,.95,1.15)*max(uLampCol.r,uLampCol.b)*farol(vP)*3.;
  vec3 on=wet>.01&&dist<60.?ondas(p,f)*wet:vec3(0.); if(uTempo.x>.01&&dist<34.) on+=vec3(gotas(p),0.).xzy*wet*1.5*smoothstep(.09,.02,f); vec3 R=reflect(V,normalize(N+vec3(ta.x,0.,ta.y)*mix(.16,.035,wet)*(1.-kn)+on*.30)); R.y=abs(R.y); float fr=.03+.97*pow(1.-max(-V.y,0.),5.);
  fr*=1.-.86*relva; col+=skyRefl(R)*fr*(.25+.75*wet)*(1.-kn*.9); 
  { // reflexo molhado dos candeeiros
    if(dist<85.&&uLuz[0].w>0.){ vec3 dl, sl; luzes(vP,Ng,normalize(R+vec3(ta.y,0.,ta.x)*(.10+.10*wet)+vec3(tc.x,0.,tc.y)*.06),mix(.30,.03,wet),dl,sl); col+=alb*dl*1.5+sl*(wet*wet*.9+.03)*(1.-kn)*(fr*2.0+.05)*(.45+.75*ta.z)*smoothstep(85.,60.,dist); }
    float rl=0.; vec3 q=vP+R*(7.6/max(R.y,.05)); rl=exp(-pow(abs(mod(q.z,32.)-16.)*.55,2.))*exp(-pow((abs(mod(q.x+64.,128.)-64.)-9.6)*.8,2.)); col+=uLampCol*rl*(wet*.9+.12)*(1.-kn)*fr*6.; }
  o=vec4(col*uTint,packD(dist));
}
`;
export const SKY_FS = /* glsl */`
${COMMON}
in vec3 vD; out vec4 o; uniform vec4 uStar; uniform vec3 uDisc; uniform sampler3D uNoise; uniform vec3 uCirrus, uCloudLit, uCloudShade, uCityGlow, uLuaC; uniform vec4 uLua;
float cara(vec3 d, vec3 L, float r){ vec3 u=normalize(cross(vec3(0,1,0),L)), v=cross(L,u); vec2 q=vec2(dot(d,u),dot(d,v))/r; float m=texture(uNoise,vec3(q*.22+.3,.4)).r*.6+texture(uNoise,vec3(q*.5+.1,.7)).g*.4; return (.45+m*.9)*(.55+.45*sqrt(max(1.-dot(q,q),0.))); } // manchas da lua
void main(){
  vec3 d=normalize(vD); vec3 c=hazeColor(d); float s=dot(d,uSunDir);
  float r=uStar.y; float disc=smoothstep(cos(r),cos(r*.93),s); vec3 dc=uDisc; 
  float dh=d.y; if(uStar.z>.0&&disc>0.) dc*=cara(d,uSunDir,r); if(uFim.x>0.) disc*=smoothstep(-.004,.002,dh);
  if(uLuaC.x>.001&&dot(d,uLua.xyz)>cos(uLua.w)){ float q=smoothstep(cos(uLua.w),cos(uLua.w*.93),dot(d,uLua.xyz)); c+=uLuaC*cara(d,uLua.xyz,uLua.w)*q*smoothstep(-.004,.002,dh); }
  c+=dc*disc;
  if(uStar.x>0.&&dh>-.05){ // estrelas
    vec3 p=d*210.; ivec3 i=ivec3(floor(p)); vec3 h=h33(i); vec3 q=fract(p)-(.25+.5*h); float tw=.65+.35*sin(uTime*(1.+h.y*3.)+h.x*40.);
    float st=step(.968,h31(i+7))*exp(-dot(q,q)*70.)*(.3+2.6*pow(h.z,6.))*tw; c+=mix(vec3(1.,.82,.66),vec3(.72,.85,1.),h.x)*st*uStar.x*smoothstep(-.02,.22,dh)*(1.-disc);
  }
  if(d.y>.02){ vec2 q=d.xz/(d.y+.12); float n=texture(uNoise,vec3(q*.11+uTime*.0006,.31)).a*.7+texture(uNoise,vec3(q*vec2(.55,.21)+uTime*.001,.62)).g*.42; float a=smoothstep(.55,.95,n)*smoothstep(.02,.3,d.y); vec3 cr=uCirrus; if(uCrep.z>.004){ float p=.5+.5*dot(d.xz,uCrep.xy)/max(length(d.xz),.25); cr*=mix(vec3(.42,.40,.80),vec3(1.25,1.02,.85),p*p); } c+=cr*a*(1.+3.*pow(max(s,0.),8.)); }
  if(uCeu.x>.005&&d.y>.0){ // tecto de nuvens
    vec2 q=d.xz/(d.y+.20), w=vec2(uTime*.0016,uTime*.0010)*(.5+uCeu.z); float a=texture(uNoise,vec3(q*.055+w,.21)).a, b=texture(uNoise,vec3(q*.14+w*1.7,.47)).r, e=texture(uNoise,vec3(q*.42+w*2.6,.83)).g; float n=a*.50+b*.34+e*.16; vec2 l=normalize(uSunDir.xz+1e-4)*.35; float n1=texture(uNoise,vec3((q+l)*.055+w,.21)).a*.50+texture(uNoise,vec3((q+l)*.14+w*1.7,.47)).r*.34+e*.16;
    float k=smoothstep(.70-.62*uCeu.x,.86-.46*uCeu.x,n)*min(1.,uCeu.x*1.3); float lz=clamp(.55+(n-n1)*3.4-(n-.5)*(.6+1.5*uCeu.y),0.,1.); vec3 dk=(uCloudShade*.55+uZenith*.42)*mix(1.,.55,uCeu.y), lt=uCloudLit*.46+uHorizon*.55; if(uCrep.z>.004){ float p=.5+.5*dot(d.xz,uCrep.xy)/max(length(d.xz),.25), e=p*p*p; vec3 lx=mix(uCrepC.rgb*.7+uCrepB.rgb*.30,mix(uCrepB.rgb*1.15,uCrepA.rgb*.95,e),p); lt=mix(lt,lx,uCrep.z*.86); dk=mix(dk,uZenith*.75+uCrepB.rgb*.16,uCrep.z*.75); } if(uCrep.w>0.&&uCeu.y<.3){ float w=uCrep.w*(1.-uCeu.y*3.3)*2.2; lt*=1.+.75*w; dk=mix(dk,lt*.50,w*.8); } /* de dia, nuvens brancas */ vec3 cc=mix(dk,lt,lz*lz*(1.-.45*uCeu.y)+.06); cc+=uGlowCol*pow(max(s,0.),5.)*.9;
    if(uTempo.w>.01){ float g=max(dot(d,uRaio),0.); cc+=vec3(.75,.85,1.15)*uTempo.w*(pow(g,14.)*1.5+pow(g,3.)*.25)*(.35+n); }
    c=mix(c,mix(hazeColor(d),cc,smoothstep(.0,.26,d.y)),k); }
  o=vec4(c,1e-4);
}
`;
