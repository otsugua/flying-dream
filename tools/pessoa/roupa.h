// A roupa: t-shirt, calças de ganga e ténis, desenhadas por cima do corpo como tecido que cai e faz pregas
#pragma once
#include "cabeca.h"
// pregas: ondas estreitas ao longo de uma direção, com crista viva e vale largo
static inline F prega(F fase){ F s=.5f+.5f*sinf(fase); return s*s*(3-2*s); }
static F troncoLiso(V p){ // o tronco sem sulcos: o tecido passa por cima das covas
  F d=tronco(p); d=une(d,ombros(p),.045); d=une(d,cap(p,v(0,1.300,.030),v(0,1.180,.010),.105,.100),.060); d=une(d,fuso(p,fu(v(.026,1.574,-.040),v(.150,1.482,-.030),.024,.0275,.018,.45,1.1,.9,v(.3,1,-.2),v(-.016,-.020,.004))),.04); d=une(d,fuso(p,fu(v(.040,1.520,-.040),v(.130,1.470,-.020),.036,.0340,.026,.45)),.03); return d; }
// gola: um cilindro à volta do pescoço; > 0 é tecido
static F gola(V p){ F z=(p.z+.012f)/(p.z>-.012f?.0800f:.0760f); return (powf(powf(fabsf(p.x)/.0830f,2.5f)+powf(fabsf(z),2.5f),.4f)-1-.42f*liso(1.485,1.560,p.y))*.080f; }
static const F BAINHA=.905f, MANGA=.182f;  // onde acaba a t-shirt e onde acaba a manga (ao longo do braço)
static F camisola(V p){ F s=p.x; V o=p; p.x=meio(p.x,.006f); V b=bracoLocal(p);
  // tubo que cai do peito e das omoplatas até à bainha
  static const Tab<8> W={{.88,.94,1.00,1.08,1.16,1.24,1.32,1.40},{.186,.185,.179,.168,.163,.167,.174,.174}}, A={{.88,.94,1.00,1.08,1.16,1.24,1.32,1.40},{.126,.126,.122,.117,.117,.123,.128,.116}}, C={{.88,.94,1.00,1.08,1.16,1.24,1.32,1.40},{.148,.148,.138,.120,.112,.116,.124,.124}};
  F y=lim(p.y,.84f,1.40f),w=W(y),z=p.z/(p.z>0?A(y):C(y)),e=powf(powf(fabsf(p.x/w),2.4f)+powf(fabsf(z),2.4f),1/2.4f),r=sqrtf(p.x*p.x+p.z*p.z); F t=e>1e-4f?r*(1-1/e)*.92f:-.1f; t=std::max(t+.05f*q2(liso(1.28,1.42,p.y)),p.y-1.44f);
  F d=une(troncoLiso(p)-.0070f,t,.040);
  // manga: larga, a cair do ombro
  F l=lim(b.x,.0f,.26f),rm=mist(.0580f,.0630f,liso(0,.18,l)); V q=v(0,b.y+.007f*liso(.02,.18,l),b.z+.002f); F m=sqrtf(q2(q.y/1.05f)+q2(q.z))-rm; m=std::max(m,-b.x-.02f); m=une(m,braco(b)-.0075f,.03); m=std::max(m,b.x-MANGA); d=une(d,m,.040); d=une(d,p.y>1.38f?pescoco(p)-.0045f:1.46f-p.y,.02);
  // pregas
  F lado=2.1f*liso(.03,-.03,s), n=ruido(v(o.x*9+3,o.y*7,o.z*9)), n2=ruido(v(o.x*22,o.y*17+9,o.z*22));
  F axila=comp(v((p.x-.200f)*.9f,(p.y-1.330f),(p.z-.01f)*.35f)); // leque a partir da axila
  { F a=atan2f(p.y-1.335f,.225f-p.x); F k=liso(.025,.060,axila)*liso(.24,.09,axila)*liso(.205,.180,p.x); d-=.0062f*k*prega(a*7.5f+n*4+lado+1.3f*liso(.01,-.01,o.z))*(.4f+n2); }
  { F k=liso(1.18,1.06,p.y)*liso(.0,.05,p.y-BAINHA+.02f); F f=(o.y*62+sinf(o.x*13+lado)*1.7f+n*6.f+o.z*9); d-=.0044f*k*prega(f)*liso(.25,.75,n+.25f*n2)*(.55f+.45f*liso(.06,.15,p.x)); } // enrugar na cintura
  { F f=atan2f(o.x,o.z)*11+n*3.2f; d-=.0050f*liso(1.24,.95,p.y)*prega(f)*(.45f+.7f*n2); }                 // a cair, na vertical
  { F f=(p.y*58-p.x*26+n*5+lado*2); d-=.0034f*liso(1.20,1.26,p.y)*liso(1.40,1.30,p.y)*liso(.0,.6,z)*prega(f)*liso(.45,.8,n); } // peito
  { F k=liso(.03,.09,b.x); F f=b.x*88+b.y*17+n*5+lado; d-=.0040f*k*prega(f)*liso(.3,.75,n2+.2f)*(1-.5f*liso(.14,.17,b.x)); } // manga
  // bainhas cosidas
  d-=.0011f*liso(.0195,.0175,p.y-BAINHA)*(p.x<.21f); d+=.0010f*expf(-q2((p.y-BAINHA-.0190f)/.0016f))*(p.x<.21f); { F u=MANGA-b.x; if(b.x>.10f&&sqrtf(b.y*b.y+b.z*b.z)<.098f){ d-=.0011f*liso(.0195,.0175,u); d+=.0010f*expf(-q2((u-.0190f)/.0016f)); } }
  if(p.y>1.42f){ F u=gola(p); d-=.0014f*liso(.0205,.0185,u)*liso(-.02,-.01,u); d+=.0008f*expf(-q2((u-.0200f)/.0014f)); }
  return d; }
