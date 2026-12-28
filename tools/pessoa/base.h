// Formas de base para esculpir com campos de distância, e a passagem de um campo a malha.
#pragma once
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <array>
#include <string>
#include <cstring>
#include <algorithm>
#include <functional>
#include <unordered_map>
#include <thread>
#include <atomic>
typedef float F;
struct V{ F x,y,z; };
static inline V v(F x,F y,F z){ return {x,y,z}; }
static inline V operator+(V a,V b){ return {a.x+b.x,a.y+b.y,a.z+b.z}; }
static inline V operator-(V a,V b){ return {a.x-b.x,a.y-b.y,a.z-b.z}; }
static inline V operator*(V a,F k){ return {a.x*k,a.y*k,a.z*k}; }
static inline V operator*(F k,V a){ return a*k; }
static inline F dot(V a,V b){ return a.x*b.x+a.y*b.y+a.z*b.z; }
static inline V cruz(V a,V b){ return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x}; }
static inline F comp(V a){ return sqrtf(dot(a,a)); }
static inline V norm(V a){ F l=comp(a); return l>1e-12f?a*(1/l):v(0,1,0); }
static inline F lim(F x,F a=0,F b=1){ return x<a?a:x>b?b:x; }
static inline F mist(F a,F b,F t){ return a+(b-a)*t; }
static inline V mist(V a,V b,F t){ return a+(b-a)*t; }
static inline F liso(F a,F b,F x){ F t=lim((x-a)/(b-a)); return t*t*(3-2*t); }
static inline F q2(F x){ return x*x; }
static inline F meio(F x,F e){ return sqrtf(x*x+e*e)-e; } // |x| sem vinco no eixo do corpo
// uniões suaves: k é a largura da junção
static inline F une(F a,F b,F k){ F h=std::max(k-fabsf(a-b),0.f)/k; return std::min(a,b)-h*h*h*k*(1/6.f); }
static inline F corta(F a,F b,F k){ return -une(-a,b,k); }      // tira b de a
static inline F cruzam(F a,F b,F k){ return -une(-a,-b,k); }    // só onde estão os dois
static inline F bola(V p,V c,F r){ return comp(p-c)-r; }
// base ortonormal com x ao longo de d e y perto de u
struct B3{ V x,y,z; };
static inline B3 base(V d,V u){ B3 b; b.x=norm(d); b.z=norm(cruz(b.x,u)); b.y=cruz(b.z,b.x); return b; }
static inline V local(const B3&b,V p){ return {dot(p,b.x),dot(p,b.y),dot(p,b.z)}; }
static inline F elipse(V q,V r){ F a=comp(v(q.x/r.x,q.y/r.y,q.z/r.z)), b=comp(v(q.x/(r.x*r.x),q.y/(r.y*r.y),q.z/(r.z*r.z))); return b<1e-9f?-std::min(r.x,std::min(r.y,r.z)):a*(a-1)/b; }
static inline F elipR(V p,V c,const B3&b,V r){ return elipse(local(b,p-c),r); }
static inline F cap(V p,V a,V b,F ra,F rb){ V d=b-a,q=p-a; F t=lim(dot(q,d)/dot(d,d)); return comp(q-d*t)-mist(ra,rb,t); }
// músculo: vai de a a b (com barriga curva por m), raio ra→rm (em tm)→rb, achatado: l = largura, e = espessura em relação ao raio; u aponta para a espessura
struct Fuso{ V a,m,b; F ra,rm,rb,tm,l,e; V u; };
static inline F fuso(V p,const Fuso&f){ V d=f.b-f.a; F t=lim(dot(p-f.a,d)/dot(d,d)); V c=f.a*q2(1-t)+f.m*(2*t*(1-t))+f.b*(t*t); F r=t<f.tm?mist(f.ra,f.rm,sinf(1.5707963f*lim(t/f.tm))):mist(f.rb,f.rm,cosf(1.5707963f*lim((t-f.tm)/(1-f.tm)))); V q=p-c,x=norm(d),n=norm(f.u-x*dot(f.u,x)),w=cruz(x,n); F A=dot(q,x),N=dot(q,n)/f.e,W=dot(q,w)/f.l; F g=sqrtf(A*A+N*N+W*W); return (g-r)*std::min(1.f,std::min(f.l,f.e)); }
static inline Fuso fu(V a,V b,F ra,F rm,F rb,F tm=.4,F l=1,F e=1,V u={0,0,1},V dm={0,0,0}){ return {a,(a+b)*.5f+dm,b,ra,rm,rb,tm,l,e,u}; }
// tabela suave (Catmull-Rom monótona simples) ao longo de y crescente
template<int N> struct Tab{ F y[N],a[N]; F operator()(F q)const{ if(q<=y[0]) return a[0]; if(q>=y[N-1]) return a[N-1]; int i=0; while(q>y[i+1]) i++; F h=y[i+1]-y[i],t=(q-y[i])/h; F m0=i>0?(a[i+1]-a[i-1])/(y[i+1]-y[i-1]):(a[i+1]-a[i])/h, m1=i<N-2?(a[i+2]-a[i])/(y[i+2]-y[i]):(a[i+1]-a[i])/h; F t2=t*t,t3=t2*t; return (2*t3-3*t2+1)*a[i]+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*a[i+1]+(t3-t2)*h*m1; } };
// ruído
static inline F alea(int x,int y,int z){ unsigned n=x*374761393u+y*668265263u+z*2147483647u; n=(n^(n>>13))*1274126177u; return ((n^(n>>16))&0xffffff)/16777215.f; }
static inline F ruido(V p){ int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z); F x=p.x-i,y=p.y-j,z=p.z-k; x=x*x*(3-2*x); y=y*y*(3-2*y); z=z*z*(3-2*z); F s=0; for(int a=0;a<2;a++) for(int b=0;b<2;b++) for(int c=0;c<2;c++) s+=alea(i+a,j+b,k+c)*(a?x:1-x)*(b?y:1-y)*(c?z:1-z); return s; }
// ---------------------------------------------------------------- malha
struct Malha{ std::vector<V> P,N; std::vector<std::array<int,3>> T; };
typedef std::function<F(V)> Campo;
static void paralelo(int n,const std::function<void(int)>&f){ std::atomic<int> i{0}; std::vector<std::thread> T; int c=std::max(1u,std::thread::hardware_concurrency()); for(int t=0;t<c;t++) T.emplace_back([&]{ int k; while((k=i++)<n) f(k); }); for(auto&t:T) t.join(); }
static inline V grad(const Campo&f,V p,F e){ return v(f(v(p.x+e,p.y,p.z))-f(v(p.x-e,p.y,p.z)),f(v(p.x,p.y+e,p.z))-f(v(p.x,p.y-e,p.z)),f(v(p.x,p.y,p.z+e))-f(v(p.x,p.y,p.z-e)))*(.5f/e); }
// redes de superfície: um ponto por célula atravessada, depois encostado ao campo
static Malha malha(const Campo&f,V lo,V hi,F h){
  const int B=16; int nx=ceilf((hi.x-lo.x)/h),ny=ceilf((hi.y-lo.y)/h),nz=ceilf((hi.z-lo.z)/h),bx=(nx+B-1)/B,by=(ny+B-1)/B,bz=(nz+B-1)/B; nx=bx*B;ny=by*B;nz=bz*B; F raio=h*B*.8661f*1.6f+h*2;
  std::vector<char> viva(bx*by*bz,0); paralelo(bz,[&](int k){ for(int j=0;j<by;j++) for(int i=0;i<bx;i++){ V c=lo+v((i+.5f)*B*h,(j+.5f)*B*h,(k+.5f)*B*h); if(fabsf(f(c))<raio) viva[(k*by+j)*bx+i]=1; } });
  std::vector<int> L; for(size_t i=0;i<viva.size();i++) if(viva[i]) L.push_back(i);
  const int S=B+1; std::vector<std::vector<F>> G(L.size()); std::vector<int> onde(viva.size(),-1); for(size_t i=0;i<L.size();i++) onde[L[i]]=i;
  paralelo(L.size(),[&](int q){ int b=L[q],i0=b%bx,j0=(b/bx)%by,k0=b/(bx*by); auto&g=G[q]; g.resize(S*S*S); for(int k=0;k<S;k++) for(int j=0;j<S;j++) for(int i=0;i<S;i++) g[(k*S+j)*S+i]=f(lo+v((i0*B+i)*h,(j0*B+j)*h,(k0*B+k)*h)); });
  Malha M; std::vector<std::vector<int>> id(L.size(),std::vector<int>(B*B*B,-1));
  for(size_t q=0;q<L.size();q++){ int b=L[q],i0=b%bx,j0=(b/bx)%by,k0=b/(bx*by); auto&g=G[q]; for(int k=0;k<B;k++) for(int j=0;j<B;j++) for(int i=0;i<B;i++){ F d[8]; int s=0; for(int c=0;c<8;c++){ d[c]=g[((k+(c>>2))*S+j+((c>>1)&1))*S+i+(c&1)]; s+=d[c]<0; } if(!s||s==8) continue; V m={0,0,0}; int n=0; for(int a=0;a<8;a++) for(int e=0;e<3;e++){ int c=a|(1<<e); if(c==a||(d[a]<0)==(d[c]<0)) continue; F t=d[a]/(d[a]-d[c]); V pa=v(a&1,(a>>1)&1,a>>2),pc=v(c&1,(c>>1)&1,c>>2); m=m+mist(pa,pc,t); n++; } m=m*(1.f/n); id[q][(k*B+j)*B+i]=M.P.size(); M.P.push_back(lo+v(i0*B+i+m.x,j0*B+j+m.y,k0*B+k+m.z)*h); } }
  auto at=[&](int i,int j,int k){ if(i<0||j<0||k<0||i>=nx||j>=ny||k>=nz) return -1; int q=onde[((k/B)*by+j/B)*bx+i/B]; return q<0?-1:id[q][((k%B)*B+j%B)*B+i%B]; };
  for(size_t q=0;q<L.size();q++){ int b=L[q],i0=b%bx*B,j0=(b/bx)%by*B,k0=b/(bx*by)*B; auto&g=G[q]; for(int k=0;k<B;k++) for(int j=0;j<B;j++) for(int i=0;i<B;i++){ F d0=g[(k*S+j)*S+i]; for(int e=0;e<3;e++){ F d1=g[((k+(e==2))*S+j+(e==1))*S+i+(e==0)]; if((d0<0)==(d1<0)) continue; int x=i0+i,y=j0+j,z=k0+k,a,b_,c,d; if(e==0){ a=at(x,y-1,z-1);b_=at(x,y,z-1);c=at(x,y,z);d=at(x,y-1,z); } else if(e==1){ a=at(x-1,y,z-1);b_=at(x-1,y,z);c=at(x,y,z);d=at(x,y,z-1); } else { a=at(x-1,y-1,z);b_=at(x,y-1,z);c=at(x,y,z);d=at(x-1,y,z); } if(a<0||b_<0||c<0||d<0) continue; if(d0<0){ M.T.push_back({a,b_,c}); M.T.push_back({a,c,d}); } else { M.T.push_back({a,c,b_}); M.T.push_back({a,d,c}); } } } }
  M.N.resize(M.P.size()); paralelo((M.P.size()+4095)/4096,[&](int q){ for(size_t i=q*4096;i<std::min(M.P.size(),(size_t)(q+1)*4096);i++){ V p=M.P[i]; for(int r=0;r<2;r++){ V n=grad(f,p,h*.25f); F l=dot(n,n),d=f(p); V m=n*(-d/std::max(l,.05f)); F c=comp(m); if(c>h*.6f) m=m*(h*.6f/c); p=p+m; } M.P[i]=p; M.N[i]=norm(grad(f,p,h*.35f)); } });
  return M; }
