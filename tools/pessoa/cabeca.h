// A cabeça: crânio, mandíbula, músculos da cara, olhos, nariz, boca e orelhas
#pragma once
#include "corpo.h"
static const V OLHO=v(.0318,1.6860,.0772); static const F OLHOR=.0122f;
// até onde desce o cabelo, à volta da cabeça: > 0 dentro do cabelo (em metros, aproximado)
static F couro(V p){ static const Tab<13> H={{0,.42,.72,.92,1.08,1.24,1.40,1.56,1.95,2.15,2.45,2.80,3.1416},{1.7590,1.7605,1.7630,1.7530,1.7230,1.6900,1.6700,1.6980,1.6990,1.6660,1.6360,1.6170,1.6130}}; F a=atan2f(fabsf(p.x),p.z+.004f); return p.y-H(a); }
static V orelhaL(V p,B3&b){ b.y=norm(v(.86f,.10f,.42f)); b.x=norm(v(-.06f,1,-.19f)-b.y*dot(v(-.06f,1,-.19f),b.y)); b.z=cruz(b.x,b.y); if(b.z.z>0) b.z=b.z*-1; V q=p-v(.0790,1.6745,-.0060); return v(dot(q,b.x),dot(q,b.y),dot(q,b.z)); } // x para cima, y para fora, z para trás
static F tubo(V q,const V*P0,int n0,F r0,F r1,F r2){ V P[64]; int n=0; for(int i=0;i<n0-1;i++) for(int s=0;s<4;s++){ V a=P0[std::max(i-1,0)],b=P0[i],c=P0[i+1],e=P0[std::min(i+2,n0-1)]; F t=s*.25f; P[n++]=(b*2+(c-a)*t+(a*2-b*5+c*4-e)*(t*t)+(b*3-a-c*3+e)*(t*t*t))*.5f; } P[n++]=P0[n0-1]; F d=1; for(int i=0;i<n-1;i++){ F t0=F(i)/(n-1),t1=F(i+1)/(n-1); auto r=[&](F t){ return t<.5f?mist(r0,r1,t*2):mist(r1,r2,t*2-1); }; d=std::min(d,cap(q,P[i],P[i+1],r(t0),r(t1))); } return d; }
static F orelha(V p){ { V c=v(.080,1.6745,-.005),q=v(fabsf(p.x-c.x)-.028f,fabsf(p.y-c.y)-.044f,fabsf(p.z-c.z)-.034f); F m=std::max(q.x,std::max(q.y,q.z)); if(m>.016f) return m; } B3 b; V q=orelhaL(p,b); F d=elipse(q-v(.0060,-.0005,.0010),v(.0240,.0048,.0168)); d=une(d,elipse(q-v(-.0195,-.0008,-.0050),v(.0115,.0036,.0088)),.008);
  d=corta(d,elipse(q-v(-.0030,.0062,-.0035),v(.0125,.0072,.0098)),.0030); d=corta(d,elipse(q-v(.0140,.0062,.0020),v(.0110,.0050,.0105)),.0030);
  static const V H[]={v(.0010,.0010,-.0075),v(.0060,.0030,-.0125),v(.0150,.0040,-.0145),v(.0240,.0040,-.0090),v(.0288,.0038,.0005),v(.0265,.0038,.0105),v(.0185,.0036,.0165),v(.0080,.0034,.0178),v(-.0030,.0030,.0150),v(-.0125,.0022,.0090),v(-.0190,.0014,.0030)};
  d=une(d,tubo(q,H,11,.0015,.0026,.0020),.0022);
  static const V A[]={v(-.0150,.0020,.0010),v(-.0100,.0036,.0070),v(-.0010,.0044,.0098),v(.0080,.0042,.0082),v(.0140,.0032,.0030),v(.0170,.0024,-.0040)}; d=une(d,tubo(q,A,6,.0020,.0024,.0014),.0024);
  d=une(d,elipse(q-v(-.0045,.0032,-.0128),v(.0062,.0034,.0036)),.0030); d=une(d,elipse(q-v(-.0150,.0026,-.0030),v(.0040,.0030,.0042)),.0030); return d; }