static const F CINTO=1.020f;  // topo do cós
static F calcas(V p){ F s=p.x; V o=p; p.x=meio(p.x,.004f); F lado=1.7f*liso(.03,-.03,s);
  F d=tronco(p); d=une(d,perna(p),.040); d=une(d,elipse(p-v(.078,.930,-.058),v(.070,.080,.060)),.05); d-=.0060f;
  // perna direita: o tecido cai a direito da coxa ao tornozelo e não entra atrás do joelho
  { static const Tab<8> X={{.03,.10,.28,.50,.62,.74,.84,.90},{.1505,.1490,.1370,.1250,.1170,.1080,.1010,.0980}}, Z={{.03,.10,.28,.50,.62,.74,.84,.90},{-.0080,-.0090,-.0040,.0060,.0080,.0080,.0050,.0030}}, R={{.03,.10,.28,.50,.62,.74,.84,.90},{.0640,.0635,.0665,.0715,.0780,.0850,.0900,.0880}};
    F y=lim(p.y,.03f,.90f),e=sqrtf(q2((p.x-X(y))*1.03f)+q2((p.z-Z(y))*.94f))-R(y); d=une(d,std::max(e,p.y-.90f),.035); }
  F n=ruido(v(o.x*10+7,o.y*8,o.z*10+3)),n2=ruido(v(o.x*24+1,o.y*19,o.z*24)); V cj=v(p.x-.125f,0,p.z-.01f); F an=atan2f(cj.x,cj.z);
  // joelho: pregas atrás e aos lados; tornozelo: tecido acumulado; virilha: leque
  { F f=(o.y*70+sinf(an*2+lado)*1.6f+n*5); d-=.0062f*liso(.62,.53,p.y)*liso(.36,.45,p.y)*prega(f)*(.25f+.75f*liso(.2,-.9,cosf(an)))*(.4f+n2); }
  { F f=(o.y*78+sinf(an+lado)*2.2f+n*4); d-=.0085f*liso(.27,.13,p.y)*prega(f)*(.45f+.9f*n2); }
  { F e=comp(v(p.x-.010f,p.y-.865f,(p.z-.05f)*.6f)),f=atan2f(p.y-.875f,p.x+.01f)*9+n*4+lado; d-=.0050f*liso(.03,.06,e)*liso(.19,.09,e)*liso(.0,.03,p.z)*prega(f)*(.4f+n2); }
  { F f=(o.y*46-p.x*30+n*6+lado); d-=.0036f*liso(.90,.80,p.y)*liso(.56,.66,p.y)*prega(f)*liso(.4,.8,n2+.1f); }
  { F e=p.z<0?liso(.20,.10,fabsf(p.y-.850f)):0; d-=.0050f*e*prega(o.y*60+p.x*20+n*5)*liso(.0,-.05,p.z); }
  // cós, passadores, braguilha, costuras, bolsos e bainha
  F ys=p.y-.010f*liso(.0,-.12,p.z); d-=.0024f*liso(.9785,.9805,ys); for(F x:{.052f,.135f}) d-=.0024f*liso(.0062,.0050,fabsf(p.x-x))*liso(.972,.976,ys)*(p.z>0||x>.1f); d-=.0024f*liso(.0062,.0050,fabsf(o.x))*liso(.972,.976,ys)*(p.z<0);
  F cs=fabsf(cj.z+.004f)*(p.y>.92f?9:1); d-=.0012f*expf(-q2(cs/.0035f))*(p.x>.10f||p.y<.84f); // costuras dos lados e de dentro
  if(p.z>0&&p.y>.86f&&p.y<.979f){ F e=sqrtf(q2((p.x-.158f)*.95f)+q2((p.y-.985f)*.80f))-.062f; d-=.0011f*expf(-q2(e/.0022f)); d+=.0022f*liso(.0,-.003,e)*(e>-.03f); F fx=o.x-.0f; d-=.0016f*liso(.0,.0015,fx)*liso(.0270,.0250,fx)*liso(.885,.905,p.y); }
  if(p.z<0&&p.y>.80f&&p.y<.97f){ F x=(p.x-.080f)*(1+.10f*(p.y-.88f)/.07f),yb=(p.y-.885f),e=std::max(fabsf(x)-.060f,std::max(yb-.062f,-yb-.066f+.020f*fabsf(x)/.060f)); d-=.0018f*liso(.0010,-.0010,e); d-=.0008f*expf(-q2((e+.004f)/.0012f)); F j=p.y-(.968f-.018f*lim(1-p.x/.12f)); d-=.0010f*liso(.0,.002,j); }
  d-=.0016f*liso(.0305,.0285,p.y-.030f)*(p.y<.09f); d+=.0010f*expf(-q2((p.y-.0605f)/.0018f)); return d; }
