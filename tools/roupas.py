"""Roupas feitas à medida do corpo: hoodie com capuz, bolso e cordões, ténis e fato de herói."""
import numpy as np, subprocess, struct, os, tempfile
from scipy.spatial import cKDTree
def tris(q): return np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
def normais(P,T_):
    n=np.zeros_like(P); f=np.cross(P[T_[:,1]]-P[T_[:,0]],P[T_[:,2]]-P[T_[:,0]])
    for k in range(3): np.add.at(n,T_[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def nn(a,b,k=1):
    """vizinho(s) mais próximo(s) de a em b; a árvore fica guardada enquanto b for a mesma matriz"""
    t=nn.c.get(id(b)); 
    if t is None or t[0] is not b: t=(b,cKDTree(b)); nn.c={id(b):t}
    d,i=t[1].query(a,k); return i,d.reshape(len(a),-1)
nn.c={}
def vizinhos(q,n):
    E=np.concatenate([q[:,[i,(i+1)%4]] for i in range(4)]); E=E[E[:,0]!=E[:,1]]; E=np.unique(np.sort(E,1),axis=0); return E
def alisa(P,E,it,k=.5,mask=None):
    n=len(P); c=np.bincount(E.ravel(),minlength=n)[:,None].clip(1)
    for _ in range(it):
        s=np.zeros_like(P); np.add.at(s,E[:,0],P[E[:,1]]); np.add.at(s,E[:,1],P[E[:,0]]); D=(s/c-P)*k; P=P+(D if mask is None else D*mask[:,None])
    return P
def bordos(q):
    E=np.concatenate([q[:,[i,(i+1)%4]] for i in range(4)]); E=E[E[:,0]!=E[:,1]]; e,c=np.unique(np.sort(E,1),axis=0,return_counts=True); return e[c==1]
def lacos(q):
    adj={}
    for x,y in bordos(q): adj.setdefault(x,[]).append(y); adj.setdefault(y,[]).append(x)
    vis=set(); L=[]
    for s in adj:
        if s in vis: continue
        l=[s]; vis.add(s)
        while True:
            nx=[v for v in adj[l[-1]] if v not in vis]
            if not nx: break
            l.append(nx[0]); vis.add(nx[0])
        L.append(np.array(l))
    return L
def subdivide(q,qu,attrs,uv):
    """uma subdivisão linear de posições e UV em simultâneo. Os vértices antigos ficam no início; cada face dá 4 (ou 3) filhas seguidas"""
    def malha(n,A):
        E={}; new=[[] for _ in A]; st=[n]
        def mid(a,b):
            if a==b: return a
            k=(a,b) if a<b else (b,a)
            if k not in E:
                E[k]=st[0]; st[0]+=1
                for i,M in enumerate(A): new[i].append((M[a]+M[b])/2)
            return E[k]
        def cen(v):
            for i,M in enumerate(A): new[i].append(sum(M[j] for j in v)/len(v))
            st[0]+=1; return st[0]-1
        return mid,cen,lambda: [np.concatenate([M,np.array(v).reshape(-1,*M.shape[1:])]) for M,v in zip(A,new)]
    P_=malha(len(attrs[0]),attrs); U_=malha(len(uv),[uv]); Q=[]; QU=[]
    for f,g in zip(q,qu):
        k=[i for i in range(4) if f[i]!=f[(i+1)%4]]
        if len(k)<3: continue
        for (mid,cen,_),v,O in ((P_,[int(f[i]) for i in k],Q),(U_,[int(g[i]) for i in k],QU)):
            n=len(v); m=[mid(v[i],v[(i+1)%n]) for i in range(n)]; c=cen(v)
            for i in range(n): O.append([v[i],m[i],c,m[i-1]])
    return np.array(Q),np.array(QU),P_[2](),U_[2]()[0]
def assenta(P,R,M,F,q,B,N,S,A,passos,exe,g=9.8):
    d=tempfile.mkdtemp(); f=lambda a,t='<f4': np.asarray(a).astype(t).tobytes()
    open(d+'/e','wb').write(struct.pack('<3i',len(P),len(q),len(B))+f(P)+f(R)+f(M)+f(F)+f(q,'<i4')+f(B)+f(N)+f(S)+f(A)); subprocess.run([exe,d+'/e',d+'/s',str(passos),str(g)],check=True)
    return np.frombuffer(open(d+'/s','rb').read(),'<f4').reshape(-1,3).astype(float)
def raio_frente(P,T_,x,y,sg=1):
    """z da superfície vista de frente (ou de trás) em cada (x,y)"""
    a,b,c=P[T_[:,0]],P[T_[:,1]],P[T_[:,2]]; z=np.full(len(x),np.nan)
    for i in range(len(x)):
        d=(b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(b[:,1]-a[:,1])*(c[:,0]-a[:,0]); ok=abs(d)>1e-12; D=np.where(ok,d,1); u=((x[i]-a[:,0])*(c[:,1]-a[:,1])-(y[i]-a[:,1])*(c[:,0]-a[:,0]))/D; v=((b[:,0]-a[:,0])*(y[i]-a[:,1])-(b[:,1]-a[:,1])*(x[i]-a[:,0]))/D; h=ok&(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)
        if h.any(): Z=a[h,2]+u[h]*(b[h,2]-a[h,2])+v[h]*(c[h,2]-a[h,2]); z[i]=Z.max() if sg>0 else Z.min()
    return z
def crom(C,t):
    """Catmull-Rom por pontos de controlo C (k,d) em t 0..1"""
    k=len(C)-1; x=np.clip(np.asarray(t)*k,0,k-1e-6); i=x.astype(int); f=(x-i)[:,None]; p=lambda j: C[np.clip(j,0,k)]; a,b,c,d=p(i-1),p(i),p(i+1),p(i+2)
    return .5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f**2+(-a+3*b-3*c+d)*f**3)
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def esticado(P0,q,folga,it,fixo=None,k=.6):
    """tecido esticado sobre o corpo: não entra nas concavidades"""
    E=vizinhos(q,len(P0)); N=normais(P0,tris(q)); P=P0+N*folga[:,None]; m=np.ones(len(P)) if fixo is None else 1-fixo
    for _ in range(it):
        P=alisa(P,E,1,k,m); d=((P-P0)*N).sum(1); P=P+N*np.maximum(folga-d,0)[:,None]
    return P
def fora(P,q,corpo,e,it=24):
    """afasta a roupa do corpo onde ela o atravessa, e estica-a por cima das concavidades"""
    E=vizinhos(q,len(P)); borda=np.zeros(len(P)); borda[np.unique(bordos(q))]=1; m=1-borda
    for k in range(it):
        P=alisa(P,E,1,.5,m); j,_=nn(P,corpo[0]); n=corpo[1][j]; d=((P-corpo[0][j])*n).sum(1); P=P+n*np.maximum(e-d,0)[:,None]
    return alisa(P,E,2,.5,m)
def tubo(C,r,ns=6):
    n=len(C); T_=np.gradient(C,axis=0); T_/=np.linalg.norm(T_,axis=1,keepdims=True); P=[];Q=[];UV=[]
    for i in range(n):
        u=np.cross(T_[i],[0,0,1.]); u/=np.linalg.norm(u); v=np.cross(T_[i],u); ri=r[i] if np.ndim(r) else r
        for k in range(ns): t=2*np.pi*k/ns; P.append(C[i]+(u*np.cos(t)+v*np.sin(t))*ri); UV.append([k/ns,i/(n-1)])
    for i in range(n-1):
        for k in range(ns): k2=(k+1)%ns; Q.append([i*ns+k,i*ns+k2,(i+1)*ns+k2,(i+1)*ns+k])
    return np.array(P),np.array(Q),np.array(UV)
def grelha(nu,nv): i,j=np.meshgrid(np.arange(nu-1),np.arange(nv-1)); a=(j*nu+i).ravel(); return np.stack([a,a+1,a+nu+1,a+nu],1)
def orienta(P,q,fora):
    """quads com a normal para o lado de `fora` (função posição → direção)"""
    n=normais(P,tris(q)); return q if (n*fora).sum()>0 else q[:,::-1]
def anda(S,N,p,g,passos,dx=.01):
    """caminha pela superfície a partir de p na direção g, devolve pontos e normais a cada passo"""
    out=[]; no=[]
    for i in range(passos+1):
        j,_=nn(p,S,4); n=N[j].mean(1); n/=np.linalg.norm(n,axis=1,keepdims=True); o=S[j].mean(1); p=p-n*((p-o)*n).sum(1)[:,None]; out.append(p.copy()); no.append(n); d=g-n*(g*n).sum(1)[:,None]; d/=np.linalg.norm(d,axis=1,keepdims=True); p=p+d*dx
    return np.array(out),np.array(no)
def fator(q,qu,uv,P,Nl,Nh,tam,img):
    """mapa de normais: normais finas Nh vistas no referencial das normais leves Nl, ambas por vértice da mesma malha"""
    H,W=img.shape[:2]
    for f,g in zip(tris(q),tris(qu)):
        if f[0]==f[1] or f[1]==f[2] or f[0]==f[2]: continue
        t=uv[g]*[W,-H]+[0,H]; e1,e2=t[1]-t[0],t[2]-t[0]; det=e1[0]*e2[1]-e1[1]*e2[0]
        if abs(det)<1e-9: continue
        x0,y0=np.floor(t.min(0)-1).astype(int).clip(0); x1,y1=np.ceil(t.max(0)+1).astype(int); x1=min(x1,W-1); y1=min(y1,H-1)
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); dx,dy=X-t[0,0],Y-t[0,1]; u=(dx*e2[1]-dy*e2[0])/det; v=(e1[0]*dy-e1[1]*dx)/det; k=(u>-.12)&(v>-.12)&(u+v<1.12)
        if not k.any(): continue
        b=np.stack([1-u-v,u,v],-1)[k]; nl=b@Nl[f]; nl/=np.linalg.norm(nl,axis=1,keepdims=True); nh=b@Nh[f]; nh/=np.linalg.norm(nh,axis=1,keepdims=True)
        E1,E2=P[f[1]]-P[f[0]],P[f[2]]-P[f[0]]; U=uv[g]; d1,d2=U[1]-U[0],U[2]-U[0]; D=d1[0]*d2[1]-d1[1]*d2[0]; n=np.cross(E1,E2); A2=n@n
        if A2<1e-16 or abs(D)<1e-12: continue
        a=np.cross(E2,n)/A2; c=np.cross(n,E1)/A2; gu=a*d1[0]+c*d2[0]; gv=a*d1[1]+c*d2[1]; m=max(np.linalg.norm(gu),np.linalg.norm(gv)); T_=gu/m; B=gv/m
        T1=T_-nl*(nl@T_)[:,None]; B1=B-nl*(nl@B)[:,None]; h=nh-nl*(nh*nl).sum(1)[:,None]; tt=(T1*T1).sum(1); bb=(B1*B1).sum(1); tb=(T1*B1).sum(1); ht=(h*T1).sum(1); hb=(h*B1).sum(1); de=tt*bb-tb*tb+1e-9
        r=np.stack([(ht*bb-hb*tb)/de,(hb*tt-ht*tb)/de,(nh*nl).sum(1)],1); r/=np.linalg.norm(r,axis=1,keepdims=True); img[Y[k].astype(int),X[k].astype(int)]=r
class Hoodie:
    """Top do hoodie a partir do corte de uma camisola de manga comprida. P em metros, chão em y=0. J: juntas; I: índices dos ossos"""
    def __init__(s,P,w,q,qu,uv,J,I,corpo,exe,passos=240):
        q1,qu1,(P1,w1),uv1=subdivide(q,qu,[P,w],uv); q2,qu2,(P2,w2),uv2=subdivide(q1,qu1,[P1,w1],uv1); s.q,s.qu,s.uv,s.q2,s.qu2,s.uv2=q1,qu1,uv1,q2,qu2,uv2; n1=len(P1)
        T2=tris(q2); E2=vizinhos(q2,len(P2)); P2=alisa(P2,E2,6,.5); La=sorted(lacos(q2),key=lambda l:P2[l][:,1].mean()); s.gola=La[-1]; hem=P2[La[0]][:,1].mean(); P2=fora(P2,q2,corpo,.006); C0=P2.copy(); N0=normais(P2,T2); alt=P2[:,1]-hem; dg=nn(P2,P2[La[-1]])[1][:,0]
        br=w2[:,[I[a+b] for a in('Left','Right') for b in('Arm','ForeArm','Hand')]].sum(1); A=np.zeros_like(P2); A[:,1]=1; manga=np.full(len(P2),9.)
        for sd in ('Left','Right'):
            o,c,m=J[sd+'Arm'],J[sd+'ForeArm'],J[sd+'Hand']
            for a,b,i in ((o,c,I[sd+'Arm']),(c,m,I[sd+'ForeArm'])): d=(b-a)/np.linalg.norm(b-a); z=ss(.3,.7,w2[:,i])[:,None]; A=A*(1-z)+d*z
            e=(m-c)/np.linalg.norm(m-c); k=(w2[:,I[sd+'ForeArm']]+w2[:,I[sd+'Hand']])>.5; l=[l for l in La if P2[l][:,0].mean()*m[0]>0 and abs(P2[l][:,0].mean())>.3][0]; fim=(P2[l]@e).max(); manga=np.where(k,np.minimum(manga,np.maximum(fim-P2@e,0)),manga)
        A/=np.linalg.norm(A,axis=1,keepdims=True); solto=ss(.0,.05,alt-.045)*ss(.0,.05,manga-.045); b_=ss(.35,.8,br); folga=.009+.010*solto*(1-b_)+.007*solto*b_*ss(.32,.06,manga)
        P2=C0+N0*(folga+.004)[:,None]; P2=alisa(P2,E2,10,.5); S=np.ones((len(P2),2)); S[:,0]+=(.10*b_+.06*(1-b_))*solto; S[:,1]+=(.004+.016*(1-b_))*solto
        M=np.ones(len(P2)); M[dg<.012]=0; M[manga<.040]=0; M[alt<.030]=0; P2=np.where((alt<.052)[:,None],C0+N0*.008,P2); P2=np.where((manga<.052)[:,None],s.justo(C0,corpo,.0065),P2); z=ss(.040,.075,manga)[:,None]; P2=np.where((manga<.075)[:,None],P2*z+alisa(P2,E2,8,.5)*(1-z),P2)
        P3=assenta(P2,P2,M,np.full(len(P2),.004),q2,C0,N0,S,A,passos,exe,1.6); s.P2=alisa(P3,E2,2,.35,M); s.P=alisa(P3,E2,5,.4,M)[:n1]; s.w=w1; s.n1=n1; s.rib=np.minimum(alt-.050,manga-.052)[:n1]; s.solto=(solto*(1-.35*b_))[:n1]; s.hem=hem; s.C0=C0
        s.T=tris(q1); s.N=normais(s.P,s.T); s.exe=exe; s.J=J; s.I=I; s.corpo=corpo
    def justo(s,P,corpo,e):
        j,_=nn(P,corpo[0]); n=corpo[1][j]; return P-n*(((P-corpo[0][j])*n).sum(1)-e)[:,None]
    def normais_finas(s,img): # as normais leves são as da malha leve, interpoladas
        Nl=subdivide(s.q,s.qu,[s.N],s.uv)[2][0]; Nl/=np.linalg.norm(Nl,axis=1,keepdims=True); fator(s.q2,s.qu2,s.uv2,s.P2,Nl,normais(s.P2,tris(s.q2)),None,img)
    def capuz(s,cab,nu=57,nv=20):
        """capuz posto: cada linha nasce na gola, contorna a cabeça e o cabelo (cab: nuvem de pontos) e acaba na abertura à volta da cara; três filas a mais dobram a orla para dentro"""
        from scipy.spatial import ConvexHull
        L=s.P2[s.gola]; c=L.mean(0); ph=np.arctan2(L[:,0]-c[0],L[:,2]-c[2])%(2*np.pi); o=np.argsort(ph); ph,L=ph[o],L[o]; a=np.linspace(np.radians(1.5),np.radians(358.5),nu); B=np.stack([np.interp(a,ph,L[:,k],period=2*np.pi) for k in range(3)],1)+[0,.004,0]
        for _ in range(10): B[1:-1]=(B[:-2]+2*B[1:-1]+B[2:])/4
        pt,no=anda(s.P,s.N,B,np.stack([np.sin(a),0*a-.35,np.cos(a)],1),2,.008); B=pt[2]+no[2]*.0015
        for _ in range(4): B[1:-1]=(B[:-2]+2*B[1:-1]+B[2:])/4
        q_=ConvexHull(cab).equations; C=np.array([0,(cab[:,1].min()*.42+cab[:,1].max()*.58),(cab[:,2].min()+cab[:,2].max())/2]); un=lambda x:x/np.linalg.norm(x,axis=-1,keepdims=True)
        def casco(d): k=d@q_[:,:3].T; r=-(q_[:,:3]@C+q_[:,3]); return np.where(k>1e-6,r/np.maximum(k,1e-6),9.).min(1)
        folga=lambda d: .015+.034*np.clip(d@un(np.array([0,.10,-1.])),0,1)**2.2+.012*np.clip(d@np.array([0,1.,0]),0,1)**3+.045*np.clip(d@un(np.array([0,-.75,-.66])),0,1)**3
        al=np.minimum(a,2*np.pi-a); sg=np.where(a<np.pi,1,-1.)*np.sign(np.sin(a[nu//4])*B[nu//4,0]); f=al/np.pi; Z=np.zeros_like(al)
        # abertura: queixo → maçã do rosto → têmpora → testa
        zf=np.interp(f,[0,.2,.5,.75,1],[.75,.62,.46,.62,.80]); dR=un(np.stack([sg*np.sin(al),-np.cos(al),zf],1)); R=C+dR*(casco(dR)+.017)[:,None]; frente=(B[0]+B[-1])/2+[0,.005,.002]; k=ss(.30,.02,f)[:,None]; R=R*(1-k)+(frente+np.stack([sg*.0,Z,Z],1))*k
        dB=un(B-C); rB=np.linalg.norm(B-C,axis=1); dm=un(np.stack([sg*np.sin(al),(1-np.cos(al))/2*.72-(1+np.cos(al))/2*.62,-(1-np.cos(al))/2*.70+(1+np.cos(al))/2*.70],1)); n=nv-3; t=np.linspace(0,1,n); P=np.zeros((n,nu,3)); rR=np.linalg.norm(R-C,axis=1)
        for i,x in enumerate(t):
            p=(1-x)*(1-2*x)*dB+4*x*(1-x)*dm+x*(2*x-1)*dR; d=un(p); h=casco(d)+folga(d); u=ss(.0,1,x/(.42-.16*ss(.45,1,f))); r=rB*(1-u)+h*u; z=ss(.72,1,x); r=r*(1-z)+(rR if x==1 else h*(1-z)+rR*z)*z; P[i]=C+d*r[:,None]; kf=ss(.30,.10,f)[:,None]; P[i]=P[i]*(1-kf)+(B*(1-x)+R*x+np.stack([np.sin(a),0*a,np.cos(a)],1)*.010*np.sin(np.pi*x))*kf # à frente vai direito da gola à orla
        P[0]=B; P[-1]=R; P=P.reshape(-1,3); q=grelha(nu,n); q=orienta(P,q,P-C); v=np.repeat(t,nu); fu=np.tile(f,n); N0=n*nu; E=vizinhos(q,N0); borda=(v<.01)|(v>.99); m=1-borda.astype(float)
        def solta(P):
            d=un(P-C); r=np.linalg.norm(P-C,axis=1); h=casco(d)+.013; alto=ss(C[1]-.13,C[1]-.07,P[:,1]); return C+d*np.maximum(r,h*alto)[:,None]
        for _ in range(18): P=solta(alisa(P,E,1,.5,m))
        # assenta com o próprio peso sobre a cabeça e os ombros, com pano a mais para fazer pregas
        k=np.arange(3600)+.5; e=np.arccos(1-2*k/3600); g=np.pi*(1+5**.5)*k; D=np.stack([np.cos(g)*np.sin(e),np.cos(e),np.sin(g)*np.sin(e)],1); K=C+D*casco(D)[:,None]; o=K[:,1]>C[1]-.10; BP=np.concatenate([s.P2,s.C0,K[o]]); BN=np.concatenate([normais(s.P2,tris(s.q2)),normais(s.C0,tris(s.q2)),D[o]])
        M=np.where(v<.04,0,1.)*np.where(v>.99,.22,1.)*np.where(fu<.03,.2,1); S=np.ones((N0,2))*[1.035,1.045]; A=np.tile([0.,1,0],(N0,1)); P=assenta(P,P.copy(),M*.6,np.full(N0,.010),q,BP,BN,S,A,46,s.exe,3.); P=solta(alisa(P,E,3,.4,np.where(v<.04,0,1.)))
        def longe(P,e): # não toca no pescoço
            for _ in range(3): j,_d=nn(P,s.corpo[0]); n_=s.corpo[1][j]; d=((P-s.corpo[0][j])*n_).sum(1); P=P+n_*np.maximum(e-d,0)[:,None]
            return P
        G=longe(P,.011).reshape(n,nu,3); G[:,0,0]=G[:,-1,0]=0; G[:,0]=G[:,-1]=(G[:,0]+G[:,-1])/2; aro=G[-1].copy()
        for _ in range(3):
            for _ in range(6): aro[1:-1]=(aro[:-2]+2*aro[1:-1]+aro[2:])/4
            aro=longe(aro,.015)
        aro[0]=aro[-1]=(aro[0]+aro[-1])/2*[0,1,1]; G[-1]=aro; G[-2]=(G[-2]+(G[-3]+aro)/2)/2; tg=un(aro-G[-3]); ou=un(aro-C); ou=un(ou-tg*(ou*tg).sum(1)[:,None]); gd=(.12+.88*ss(.10,.34,f))[:,None]; G=np.concatenate([G,[aro+(tg*.0035-ou*.0035)*gd,aro+(tg*.0005-ou*.0095)*gd,longe(aro-(tg*.026+ou*.0085)*gd,.004)]]); P=G.reshape(-1,3); q=grelha(nu,nv); q=orienta(P[:N0],q[(q<N0).all(1)],P[:N0]-C)
        q=np.concatenate([q,grelha(nu,nv)[(n-1)*(nu-1):][:,::(1 if (q[0]==grelha(nu,n)[0]).all() else -1)]]); s.hu=(nu,nv)
        ds=np.linalg.norm(np.diff(G[:n],axis=0),axis=2); dr=np.concatenate([np.cumsum(ds[::-1],0)[::-1],np.zeros((4,nu))]); vv=np.clip(1-dr/.30,0,1).ravel(); uv=np.stack([np.tile(np.linspace(0,1,nu),nv),vv],1)
        i,_=nn(P,s.P); w=s.w[i].copy(); yb=np.tile(B[:,1],nv); H_=ss(yb+.004,s.J['Head'][1]+.045,P[:,1]); Nk=ss(yb-.002,yb+.05,P[:,1])*.6*(1-H_); w*=(1-H_-Nk)[:,None]; w[:,s.I['Head']]+=H_; w[:,s.I['Neck']]+=Nk
        tr=np.clip(un(P-C)@un(np.array([0,.05,-1.])),0,1); cz=.55*ss(.50,.95,tr)*ss(C[1]+.06,C[1]-.02,P[:,1])*H_; cz[(n-1)*nu:]=0; vv_=np.repeat(np.concatenate([t,[1,1,1]]),nu); s.capB=(C+[0,.03,.0],C+un(np.array([0,.05,-1.]))*(casco(un(np.array([[0,.05,-1.]])))[0]+.05)); kc=1+int(np.argmin(abs(abs(aro[1:nu//4,0])-.037))); s.cordB=[P[(n-4)*nu+k_]+[0,0,.004] for k_ in (kc,nu-1-kc)]
        s.dentro=np.repeat(np.arange(nv)>=n+1,nu); return P,q,uv,w,cz,np.clip(ss(.0,.25,vv_),0,1)
    def bolso(s,nu=19,nv=11):
        y0,y1=s.hem+.050,s.hem+.205; u=np.linspace(-1,1,nu); v=np.linspace(0,1,nv); U,V=np.meshgrid(u,v); hw=.148-.050*ss(.30,1,V); X=U*hw; Y=y0+(y1-y0)*V; z=raio_frente(s.P2,tris(s.q2),X.ravel(),Y.ravel()); ok=~np.isnan(z); z[~ok]=np.interp(np.where(~ok)[0],np.where(ok)[0],z[ok]); P=np.stack([X.ravel(),Y.ravel(),z],1); q=grelha(nu,nv); E=vizinhos(q,len(P)); P=alisa(P,E,3,.5); i,_=nn(P,s.P); n=s.N[i]; e=np.abs(U).ravel(); vv=V.ravel(); b=.0045+.010*ss(1,.80,e)*ss(1.0,.75,vv)*ss(0,.2,vv)+.007*ss(.86,1,e)*ss(.35,.7,vv)*ss(1,.9,vv); P=P+n*b[:,None]; q=orienta(P,q,np.array([[0,0,1.]])); return P,q,np.stack([(U.ravel()+1)/2,vv],1),s.w[i]
    def cordoes(s,comp=.235):
        R=[]
        for k,B in enumerate(s.cordB):
            x=np.sign(B[0])*np.interp(np.linspace(0,1,14),[0,.25,1],[abs(B[0]),.040,.047]); y=B[1]+.004-np.linspace(0,1,14)*comp*(1-.10*k); z=raio_frente(s.P2,tris(s.q2),x,y); z=np.where(np.isnan(z),B[2],z)+.0085; z[0]=B[2]+.002; z[1:]=np.maximum(z[1:],np.convolve(np.pad(z,1,'edge'),[.25,.5,.25],'valid')[1:]); C=np.stack([x,y,z],1); C[1:-1]=(C[:-2]+2*C[1:-1]+C[2:])/4; r=np.full(14,.0030); r[-2:]=.0036; R.append((C,)+tubo(C,r))
        return R

def escolhe_heroi(V,q,J):
    c=V[q].mean(1); k=(c[:,1]>.055)&(c[:,1]<J['Neck'][1]+.075)
    for sd in ('Left','Right'):
        e=(J[sd+'Hand']-J[sd+'ForeArm']); e/=np.linalg.norm(e); k&=~(((c-J[sd+'Hand'])@e>.030)&(c[:,0]*J[sd+'Hand'][0]>0)&(abs(c[:,0])>.3))
    return k
def fato_heroi(V,w,q,qu,uv,J):
    """segunda pele do pescoço aos tornozelos, alisada onde um tecido não entraria. Devolve malha e distância assinada às bainhas"""
    u,i=np.unique(q,return_inverse=True); q=i.reshape(-1,4); P=V[u]; w=w[u]; U_,i=np.unique(qu,return_inverse=True); qu=i.reshape(-1,4); uv=uv[U_]
    # tecido técnico: estica-se por cima do corpo e não desenha a anatomia
    # tecido técnico: estica-se por cima do corpo e não desenha a anatomia. Os polos da malha acham-se pelo UV, igual nos dois corpos
    E=vizinhos(q,len(P)); quadril=J['LeftUpLeg'][1]; polo=lambda u,v: P[q.ravel()[np.argmin(np.hypot(uv[qu.ravel(),0]-u,uv[qu.ravel(),1]-v))]]
    dist=np.minimum(*[np.linalg.norm(P-polo(*a),axis=1) for a in ((.324,.699),(.434,.699))]); cx=abs(P[:,0]); frente=P[:,2]>.0; peito=ss(.17,.07,dist)*frente; bico=ss(.075,.045,dist)*frente; umb=ss(.085,.04,np.linalg.norm(P-polo(.380,.564),axis=1))*frente; vir=ss(.12,.07,cx)*ss(.15,.08,abs(P[:,1]-(quadril-.05)))
    P=alisa(P,E,400,.5,np.clip(bico+umb,0,1)); P=alisa(P,E,34,.5,np.clip(peito*.8+vir+umb,0,1)); P=esticado(P,q,np.full(len(P),.0032),22,None,.45); P=alisa(P,E,60,.5,np.clip(bico+umb,0,1)); P=alisa(P,E,14,.5,np.clip(peito+vir+umb,0,1)); P=alisa(P,E,4,.5)
    d=(J['Neck'][1]+.045+.30*(P[:,2]-J['Neck'][2])*-1)-P[:,1]
    for sd in ('Left','Right'):
        e=(J[sd+'Hand']-J[sd+'ForeArm']); e/=np.linalg.norm(e); s=(P[:,0]*J[sd+'Hand'][0]>0)&(abs(P[:,0])>.3); d=np.where(s,np.minimum(d,.004-(P-J[sd+'Hand'])@e),d)
    return P,w,q,qu,uv,d
def linha_capa(P,N,J,nc=19):
    """onde a capa prende: da clavícula, por cima do ombro, à volta do pescoço. Desce do pescoço até à mesma altura em relação aos ombros"""
    a=np.radians(np.linspace(38,322,nc)); g=np.stack([np.sin(a),0*a,np.cos(a)],1); p=J['Neck']+g*.075+[0,.015,0]; pt,no=anda(P,N,p,g+np.array([0,-.55,0]),20,.008); f=np.minimum(np.degrees(a),360-np.degrees(a)); yb=J['LeftArm'][1]+.075+np.interp(f,[38,60,95,140,180],[-.026,-.010,.004,-.016,-.030]); k=np.arange(nc); L=[];n=[]
    for i in k:
        y=pt[:,i,1]; q=next((m for m in range(3,20) if y[m]<=yb[i]),20); m=max(q-1,2); z=np.clip((y[m]-yb[i])/max(y[m]-y[min(m+1,20)],1e-5),0,1); L.append(pt[m,i]*(1-z)+pt[min(m+1,20),i]*z); n.append(no[m,i]*(1-z)+no[min(m+1,20),i]*z)
    L,n=np.array(L),np.array(n)
    for _ in range(4): L[1:-1]=(L[:-2]+2*L[1:-1]+L[2:])/4; n[1:-1]=(n[:-2]+2*n[1:-1]+n[2:])/4
    i,_=nn(L,P,4); o=P[i].mean(1); m=N[i].mean(1); m/=np.linalg.norm(m,axis=1,keepdims=True); L=L-m*((L-o)*m).sum(1)[:,None]
    return L+m*.006,m
def capa_descanso(P,N,L,J,nr=18,comp=1.16):
    """capa em repouso: cada coluna sai do fecho, passa por cima do ombro e cai atrás em arco. Linhas × colunas × 3"""
    nc=len(L); u=np.linspace(-1,1,nc); c0=J['Spine1']; dz=comp*(J['Neck'][1]/1.45)/(nr-1); a=np.pi+u*np.radians(86); alvo=np.stack([-np.sin(a)*-.27*-1,0*a,np.cos(a)*.17-.045],1); alvo[:,0]=np.sin(a)*.27; p=L.copy(); out=[p.copy()]; top=J['LeftArm'][1]+.055
    for j in range(nr-1):
        d=alvo-p; d[:,1]=0; l=np.linalg.norm(d,axis=1); cai=ss(.16,.02,l); d=d/np.maximum(l,1e-6)[:,None]*(1-cai)[:,None]; d[:,1]=-(.25*(1-cai)+cai*1.); d/=np.linalg.norm(d,axis=1,keepdims=True); q=p.copy()
        for _ in range(6):
            t=q+d*dz; i,_=nn(t,P); e=((t-P[i])*N[i]).sum(1); t=t+N[i]*(np.maximum((.020 if j<4 else .014)-e,0)*(np.linalg.norm(t-P[i],axis=1)<.12))[:,None]; d=t-q; d/=np.linalg.norm(d,axis=1,keepdims=True)
        p=q+d*dz
        for _ in range(2): p[1:-1]=(p[:-2]+2*p[1:-1]+p[2:])/4
        # abre um pouco para baixo
        p[:,0]*=1+.012*ss(4,14,j); out.append(p.copy())
    return np.array(out)

def canelado(J,sexo,corpo,ganga,hem,P,w,I):
    """punhos e bainha do hoodie em malha canelada: tubos limpos por cima do tecido solto. Devolve malha, pesos e parte (4 punho, 5 bainha)"""
    B,N=corpo; O=[];W=[];Q=[];U=[];K=[]; n0=0; dif=lambda a,b: np.arctan2(np.sin(a-b),np.cos(a-b))
    def raios(X,Y,T_,ang,t0,t1): # maior raio do corpo em cada direção
        r=np.hypot(X,Y); a=np.arctan2(Y,X); k=(T_>t0)&(T_<t1); r,a=r[k],a[k]; R=np.array([np.max(np.where(abs(dif(a,g))<.30,r*np.cos(dif(a,g)),0)) for g in ang])
        for _ in range(5): R=(np.roll(R,1)+2*R+np.roll(R,-1))/4
        return R
    def tubo_(L,ang,poe,peso,parte):
        nonlocal n0
        m=len(ang); p=np.array([poe(j) for j in range(len(L))]); O.append(p.reshape(-1,3)); W.append(np.concatenate([peso(j,p[j]) for j in range(len(L))])); U.append(np.array([[i/(m-1),j/(len(L)-1)] for j in range(len(L)) for i in range(m)])); K.append(np.full(m*len(L),parte)); Q.append(n0+np.array([[j*m+i,j*m+i+1,(j+1)*m+i+1,(j+1)*m+i] for j in range(len(L)-1) for i in range(m-1)])); n0+=m*len(L)
    for sd,x in (('Left',1),('Right',-1)):
        H=J[sd+'Hand']; a=H-J[sd+'ForeArm']; a/=np.linalg.norm(a); u=np.array([0,1.,0]); u=u-a*(a@u); u/=np.linalg.norm(u); v=np.cross(a,u); k=(B[:,0]*x>.3); d=B[k]-H; t=d@a; ang=np.linspace(0,2*np.pi,29); R=[raios(d@u,d@v,t,ang,c-.014,c+.014) for c in (-.055,-.035,-.014,.004)]; L=[(-.056,.0045),(-.053,.0075),(-.030,.0082),(-.008,.0082),(.0065,.0078),(.0095,.0052),(.0080,.0022),(-.004,.0016)]
        def poe(j):
            t,e=L[j]; z=np.clip(np.interp(t,[-.055,-.035,-.014,.004],[0,1,2,3]),0,2.999); i=int(z); r=R[i]*(1-z+i)+R[i+1]*(z-i)+e; r[-1]=r[0]; return H+a*t+u*(np.cos(ang)*r)[:,None]+v*(np.sin(ang)*r)[:,None]
        def peso(j,p): h=.10+.16*np.clip((L[j][0]+.045)/.07,0,1); q=np.zeros((len(p),len(I))); q[:,I[sd+'ForeArm']]=1-h; q[:,I[sd+'Hand']]=h; return q
        tubo_(L,ang,poe,peso,4)
    ang=np.linspace(0,2*np.pi,61); c=np.array([0,0,.02]); X=np.concatenate([B[abs(B[:,0])<.24],ganga]); X=X[(X[:,1]>hem-.05)&(X[:,1]<hem+.12)]; Y=[hem+.004,hem+.030,hem+.056]; R=[raios(X[:,2]-c[2],X[:,0],X[:,1],ang,y-.018,y+.018) for y in Y]; L=[(.060,.007),(.056,.0115),(.030,.0125),(.008,.0125),(.0005,.0105),(.0015,.0065),(.014,.0055)]
    def poe(j):
        y,e=L[j]; z=np.clip(np.interp(y,[.004,.030,.056],[0,1,2]),0,1.999); i=int(z); r=R[i]*(1-z+i)+R[i+1]*(z-i)+e; r[-1]=r[0]; return c+np.stack([np.sin(ang)*r,np.full(len(ang),hem+y),np.cos(ang)*r],1)
    def peso(j,p):
        i,d=nn(p,P,6); q=np.einsum('ij,ijk->ik',1/(d+.004),w[i]); q/=q.sum(1,keepdims=True); q[-1]=q[0]; return q
    tubo_(L,ang,poe,peso,5); return np.concatenate(O),np.concatenate(W),np.concatenate(Q),np.concatenate(U),np.concatenate(K)

def recolhe(P,w,rib,tubo,tw,J):
    """a malha solta aperta e entra no canelado: junto ao punho e à bainha segue o tubo, e logo acima faz uma pequena folga"""
    P=P.copy(); w=w.copy(); z=np.clip((rib-.004)/.050,0,1); k=(1-z)**2*(1+2*z); fundo=np.clip(.004-rib,0,.030); fd=np.clip((rib-.03)/.24,0,1); fd=1-fd*fd*(3-2*fd); n=29
    def ao(sel,ang,pts,pw,R0,gordo,eixo):
        o=np.argsort(ang[:-1]); a=np.concatenate([ang[:-1][o]-2*np.pi,ang[:-1][o],ang[:-1][o]+2*np.pi]); X=np.concatenate([pts[:-1][o]]*3); Y=np.concatenate([pw[:-1][o]]*3)
        i=np.clip(np.searchsorted(a,R0)-1,0,len(a)-2); f=((R0-a[i])/np.maximum(a[i+1]-a[i],1e-6))[:,None]; T=X[i]*(1-f)+X[i+1]*f; q=Y[i]*(1-f)+Y[i+1]*f; c=k[sel][:,None]; g_=gordo(T); f_=fundo[sel][:,None]; P[sel]=P[sel]*(1-c)+(T+eixo*f_-g_*np.minimum(f_*1.1,.013))*c+g_*(4*c*(1-c))*.004; w[sel]=w[sel]*(1-c)+q*c
    for b,(sd,x) in enumerate((('Left',1),('Right',-1))):
        H=J[sd+'Hand']; a=H-J[sd+'ForeArm']; a/=np.linalg.norm(a); u=np.array([0,1.,0]); u=u-a*(a@u); u/=np.linalg.norm(u); v=np.cross(a,u); G=tubo[b*8*n+1*n:b*8*n+2*n]+a*.004; Gw=tw[b*8*n+1*n:b*8*n+2*n]; c=G[:-1].mean(0); fora_=lambda T:(lambda d:d/np.linalg.norm(d,axis=1,keepdims=True))(T-c-((T-c)@a)[:,None]*a); G=G-fora_(G)*.0035
        sel=np.where((P[:,0]*x>.3)&(k>0))[0]; q_=np.where(P[:,0]*x>.25)[0]; tp=(P[q_]-c)@a; lim=-.004-.75*np.maximum(rib[q_]-.004,0); P[q_]-=a*(np.maximum(tp-lim,0)*fd[q_])[:,None]; d=P[q_]-c; d=d-(d@a)[:,None]*a; P[q_]-=d*(.26*fd[q_])[:,None]; d=P[sel]-c; g=G-c; ao(sel,np.arctan2(g@v,g@u),G,Gw,np.arctan2(d@v,d@u),fora_,a)
    b0=2*8*n; G=tubo[b0+61:b0+122]; Gw=tw[b0+61:b0+122]; c=G[:-1].mean(0); fora_=lambda T:(lambda d:d/np.linalg.norm(d,axis=1,keepdims=True))((T-c)*[1,0,1]); G=G-fora_(G)*.0045
    sel=np.where((abs(P[:,0])<.30)&(k>0)&(P[:,1]<c[1]+.12))[0]; q_=np.where((abs(P[:,0])<.30)&(P[:,1]<c[1]+.40)&(fd>0))[0]; lim=c[1]+.004+.75*np.maximum(rib[q_]-.004,0); P[q_,1]+=np.maximum(lim-P[q_,1],0)*fd[q_]; d=P[sel]-c; g=G-c; ao(sel,np.arctan2(g[:,0],g[:,2]),G,Gw,np.arctan2(d[:,0],d[:,2]),fora_,np.array([0,-1.,0])); return P,w
