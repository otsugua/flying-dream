// Programa da escultura.
//   escultura malhas DIR   grava as malhas finas de cada peça e as juntas do esqueleto (juntas.json)
//   escultura coze PEÇA ENTRADA SAÍDA   para cada ponto (posição, normal) procura a superfície da peça e devolve posição e normal exatas
#include "roupa.h"
#include <cstring>
static F PELE(V p){ return pele(p); }
static F BRACO(V p){ return braco(bracoLocal(p)); }
static F CAMISOLA(V p){ F g=std::max(camisola(p),BAINHA-p.y); if(p.y>1.42f) g=std::max(g,-gola(p)); return g; }
static F CALCAS(V p){ F g=calcas(p); return std::max(std::max(g,p.y-.010f*liso(.0,-.12,p.z)-CINTO),.032f-p.y); }
static F TENIS(V p){ return tenis(p); }
static F OLHOS(V p){ return bola(p,OLHO,OLHOR); }
// relógio no pulso esquerdo: bracelete, caixa e mostrador
static F RELOGIO(V w){ V p=bracoLocal(w); V q=p-v(PUL-.030f,.0010,.0); F r=sqrtf(q2(q.y/.0210f)+q2(q.z/.0285f)); F aro=(r-1)*.0235f; F d=cruzam(aro-.0030f,std::max(.0002f-aro,fabsf(q.x)-.0085f),.0012); V c=q-v(0,.0250,0); F rc=sqrtf(c.x*c.x+c.z*c.z); d=une(d,cruzam(rc-.0190f,fabsf(c.y)-.0044f,.0016),.0020); d=corta(d,std::max(rc-.0160f,.0036f-c.y),.0008); d=std::min(d,cap(c,v(0,0,.0190),v(0,0,.0222),.0022,.0022)); return d; }
struct Peca{ const char*n; Campo f; V lo,hi; F h; };
int main(int c,char**a){
  std::vector<Peca> L={ {"cabeca",PELE,v(-.115,1.455,-.135),v(.115,1.815,.150),.00125}, {"braco",BRACO,v(.245,.98,-.11),v(.72,1.40,.12),.0015}, {"barriga",PELE,v(-.21,.955,-.17),v(.21,1.20,.17),.004}, {"camisola",CAMISOLA,v(-.40,.88,-.20),v(.40,1.60,.20),.0028}, {"calcas",CALCAS,v(-.24,.015,-.20),v(.24,1.045,.20),.0028}, {"tenis",TENIS,v(.05,-.010,-.140),v(.26,.150,.220),.0018}, {"olho",OLHOS,v(.015,1.670,.060),v(.048,1.702,.095),.0012}, {"relogio",RELOGIO,v(.45,.99,-.05),v(.62,1.13,.05),.0010} };
  if(c>2&&!strcmp(a[1],"malhas")){ std::string D=a[2]; for(auto&p:L){ if(c>3&&!strstr(a[3],p.n)) continue; Malha m=malha(p.f,p.lo,p.hi,p.h); grava((D+"/"+p.n+".mal").c_str(),m); printf("%s %zu\n",p.n,m.T.size()); }
    FILE*o=fopen((D+"/juntas.json").c_str(),"w"); auto pr=[&](const char*n,V p,bool f=false){ fprintf(o,"\"%s\":[%.5f,%.5f,%.5f]%s\n",n,p.x,p.y,p.z,f?"":","); }; fprintf(o,"{"); pr("Arm",bracoMundo(v(0,0,0))); pr("ForeArm",bracoMundo(v(COT,0,0))); pr("Hand",bracoMundo(v(PUL,0,0))); pr("UpLeg",ANCA); pr("Leg",JOELHO); pr("Foot",TORN);
    const char*N[4]={"Index","Middle","Ring","Pinky"}; char s[64]; for(int i=0;i<4;i++) for(int k=0;k<4;k++){ snprintf(s,64,"Hand%s%d",N[i],k+1); pr(s,bracoMundo(DEDOS[i].j[k]+v(PUL,0,0))); } for(int k=0;k<4;k++){ snprintf(s,64,"HandThumb%d",k+1); pr(s,bracoMundo(POL[k]+v(PUL,0,0)),k==3); } fprintf(o,"}"); fclose(o); return 0; }
  if(c>4&&!strcmp(a[1],"coze")){ Campo f; for(auto&p:L) if(!strcmp(p.n,a[2])) f=p.f; FILE*i=fopen(a[3],"rb"); int n; if(fread(&n,4,1,i)!=1) return 1; std::vector<V> P(n),N(n); if(fread(P.data(),12,n,i)!=(size_t)n||fread(N.data(),12,n,i)!=(size_t)n) return 1; fclose(i);
    std::vector<V> Q(n),M(n); std::vector<F> O(n); std::atomic<int> k{0}; auto trab=[&]{ int s; while((s=k.fetch_add(256))<n) for(int j=s;j<std::min(n,s+256);j++){ V p=P[j]+N[j]*.009f; F t=0; bool ok=false; for(int it=0;it<40&&t<.024f;it++){ F d=f(p-N[j]*t); if(d<.00008f){ ok=true; break; } t+=std::max(d*.75f,.00005f); } V q=ok?p-N[j]*t:P[j]; if(!ok) for(int it=0;it<4;it++){ F e=.0004f; V g=norm(v(f(q+v(e,0,0))-f(q-v(e,0,0)),f(q+v(0,e,0))-f(q-v(0,e,0)),f(q+v(0,0,e))-f(q-v(0,0,e)))); q=q-g*(f(q)*.8f); }
      F e=.00045f; M[j]=norm(v(f(q+v(e,0,0))-f(q-v(e,0,0)),f(q+v(0,e,0))-f(q-v(0,e,0)),f(q+v(0,0,e))-f(q-v(0,0,e)))); Q[j]=q; F cv=f(q+M[j]*.0022f)-.0022f; O[j]=cv; } }; std::vector<std::thread> T; for(int j=0;j<(int)std::thread::hardware_concurrency();j++) T.emplace_back(trab); for(auto&t:T) t.join();
    FILE*o=fopen(a[4],"wb"); fwrite(Q.data(),12,n,o); fwrite(M.data(),12,n,o); fwrite(O.data(),4,n,o); fclose(o); return 0; }
  return 1; }