// ---------------------------------------------------------------- ténis: sola, biqueira, gáspea, língua, atacadores e talão
static F tenis(V p){ p.x=fabsf(p.x); V q=v(p.x-.150f,p.y,p.z+.020f); { F c=cosf(.10f),s=sinf(.10f); q=v(q.x*c-q.z*s,q.y,q.x*s+q.z*c); } // aponta um pouco para fora; origem no tornozelo
  V g=v(q.x,0,q.z); F cont=cap(g,v(0,0,-.0600),v(.0040,0,.1180),.0310,.0460); cont=une(cont,cap(g,v(.0040,0,.1180),v(-.0050,0,.1640),.0460,.0350),.012); cont=corta(cont,elipse(g-v(-.0560,0,.0300),v(.0240,1,.0600)),.030); // contorno da sola, com a curva do arco por dentro
  static const Tab<9> T={{-.090,-.070,-.030,.020,.060,.100,.140,.175,.205},{.086,.094,.099,.104,.095,.076,.062,.055,.050}};
  F z=lim(q.z,-.0885f,.2035f),ele=.011f*q2(liso(.12,.205,q.z)); // a ponta levanta
  F sola=cruzam(cont-.0035f,std::max(ele-q.y,q.y-.0290f-ele*.5f-.005f*liso(-.02,-.08,q.z)),.005);
  F topo=T(z),u=lim((q.y-.02f)/std::max(topo-.02f,.01f)),enc=1-sqrtf(std::max(0.f,1-u*u)); F corpo=std::max(cont+.040f*enc*mist(.42f,.80f,liso(.0,.13,q.z)),(q.y-topo)*.9f); corpo=cruzam(corpo,.015f-q.y,.004);
  corpo=std::max(corpo,-1.f); F d=une(corpo-.0005f,sola,.0025);
  // cano: à volta do tornozelo, aberto em cima
  F cano=cap(q,v(0,.050,-.012),v(0,.112,-.010),.0415,.0400); cano=std::max(cano,q.y-(.100f+.012f*liso(-.02,-.05,q.z)+.006f*liso(.01,.04,q.z))); d=une(d,cano,.018);
  F lingua=elipR(q,v(0,.099,.030),base(v(0,1,-.75),v(0,.75,1)),v(.030,.0065,.024)); d=une(d,lingua,.006);
  // atacadores
  for(int i=0;i<5;i++){ F zz=.030f+i*.0165f,yy=T(zz)-.003f+.0015f; V a=v(-.024f+.001f*i,yy-.008f,zz-.002f),b=v(.024f-.001f*i,yy-.008f,zz+.002f); d=std::min(d,fuso(q,fu(a,b,.0030,.0034,.0030,.5,1.5,.8,v(0,1,.4),v(0,.0165,.006)))); }
  // linhas: biqueira, reforço do talão, vinco da sola
  { F e=q.z-.148f-.10f*q2(q.x/.045f)*.12f; d+=.0011f*expf(-q2(e/.0014f))*(q.y>.030f+ele); F t=q.z+.040f+.35f*(q.y-.05f); d+=.0010f*expf(-q2(t/.0014f))*(q.y>.030f&&q.y<.092f); d+=.0010f*expf(-q2((q.y-.0195f-ele*.6f)/.0011f)); }
  return d; }
