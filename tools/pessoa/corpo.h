// O corpo de um homem de 1,80 m, de dentro para fora: ossos que se notam, músculos e pele. Metros; y para cima, z para a frente, x > 0 é o lado esquerdo dele.
#pragma once
#include "base.h"
// ---------------------------------------------------------------- articulações
static const F R45=.70710678f;
static const V OMBRO=v(.186,1.446,-.014), DB=v(R45,-R45,0), UB=v(R45,R45,0), FB=v(0,0,1);  // braço em repouso a 45°: ao longo, para fora, para a frente
static const F COT=.302f, PUL=.564f;                                                       // cotovelo e pulso, medidos do ombro
static const V ANCA=v(.092,.938,.000), JOELHO=v(.124,.508,.012), TORN=v(.150,.095,-.022);
static inline V bracoLocal(V p){ V q=p-OMBRO; return {dot(q,DB),dot(q,UB),q.z}; }
static inline V bracoMundo(V q){ return OMBRO+DB*q.x+UB*q.y+FB*q.z; }
// dedos, no referencial da mão (x = ao longo, y = costas da mão, z = lado do polegar; origem no pulso)
struct Dedo{ V j[4]; F r[4]; };
static Dedo dedo(V b,F leque,const F(&c)[3],const F(&r)[4],F curva=1){ Dedo d; d.j[0]=b; F a[3]={.26f*curva,.43f*curva,.55f*curva}; for(int i=0;i<3;i++) d.j[i+1]=d.j[i]+v(cosf(a[i])*cosf(leque),-sinf(a[i]),cosf(a[i])*sinf(leque))*c[i]; for(int i=0;i<4;i++) d.r[i]=r[i]; return d; }
static const Dedo DEDOS[4]={ dedo(v(.0870,-.0010,.0255),.075,{.0425,.0250,.0170},{.0112,.0106,.0094,.0078}), dedo(v(.0890,.0008,.0050),.012,{.0470,.0290,.0180},{.0114,.0108,.0096,.0079}), dedo(v(.0820,.0000,-.0148),-.075,{.0430,.0270,.0180},{.0109,.0102,.0091,.0075}), dedo(v(.0740,-.0030,-.0325),-.18,{.0340,.0195,.0165},{.0099,.0091,.0081,.0068}) };
static const V POL[4]={ v(.0200,-.0075,.0215), v(.0200+.0225,-.0075-.0215,.0215+.0315), v(.0425+.0238,-.0290-.0150,.0530+.0178), v(.0663+.0215,-.0440-.0125,.0708+.0065) };
static const F POLR[4]={.0140,.0124,.0114,.0090};
// ---------------------------------------------------------------- mão
static F mao(V p){
  // carpo e metacarpos: uma palmeta que alarga do pulso até aos nós
  F d=1; { F t=lim(p.x/.088f),t2=lim((p.x+.024f)/.050f),w=mist(.0195f,mist(.0300f,.0395f,t),t2),h=mist(.0110f,mist(.0160f,.0125f,t),t2),zc=mist(-.001f,-.0035f,t); V q=v(p.x-lim(p.x,-.024f,.074f),p.y+.0045f+.006f*t*q2((p.z-zc)/.04f),p.z-zc); F e=powf(powf(fabsf(q.z)/w,2.8f)+powf(fabsf(q.y)/h,2.8f),1/2.8f); F r=sqrtf(q.z*q.z+q.y*q.y); d=e>1e-4f?std::max(r*(1-1/e),-h):-h; d=sqrtf(q2(std::max(d,0.f))+q.x*q.x)+std::min(d,0.f)-.0005f; }
  // eminências do polegar e do mindinho, e a almofada por baixo dos dedos
  d=une(d,elipR(p,v(.032,-.0165,.0190),base(v(.80,-.28,.52),v(0,1,0)),v(.0330,.0150,.0170)),.013);
  d=une(d,elipR(p,v(.034,-.0160,-.0215),base(v(1,0,-.10),v(0,1,0)),v(.0360,.0120,.0130)),.012);
  d=une(d,elipse(p-v(.0800,-.0125,-.0020),v(.0130,.0085,.0330)),.010);
  d=corta(d,elipse(p-v(.054,-.0275,-.0010),v(.026,.0085,.0125)),.012);
  // prega de pele entre o polegar e o indicador
  d=une(d,fuso(p,fu(v(.034,-.012,.030),v(.076,-.006,.0300),.009,.0085,.006,.4,1,.75,v(0,1,0))),.016);
  // tendões e nós
  for(int i=0;i<4;i++){ const Dedo&D=DEDOS[i]; V n=D.j[0]; d=une(d,cap(p,v(.012,.0082,n.z*.28f),n+v(-.004,.0060,0),.0026,.0030),.0095); d=une(d,elipse(p-(n+v(-.0015,.0022,0)),v(.0112,.0098,.0100)),.0075); }
  F g=1; for(int i=0;i<4;i++){ const Dedo&D=DEDOS[i]; F e=1; for(int k=0;k<3;k++){ V a=D.j[k],b=D.j[k+1],x=norm(b-a),y=norm(v(0,1,0)-x*x.y); F ra=D.r[k],rb=D.r[k+1],L=comp(b-a); // falange: mais estreita a meio, com polpa por baixo
      e=une(e,cap(p,a,b,ra*.95f,rb*.95f),.005); e=une(e,elipR(p,mist(a,b,.50f)-y*(ra*.20f),base(x,y),v(L*.52f,ra*.92f,ra*1.0f)),.008); if(k) e=une(e,elipse(p-(a+y*(ra*.06f)),v(ra*1.0f,ra*.98f,ra*1.0f)),.006); }
    V x=norm(D.j[3]-D.j[2]),y=norm(v(0,1,0)-x*x.y); e=une(e,elipR(p,D.j[3]-x*.0045f-y*(D.r[3]*.18f),base(x,y),v(.0112,D.r[3]*.98f,D.r[3]*1.08f)),.005);
    e=cruzam(e,-dot(p-D.j[0],norm(D.j[1]-D.j[0]))-.006f,.004); g=std::min(g,e); }
  d=une(d,g,.0095);
  // polegar
  { F e=cap(p,POL[0],POL[1],POLR[0],POLR[1]); e=une(e,cap(p,POL[1],POL[2],POLR[1]*.93f,POLR[2]*.95f),.005); V x=norm(POL[3]-POL[2]),fora=norm(v(-.18,.62,.76)),y=norm(fora-x*dot(fora,x)); e=une(e,elipse(p-POL[1],v(.0122,.0122,.0122)),.004); e=une(e,cap(p,POL[2],POL[3],POLR[2]*.92f,POLR[3]*.92f),.004); e=une(e,elipR(p,mist(POL[2],POL[3],.58f)-y*.0018f,base(x,y),v(.0180,.0088,.0108)),.005); e=une(e,elipR(p,POL[3]-x*.002f-y*.0012f,base(x,y),v(.0105,.0078,.0096)),.004);
    d=une(d,e,.0125); }
  return d; }
