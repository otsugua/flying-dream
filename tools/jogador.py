"""A personagem do jogo em poucos polígonos: homem de sobretudo preto e óculos escuros.
Parte da versão detalhada (corpo e roupa MakeHuman, CC0), que está no histórico: git show 675641f:assets/char.bin
Reduz a malha, faz o cabelo num só volume, veste cinto e punhos, e pinta tudo numa textura: cor, dobras, sombras e desgaste.
uso: PYTHONPATH=<dir com xatlas, embreex, trimesh, scikit-image> python3 tools/jogador.py <dir com char.bin e as texturas antigas> <dir do meshoptimizer> <dir temporário>
     -> assets/jogador.bin, assets/jogador.webp"""
import sys, os, json, struct, subprocess
import numpy as np, trimesh, xatlas
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
from skimage import measure
A,MO,TMP=sys.argv[1:4]; AQUI=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(AQUI,'..','assets'); TX=1024; ABA=512
b=open(A+'/char.bin','rb').read(); n0=struct.unpack('<I',b[:4])[0]; J=json.loads(b[4:4+n0]); get=lambda d:np.frombuffer(b,d[2],d[1],4+n0+d[0])
OSS=[q['n'] for q in J['bones']]; NB=OSS.index('Capuz'); BI={n:i for i,n in enumerate(OSS[:NB])}; H={n:np.array(J['sexos'][0]['h'][i]) for n,i in BI.items()}
norm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
CORES=lambda f,m='RGB':np.asarray(Image.open(A+'/'+f).convert(m)).astype(np.float32)/255
def amostra(img,uv): h,l=img.shape[:2]; c=np.stack([(uv[:,1]%1)*h-.5,(uv[:,0]%1)*l-.5]); return np.stack([map_coordinates(img[:,:,k],c,order=1,mode='wrap') for k in range(img.shape[2])],1)
# ruído a três dimensões, para as manchas não terem costuras
RG=np.random.default_rng(7).random((24,24,24)); 
def ruido(p,f,o=0): return map_coordinates(RG,(p*f+o*3.7).T,order=1,mode='grid-wrap')
def fbm(p,f,o=0,k=4): return sum(ruido(p,f*2**i,o+i)*.5**i for i in range(k))/sum(.5**i for i in range(k))
def liso(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def malha(nome,filtro=None):
    m=J['meshes'][nome]; s=m['s'][0]; P=get(s['pos']).reshape(-1,4)/32767.; q=get(s['nrm']).reshape(-1,4)/127.; W=np.zeros((len(P),len(OSS))); si=get(m['si']).reshape(-1,4); sw=get(m['sw']).reshape(-1,4)/255.
    for k in range(4): np.add.at(W,(np.arange(len(P)),si[:,k]),sw[:,k])
    W=W[:,:NB]; W/=np.maximum(W.sum(1,keepdims=True),1e-9); d=dict(P=P[:,:3]+[0,.9,0],N=norm(q[:,:3]),solto=np.maximum(q[:,3],0),W=W,uv=get(m['uv']).reshape(-1,2)/65535.,F=get(m['idx']).reshape(-1,3).astype(int),x=get(m['x'])/255. if 'x' in m else np.zeros(len(P)),part=get(m['part']).astype(int) if 'part' in m else np.zeros(len(P),int))
    d['uv']=d['uv']*[1,1]; d['F']=d['F'][filtro(d)] if filtro else d['F']; return d
def junta(*L):
    o=0; r={k:[] for k in L[0]}
    for d in L:
        for k in r: r[k].append(d[k]+o if k=='F' else d[k])
        o+=len(d['P'])
    return {k:np.concatenate(v) for k,v in r.items()}
def solda(d,tol=2e-4):
    us=np.unique(d['F']); K=np.round(d['P'][us]/tol).astype(np.int64); _,i,inv=np.unique(K,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); m=np.full(len(d['P']),-1); m[us]=inv; F=m[d['F']]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]; n=len(i); c=np.bincount(inv,minlength=n)[:,None]
    med=lambda a:np.stack([np.bincount(inv,a[us][:,k],n) for k in range(a.shape[1])],1)/c
    return dict(P=med(d['P']),N=norm(med(d['N'])),W=med(d['W']),solto=med(d['solto'][:,None])[:,0],x=med(d['x'][:,None])[:,0],F=F)