static void grava(const char*nome,const Malha&m){ FILE*o=fopen(nome,"wb"); int c[2]={(int)m.P.size(),(int)m.T.size()}; fwrite(c,4,2,o); fwrite(m.P.data(),12,c[0],o); fwrite(m.N.data(),12,c[0],o); fwrite(m.T.data(),12,c[1],o); fclose(o); }
// ---------------------------------------------------------------- ver: uma imagem simples, com três luzes e sombra de contacto tirada do campo
struct Vista{ F az,el; V alvo; F alt; };
typedef std::function<V(V,V,int)> Cor;
static void pinta(const char*nome,const std::vector<Malha>&L,const Campo&f,const Cor&cor,const std::vector<Vista>&Vs,int W,int H){
  int n=Vs.size(); std::vector<unsigned char> I(W*n*H*3,150); paralelo(n,[&](int q){ const Vista&s=Vs[q]; F ca=cosf(s.az),sa=sinf(s.az),ce=cosf(s.el),se=sinf(s.el); V z=v(sa*ce,se,ca*ce),x=v(ca,0,-sa),y=cruz(z,x); F esc=H/s.alt; std::vector<F> Z(W*H,-9); std::vector<V> Pp(W*H),Nn(W*H); std::vector<int> Q(W*H,-1);
    for(size_t g=0;g<L.size();g++){ const Malha&m=L[g]; std::vector<V> S(m.P.size()); for(size_t i=0;i<S.size();i++){ V d=m.P[i]-s.alvo; S[i]=v(W*.5f+dot(d,x)*esc,H*.5f-dot(d,y)*esc,dot(d,z)); }
      for(auto&t:m.T){ V a=S[t[0]],b=S[t[1]],c=S[t[2]]; F A=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x); if(fabsf(A)<1e-9f) continue; int x0=std::max(0.f,ceilf(std::min(a.x,std::min(b.x,c.x))-.5f)),x1=std::min(W-1.f,floorf(std::max(a.x,std::max(b.x,c.x))-.5f)),y0=std::max(0.f,ceilf(std::min(a.y,std::min(b.y,c.y))-.5f)),y1=std::min(H-1.f,floorf(std::max(a.y,std::max(b.y,c.y))-.5f)); for(int j=y0;j<=y1;j++) for(int i=x0;i<=x1;i++){ F X=i+.5f,Y=j+.5f,u=((b.x-X)*(c.y-Y)-(b.y-Y)*(c.x-X))/A,w=((c.x-X)*(a.y-Y)-(c.y-Y)*(a.x-X))/A,r=1-u-w; if(u<-1e-4f||w<-1e-4f||r<-1e-4f) continue; F d=u*a.z+w*b.z+r*c.z; int k=j*W+i; if(d>Z[k]){ Z[k]=d; Q[k]=g; Pp[k]=m.P[t[0]]*u+m.P[t[1]]*w+m.P[t[2]]*r; Nn[k]=norm(m.N[t[0]]*u+m.N[t[1]]*w+m.N[t[2]]*r); } } } }
    V L1=norm(x*.55f+y*.75f+z*.55f),L2=norm(x*-.9f+y*.1f+z*.35f),L3=norm(x*-.5f+y*.4f+z*-.9f); for(int k=0;k<W*H;k++) if(Q[k]>=0){ V p=Pp[k],N=Nn[k]; if(dot(N,z)<0&&Q[k]!=0) N=N*-1; F ao=1; for(F e:{.004f,.012f,.03f,.06f}) ao-=std::max(0.f,e-f(p+N*e))/e*.16f; F s=1; for(F t=.006;t<.35f;t*=1.45f) s=std::min(s,lim(.5f+f(p+N*.003f+L1*t)/t*4)); V c=cor(p,N,Q[k]); F l1=std::max(0.f,dot(N,L1))*s,l2=std::max(0.f,dot(N,L2)),l3=powf(1-std::max(0.f,dot(N,z)),3)*std::max(0.f,dot(N,L3)+.4f); F g[3]={(1.02f*l1+.17f*l2+.35f*l3+.23f*ao)*(.45f+.55f*ao),(.98f*l1+.20f*l2+.37f*l3+.25f*ao)*(.45f+.55f*ao),(.90f*l1+.27f*l2+.42f*l3+.29f*ao)*(.45f+.55f*ao)}; F cc[3]={c.x,c.y,c.z}; V hh=norm(L1+z); F sp=powf(std::max(0.f,dot(N,hh)),24)*.07f*s; int j=k/W,i=k%W; for(int e=0;e<3;e++) I[(j*W*n+q*W+i)*3+e]=(unsigned char)(255*powf(lim(cc[e]*g[e]+sp),1/2.2f)); } });
  FILE*o=fopen(nome,"wb"); fprintf(o,"P6\n%d %d\n255\n",W*n,H); fwrite(I.data(),1,I.size(),o); fclose(o); }