// ---------------------------------------------------------------- braço (x ao longo, y para fora, z para a frente = lado de dentro do cotovelo)
static F braco(V p){
  static const Fuso M[]={
    // braço: bicípite (duas cabeças), braquial, tricípite (três cabeças) e tendão
    fu(v(.040,.000,.022),v(.292,-.006,.014),.012,.0265,.006,.60,1.06,1.0,v(0,0,1),v(0,-.004,.022)),
    fu(v(.060,.014,.020),v(.290,.000,.013),.010,.0215,.006,.58,1,1,v(0,0,1),v(0,.004,.016)),
    fu(v(.130,.016,.006),v(.312,.006,.012),.012,.0235,.010,.62,1,1.05),
    fu(v(.015,-.016,-.030),v(.262,-.008,-.026),.013,.0280,.009,.46,1,1,v(0,0,1),v(0,-.010,-.014)),
    fu(v(.055,.016,-.022),v(.255,.007,-.027),.011,.0265,.008,.42,1,1,v(0,0,1),v(0,.012,-.014)),
    fu(v(.150,-.014,-.018),v(.285,-.012,-.022),.010,.0190,.009,.55),
    fu(v(.190,.000,-.036),v(.318,.000,-.029),.010,.0110,.010,.5,1.5,.65),
    // antebraço: braquiorradial, extensores, flexores, cubital e a crista do cúbito
    fu(v(.246,.021,.008),v(.540,.004,.020),.008,.0205,.0045,.34,1,1,v(0,1,0),v(0,.012,.010)),
    fu(v(.292,.030,-.002),v(.545,.0125,.006),.010,.0215,.0050,.26,1.1,.95,v(0,1,0),v(0,.012,-.002)),
    fu(v(.300,.022,-.016),v(.545,.0120,-.010),.010,.0195,.0050,.28,1,1,v(0,1,0),v(0,.010,-.010)),
    fu(v(.292,-.026,.004),v(.548,-.0120,.006),.011,.0245,.0050,.27,1.1,1,v(0,1,0),v(0,-.012,.010)),
    fu(v(.300,-.022,-.014),v(.552,-.0080,-.016),.011,.0230,.0060,.28,1,1,v(0,1,0),v(0,-.012,-.008)) };
  F d=cap(p,v(-.01,0,-.002),v(.300,0,-.004),.0400,.0325); for(int i=0;i<7;i++) d=une(d,fuso(p,M[i]),.018);
  // cotovelo: epicôndilos e olecrânio
  F c=elipse(p-v(.302,.000,-.004),v(.034,.0345,.0285)); c=une(c,elipse(p-v(.298,-.0285,-.007),v(.0130,.0085,.0095)),.012); c=une(c,elipse(p-v(.299,.0265,-.006),v(.0140,.0085,.0095)),.012); c=une(c,elipse(p-v(.300,-.003,-.0290),v(.0170,.0120,.0095)),.012); d=une(d,c,.016);
  F a=1; { F t=lim((p.x-.300f)/.262f); F u_=liso(0.f,1.f,t),w=mist(.0355f,.0235f,u_),e=mist(.0365f,.0165f,u_); { F g=lim(1-fabsf(t-.24f)/.30f); w+=.0040f*g*g*(3-2*g); e+=.0030f*g*g*(3-2*g); } V q=v(p.x-lim(p.x,.300f,.562f),p.y,p.z+.001f); F g=sqrtf(q2(q.y/e)+q2(q.z/w)+q2(q.x/w)); a=(g-1)*std::min(w,e); }
  for(int i=7;i<12;i++) a=une(a,fuso(p,M[i]),.019); a=une(a,cap(p,v(.330,.004,-.0290),v(.545,.006,-.0215),.0055,.0050),.013);
  a=une(a,elipse(p-v(.545,.0115,-.0195),v(.0110,.0070,.0070)),.008); a=une(a,elipse(p-v(.553,.004,.0205),v(.0150,.0085,.0065)),.010); // apófises do pulso
  a=une(a,cap(p,v(.470,-.0125,.003),v(.560,-.0125,.002),.0030,.0030),.007); // tendões da palma
  d=une(d,a,.016); d=corta(d,elipse(p-v(.312,.000,.0420),v(.020,.013,.012)),.016); // prega do cotovelo
  if(p.x>.48f) d=une(d,mao(p-v(PUL,0,0)),.024); return d; }