JUNTAS=['LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot','Neck','Head','Spine2','Hips']+[s+'Hand'+d+k for s in ('Left','Right') for d in ('Thumb','Index','Middle','Ring','Pinky') for k in '123']
def reduz(L):
    """L: [(malha soldada, triângulos, peso das normais, peso das juntas)]"""
    f=TMP+'/simp.json'; T=[]
    for d,alvo,wn,wj in L:
        u=[j for j in JUNTAS if d['W'][:,BI[j]].max()>.2][:28]; a=np.concatenate([d['N'],d['W'][:,[BI[j] for j in u]]],1); T.append(dict(v=np.round(d['P'],6).ravel().tolist(),f=d['F'].ravel().tolist(),a=np.round(a,4).ravel().tolist(),na=a.shape[1],wa=[wn]*3+[wj]*len(u),alvo=int(alvo)))
    json.dump(T,open(f,'w')); subprocess.run(['node',AQUI+'/simplifica.mjs',MO,f],check=True); R=[]
    for (d,*_),r in zip(L,json.load(open(f))): F=np.array(r['r']).reshape(-1,3); u,i=np.unique(F,return_inverse=True); R.append(dict({k:d[k][u] for k in ('P','N','W','solto','x')},F=i.reshape(-1,3)))
    return R
TROCA=np.array([BI[n.replace('Left','§').replace('Right','Left').replace('§','Right')] for n in OSS[:NB]])
def metade(d): c=d['P'][d['F']].mean(1)[:,0]; e=dict(d); e['F']=d['F'][c>0]; return e
def espelha(d,solda_=True):
    P=d['P'].copy(); 
    if solda_: P[np.abs(P[:,0])<.0025,0]=0
    m=dict(P=P*[-1,1,1],N=d['N']*[-1,1,1],W=d['W'][:,TROCA],solto=d['solto'],x=d['x'],F=d['F'][:,[0,2,1]]); a=dict(d,P=P); r=junta(a,m)
    if solda_: r['uv']=np.zeros((len(r['P']),2)); r=solda(r); r.pop('uv',None)
    return r
# ---------------------------------------------------------------- malhas detalhadas
pele=malha('skin'); cx=pele['P'][pele['F']].mean(1); mao=np.abs(cx[:,0])>.3; cara=dict(pele,F=pele['F'][~mao]); maos=dict(pele,F=pele['F'][mao]); olhos=malha('eyes')
casaco=malha('outfit',lambda d:d['part'][d['F'][:,0]]==0); camisa=malha('outfit',lambda d:d['part'][d['F'][:,0]]==1); calcas=malha('outfit',lambda d:d['part'][d['F'][:,0]]==2); fill=malha('fill'); sap=malha('shoes'); ocu=malha('oculos'); cab=malha('cabeloh'); sob=malha('browsh'); lash=malha('lashes')
# mangas: a bainha acaba direita, metida dentro do punho
def eixo(s): F=H[s+'ForeArm']; W=H[s+'Hand']; a=norm(W-F); u=norm(np.array([0,1,0])-a*a[1]); return W,a,u,np.cross(a,u)
PUNHO=[]
for s,x in (('Left',1),('Right',-1)):
    W,a,u,q=eixo(s); d=casaco['P']-W; t=d@a; k=(casaco['P'][:,0]*x>.3)&(t>-.075); r=np.hypot(d@u,d@q); an=np.arctan2(d@q,d@u); N=10; R=[]
    for i in range(N): dd=np.abs(np.angle(np.exp(1j*(an-(i+.5)*2*np.pi/N)))); z=k&(dd<.42)&(t<-.012); R.append(np.percentile(r[z],80) if z.sum()>2 else .045)
    R=np.array(R); R=(np.roll(R,1)+2*R+np.roll(R,-1))/4; R=R*.6+R.mean()*.4; perf=[(-.066,.0030),(-.060,.0085),(.004,.0095),(.008,.0045),(.002,-.0045),(-.040,-.0075)]; P=[];UV=[];F=[];Wt=[]
    for j,(tt,e) in enumerate(perf):
        for i in range(N): g=(i+.5)*2*np.pi/N; P.append(W+a*tt+(u*np.cos(g)+q*np.sin(g))*(R[i]+e)/np.cos(np.pi/N)); w=np.zeros(NB); h=.10+.16*np.clip((tt+.045)/.07,0,1); w[BI[s+'Hand']]=h; w[BI[s+'ForeArm']]=1-h; Wt.append(w)
    for j in range(len(perf)-1):
        for i in range(N): A0=j*N+i;B0=j*N+(i+1)%N; F+=[(A0,B0,B0+N),(A0,B0+N,A0+N)]
    P=np.array(P);F=np.array(F); fn=np.cross(P[F[:N*2:2,1]]-P[F[:N*2:2,0]],P[F[:N*2:2,2]]-P[F[:N*2:2,0]]); fora=((P[F[2*N:4*N:2]].mean(1)-W)-((P[F[2*N:4*N:2]].mean(1)-W)@a)[:,None]*a); fn=np.cross(P[F[2*N:4*N:2,1]]-P[F[2*N:4*N:2,0]],P[F[2*N:4*N:2,2]]-P[F[2*N:4*N:2,0]])
    if (fn*fora).sum()<0: F=F[:,[0,2,1]]
    PUNHO.append(dict(P=P,F=F,W=np.array(Wt),solto=np.zeros(len(P)),x=np.zeros(len(P)),N=np.zeros((len(P),3))))
    z=k&(t>-.030); casaco['P'][z]=W+a*(-.030)+(casaco['P'][z]-W-a*t[z,None])*.90
