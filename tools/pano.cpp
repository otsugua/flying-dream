// Assenta um tecido sobre o corpo: malha massa-mola com gravidade e colisão, para as pregas nascerem da própria forma.
// uso: pano <entrada> <saida> <passos>. Entrada: nv nq nb | P (3f) alvo (3f) massa (1f) folga (1f) | quads (4i) | corpo pos (3f) normal (3f) | escalas (nv 2f: ao longo, à volta) eixo (nv 3f)
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <unordered_map>
#include <set>
#include <algorithm>
using namespace std; struct V{float x,y,z;}; V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};} V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} V operator*(V a,float k){return{a.x*k,a.y*k,a.z*k};} float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} float len(V a){return sqrtf(dot(a,a));}
struct C{int a,b;float d,k;}; template<class T> vector<T> le(FILE*f,size_t n){vector<T> v(n);if(fread(v.data(),sizeof(T),n,f)!=n)exit(2);return v;}
int main(int c,char**v){ FILE*f=fopen(v[1],"rb"); auto h=le<int>(f,3); int n=h[0],nq=h[1],nb=h[2]; auto P=le<V>(f,n),R=le<V>(f,n); auto M=le<float>(f,n),E=le<float>(f,n); auto Q=le<int>(f,nq*4); auto B=le<V>(f,nb),N=le<V>(f,nb); auto S=le<float>(f,n*2); auto A=le<V>(f,n); fclose(f); int passos=atoi(v[3]); float gr=c>4?atof(v[4]):9.8f;
 // ligações: arestas, diagonais e saltos (rigidez à dobra). Mais comprido ao longo do eixo do que o corpo: é a sobra que faz pregas
 set<pair<int,int>> J; vector<C> L; vector<vector<int>> viz(n); auto add=[&](int a,int b,float k){ if(a==b)return; auto p=minmax(a,b); if(!J.insert(p).second)return; V d=R[a]-R[b],ax=(A[a]+A[b])*.5f; float l=len(ax); if(l>1e-4)ax=ax*(1/l); float al=dot(d,ax); V o=d-ax*al; float sl=(S[a*2]+S[b*2])*.5f,sr=(S[a*2+1]+S[b*2+1])*.5f; float D=len(ax*(al*sl)+o*sr); L.push_back({a,b,D,k}); };
 for(int i=0;i<nq;i++){int*q=&Q[i*4]; for(int k=0;k<4;k++){add(q[k],q[(k+1)%4],1.f); viz[q[k]].push_back(q[(k+1)%4]); viz[q[(k+1)%4]].push_back(q[k]);}} for(int i=0;i<nq;i++){int*q=&Q[i*4]; add(q[0],q[2],.25f); add(q[1],q[3],.25f);}
 for(int i=0;i<n;i++) for(int a:viz[i]) for(int b:viz[i]) if(a<b){V u=R[a]-R[i],w=R[b]-R[i]; if(dot(u,w)<-.6f*len(u)*len(w)) add(a,b,.045f);}
 const float cel=.03f; unordered_map<long long,vector<int>> G; auto key=[&](int x,int y,int z){return ((long long)(x+512)<<40)|((long long)(y+512)<<20)|(z+512);}; for(int i=0;i<nb;i++) G[key(floorf(B[i].x/cel),floorf(B[i].y/cel),floorf(B[i].z/cel))].push_back(i);
 vector<V> O=P; float dt=1/90.f; for(int s=0;s<passos;s++){ float cal=s>passos*3/4?.90f:.985f; for(int i=0;i<n;i++) if(M[i]>0){V p=P[i],q=(p-O[i])*cal; O[i]=p; P[i]=p+q+V{0,-gr*dt*dt,0}*M[i];}
  for(int it=0;it<22;it++){ for(auto&l:L){V d=P[l.b]-P[l.a]; float D=len(d),wa=M[l.a]>0,wb=M[l.b]>0; if(wa+wb==0||D<1e-7)continue; float m=(D-l.d)/D/(wa+wb)*l.k; if(D<l.d) m*=.55f; P[l.a]=P[l.a]+d*(m*wa); P[l.b]=P[l.b]-d*(m*wb);} 
   if(it%4==3) for(int i=0;i<n;i++) if(M[i]>0){int X=floorf(P[i].x/cel),Y=floorf(P[i].y/cel),Z=floorf(P[i].z/cel); float bd=1e9; int bi=-1; for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int e=-1;e<2;e++){auto g=G.find(key(X+a,Y+b,Z+e)); if(g==G.end())continue; for(int j:g->second){float d=dot(P[i]-B[j],P[i]-B[j]); if(d<bd){bd=d;bi=j;}}} if(bi>=0){float d=dot(P[i]-B[bi],N[bi]); if(d<E[i]){P[i]=P[i]+N[bi]*(E[i]-d); O[i]=O[i]+(P[i]-O[i])*.35f;}}} } }
 f=fopen(v[2],"wb"); fwrite(P.data(),12,n,f); fclose(f); }