// ---------------------------------------------------------------- tronco
static F ombros(V p){ // músculos à volta do ombro, em coordenadas do mundo, lado esquerdo
  static const Fuso M[]={
    fu(v(.088,1.492,.032),v(.284,1.338,.012),.014,.0410,.010,.44,1.10,1,v(0,0,1),v(.030,.016,.026)),    // deltoide da frente
    fu(v(.166,1.494,-.012),v(.298,1.336,-.006),.016,.0415,.011,.42,1.10,1,v(1,1,0),v(.036,.034,0)),    // do lado
    fu(v(.120,1.478,-.066),v(.288,1.336,-.020),.014,.0400,.010,.44,1.10,1,v(0,0,-1),v(.026,.014,-.024)) };
  F d=fuso(p,M[0]); d=une(d,fuso(p,M[1]),.022); return une(d,fuso(p,M[2]),.022); }
static F tronco(V p){
  // perfis medidos: meia largura, frente e costas a cada altura
  static const Tab<13> W={{.860,.900,.945,.985,1.030,1.080,1.130,1.180,1.240,1.300,1.360,1.420,1.470},{.140,.160,.170,.167,.158,.148,.143,.146,.154,.158,.152,.128,.080}};
  static const Tab<13> A={{.860,.900,.945,.985,1.030,1.080,1.130,1.180,1.240,1.300,1.360,1.420,1.470},{.070,.082,.092,.097,.100,.100,.098,.100,.108,.110,.100,.076,.050}};
  static const Tab<13> C={{.860,.900,.945,.985,1.030,1.080,1.130,1.180,1.240,1.300,1.360,1.420,1.470},{.090,.105,.108,.100,.086,.076,.074,.082,.096,.106,.110,.104,.080}};
  F y=lim(p.y,.880f,1.462f),w=W(y),a=A(y),c=C(y),z=p.z/(p.z>0?a:c),x=p.x/w; F e=powf(powf(fabsf(x),2.35f)+powf(fabsf(z),2.35f),1/2.35f),r=sqrtf(p.x*p.x+p.z*p.z),dy=p.y-y; F d=e>1e-4f?r*(1-1/e):-w; d=std::max(d*.9f,-.12f); d=dy==0?d:sqrtf(q2(std::max(d+.03f,0.f))+dy*dy)-.03f;
  static const Fuso M[]={
    fu(v(.010,1.355,.090),v(.252,1.366,.012),.030,.0400,.012,.36,1.75,.72,v(0,.10,1),v(.010,-.022,.044)),  // peitoral: do esterno ao úmero
    fu(v(.016,1.440,.060),v(.240,1.380,.014),.016,.0280,.010,.42,1.5,.75,v(0,.35,1),v(.014,.004,.030)),    // feixe da clavícula
    fu(v(.092,1.120,-.044),v(.176,1.400,-.040),.026,.0420,.020,.66,1.5,.70,v(.8,0,-.6),v(.030,.004,-.010)), // grande dorsal
    fu(v(.020,1.250,-.092),v(.150,1.470,-.060),.018,.0340,.014,.55,1.7,.55,v(0,0,-1),v(-.006,.006,-.020)), // trapézio e romboides
    fu(v(.034,.985,-.072),v(.032,1.330,-.090),.018,.0260,.014,.30,1.05,.85,v(0,0,-1),v(0,0,.012)),        // eretores da coluna
    fu(v(.038,.930,.076),v(.044,1.262,.098),.020,.0330,.022,.62,1.05,.55,v(0,0,1),v(0,0,.012)),          // reto abdominal
    fu(v(.120,1.010,.040),v(.140,1.210,.022),.028,.0340,.020,.42,1.2,.9,v(1,0,.4),v(.010,0,.008)) };     // oblíquo
  for(const Fuso&f:M) d=une(d,fuso(p,f),.034);
  d=une(d,elipR(p,v(.142,1.400,-.070),base(v(.35,1,0),v(0,0,-1)),v(.078,.022,.050)),.030); // omoplata
  d=une(d,elipR(p,v(.132,1.035,.020),base(v(-.25,.2,1),v(0,1,0)),v(.060,.030,.024)),.040); // crista ilíaca
  // nádegas
  d=une(d,elipR(p,v(.074,.926,-.066),base(v(.45,-.75,0),v(0,0,-1)),v(.092,.056,.076)),.030); d=une(d,elipse(p-v(.142,.950,-.012),v(.048,.075,.060)),.040);
  // linha do esterno, linha branca e sulco da coluna
  d=corta(d,cap(p,v(0,1.440,.118),v(0,1.280,.142),.010,.010),.024); d=corta(d,cap(p,v(0,1.240,.130),v(0,1.095,.118),.006,.006),.020); d=corta(d,cap(p,v(0,1.400,-.140),v(0,1.020,-.105),.012,.013),.030); d=corta(d,elipse(p-v(0,1.083,.110),v(.007,.009,.016)),.010);
  d=corta(d,cap(p,v(0,.860,-.130),v(0,.975,-.122),.010,.004),.022);
  return d; }