# cinto, por cima da passagem para as abas
rg=J['sexos'][0]['ring']; rn=rg['n']; rp=get(rg['pos']).reshape(-1,3)[:rn]; rs=get(rg['si']).reshape(-1,4)[:rn]; rw=get(rg['sw']).reshape(-1,4)[:rn]; cz=rg['cz']; ry=rg['y']; o=casaco['P']; z=(np.abs(o[:,1]-ry-.008)<.043)&(np.abs(o[:,0])<.3); L=np.hypot(rp[:,0],rp[:,2]-cz); raio=[]
for i in range(rn): v=o[z][:,[0,2]]-[0,cz]; q=np.hypot(*v.T); c=(v@(np.array([rp[i,0],rp[i,2]-cz])/L[i]))/q; k=(c>.994)&(q<L[i]+.05); raio.append(max(L[i],q[k].max() if k.any() else 0))
raio=np.array(raio); raio=(np.r_[raio[0],raio[:-1]]+2*raio+np.r_[raio[1:],raio[-1]])/4; col=list(range(0,rn,2)); col=col if col[-1]==rn-1 else col+[rn-1]; P=[];Wt=[];F=[]
for j,(h,e) in enumerate(((-.024,.003),(-.018,.012),(.030,.013),(.036,.002))):
    for i in col: g=(raio[i]+e)/L[i]; P.append([rp[i,0]*g,ry+h,(rp[i,2]-cz)*g+cz]); w=np.zeros(NB); [w.__setitem__(rs[i,k],w[rs[i,k]]+rw[i,k]) for k in range(4)]; Wt.append(w/w.sum())
C_=len(col)
for j in range(3):
    for i in range(C_-1): a0=j*C_+i; F+=[(a0,a0+1,a0+C_),(a0+1,a0+C_+1,a0+C_)]
P=np.array(P);F=np.array(F); fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); 
if (fn*(P[F].mean(1)-[0,ry,cz])*[1,0,1]).sum()<0: F=F[:,[0,2,1]]
cinto=dict(P=P,F=F,W=np.array(Wt),solto=np.zeros(len(P)),x=np.zeros(len(P)),N=np.zeros((len(P),3)))
# cabelo: as madeixas viram um só volume
im=CORES('hair.webp','RGBA'); 
def espalha(d,n,semente=3):
    a,b_,c=(d['P'][d['F'][:,k]] for k in range(3)); ar=np.linalg.norm(np.cross(b_-a,c-a),axis=1); r=np.random.default_rng(semente); i=r.choice(len(ar),n,p=ar/ar.sum()); s=np.sqrt(r.random(n)); t=r.random(n); B=np.stack([1-s,s*(1-t),s*t],1); return np.einsum('ij,ijk->ik',B,d['P'][d['F'][i]]),np.einsum('ij,ijk->ik',B,d['uv'][d['F'][i]]),np.einsum('ij,ijk->ik',B,d['N'][d['F'][i]])