static F cranio(V p){ // p.x >= 0
  F d=elipse(p-v(0,1.7220,-.0050),v(.0752,.0765,.0915)); d=une(d,elipse(p-v(0,1.7270,.0290),v(.0600,.0520,.0690)),.030); d=une(d,elipse(p-v(.030,1.735,-.032),v(.0465,.0500,.0580)),.030); d=une(d,elipse(p-v(0,1.690,-.050),v(.0560,.0450,.0440)),.030);
  // face: maxilar, malares, mandíbula
  F f=elipse(p-v(0,1.6500,.0400),v(.0540,.0620,.0600)); f=une(f,elipse(p-v(0,1.6240,.0600),v(.0350,.0320,.0480)),.022);
  f=une(f,elipR(p,v(.0430,1.6620,.0620),base(v(.80,.10,-.60),v(0,1,0)),v(.0240,.0135,.0160)),.022); f=une(f,cap(p,v(.0530,1.6640,.0460),v(.0620,1.6760,.0060),.0075,.0065),.024); f=une(f,elipse(p-v(.0290,1.6360,.0440),v(.0290,.0380,.0440)),.026);
  f=une(f,fuso(p,fu(v(.0570,1.6720,.0040),v(.0470,1.6100,.0120),.0110,.0115,.0100,.6,1,1,v(1,0,0))),.020); f=une(f,fuso(p,fu(v(.0450,1.6080,.0120),v(.0080,1.5870,.0840),.0098,.0112,.0115,.5,1,1,v(0,1,0),v(.0050,.0010,.0050))),.026);
  f=une(f,fuso(p,fu(v(.0470,1.6640,.0400),v(.0430,1.6100,.0190),.0120,.0125,.0105,.5,1.9,.60,v(1,0,0),v(.0004,0,0))),.040);
  f=une(f,elipse(p-v(0,1.6040,.0400),v(.0400,.0150,.0480)),.022);
  f=une(f,elipse(p-v(0,1.5870,.0880),v(.0225,.0150,.0165)),.022);
  d=une(d,f,.022);
  // fossa temporal, cova da face
  d=corta(d,elipse(p-v(.0905,1.7080,.0460),v(.0160,.0260,.0280)),.032); 
  return d; }