static F pescoco(V p){
  F t=lim((p.y-1.460f)/.190f); V c=mist(v(0,1.460,-.024),v(0,1.650,.004),t); F w=mist(.0520f,.0415f,liso(0,.55,t)),e=mist(.0540f,.0550f,t); V q=p-c; F d=(sqrtf(q2(q.x/w)+q2(q.z/e)+q2(q.y/.10f)*(p.y<1.46f||p.y>1.65f))-1)*.055f;
  static const Fuso M[]={
    fu(v(.050,1.668,-.018),v(.012,1.490,.034),.011,.0135,.0065,.42,1,1,v(1,0,1),v(.004,0,.000)),          // esternocleidomastóideo
    fu(v(.045,1.650,-.020),v(.054,1.494,.018),.009,.0095,.006,.42,1,1,v(1,0,1),v(-.004,0,.000)),
    fu(v(.014,1.664,-.048),v(.166,1.490,-.032),.016,.0245,.014,.62,1.20,.85,v(.5,1,-.3),v(-.054,-.050,.006)), // trapézio de cima, em leque
    fu(v(.026,1.574,-.040),v(.150,1.482,-.030),.024,.0275,.018,.45,1.1,.9,v(.3,1,-.2),v(-.016,-.020,.004)),
    fu(v(.040,1.520,-.040),v(.130,1.470,-.020),.036,.0340,.026,.45),
    fu(v(.018,1.680,-.046),v(.028,1.500,-.052),.016,.0195,.023,.5) };                                      // nuca
  for(const Fuso&f:M) d=une(d,fuso(p,f),.026);
  d=une(d,elipse(p-v(0,1.560,.0400),v(.0100,.0180,.0110)),.018); d=une(d,elipse(p-v(0,1.592,.026),v(.030,.014,.026)),.022); // maçã de Adão e hioide
  d=une(d,fuso(p,fu(v(.014,1.482,.044),v(.172,1.494,-.010),.0080,.0060,.0085,.5,1,1,v(0,1,0),v(.004,.004,.014))),.018);  // clavícula
  d=corta(d,bola(p,v(0,1.496,.062),.0080),.020); return d; }