hp,huv,hn=espalha(cab,260000); hc=amostra(im,huv); k=hc[:,3]>.5; hp,hc,hn=hp[k],hc[k],hn[k]; ce=solda(junta(cara,olhos)); cabT=trimesh.Trimesh(ce['P'],ce['F'],process=False)
vx=.0035; lo=hp.min(0)-.03; dim=np.ceil((hp.max(0)+.03-lo)/vx).astype(int); G=np.zeros(dim); np.add.at(G,tuple(((hp-lo)/vx).astype(int).T),1.); G=np.minimum(G,4)/4.; G=gaussian_filter(G,1.15); G/=np.percentile(G[G>.02],80)
g=np.stack(np.meshgrid(*[np.arange(s) for s in dim],indexing='ij'),-1).reshape(-1,3)*vx+lo+vx/2; t_=cKDTree(ce['P']); d,i=t_.query(g); dentro=((g-ce['P'][i])*ce['N'][i]).sum(1); ph=cKDTree(hp).query(g,distance_upper_bound=.02)[0]; topo=((g[:,1]>1.695)&(g[:,2]<.080)|(g[:,1]>1.662)&(g[:,2]<.050))&(ph<.016); D=np.where((dentro<.0005)&(ph<.019),np.clip(-dentro/.006,0,1.),0); D=np.where(topo&(dentro<.005),1.,D).reshape(dim); G=np.maximum(G,gaussian_filter(D,.8)*1.2)
v,f,_,_=measure.marching_cubes(G,.42); v=v*vx+lo+vx/2; m=trimesh.Trimesh(v,f); cc=m.split(only_watertight=False); m=max(cc,key=lambda q:len(q.faces)); 
if m.volume<0: m.invert()
trimesh.smoothing.filter_taubin(m,iterations=6); c=m.triangles_center; d,i=t_.query(c); s=((c-ce['P'][i])*ce['N'][i]).sum(1); m.update_faces(~((s<-.0015)&(d<.03))|(c[:,1]>1.72)); m.remove_unreferenced_vertices(); W=np.zeros((len(m.vertices),NB)); W[:,BI['Head']]=1; dd=t_.query(m.vertices)[0]
cabelo=dict(P=np.array(m.vertices),F=np.array(m.faces),N=np.array(m.vertex_normals),W=W,solto=np.zeros(len(W)),x=np.clip(dd/.03,0,1))
# ---------------------------------------------------------------- redução
S=lambda *q:solda(junta(*q)); den=dict(cabeca=S(cara,olhos),mao=solda(maos),casaco=S(casaco,fill),camisa=solda(camisa),calcas=solda(calcas),sapatos=solda(sap),oculos=solda(ocu),cabelo=cabelo)
ALVO=dict(cabeca=(300,.25,.05),mao=(360,.10,.12),casaco=(1150,.22,.35),camisa=(110,.1,.1),calcas=(520,.12,.35),sapatos=(170,.2,.05),oculos=(120,.12,0),cabelo=(420,.10,0)); MET={'cabeca','mao','sapatos','oculos'}
ent=[]
for k,(al,wn,wj) in ALVO.items(): d=den[k]; ent.append((metade(d) if k in MET else d,al,wn,wj))
red=dict(zip(ALVO,reduz(ent)))
for k in MET: red[k]=espelha(red[k],k in('cabeca','oculos'))
red['punhos']=junta(*[{q:p[q] for q in p} for p in PUNHO]); red['cinto']=cinto
MAT=dict(cabeca=0,mao=0,casaco=1,camisa=2,calcas=2,sapatos=3,cabelo=4,oculos=5,punhos=1,cinto=7); ORD=['mao','casaco','camisa','calcas','sapatos','punhos','cinto','cabeca','cabelo','oculos']; NCORPO=7
DENS=dict(cabeca=1.9,mao=1.55,casaco=1.,camisa=.9,calcas=.8,sapatos=.9,cabelo=1.35,oculos=1.3,punhos=1.25,cinto=.9)
gr=[]; o=0; V=[];F=[];Wt=[];SO=[];XX=[]
for gi,k in enumerate(ORD): d=red[k]; V.append(d['P']);F.append(d['F']+o);Wt.append(d['W']);SO.append(d['solto']);XX.append(d['x']); gr+=[gi]*len(d['P']); o+=len(d['P']); print(k,len(d['P']),'pontos',len(d['F']),'triângulos')
V,F,Wt,SO,XX,gr=map(np.concatenate,(V,F,Wt,SO,XX,[gr])); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); ok=np.linalg.norm(fn,axis=1)>1e-9; F,fn=F[ok],fn[ok]; N=np.zeros_like(V); [np.add.at(N,F[:,k],fn) for k in range(3)]; N=norm(N)
# ---------------------------------------------------------------- textura
esc=np.array([DENS[ORD[g]] for g in gr])[:,None]; at=xatlas.Atlas(); at.add_mesh((V*esc+np.stack([gr*3.,gr*0,gr*0],1)).astype(np.float32),F.astype(np.uint32)); co=xatlas.ChartOptions(); co.max_iterations=4; co.max_cost=3.; co.normal_deviation_weight=1.2; po=xatlas.PackOptions(); po.resolution=TX; po.padding=4; po.bilinear=True; po.create_image=False; at.generate(co,po); vm,FI,uv=at[0]; vm=vm.astype(int); FI=FI.astype(int); print('atlas',at.width,at.height,'peças',at.chart_count,'cheio',at.utilization, 'pontos',len(vm))
uv=uv*np.array([at.width,at.height]); f_=min(TX/at.width,TX/at.height); uv=uv*f_; Va,Na,ga=V[vm],N[vm],gr[vm]
# raios contra a malha detalhada: cor, normal e sombra de contacto
todos=['cabeca','mao','casaco','camisa','calcas','sapatos','cabelo','oculos']; cena=trimesh.util.concatenate([trimesh.Trimesh(den[k]['P'],den[k]['F'],process=False) for k in todos]); from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
cenaR=RI(cena); r=np.random.default_rng(1); E=norm(r.normal(size=(56,3)))
def luz(P_,N_,alc=.22):
    s=np.zeros(len(P_)); w=np.zeros(len(P_))
    for e in E: d=norm(N_*1.02+e); d_=d*1.; h=cenaR.intersects_location(P_+N_*.0022,d_,multiple_hits=False); L=np.full(len(P_),9.); L[h[1]]=np.linalg.norm(h[0]-P_[h[1]],axis=1); s+=np.clip(L/alc,0,1)**.7; w+=1
    return s/w