static F rosto(V p){ // feições, p.x >= 0
  F d=cranio(p);
  // arcada das sobrancelhas e glabela; órbitas
  d=une(d,fuso(p,fu(v(-.0040,1.7000,.0885),v(.0540,1.6960,.0470),.0085,.0090,.0060,.40,1,1,v(0,1,0),v(.0040,.0045,.0110))),.022);
  d=corta(d,elipR(p,v(.0330,1.6860,.1010),base(v(1,.02,-.35),v(0,1,0)),v(.0200,.0112,.0180)),.018); d=corta(d,elipse(p-v(.0170,1.6890,.1000),v(.0070,.0080,.0110)),.010);
  // nariz
  F n=fuso(p,fu(v(0,1.6970,.0930),v(0,1.6590,.1170),.0070,.0072,.0078,.5,1,1,v(0,0,1),v(0,.0010,.0012))); n=une(n,elipse(p-v(0,1.6570,.1010),v(.0140,.0210,.0170)),.010); n=une(n,elipse(p-v(0,1.6568,.1180),v(.0086,.0078,.0088)),.008);
  n=une(n,elipR(p,v(.0112,1.6520,.1070),base(v(.30,-.06,-1),v(0,1,0)),v(.0112,.0068,.0056)),.0060); n=une(n,cap(p,v(0,1.6510,.1175),v(0,1.6450,.1060),.0036,.0042),.0060);
  d=une(d,n,.0090); d=corta(d,elipR(p,v(.0064,1.6440,.1105),base(v(.30,.35,1),v(0,1,0)),v(.0058,.0030,.0027)),.0024);
  d=corta(d,cap(p,v(.0172,1.6585,.1045),v(.0184,1.6490,.1015),.0010,.0008),.0070);
  // boca: arco dentário, lábios e linha
  d=une(d,elipse(p-v(0,1.6210,.0760),v(.0295,.0200,.0312)),.014);
  F l=fuso(p,fu(v(.0246,1.6190,.0962),v(0,1.6226,.1086),.0016,.0046,.0044,.72,1,1,v(0,0,1),v(-.0010,.0010,.0064))); l=une(l,elipse(p-v(.0062,1.6246,.1086),v(.0080,.0028,.0036)),.0060); d=une(d,l,.0042);
  l=fuso(p,fu(v(.0236,1.6176,.0958),v(0,1.6126,.1080),.0014,.0052,.0055,.70,1,1,v(0,0,1),v(-.0010,-.0010,.0064))); d=une(d,l,.0042);
  if(p.z>.07f){ F c=liso(.0262,.0205,p.x),l=1.6186f-.0011f*liso(.007,.0,p.x)-.0004f*liso(.010,.018,p.x)+.0011f*liso(.014,.026,p.x); d+=.0019f*c*expf(-q2((p.y-l)/.0011f))+.0012f*c*expf(-q2((p.y-l)/.0030f)); d+=.0014f*expf(-q2((p.x-.0252f)/.0030f)-q2((p.y-1.6186f)/.0034f)); } // linha da boca e cantos
  d=corta(d,cap(p,v(0,1.6400,.1122),v(0,1.6295,.1140),.0016,.0020),.0060); d=corta(d,elipse(p-v(0,1.6015,.1115),v(.0170,.0045,.0075)),.0120);
  d=corta(d,cap(p,v(.0215,1.6480,.1035),v(.0325,1.6250,.0915),.0004,.0002),.0140);
  // pálpebras: uma casca à volta do olho, com a abertura em amêndoa e a prega de cima
  V q=p-OLHO; F u=q.x,h=q.y; F lid=une(bola(p,OLHO,.0141f),elipse(q-v(0,.0048,-.0008),v(.0150,.0092,.0143)),.004); d=une(d,lid,.0085);
  { F s=u>-.0005f?(u+.0005f)/.0152f:(u+.0005f)/.0158f; F c=std::max(0.f,1-s*s); F cima=.0044f*powf(c,.60f)*(1+.10f*s*(-1))+.0006f*s-.0002f*(1-c), baixo=-.0054f*powf(c,.85f)+.0006f*s-.0006f*(1-c)*(s<0); F ab=std::max(h-cima,baixo-h)*.85f; ab=std::max(ab,fabsf(u+.0003f)-.0154f); ab=std::max(ab,-q.z); d=corta(d,ab,.0011); }
  if(q.z>0){ F c=.0088f-.0052f*q2((u-.001f)/.0170f); d+=.0013f*liso(.0190,.0140,fabsf(u))*expf(-q2((h-c)/.0014f)); } // prega da pálpebra
  return d; }
static F cabeca(V p){ F d=rosto(p); d=une(d,elipse(p-v(.0700,1.6735,-.0030),v(.0065,.0200,.0100)),.008); d=une(d,orelha(p),.0040); F c=couro(p); if(c>-.012f){ B3 b; V q=orelhaL(p,b); F lo=liso(.0,.010,comp(v(q.x*.75f,q.y,q.z))-.026f); d-=.0011f*liso(-.0040,.0100,c)*lo; } return d; }
// a pele toda
static F pele(V p){ p.x=meio(p.x,p.y>1.57f?.0015f:.0015f+.0045f*liso(1.57f,1.53f,p.y)); F d=1.55f-p.y; if(p.y>1.50f) d=cabeca(p); F t=tronco(p); t=une(t,ombros(p),.026); t=une(t,p.y>1.38f?pescoco(p):1.46f-p.y,.026); V b=bracoLocal(p); F a=braco(b); t=une(t,a,.026);
  // axila: a prega da frente (peitoral) e a de trás (grande dorsal) ficam marcadas
  t=corta(t,elipR(p,v(.196,1.318,-.012),base(v(.5,1,0),v(0,0,1)),v(.050,.018,.016)),.022);
  t=une(t,p.y<1.06f?perna(p):p.y-1.0f,.030); if(p.y<.98f) t=corta(t,cap(p,v(0,.800,-.02),v(0,.862,-.02),.018,.006),.020); return une(d,t,.024); }
