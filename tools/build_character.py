"""Gera assets/char.bin + texturas a partir de dados MakeHuman (CC0) e CMU mocap.
uso: python3 -I tools/build_character.py <dir ara3d-data/assets> <dir rig> <dir bvh>"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mh import *
from PIL import Image
A,R,B=sys.argv[1:4]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets')
m=MH(A,R+'/rig.mixamo.json',R+'/weights.mixamo.json')
m.target('macrodetails/caucasian-male-young',.7); m.target('macrodetails/asian-male-young',.15); m.target('macrodetails/african-male-young',.15)
m.target('macrodetails/universal-male-young-averagemuscle-averageweight',.55); m.target('macrodetails/universal-male-young-averagemuscle-minweight',.45)
m.target('macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions',.45)
for n,f in (('eyebrows/eyebrows-trans-up',.35),('eyebrows/eyebrows-angle-up',.30),('eyes/l-eye-height2-incr',.25),('eyes/r-eye-height2-incr',.25),('mouth/mouth-angles-up',.30),('chin/chin-width-decr',.15),('head/head-oval',.30),('nose/nose-scale-horiz-decr',.15)): m.target(n,f)
EX=lambda u,f:[m.target('expression/units/%s/%s'%(e,u),f*w) for e,w in (('caucasian',.7),('asian',.15),('african',.15))]
EX('eyebrows-left-inner-up',.18); EX('eyebrows-right-inner-up',.18); EX('mouth-corner-puller',.12)
short=lambda n:n.replace('mixamorig:','')
order=[]; par={short(n):short(b['parent']) for n,b in m.rig.items()}
def visit(n):
    order.append(n)
    for c in sorted(par):
        if par[c]==n: visit(c)
visit('Hips'); BI={n:i for i,n in enumerate(order)}
W=np.zeros((len(m.V),len(order)))
for n,l in m.w.items():
    if short(n) in BI:
        l=np.array(l); W[l[:,0].astype(int),BI[short(n)]]+=l[:,1]
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
S=.1
heads={short(n):m.joint(b['head'])*S for n,b in m.rig.items()}; tails={short(n):m.joint(b['tail'])*S for n,b in m.rig.items()}
bufs=[]; off=0; meta={'bones':[],'meshes':{},'clips':{}}
def put(a):
    global off
    b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; bufs.append(b); off+=len(b); return [o,int(a.size),a.dtype.str]
def normals(P,T_):
    n=np.zeros_like(P); f=np.cross(P[T_[:,1]]-P[T_[:,0]],P[T_[:,2]]-P[T_[:,0]])
    for k in range(3): np.add.at(n,T_[:,k],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
ground=None
MB=.03
def emit(name,P,w,q,qu,uv,col=None,x=None,morph=None):
    T_=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); U=np.concatenate([qu[:,[0,1,2]],qu[:,[0,2,3]]])
    ok=(T_[:,0]!=T_[:,1])&(T_[:,1]!=T_[:,2])&(T_[:,0]!=T_[:,2]); T_=T_[ok]; U=U[ok]
    N=normals(P,T_); key,inv=np.unique(np.stack([T_.ravel(),U.ravel()],1),axis=0,return_inverse=True); v=key[:,0]
    si=np.argsort(-w[v],1)[:,:4]; sw=np.take_along_axis(w[v],si,1); sw/=sw.sum(1,keepdims=True); sw=np.round(sw*255).astype(int); sw[:,0]+=255-sw.sum(1)
    d={'pos':put(((P[v]-[0,ground,0])).astype('<f4')),'nrm':put(np.round(N[v]*127).astype('i1')),'uv':put(uv.reshape(-1,2)[key[:,1]].astype('<f4')),
       'si':put(si.astype('u1')),'sw':put(sw.astype('u1')),'idx':put(inv.ravel().astype('<u2'))}
    if x is not None: d['x']=put(np.round(np.clip(x[v],0,1)*255).astype('u1'))
    if morph is not None: d['morph']=put(np.round(np.clip(morph[v]/MB,-1,1)*32767).astype('<i2'))
    if col is not None: d['part']=put(col[v].astype('u1'))
    meta['meshes'][name]=d; print(name,len(v),len(T_))
V0=m.V.copy(); EX('eye-left-closure',1.); EX('eye-right-closure',1.); V1=m.V; m.V=V0 # pálpebras fechadas
def fitw(p):
    mt,a,P,r,w=m.fit(p); ww=np.clip(np.einsum('ij,ijk->ik',w,W[r]),0,None); ww/=ww.sum(1,keepdims=True)
    return a,P*S,ww
oa,oP,oW=fitw('outfit_male_casualsuit05'); sa,sP,sW=fitw('shoes_shoes01'); HAIR=os.environ.get('HAIR','culturalibre_hair_02'); ha,hP,hW=fitw('hair_'+HAIR); ea,eP,eW=fitw('eyes_low-poly')
ground=float(sP[:,1].min())
# mangas mais justas ao braço: o casaco original é muito largo
for sd in ('Left','Right'):
    J_=[heads[sd+b] for b in ('Arm','ForeArm','Hand')]; aw=oW[:,[BI[sd+'Arm'],BI[sd+'ForeArm'],BI[sd+'Hand']]].sum(1); best=None
    for a,b in zip(J_,J_[1:]):
        d=b-a; t=np.clip(((oP-a)@d)/(d@d),0,1); q_=a+t[:,None]*d; e=((oP-q_)**2).sum(1)
        best=(e,q_) if best is None else (np.minimum(best[0],e),np.where((e<best[0])[:,None],q_,best[1]))
    f=np.clip((aw-.55)/.45,0,1); f=f*f*(3-2*f); oP=best[1]+(oP-best[1])*(1-.13*f)[:,None]
for n in order: meta['bones'].append({'n':n,'p':BI.get(par[n],-1),'h':[round(float(x),5) for x in heads[n]-[0,ground,0]],'t':[round(float(x),5) for x in tails[n]-[0,ground,0]]})
# --- corpo visível (cabeça e mãos)
hide=np.zeros(len(m.V),bool); hide[oa['deleteVerts']]=1; hide[sa['deleteVerts']]=1; hide[13380:]=1
fv=m.base['faceVerts'].reshape(-1,4); fu=m.base['faceUVs'].reshape(-1,4); k=~hide[fv].any(1)
c=(m.V[fv].mean(1)*S); k&=((c[:,1]-ground>1.27)&(abs(c[:,0])<.105)&((c[:,1]-ground>1.40)|((c[:,2]>.02)&(abs(c[:,0])<.075))))|(abs(c[:,0])>.42)
def nearest(a,b): return np.concatenate([np.sqrt(((a[i:i+256,None]-b[None])**2).sum(2).min(1)) for i in range(0,len(a),256)])
def dense(P,q): p=P[q]; return np.concatenate([P,p.mean(1),(p[:,0]+p[:,1])/2,(p[:,1]+p[:,2])/2])
hq=ha['faceVerts'].reshape(-1,4); hx=np.zeros(len(m.V)); hd=np.unique(fv[k]); hd=hd[m.V[hd,1]*S-ground>1.40]; hx[hd]=np.clip(1-nearest(m.V[hd]*S,dense(hP,hq))/.015,0,1) # sombra do cabelo na pele
# atlas próprio: só cara, mãos e pescoço, à resolução original
AW,AH=1152,1392; TL=[((1304,366,2046,1756),(0,0),0,1.),((736,1630,1574,2036),(744,0),1,1.),((544,30,994,430),(744,842),1,1.),((6,276,98,372),(880,1296),0,1.),((1460,276,1552,372),(980,1296),0,1.),((6,734,324,944),(744,1298),0,.4)] # (recorte, destino, rodado, escala)
sf=m.base['uvs'].reshape(-1,2)*[2048,-2048]+[0,2048]; fi=np.where(k)[0]; mc=sf[fu[fi]].mean(1); nu=np.zeros((len(fv),4,2)); hit=np.zeros(len(fv),bool)
for (x0,y0,x1,y1),(tx,ty),ro,e in TL:
    g=fi[(mc[:,0]>x0)&(mc[:,0]<x1)&(mc[:,1]>y0)&(mc[:,1]<y1)]; u=sf[fu[g]]-[x0,y0]; u=np.stack([u[...,1],x1-x0-u[...,0]],-1) if ro else u; nu[g]=u*e+[tx,ty]; hit[g]=1
print('faces fora do atlas (interior da boca)',int((k&~hit).sum())); k&=hit; au=nu[k].reshape(-1,2); au_,ai=np.unique(au.round(3),axis=0,return_inverse=True)
emit('skin',m.V*S,W,fv[k],ai.reshape(-1,4),(au_/[AW,-AH]+[0,1]),x=hx,morph=(V1-V0)*S)
# --- roupa: separar por componentes ligados
q=oa['faceVerts'].reshape(-1,4); qu=oa['faceUVs'].reshape(-1,4); lab=np.arange(len(oP))
while True:
    mn=lab[q].min(1); l2=lab.copy(); np.minimum.at(l2,q.ravel(),np.repeat(mn,4)); l2=l2[l2]
    if (l2==lab).all(): break
    lab=l2
U,cnt=np.unique(lab,return_counts=True); part=np.zeros(len(oP),int)
for u,n in zip(U,cnt):
    P=oP[lab==u]-[0,ground,0]; ex=P.max(0)-P.min(0); y=P.mean(0)[1]
    # 0 casaco, 1 camisa, 2 calças
    kind=2 if P[:,1].min()<.3 else 0
    part[lab==u]=kind; print('comp',u,n,'y',P[:,1].min().round(2),P[:,1].max().round(2),'x',ex[0].round(2),'z',P[:,2].min().round(2),P[:,2].max().round(2),kind)
np.savez('/tmp/outfit_dbg.npz',P=oP-[0,ground,0],lab=lab,q=q,qu=qu,uv=oa['uvs'])
# camisa = componentes com tecido às riscas (vermelho) na textura
tex=np.asarray(Image.open(A+'/textures/outfit_male_casualsuit05.jpg').convert('RGB')).astype(int); uv=oa['uvs'].reshape(-1,2)
fc=uv[qu].mean(1); px=tex[np.clip(((1-fc[:,1])*2047).astype(int),0,2047),np.clip((fc[:,0]*2047).astype(int),0,2047)]; red=px[:,0]-px[:,1]
for u in U:
    f=lab[q[:,0]]==u; r=red[f].mean()
    if part[lab==u][0]!=2 and r>18: part[lab==u]=1
    print('comp',u,'vermelho',r.round(1),'->',part[lab==u][0])
WAIST=1.035
qc=oP[q].mean(1)[:,1]-ground; keep=~((part[q[:,0]]==0)&(oP[q][:,:,1].max(1)-ground<WAIST-.012))
emit('outfit',oP,oW,q[keep],qu[keep],oa['uvs'],part)
# enchimento por baixo da costura do ombro, para não abrir buraco com os braços levantados
fv=m.base['faceVerts'].reshape(-1,4); bx=m.V*S-[0,ground,0]; cc=bx[fv].mean(1); f=(fv<13380).all(1)&(abs(cc[:,0])>.10)&(abs(cc[:,0])<.30)&(cc[:,1]>1.20)
jv=[i for i in np.where(part==0)[0] if oP[i][2]<-.05 and 1.2<oP[i][1]-ground<1.35 and abs(oP[i][0])<.06][0]; fj=[(a,b) for a,b in zip(q.ravel(),qu.ravel()) if a==jv][0][1]
emit('fill',m.V*S,W,fv[f],np.zeros_like(fv[f]),oa['uvs'].reshape(-1,2)[[fj]],np.zeros(len(m.V),int))
emit('shoes',sP,sW,sa['faceVerts'].reshape(-1,4),sa['faceUVs'].reshape(-1,4),sa['uvs'])
sk=np.unique(fv[:][(fv<13380).all(1)&(c[:,1]-ground>1.45)]); hW[:]=0; hW[:,BI['Head']]=1; emit('hair',hP,hW,hq,ha['faceUVs'].reshape(-1,4),ha['uvs'],x=(nearest(hP,m.V[sk]*S)-.004)/.035)
eW[:]=0; eW[:,BI['Head']]=1; emit('eyes',eP,eW,ea['faceVerts'].reshape(-1,4),ea['faceUVs'].reshape(-1,4),ea['uvs'])
meta['eye']=[[round(float(v),5) for v in eP[eP[:,0]*sg>0].mean(0)-[0,ground,0]] for sg in (1,-1)]; meta['mb']=MB
la,lP,lW=fitw('eyelashes_eyelashes01'); m.V=V1; l1=fitw('eyelashes_eyelashes01')[1]; m.V=V0; lW[:]=0; lW[:,BI['Head']]=1; emit('lashes',lP,lW,la['faceVerts'].reshape(-1,4),la['faceUVs'].reshape(-1,4),la['uvs'],morph=l1-lP)
# --- óculos de sol: lentes angulares, barra direita por cima e hastes sobre as orelhas, à medida desta cabeça
def oculos(ey):
    P=[];Q=[];X_=[];UV=[]
    sup=lambda x,y: .1628-3.7*x*x-2.4*(y-ey)**2+.06*(y-ey) # superfície comum às duas lentes
    def lente(sg,cx=.0338,cy=ey-.0010,a=.0252,b=.0160,n=4.6,seg=36,R_=6):
        o=len(P); rim=[]
        for r in range(R_+1):
            for k in range(seg):
                t=2*np.pi*k/seg; c,s_=np.cos(t),np.sin(t); f=(abs(c)**n+abs(s_)**n)**(-1/n)*r/R_; x=cx+a*c*f*(1-.20*max(0.,-s_*f)); y=cy+b*s_*f*(1.-.12*c*f*(s_<0))+.0016*c*f; P.append([sg*x,y,sup(x,y)]); UV.append([.5+.5*c*f,.5+.5*s_*f]); X_.append(1.)
                if r==R_: rim.append(P[-1])
        for r in range(R_):
            for k in range(seg): k2=(k+1)%seg; Q.append([o+r*seg+k,o+(r+1)*seg+k,o+(r+1)*seg+k2,o+r*seg+k2])
        tubo(rim,.00095,.00095,True); return rim
    def tubo(path,ru,rv,fecha=False,ns=6):
        C=np.array(path,float); n=len(C); o=len(P); T_=np.roll(C,-1,0)-np.roll(C,1,0)
        if not fecha: T_[0]=C[1]-C[0]; T_[-1]=C[-1]-C[-2]
        T_/=np.linalg.norm(T_,axis=1,keepdims=True)
        for i in range(n):
            up=np.array([0,1.,0]) if not fecha else np.array([0,0,1.]); u=up-T_[i]*(up@T_[i]); u/=np.linalg.norm(u); v=np.cross(T_[i],u)
            for k in range(ns): t=2*np.pi*k/ns; P.append(list(C[i]+u*np.cos(t)*ru+v*np.sin(t)*rv)); UV.append([i/n,k/ns]); X_.append(0.)
        for i in range(n if fecha else n-1):
            for k in range(ns): i2=(i+1)%n; k2=(k+1)%ns; Q.append([o+i*ns+k,o+i2*ns+k,o+i2*ns+k2,o+i*ns+k2])
    curva=lambda pts,n=26: np.array([np.interp(np.linspace(0,1,n),np.linspace(0,1,len(pts)),[p[i] for p in pts]) for i in range(3)]).T
    def suave(p):
        for _ in range(3): p[1:-1]=(p[:-2]+2*p[1:-1]+p[2:])/4
        return p
    for sg in (1,-1):
        lente(sg); h=[(sg*x,ey+y,z) for x,y,z in ((.0580,.0135,.1505),(.0645,.0135,.1455),(.0705,.0130,.1330),(.0735,.0130,.1100),(.0765,.0135,.0850),(.0795,.0135,.0620),(.0800,.0160,.0420),(.0790,.0135,.0260),(.0780,.0030,.0140),(.0770,-.0120,.0080))]; tubo(suave(curva(h)),.0026,.0011)
    tubo([[x,ey+.0152+.0016*abs(x)/.034-.0012*max(0,1-abs(x)/.012),sup(x,ey+.0152)+.0008] for x in np.linspace(-.0585,.0585,41)],.0019,.0015)
    return np.array(P),np.array(Q),np.array(UV),np.array(X_)
gP,gQ,gU,gX=oculos(meta['eye'][0][1]); gW=np.zeros((len(gP),len(order))); gW[:,BI['Head']]=1; emit('oculos',gP+[0,ground,0],gW,gQ,gQ,gU,x=gX)
ba,bP,bW=fitw('eyebrows_eyebrow008'); bW[:]=0; bW[:,BI['Head']]=1; emit('brows',bP,bW,ba['faceVerts'].reshape(-1,4),ba['faceUVs'].reshape(-1,4),ba['uvs'])
# --- anel de cintura para as abas do casaco (raios contra o casaco)
jq=q[part[q[:,0]]==0]; JT=np.concatenate([jq[:,[0,1,2]],jq[:,[0,2,3]]]); P0=oP-[0,ground,0]
def ray(y,ang,cz=.02):
    o=np.array([0,y,cz]); d=np.array([np.sin(ang),0,np.cos(ang)]); a,b,c_=P0[JT[:,0]],P0[JT[:,1]],P0[JT[:,2]]
    e1,e2=b-a,c_-a; h=np.cross(d,e2); det=(e1*h).sum(1); ok=abs(det)>1e-12; f=1/np.where(ok,det,1); s_=o-a; u=f*(s_*h).sum(1); qv=np.cross(s_,e1); v=f*(qv@d); t=f*(e2*qv).sum(1)
    hit=ok&(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>.03)&(t<.32); return t[hit].max() if hit.any() else None
NC=37; ys=[WAIST+.02,WAIST-.01]
# ângulo do bordo frontal
edge=next(a for a in np.radians(np.arange(4,60,.5)) if ray(WAIST,a) is not None and ray(WAIST,a+.02) is not None and ray(WAIST,-a) is not None); print('bordo frontal',np.degrees(edge))
an=np.linspace(edge*1.02,2*np.pi-edge*1.02,NC); ring=[]
for y in ys:
    rr=np.array([ray(y,a) or np.nan for a in an]); i=np.arange(NC); g=~np.isnan(rr); rr=np.interp(i,i[g],rr[g]); rr=np.convolve(np.pad(rr,1,'edge'),[.2,.6,.2],'valid')+.005
    ring.append(np.stack([np.sin(an)*rr,np.full(NC,y),.02+np.cos(an)*rr],1))
ring=np.array(ring); near=np.array([np.argmin(((P0-p)**2).sum(1)+(part!=0)*9) for p in ring.reshape(-1,3)]); rw=oW[near]
# suaviza pesos: só ancas/coluna
kb=[BI['Hips'],BI['Spine'],BI['Spine1']]; r2=np.zeros_like(rw); r2[:,kb]=rw[:,kb]; r2[:,BI['Hips']]+=1-r2.sum(1)
si=np.argsort(-r2,1)[:,:4]; sw=np.take_along_axis(r2,si,1); sw/=sw.sum(1,keepdims=True)
meta['ring']={'n':NC,'rows':2,'pos':put(ring.reshape(-1,3).astype('<f4')),'si':put(si.astype('u1')),'sw':put(sw.astype('<f4')),'cz':.02}
print('anel r',np.linalg.norm(ring[1][:,[0,2]]-[0,.02],axis=1).round(3)[::4])
# --- mocap
def bvh(p):
    J=[];st=[];L=open(p).read().split('\n');i=0
    while not L[i].startswith('MOTION'):
        t=L[i].split()
        if t and t[0] in('ROOT','JOINT'): J.append(dict(n=t[1],p=st[-1] if st else -1,ch=[],o=None)); cur=len(J)-1
        elif t and t[0]=='End': cur=-9
        elif t and t[0]=='{': st.append(cur)
        elif t and t[0]=='}': st.pop()
        elif t and t[0]=='OFFSET' and st[-1]!=-9: J[st[-1]]['o']=np.array(list(map(float,t[1:])))
        elif t and t[0]=='CHANNELS': J[st[-1]]['ch']=t[2:]
        i+=1
    n=int(L[i+1].split()[1]); ft=float(L[i+2].split()[2]); F=np.array([list(map(float,l.split())) for l in L[i+3:i+3+n]]); return J,F,ft
def rot(ax,a):
    c,s=np.cos(np.radians(a)),np.sin(np.radians(a)); return np.array({'X':[[1,0,0],[0,c,-s],[0,s,c]],'Y':[[c,0,s],[0,1,0],[-s,0,c]],'Z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def fk(J,f):
    G=[];P=[];i=0
    for j in J:
        r=np.eye(3);o=j['o'].copy()
        for c in j['ch']:
            if c.endswith('position'): o['XYZ'.index(c[0])]=f[i]+(0 if j['p']>=0 else 0)
            else: r=r@rot(c[0],f[i])
            i+=1
        if j['p']<0: G.append(r);P.append(o)
        else: G.append(G[j['p']]@r);P.append(P[j['p']]+G[j['p']]@o)
    return np.array(G),np.array(P)
MAP={'Hips':'Hips','Spine':'LowerBack','Spine1':'Spine','Spine2':'Spine1','Neck':'Neck1','Head':'Head','LeftShoulder':'LeftShoulder','LeftArm':'LeftArm','LeftForeArm':'LeftForeArm','LeftHand':'LeftHand','LeftUpLeg':'LeftUpLeg','LeftLeg':'LeftLeg','LeftFoot':'LeftFoot','LeftToeBase':'LeftToeBase'}
MAP.update({k.replace('Left','Right'):v.replace('Left','Right') for k,v in list(MAP.items()) if 'Left' in k})
def quat(M):
    t=np.trace(M)
    if t>0: s=np.sqrt(t+1)*2; q=[(M[2,1]-M[1,2])/s,(M[0,2]-M[2,0])/s,(M[1,0]-M[0,1])/s,s/4]
    else:
        i=int(np.argmax(np.diag(M))); j,k=(i+1)%3,(i+2)%3; s=np.sqrt(1+M[i,i]-M[j,j]-M[k,k])*2; q=[0]*4; q[i]=s/4; q[j]=(M[j,i]+M[i,j])/s; q[k]=(M[k,i]+M[i,k])/s; q[3]=(M[k,j]-M[j,k])/s
    return np.array(q)
def clip(name,f,lo,hi,N):
    J,F,ft=bvh(B+'/'+f+'.bvh'); ix={j['n']:i for i,j in enumerate(J)}; G0,P0_=fk(J,F[0]); leg=abs(P0_[ix['LeftUpLeg']][1]-P0_[ix['LeftFoot']][1])
    if name=='walk': print('T-pose braço',(P0_[ix['LeftForeArm']]-P0_[ix['LeftArm']]).round(2),'perna',(P0_[ix['LeftLeg']]-P0_[ix['LeftUpLeg']]).round(2),ft)
    fr=[fk(J,x) for x in F[1:]]; G=np.array([g for g,_ in fr]); P=np.array([p for _,p in fr])
    v=P[-1,0]-P[0,0]; yaw=np.arctan2(v[0],v[2]); Y=rot('Y',-np.degrees(yaw)); G=Y@G; P=P@Y.T
    D=np.einsum('tjab,jcb->tjac',G,G0)
    # período por auto-semelhança das pernas
    leg_=['LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','LeftArm','RightArm']; X=D[:,[ix[l] for l in leg_]].reshape(len(D),-1); best=None
    for p in range(int(lo/ft),int(hi/ft)):
        for s in range(8,len(D)-p-8,2):
            e=((X[s-3:s+4]-X[s+p-3:s+p+4])**2).sum()
            if best is None or e<best[0]: best=(e,s,p)
    e,s,p=best; speed=(P[s+p,0,2]-P[s,0,2])/(p*ft)/leg; fr=[]; hp=[]
    base=np.linspace(P[s,0],P[s+p,0],p+1)
    for i in range(N):
        t=s+i*p/N; a=int(t); w=t-a; q=[]
        u=i/N
        for b,j in MAP.items():
            q0=quat(D[a,ix[j]]); q1=quat(D[a+1,ix[j]]); q1*=np.sign(q0@q1) or 1; x=q0*(1-w)+q1*w
            # corrige a emenda do ciclo
            qe=quat(D[s+p,ix[j]]); qs=quat(D[s,ix[j]]); qe*=np.sign(qe@qs) or 1; d=qs-qe; x*=np.sign(x@qs) or 1; x=x+d*u; q.append(x/np.linalg.norm(x))
        h=(P[a,0]*(1-w)+P[a+1,0]*w); hh=P[s:s+p,0].mean(0); y=h[1]/leg+(P[s,0,1]-P[s+p,0,1])/leg*u; hp.append([(h[0]-base[int(u*p),0])/leg,y,0]); fr.append(q)
    fr=np.array(fr); print(name,'erro',round(e,3),'periodo',round(p*ft,3),'vel/perna',round(speed,3),'anca',np.array(hp)[:,1].min().round(3),np.array(hp)[:,1].max().round(3))
    meta['clips'][name]={'n':N,'bones':[BI[b] for b in MAP],'q':put(np.round(fr*32767).astype('<i2')),'hip':put(np.array(hp).astype('<f4')),'dur':round(p*ft,4),'speed':round(float(speed),4)}
def still(name,f,t0,t1,xf,fps): # pessoa parada: ciclo fechado por fusão do fim com o início; anca relativa à média
    J,F,ft=bvh(B+'/'+f+'.bvh'); ix={j['n']:i for i,j in enumerate(J)}; G0,P0_=fk(J,F[0]); leg=abs(P0_[ix['LeftUpLeg']][1]-P0_[ix['LeftFoot']][1]); n=int(round((t1-t0-xf)*fps)); at=lambda t: fk(J,F[1+min(len(F)-2,int(round(t/ft)))])
    S0=[at(t0+i/fps) for i in range(int((t1-t0)*fps)+1)]; hx=np.mean([p[ix['LeftUpLeg']]-p[ix['RightUpLeg']] for _,p in S0],0); Y=rot('Y',np.degrees(np.arctan2(hx[2],hx[0]))); fr=[]; hp=[]
    def one(k):
        G,P=S0[k]; D=[Y@G[ix[j]]@G0[ix[j]].T for j in MAP.values()]; return np.array([quat(d) for d in D]),Y@P[0]/leg
    k0=int(round(xf*fps))
    for i in range(n):
        q,h=one(k0+i); w=np.clip((i-(n-k0))/k0,0,1); w=w*w*(3-2*w)
        if w>0: q2,h2=one(i-(n-k0)); q2=q2*np.where((q*q2).sum(1,keepdims=True)<0,-1,1); q=q*(1-w)+q2*w; q/=np.linalg.norm(q,axis=1,keepdims=True); h=h*(1-w)+h2*w
        fr.append(q); hp.append(h)
    hp=np.array(hp); hp-=hp.mean(0); fr=np.array(fr); print(name,'frames',n,'dur',n/fps,'anca',hp.min(0).round(3),hp.max(0).round(3)); meta['clips'][name]={'n':n,'bones':[BI[b] for b in MAP],'q':put(np.round(fr*32767).astype('<i2')),'hip':put(hp.astype('<f4')),'dur':n/fps,'speed':0}
still('idle','113_21',.2,11.2,1.4,10); still('wait','40_10',.1,6.0,1.0,10)
clip('walk','07_01',.8,1.5,40); clip('run','09_01',.5,1.0,32)
j=json.dumps(meta,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
open(OUT+'/char.bin','wb').write(struct.pack('<I',len(j))+j+b''.join(bufs)); print('char.bin',4+len(j)+off)
# --- texturas
X=A+'/textures/'
def save(src,dst,size,**kw): im=Image.open(X+src); im=im.resize((size,size),Image.LANCZOS); im.save(OUT+'/'+dst,**kw); print(dst,os.path.getsize(OUT+'/'+dst))
save('outfit_male_casualsuit05_dye.jpg','outfit.jpg',1024,quality=80); save('outfit_male_casualsuit05_normal.jpg','outfit_n.jpg',1024,quality=80)
save('outfit_shoes01.jpg','shoes.jpg',512,quality=80); 
def pele(src,dst):
    im=Image.open(X+src).convert('RGB'); O_=Image.new('RGB',(AW,AH),im.getpixel((1500,1200)))
    for b,t,ro,e in TL:
        c_=im.crop(b); d_=np.asarray(c_).astype(int); d_=Image.fromarray(np.where(((d_[...,0]-d_[...,1]>95)&(b[0]>1300)&(np.indices(d_.shape[:2])[1]>300)&(np.indices(d_.shape[:2])[0]>1290))[...,None],[214,160,128],d_).astype('u1')); c_=d_; c_=c_.transpose(Image.ROTATE_90) if ro else c_; c_=c_.resize((int(c_.width*e),int(c_.height*e)),Image.LANCZOS) if e<1 else c_; O_.paste(c_,t)
    O_.save(OUT+'/'+dst,quality=80,method=6); print(dst,os.path.getsize(OUT+'/'+dst))
pele('skin_young_caucasian_male.jpg','skin.webp')
def fios(src,dst,size): # cabelo: só luminância e transparência
    im=Image.open(X+src).convert('RGBA').resize((size,size),Image.LANCZOS); a=np.asarray(im).astype(float); l=a[...,:3].mean(2); w=a[...,3]>40; hi=np.percentile(l[w],97); l=np.where(w,np.clip(l/hi,0,1),.35)*255; Image.merge('RGBA',(Image.fromarray(l.astype('u1')),)*3+(im.getchannel('A'),)).save(OUT+'/'+dst,quality=72,alpha_quality=80,method=6); print(dst,os.path.getsize(OUT+'/'+dst))
fios('hair_'+HAIR+'.png','hair.webp',768); fios('eyelashes_eyelashes01.png','lashes.webp',256); fios('eyebrows_eyebrow008.png','brows.webp',256); save('eyes_brown.png','eyes.png',128,optimize=True)