bruto_=dict(cabeca=junta(cara,olhos),mao=maos,casaco=junta(casaco,fill),camisa=camisa,calcas=calcas,sapatos=sap,oculos=ocu); bruto_['cabeca']['part']=np.r_[np.zeros(len(cara['P']),int),np.ones(len(olhos['P']),int)]
RT={k:RI(trimesh.Trimesh(d['P'],d['F'],process=False)) for k,d in bruto_.items()}; TE=dict(pele=CORES('skin.webp'),fato=CORES('outfit.jpg'),fatoN=CORES('outfit_n.jpg'),sap=CORES('shoes.jpg'),olhos=CORES('eyes.png'))
def alvo(k,p,n):
    """ponto da malha detalhada por trás de cada ponto da textura"""
    d=bruto_[k]; o_=p+n*.02; loc,ir,it=RT[k].intersects_location(o_,-n,multiple_hits=False); T=trimesh.Trimesh(d['P'],d['F'],process=False); q=p.copy(); tri=np.full(len(p),-1); z=np.linalg.norm(loc-p[ir],axis=1)<.045; q[ir[z]]=loc[z]; tri[ir[z]]=it[z]; f=tri<0
    if f.any(): c,_,ti=trimesh.proximity.closest_point_naive(T,p[f]) if f.sum()<60 else fechado(T,p[f]); q[f]=c; tri[f]=ti
    B=np.clip(trimesh.triangles.points_to_barycentric(d['P'][d['F'][tri]],q),0,1); B/=B.sum(1,keepdims=True); I=d['F'][tri]; mix=lambda a:np.einsum('ij,ij...->i...',B,a[I]); return q,mix(d['uv']),norm(mix(d['N'])),mix(d['x']),d['part'][I[:,0]],tri
def fechado(T,p):
    c=T.triangles_center; _,i=cKDTree(c).query(p,k=12); best=np.full(len(p),9.); q=p.copy(); t=np.zeros(len(p),int)
    for j in range(12): a=trimesh.triangles.closest_point(T.triangles[i[:,j]],p); d=np.linalg.norm(a-p,axis=1); z=d<best; best[z]=d[z]; q[z]=a[z]; t[z]=i[z,j]
    return q,best,t
def relevo(k,tri,uv_,n,forca):
    d=bruto_[k]; I=d['F'][tri]; e1=d['P'][I[:,1]]-d['P'][I[:,0]]; e2=d['P'][I[:,2]]-d['P'][I[:,0]]; u1=d['uv'][I[:,1]]-d['uv'][I[:,0]]; u2=d['uv'][I[:,2]]-d['uv'][I[:,0]]; r=1/np.where(np.abs(u1[:,0]*u2[:,1]-u2[:,0]*u1[:,1])<1e-12,1e-12,u1[:,0]*u2[:,1]-u2[:,0]*u1[:,1]); t=norm((e1*u2[:,1:]-e2*u1[:,1:])*r[:,None]); s=norm((e2*u1[:,:1]-e1*u2[:,:1])*r[:,None]); m=amostra(TE['fatoN'],uv_)*2-1; return norm(t*m[:,:1]*forca+s*m[:,1:2]*forca+n*m[:,2:3])