// ---------------------------------------------------------------- perna
static F perna(V p){
  V a=ANCA,k=JOELHO,t=TORN; static const Fuso M[]={
    fu(v(.115,.930,.034),v(.124,.560,.036),.036,.0500,.016,.40,1.05,.95,v(0,0,1),v(.004,0,.024)),   // reto femoral
    fu(v(.150,.880,.004),v(.150,.548,.024),.030,.0440,.014,.45,1,1,v(1,0,0),v(.018,0,.014)),        // vasto externo
    fu(v(.100,.760,.020),v(.098,.536,.030),.020,.0380,.017,.70,1,1,v(1,0,0),v(-.006,0,.012)),       // vasto interno
    fu(v(.056,.900,.004),v(.092,.640,-.004),.040,.0500,.020,.30,1,1,v(1,0,0),v(-.004,0,.004)),      // adutores
    fu(v(.100,.880,-.040),v(.150,.520,-.024),.034,.0420,.011,.42,1,1,v(0,0,-1),v(.010,0,-.018)),    // bicípite femoral
    fu(v(.080,.880,-.040),v(.098,.516,-.022),.034,.0400,.010,.42,1,1,v(0,0,-1),v(-.004,0,-.018)),   // semitendinoso
    fu(v(.148,.505,-.018),v(.156,.250,-.040),.014,.0370,.010,.36,1,1,v(0,0,-1),v(.004,0,-.026)),    // gémeo externo
    fu(v(.104,.510,-.018),v(.142,.235,-.040),.014,.0400,.010,.38,1,1,v(0,0,-1),v(-.006,0,-.026)),   // gémeo interno
    fu(v(.130,.420,-.020),v(.150,.150,-.048),.022,.0320,.0085,.36,1.15,.9,v(0,0,-1),v(0,0,-.006)),  // solear
    fu(v(.140,.470,.022),v(.146,.180,.010),.012,.0215,.009,.30,1,1,v(0,0,1),v(.012,0,.008)),        // tibial anterior
    fu(v(.158,.460,-.002),v(.172,.170,-.020),.010,.0190,.008,.32,1,1,v(1,0,0),v(.006,0,0)) };       // peroneais
  F d=cap(p,a,k,.062,.044); for(int i=0;i<6;i++) d=une(d,fuso(p,M[i]),.018); F b=cap(p,k,t,.040,.029); for(int i=6;i<11;i++) b=une(b,fuso(p,M[i]),.014); b=une(b,cap(p,v(.128,.450,.026),v(.140,.170,.006),.012,.010),.014); // canela
  b=une(b,fuso(p,fu(v(.149,.230,-.052),v(.150,.100,-.062),.012,.0080,.0110,.5)),.016); // tendão de Aquiles
  d=une(d,b,.022); d=une(d,elipse(p-v(.124,.518,.050),v(.0230,.0270,.0140)),.016); d=une(d,cap(p,v(.126,.495,.050),v(.129,.455,.042),.0095,.0100),.012); d=une(d,elipse(p-v(.124,.505,.004),v(.049,.036,.042)),.018); // rótula, tendão e côndilos
  d=une(d,elipse(p-v(.174,.100,-.026),v(.0120,.0180,.0160)),.012); d=une(d,elipse(p-v(.126,.108,-.016),v(.0120,.0180,.0160)),.012); return d; } // maléolos