img=np.zeros((TX+ABA,TX,3),np.float32); cob=np.zeros((TX+ABA,TX),bool); pp=[];pn=[];pg=[];px=[]
for t in FI:
    q=uv[t]; x0,y0=np.floor(q.min(0)).astype(int)-1; x1,y1=np.ceil(q.max(0)).astype(int)+1; gx,gy=np.meshgrid(np.arange(max(x0,0),min(x1,TX)),np.arange(max(y0,0),min(y1,TX))); c=np.stack([gx+.5,gy+.5],-1).reshape(-1,2); M=np.array([q[1]-q[0],q[2]-q[0]]).T; dt=np.linalg.det(M)
    if abs(dt)<1e-9: continue
    bc=(np.linalg.inv(M)@(c-q[0]).T).T; B=np.stack([1-bc.sum(1),bc[:,0],bc[:,1]],1); z=(B>-.03).all(1)
    if z.any(): B=np.clip(B[z],0,1); B/=B.sum(1,keepdims=True); pp.append(B@Va[t]); pn.append(B@Na[t]); pg.append(np.full(z.sum(),ga[t[0]])); px.append(c[z].astype(int))
pp,pn,pg,px=map(np.concatenate,(pp,pn,pg,px)); pn=norm(pn); C=np.zeros((len(pp),3)); Nd=pn.copy(); Q=pp.copy()
sbp,sbu,_=espalha(sob,40000); sba=amostra(CORES('brows.webp','RGBA'),sbu)[:,3]; sbT=cKDTree(sbp[sba>.4]); hT=cKDTree(hp); hl=hc[:,:3].mean(1); hl=hl/np.percentile(hl,75); hr=np.linalg.norm(hp-[0,1.63,.045],axis=1)
CAB=np.array([.040,.031,.026]); AO=np.ones(len(pp))
for gi,k in enumerate(ORD):
    z=pg==gi; p,n=pp[z],pn[z]; m=n.copy(); Nd_=n
    if k in bruto_: q,u,nd,x,part,tri=alvo(k,p,n); Q[z]=q; Nd_=nd
    if k in('cabeca','mao'):
        c=amostra(TE['pele'],u)**2.2*np.array([.74,.76,.76]); e=part==1; c[e]=amostra(TE['olhos'],u[e])**2.2; lu=(c*[.4,.5,.1]).sum(1,keepdims=True); c=np.where(e[:,None],c,c*.56+lu*np.array([1.12,.98,.86])*.44); m=nd
        c*=(.80+.42*fbm(q,55,1))[:,None]; 
        if k=='cabeca':
            d=sbT.query(q)[0]; w=liso(.0042,.0012,d)[:,None]*.85; c=c*(1-w)+CAB*.8*w; d=hT.query(q,k=6)[0].mean(1); w=(liso(.012,.003,d)*(q[:,1]>1.60)*(.6+.4*ruido(q,420)))[:,None]; w=np.maximum(w,x[:,None]*.8); c=c*(1-w)+CAB*w
            ba=liso(1.602,1.590,q[:,1])*liso(1.52,1.548,q[:,1])*liso(.02,.07,q[:,2])*(1-liso(.0,.012,.012-np.hypot(q[:,0]/1.9,(q[:,1]-1.573)))) ; c*=(1-.26*ba*(.55+.45*ruido(q,520,2)))[:,None]*np.where(ba[:,None]>.05,[.98,1.,1.03],1.)
        else: # sujidade nas dobras e nas unhas
            c*=(1-.22*liso(.55,.75,fbm(q,70,5)))[:,None]
    elif k in('casaco','punhos'):
        if k=='casaco': g=amostra(TE['fato'],u)[:,1]; m=relevo(k,tri,u,nd,2.1); d=np.clip(g**2.2*2.2,.2,1.7)
        else: q=p; d=np.ones(len(p))*.9; m=norm(n+(fbm(p,60,4)[:,None]-.5)*.5)
        c=np.array([.0250,.0246,.0270])*(.45+.55*d)[:,None]*(.72+.55*fbm(q,34,2))[:,None]
        gas=liso(.56,.74,fbm(q,26,6))*liso(.42,.62,ruido(q,190,3)); c=c*(1-gas[:,None]*.5)+np.array([.105,.098,.092])*gas[:,None]*.5
    elif k in('camisa','calcas'):
        g=amostra(TE['fato'],u)[:,1]; m=relevo(k,tri,u,nd,2.0); d=np.clip(g**2.2*2.2,.3,1.6); c=np.array([.0190,.0195,.0225] if k=='calcas' else [.0135,.0135,.0150])*(.5+.5*d)[:,None]*(.70+.6*fbm(q,48,3))[:,None]
        if k=='calcas': po_=liso(.34,.06,q[:,1])*(.3+.7*fbm(q,38,8)); c=c*(1-po_[:,None]*.55)+np.array([.085,.072,.056])*po_[:,None]*.55
    elif k=='sapatos':
        c=np.array([.020,.0195,.0200])*(.55+.9*fbm(q,60,2))[:,None]+amostra(TE['sap'],u).mean(1,keepdims=True)**2.2*.03; so=q[:,1]<.016; c[so]=np.array([.05,.047,.043])*(.7+.6*ruido(q[so],200))[:,None]; po_=liso(.075,.0,q[:,1])*(.25+.75*fbm(q,50,8)); c=c*(1-po_[:,None]*.6)+np.array([.105,.088,.068])*po_[:,None]*.6; m=nd
    elif k=='cinto': c=np.array([.018,.0175,.0185])*(.7+.6*fbm(p,60,3))[:,None]; y=p[:,1]-ry; c*=(1-.45*(np.abs(np.abs(y-.006)-.018)<.0016))[:,None]; b_=(np.abs(p[:,0])<.026)&(np.abs(y-.006)<.019)&(p[:,2]>cz); bi=b_&~((np.abs(p[:,0])<.017)&(np.abs(y-.006)<.011)); c[bi]=np.array([.30,.28,.24])*(.6+.6*ruido(p[bi],300))[:,None]
    elif k=='cabelo':
        d,i=hT.query(p+n*.002,k=10); w=1/(d+.0008)**2*(hr[i]>hr[i].max(1,keepdims=True)-.006); l=(hl[i]*w).sum(1)/w.sum(1); l=np.clip(l,.25,1.9); fio=.75+.5*ruido(p*[1,.18,.30],620,4); c=CAB*(.35+.95*l*fio)[:,None]; m=n
    elif k=='oculos': c=np.where(x[:,None]>.5,np.array([.010,.011,.014]),np.array([.016,.0155,.016])*(.8+.5*ruido(q,300))[:,None]); m=nd
    m=norm(m); ao=luz(Q[z],norm(Nd_)) if k!='oculos' else np.ones(len(p)); AO[z]=ao; C[z]=c; Nd[z]=m
    # luz pintada: de cima, com as dobras marcadas e as arestas gastas
    dob=(m*n).sum(1); alto=.5+.5*m[:,1]; q_=.66+.44*alto+.10*m[:,2]; f=np.clip(1-(1-dob)*2.2,.35,1); forte={'cabeca':.75,'mao':.85,'cabelo':.6,'oculos':.2}.get(k,1.); L=1+(q_*f*(.42+.62*ao)-1)*forte; dif=norm(m)-n; ar=liso(.10,.34,(dif*np.array([0,1,.2])).sum(1)) if k in('casaco','calcas','punhos') else 0; C[z]=c*L[:,None]+(np.array([.050,.048,.047])*(ar*liso(.35,.6,fbm(p,90,9)))[:,None] if np.ndim(ar) else 0)
# arestas vivas da malha simples: riscos claros no casaco
ed={}
for i,t in enumerate(F):
    for a,c_ in ((0,1),(1,2),(2,0)): ed.setdefault(tuple(sorted((t[a],t[c_]))),[]).append(i)
fnn=norm(fn); viv=[]
for (a,c_),l in ed.items():
    if len(l)==2 and ORD[gr[a]] in('casaco','punhos','sapatos') and fnn[l[0]]@fnn[l[1]]<.80 and (V[F[l[1]]].mean(0)-V[F[l[0]]].mean(0))@fnn[l[0]]<0: s=np.linspace(0,1,14)[:,None]; viv.append(V[a]*(1-s)+V[c_]*s)
viv=np.concatenate(viv); z=np.isin(pg,[ORD.index(k) for k in('casaco','punhos','sapatos')]); d=cKDTree(viv).query(pp[z])[0]; w=liso(.0045,.0008,d)*liso(.40,.62,fbm(pp[z],85,11)); C[z]=C[z]*(1-w[:,None]*.6)+np.array([.125,.117,.108])*w[:,None]*.6
img[px[:,1],px[:,0]]=C; cob[px[:,1],px[:,0]]=True
for _ in range(10):
    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): r_=np.roll(np.roll(img,dx,1),dy,0); rc=np.roll(np.roll(cob,dx,1),dy,0); z=rc&~cob; z[TX:]=False; img[z]=r_[z]; cob|=z
# abas do casaco: por fora à esquerda, forro à direita
yy,xx=np.mgrid[0:ABA,0:ABA]/ABA; pt=np.stack([xx.ravel()*1.15,yy.ravel()*.75,xx.ravel()*0],1)
for lado in (0,1):
    p=pt+[0,0,lado*2.3]; nz=fbm(p,30,2); preg=.5+.5*np.sin(xx.ravel()*2*np.pi*9+2.2*(fbm(p*[1,.25,1],9,4)-.5)*6); v=yy.ravel(); u=xx.ravel(); c=(np.array([.0250,.0246,.0270]) if not lado else np.array([.0190,.0186,.0215]))*(.70+.6*nz)[:,None]*(.66+.42*preg)[:,None]
    if lado: c*=(.80+.34*(np.sin(u*2*np.pi*46)>.2))[:,None]
    bor=np.minimum(np.minimum(u,1-u)*1.15,(1-v)*.75); c*=(1-.5*np.exp(-((bor-.016)/.0022)**2))[:,None]; ga_=liso(.010,.0,bor)*(.35+.65*liso(.3,.6,fbm(p,60,7))); c=c*(1-ga_[:,None]*.8)+np.array([.135,.128,.120])*ga_[:,None]*.8
    po_=liso(.55,1.,v)*liso(.30,.75,fbm(p,14,8)+.25*(v-.6)); c=c*(1-po_[:,None]*.42)+np.array([.092,.080,.064])*po_[:,None]*.42; gas=liso(.60,.76,fbm(p,22,6))*liso(.4,.65,ruido(p,170,3)); c=c*(1-gas[:,None]*.45)+np.array([.105,.098,.092])*gas[:,None]*.45; c*=(.62+.38*liso(.0,.10,v))[:,None]
    img[TX:,lado*ABA:(lado+1)*ABA]=c.reshape(ABA,ABA,3)
srgb=(np.clip(img,0,1)**(1/2.2)*255+.5).astype('u1'); Image.fromarray(srgb).save(OUT+'/jogador.webp',quality=88,method=6); Image.fromarray(srgb).save(TMP+'/jogador.png')
# ---------------------------------------------------------------- ficheiro
buf=[];off=0
def put(a):
    global off; d=a.tobytes(); d+=b'\0'*(-len(d)%4); e=[off,int(a.size),a.dtype.str]; buf.append(d); off+=len(d); return e
Wv=Wt[vm]; si=np.argsort(-Wv,1)[:,:4]; sw=np.take_along_axis(Wv,si,1); sw/=sw.sum(1,keepdims=True); si[sw<.004]=0; q=np.round(sw*255).astype(int); q[:,0]+=255-q.sum(1); mat=np.array([MAT[ORD[g]] for g in ga]); mat[(mat==5)&(XX[vm]>.5)]=6; w4=np.where(mat==4,XX[vm],np.where(mat==1,np.maximum(SO[vm],0),SO[vm]))
ordem=np.argsort(ga[FI[:,0]],kind='stable'); FI=FI[ordem]; nc=int((ga[FI[:,0]]<NCORPO).sum()*3)
meta=dict(bones=[dict(n=n,p=J['bones'][i]['p'],h=J['sexos'][0]['h'][i],t=J['sexos'][0]['t'][i]) for n,i in BI.items()],corpo=dict(pos=put(np.round(np.c_[Va-[0,.9,0],np.zeros(len(Va))]*32767).astype('<i2')),nrm=put(np.round(np.c_[Na,w4]*127).astype('i1')),uv=put(np.round(np.c_[uv[:,0]/TX,uv[:,1]/(TX+ABA)]*65535).clip(0,65535).astype('<u2')),si=put(si.astype('u1')),sw=put(q.astype('u1')),mat=put(mat.astype('u1')),idx=put(FI.astype('<u2').ravel()),nc=nc),
  ring=dict(n=rn,cz=cz,y=ry,pos=put(get(rg['pos'])),si=put(get(rg['si'])),sw=put(get(rg['sw']))),clips={k:dict(c,q=put(get(c['q'])),hip=put(get(c['hip']))) for k,c in J['clips'].items()},aba=[TX/(TX+ABA),ABA/TX])
j=json.dumps(meta,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT+'/jogador.bin','wb').write(struct.pack('<I',len(j))+j+b''.join(buf)); print(len(Va),'pontos',len(FI),'triângulos; bin',os.path.getsize(OUT+'/jogador.bin'),'webp',os.path.getsize(OUT+'/jogador.webp'))
