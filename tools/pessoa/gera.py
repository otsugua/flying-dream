"""A personagem do jogo, feita de raiz: homem de cabeça quase rapada, t-shirt, calças de ganga e ténis.
O corpo é esculpido em tools/pessoa/*.h (ossos, músculos e roupa como campos de distância). Aqui as malhas finas são reduzidas,
ganham pesos para o esqueleto e uma pintura: cor (assets/pessoa.webp) e relevo com sombra de contacto (assets/pessoa_r.webp).
uso: g++ -O3 -march=native -ffast-math -std=c++17 -pthread -o <dir>/esc tools/pessoa/escultura.cpp
     PYTHONPATH=<dir com numpy, scipy, xatlas, embreex, trimesh, pillow> python3 tools/pessoa/gera.py <dir de trabalho com esc> <dir de node_modules/meshoptimizer> [refaz]
     -> assets/pessoa.bin, assets/pessoa.webp, assets/pessoa_r.webp. As animações vêm do pessoa.bin que já lá estiver (ou do jogador.bin antigo)."""
import sys, os, json, struct, subprocess, time
import numpy as np, trimesh, xatlas
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
from concurrent.futures import ThreadPoolExecutor
D,MO=sys.argv[1:3]; AQUI=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(AQUI,'..','..','assets'); M=D+'/pe'; os.makedirs(M,exist_ok=True); TX=2048; HB=184; t0=time.time()
if len(sys.argv)>3 or not os.path.exists(M+'/juntas.json'): subprocess.run([D+'/esc','malhas',M],check=True)
sys.path.insert(0,AQUI); from comum import *
def le(n):
    b=open(f'{M}/{n}.mal','rb').read(); a,c=struct.unpack('<ii',b[:8]); o=8; P=np.frombuffer(b,'<f4',a*3,o).reshape(-1,3).astype(float); o+=a*12; N=np.frombuffer(b,'<f4',a*3,o).reshape(-1,3).astype(float); o+=a*12; return dict(P=P,N=N,F=np.frombuffer(b,'<i4',c*3,o).reshape(-1,3).astype(int))
def coze(peca,P,N):
    f=f'{M}/{peca}.pts'; open(f,'wb').write(struct.pack('<i',len(P))+P.astype('<f4').tobytes()+N.astype('<f4').tobytes()); subprocess.run([D+'/esc','coze',peca,f,f+'.sai'],check=True); a=np.fromfile(f+'.sai','<f4'); n=len(P); return a[:3*n].reshape(-1,3).astype(float),norm(a[3*n:6*n].reshape(-1,3).astype(float)),a[6*n:].astype(float)
# ---------------------------------------------------------------- esqueleto
JT={k:np.array(v) for k,v in json.load(open(M+'/juntas.json')).items()}; E1=np.array([-1.,1,1])
H={'Hips':(0,.985,-.005),'Spine':(0,1.075,-.022),'Spine1':(0,1.185,-.034),'Spine2':(0,1.315,-.042),'Neck':(0,1.522,-.026),'Head':(0,1.612,.004)}
L_={'Shoulder':(.028,1.472,.018),'ToeBase':(.162,.040,.098),**{k:v for k,v in JT.items() if not k.endswith('4')}}
for k,v in L_.items(): H['Left'+k]=np.array(v); H['Right'+k]=np.array(v)*E1
H={k:np.array(v,float) for k,v in H.items()}
OSS=['Hips']+[s+b for s in('Left','Right') for b in('UpLeg','Leg','Foot','ToeBase')]+['Spine','Spine1','Spine2']
DED=[f'Hand{d}{k}' for d in('Index','Middle','Pinky','Ring','Thumb') for k in'123']; OSS+=['Left'+b for b in['Shoulder','Arm','ForeArm','Hand']+DED]+['Neck','Head']+['Right'+b for b in['Shoulder','Arm','ForeArm','Hand']+DED]
BI={n:i for i,n in enumerate(OSS)}; NB=len(OSS); R=np.sqrt(.5); OMB=H['LeftArm']; DBr=np.array([R,-R,0]); UBr=np.array([R,R,0])
def bl(P): q=P-OMB; return np.stack([q@DBr,q@UBr,q[:,2]],1)   # ao longo do braço, para fora, para a frente
BL={k:bl(v[None])[0] for k,v in H.items() if k.startswith('Left')}; BL.update({'Left'+k:bl(v[None])[0] for k,v in JT.items() if k.endswith('4')})
def fatias(W,s,x,L):
    """reparte o peso ao longo de uma linha de ossos: L=[(osso,None),(osso,centro,largura)...]"""
    r=np.ones(len(x)); out=[]
    for b,c,l in L[::-1]:
        w=liso(c-l,c+l,x)*r if c is not None else r; out.append((b,w)); r=r-w
    return out
def pesos(P,tipo):
    n=len(P); W=np.zeros((n,NB)); add=lambda b,w:W.__setitem__((slice(None),BI[b]),W[:,BI[b]]+w); esq=P[:,0]>=0; p=P*np.where(esq[:,None],1,E1); x,y,z=p.T
    lado=lambda b,w:(add('Left'+b,w*esq),add('Right'+b,w*~esq))
    if tipo=='olho': add('Head',np.ones(n)); return W
    if tipo=='tenis': w=liso(.075,.115,z-.02*(x-.16)); lado('ToeBase',w); lado('Foot',1-w); return W
    b=bl(p)
    if tipo=='relogio': w=np.full(n,.30); lado('Hand',w); lado('ForeArm',1-w); return W
    # braço: do lado de fora de uma linha que vai do ombro à axila e daí para baixo, entre o tronco e o braço
    if tipo in('braco','camisola'):
        ax=np.array([.193,1.318]); s=np.where(y>ax[1],x-(ax[0]+(np.minimum(y,1.52)-ax[1])*(.160-ax[0])/.20),(x-ax[0])*.924+(y-ax[1])*.383); lg=np.where(y>ax[1],.052,.030+.022*liso(1.24,1.318,y)); wb=liso(-lg,lg,s-.004) if tipo=='camisola' else np.ones(n)
    else: wb=np.zeros(n)
    # tronco
    t=1-wb; pes=y-.30*z*(y>1.5); co=fatias(W,None,pes,[('Hips',None,0),('Spine',1.040,.055),('Spine1',1.145,.055),('Spine2',1.265,.065),('Neck',1.530,.034),('Head',1.598,.030)])
    if tipo=='calcas' or tipo=='barriga': pass
    om=.62*liso(.02,.13,x)*liso(1.33,1.43,y)*liso(1.60,1.52,y); 
    for b_,w in co:
        if b_=='Spine2': lado('Shoulder',w*t*om); w=w*(1-om)
        add(b_,w*t)
    if tipo=='calcas':
        u=.838+.80*np.minimum(x,.17)-y; wl=liso(-.060,.060,u); W*=(1-wl)[:,None]; ce=np.clip(.5+x/.024,0,1)*wl; oc=wl-ce; J=H['LeftLeg']; k=(J[1]-y)+.10*(z-J[2]); wk=liso(-.060,.060,k); wf=.24*liso(.15,.04,y)
        for q,m in((ce,1),(oc,0)):
            for b_,w in(('UpLeg',1-wk),('Leg',wk*(1-wf)),('Foot',wk*wf)): (add('Left'+b_,q*w*(esq if m else ~esq)),add('Right'+b_,q*w*(~esq if m else esq)))
        return W
    if wb.max()>0:
        a=b[:,0]; C=BL['LeftForeArm'][0]; U=BL['LeftHand'][0]; wa=liso(-.045,.045,a-C); wm=liso(-.045,.020,a-U); lado('Arm',wb*(1-wa)); lado('ForeArm',wb*wa*(1-wm)); m=wb*wa*wm
        q=b; d=[]; pt=[]
        for f in('Thumb','Index','Middle','Ring','Pinky'):
            j=np.array([BL[f'LeftHand{f}{k}'] for k in(1,2,3,4)]); best=np.full(n,9.); tt=np.zeros(n); ac=0
            for k in range(3):
                e=j[k+1]-j[k]; l=np.linalg.norm(e); t_=((q-j[k])@e)/l; tc=np.clip(t_,-.02 if k==0 else 0,l+(.02 if k==2 else 0)); dd=np.linalg.norm(q-j[k]-tc[:,None]*e/l,axis=1); z_=dd<best; best[z_]=dd[z_]; tt[z_]=(ac+t_)[z_]; ac+=l
            d.append(best); pt.append(tt)
        d=np.array(d); w=np.exp(-(d-d.min(0))/.0016); w/=w.sum(0); resto=np.ones(n)
        for i,f in enumerate(('Thumb','Index','Middle','Ring','Pinky')):
            j=np.array([BL[f'LeftHand{f}{k}'] for k in(1,2,3,4)]); l=np.linalg.norm(np.diff(j,axis=0),axis=1); s1,s2=l[0],l[0]+l[1]; g=.014 if i==0 else .011; ini=liso(-g,g,pt[i]-(.006 if i==0 else .001)); 
            if i==0: ini=ini*liso(.024,.014,d[0])
            e=w[i]*ini; w2=liso(-.007,.007,pt[i]-s1); w3=liso(-.006,.006,pt[i]-s2); lado(f'Hand{f}1',m*e*(1-w2)); lado(f'Hand{f}2',m*e*w2*(1-w3)); lado(f'Hand{f}3',m*e*w2*w3); resto-=e
        lado('Hand',m*resto)
    return W
# ---------------------------------------------------------------- malhas finas, sem as tampas dos cortes
fino={n:le(n) for n in('cabeca','braco','barriga','camisola','calcas','tenis','olho','relogio')}
def tira(d,k): F=d['F'][k]; u,i=np.unique(F,return_inverse=True); return dict({q:v[u] for q,v in d.items() if q!='F'},F=i.reshape(-1,3))
BAI=.905; COR=1.085; MAN=.182
d=fino['camisola']; n=d['N'][d['F']].mean(1); c=d['P'][d['F']].mean(1); b=bl(c*np.where(c[:,:1]<0,E1,1)); nb=n*np.where(c[:,:1]<0,E1,1); sl=(np.abs(b[:,0]-MAN)<.0032)&(nb@DBr>.90)&(np.hypot(b[:,1],b[:,2])<.10); hem=(np.abs(c[:,1]-BAI)<.004)&(n[:,1]<-.9)
z=(c[:,2]+.012)/np.where(c[:,2]>-.012,.080,.076); g=(np.abs(c[:,0])/.083)**2.5+np.abs(z)**2.5; g=(g**.4-1-.42*liso(1.485,1.560,c[:,1]))*.080; r=norm(np.stack([c[:,0]/.083**2,c[:,1]*0,(c[:,2]+.012)/.080**2],1)); gol=(c[:,1]>1.42)&(np.abs(g)<.0042)&((n*r).sum(1)<-.55); CAM=tira(d,~(sl|hem|gol))
def maior(d): # só a maior peça ligada
    m=trimesh.Trimesh(d['P'],d['F'],process=False); l=trimesh.graph.connected_component_labels(m.face_adjacency,node_count=len(d['F'])); return tira(d,l==np.bincount(l).argmax())
CAM=maior(CAM); d=fino['calcas']; n=d['N'][d['F']].mean(1); c=d['P'][d['F']].mean(1); CAL=maior(tira(d,~((c[:,1]<.0365)&(n[:,1]<-.9)|(c[:,1]>1.012)&(n[:,1]>.9))))
def corta(d,ei,v):
    """fica com o lado de cima do plano (eixo ei, valor v), com o bordo exatamente no plano"""
    P=d['P']; F=d['F']; s_=P[:,ei]-v; s_[np.abs(s_)<2e-5]=0; k=(s_[F]>0).sum(1); z=(s_[F]<0).sum(1); novo={}; Pn=list(P); fora=[]; F_=F[z==0]
    def meio(a,b):
        c=(min(a,b),max(a,b)); 
        if c not in novo: t=s_[c[0]]/(s_[c[0]]-s_[c[1]]); q=P[c[0]]+(P[c[1]]-P[c[0]])*t; q[ei]=v; novo[c]=len(Pn); Pn.append(q)
        return novo[c]
    for t in F[(z>0)&(k>0)]:
        pol=[]
        for i in range(3):
            a,b_=t[i],t[(i+1)%3]
            if s_[a]>=0: pol.append(a)
            if s_[a]*s_[b_]<0: pol.append(meio(a,b_))
        fora+=[(pol[0],pol[i],pol[i+1]) for i in range(1,len(pol)-1)]
    P=np.array(Pn); P[:len(s_)][s_==0,ei]=v; F=np.concatenate([F_,np.array(fora,int).reshape(-1,3)]); u,i=np.unique(F,return_inverse=True); q=trimesh.Trimesh(P[u],i.reshape(-1,3),process=False); return dict(P=P[u],N=np.array(q.vertex_normals),F=i.reshape(-1,3))
CIMA=corta(CAM,1,COR)
# ---------------------------------------------------------------- redução
ALVO=dict(cabeca=(1750,.50,.06),braco=(1500,.22,.25),barriga=(150,.2,.1),camisola=(1450,.30,.35),calcas=(1800,.28,.35),tenis=(460,.35,.05),olho=(110,.1,0),relogio=(300,.3,0))
ent=dict(cabeca=corta(fino['cabeca'],0,0.),braco=fino['braco'],barriga=fino['barriga'],camisola=CIMA,calcas=CAL,tenis=fino['tenis'],olho=fino['olho'],relogio=fino['relogio'])
JU=[j for j in range(NB)]
def poe(k):
    d=ent[k]; al,wn,wj=ALVO[k]; W=pesos(d['P'],k); u=[j for j in JU if W[:,j].max()>.2] if wj else []; u=sorted(u,key=lambda j:-W[:,j].sum())[:29]; a=np.concatenate([d['N'],W[:,u]],1).astype('<f4'); f=f'{M}/{k}.red'; open(f,'wb').write(struct.pack('<4i',len(d['P']),len(d['F']),a.shape[1],al)+np.array([wn]*3+[wj]*len(u),'<f4').tobytes()+d['P'].astype('<f4').tobytes()+a.tobytes()+d['F'].astype('<u4').tobytes()); return f
fs=[poe(k) for k in ent]; ps=[subprocess.Popen(['node',AQUI+'/simplifica.mjs',MO,*q]) for q in(fs[:1],fs[1:3],fs[3:4],fs[4:])]; assert all(p.wait()==0 for p in ps)
red={}
for k,f in zip(ent,fs): F=np.fromfile(f+'.sai','<u4').reshape(-1,3).astype(int); u,i=np.unique(F,return_inverse=True); red[k]=dict(P=ent[k]['P'][u],F=i.reshape(-1,3))
def junta(*L):
    o=0; P=[];F=[]
    for d in L: P.append(d['P']); F.append(d['F']+o); o+=len(d['P'])
    return dict(P=np.concatenate(P),F=np.concatenate(F))
esp=lambda d:dict(P=d['P']*E1,F=d['F'][:,[0,2,1]])
d=red['cabeca']; j=junta(d,esp(d)); K=np.round(j['P']/2e-5).astype(np.int64); K[np.abs(j['P'][:,0])<1e-5,0]=0; _,i,inv=np.unique(K,axis=0,return_index=True,return_inverse=True); red['cabeca']=dict(P=j['P'][i],F=inv.ravel()[j['F']])
# ---------------------------------------------------------------- bainha da camisola: uma grelha que o jogo simula
def laco(F):
    from collections import defaultdict
    e=set(); [e.add((t[a],t[b])) for t in F for a,b in((0,1),(1,2),(2,0))]; s={a:b for a,b in e if (b,a) not in e}; L=[]
    while s:
        a,b=s.popitem(); l=[a]
        while b!=a and b in s: l.append(b); b=s.pop(b)
        L.append(l)
    return L
NC=28; YS=np.r_[COR-.014,COR-.034,np.linspace(COR-.034,BAI,7)[1:]]; NR=len(YS); EIX=np.array([0,-.004]); ang=np.arange(NC)*2*np.pi/NC
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
rc=RI(trimesh.Trimesh(CAM['P'],CAM['F'],process=False)); sup=2.35 # ângulos espalhados pela elipse da cintura
an_=np.arctan2(np.sin(ang)*1.35,np.cos(ang)); di=np.stack([np.sin(an_),0*an_,np.cos(an_)],1); G=np.zeros((NR,NC,3))
for r,y in enumerate(YS): o=np.tile([EIX[0],max(y,BAI+.003),EIX[1]],(NC,1))+di*.6; l,ir,_=rc.intersects_location(o,-di,multiple_hits=False); G[r,ir]=l; G[r,:,1]=y
G[:,:,[0,2]]=(np.roll(G,1,1)+2*G+np.roll(G,-1,1))[:,:,[0,2]]/4
d=red['camisola']; L=[l for l in laco(d['F']) if np.abs(d['P'][l][:,1]-COR).max()<.004]; l=max(L,key=len); P=d['P']; al=np.arctan2(P[l][:,0]-EIX[0],P[l][:,2]-EIX[1]); 
if np.sum(np.angle(np.exp(1j*np.diff(al))))<0: l=l[::-1]; al=al[::-1]
i0=np.argmin(np.abs(al)); l=l[i0:]+l[:i0]; al=np.unwrap(np.r_[al[i0:],al[:i0]]); al-=2*np.pi*np.round(al[0]/2/np.pi); an2=np.unwrap(an_); o=len(P); f=[]; i=j=0; n1,n2=len(l),NC
while i<n1 or j<n2: # cose o tronco à primeira fila da grelha
    A=al[(i+1)%n1]+2*np.pi*((i+1)//n1) if i<n1 else 99; B=an2[(j+1)%n2]+2*np.pi*((j+1)//n2) if j<n2 else 99
    if A<B: f.append((l[i%n1],o+j%n2,l[(i+1)%n1])); i+=1
    else: f.append((l[i%n1],o+j%n2,o+(j+1)%n2)); j+=1
red['camisola']=dict(P=np.concatenate([P,G[0]]),F=np.concatenate([d['F'],np.array(f)]))
# bordos com espessura: a manga, a gola e a boca das calças dobram para dentro
def dobra(d,nome,filtro,para,esp_=.0026,alt=.022,rec=.0012):
    P=d['P']; q=trimesh.Trimesh(P,d['F'],process=False).vertex_normals
    for l in laco(d['F']):
        if len(l)<6 or not filtro(P[l]): continue
        c=P[l].mean(0); fo=P[l]-c; dr=para(c); fo=norm(fo-(fo@dr)[:,None]*dr); o=len(d['P']); m=len(l); d['P']=np.concatenate([d['P'],P[l]-fo*esp_,P[l]-fo*(esp_+rec)+dr*alt]); i=np.arange(m); j=(i+1)%m; A=np.array(l); d['F']=np.concatenate([d['F'],np.stack([A[i],o+i,o+j],1),np.stack([A[i],o+j,A[j]],1),np.stack([o+i,o+m+i,o+m+j],1),np.stack([o+i,o+m+j,o+j],1)]) if True else 0
    return d
sg=lambda c:np.sign(c[0]) or 1.
dobra(red['camisola'],'m',lambda q:np.abs(q[:,0]).min()>.2,lambda c:np.array([-R*sg(c),R,0])); dobra(red['camisola'],'g',lambda q:q[:,1].min()>1.40,lambda c:np.array([0,-1.,0]),alt=.014); dobra(red['calcas'],'p',lambda q:q[:,1].max()<.06,lambda c:np.array([0,1.,0]),.0036,.022,.011)
def orienta(d,k):
    ref=trimesh.Trimesh(ent[k]['P'],ent[k]['F'],process=False); return d
ORD=['braco','barriga','camisola','calcas','tenis','relogio','cabeca','olho']; NCORPO=6; MAT=dict(cabeca=0,braco=0,barriga=0,camisola=1,calcas=2,tenis=3,relogio=4,olho=5); DENS=dict(cabeca=2.0,braco=1.35,barriga=.55,camisola=1.,calcas=.92,tenis=1.05,olho=2.2,relogio=1.7)
V=[];F=[];gr=[];Wt=[];o=0
for gi,k in enumerate(ORD): d=red[k]; V.append(d['P']);F.append(d['F']+o);gr+=[gi]*len(d['P']);Wt.append(pesos(d['P'],k)); o+=len(d['P']); print(k,len(d['P']),'pontos',len(d['F']),'triângulos')
V,F,Wt=map(np.concatenate,(V,F,Wt)); gr=np.array(gr); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); ok=np.linalg.norm(fn,axis=1)>1e-10; F,fn=F[ok],fn[ok]
N=np.zeros_like(V); an3=[]
for k in range(3): a=norm(V[F[:,(k+1)%3]]-V[F[:,k]]); b=norm(V[F[:,(k+2)%3]]-V[F[:,k]]); np.add.at(N,F[:,k],norm(fn)*np.arccos(np.clip((a*b).sum(1),-1,1))[:,None])
N=norm(N)
# ---------------------------------------------------------------- atlas
alt=TX-HB-4; esc=np.array([DENS[ORD[g]] for g in gr])[:,None]; dens=1100.
for _ in range(20):
    at=xatlas.Atlas(); at.add_mesh((V*esc+np.stack([gr*5.,gr*0,gr*0],1)).astype(np.float32),F.astype(np.uint32),N.astype(np.float32)); co=xatlas.ChartOptions(); co.max_iterations=3; co.max_cost=2.2; co.normal_deviation_weight=1.6; co.normal_seam_weight=1.; po=xatlas.PackOptions(); po.resolution=alt; po.texels_per_unit=dens; po.padding=5; po.bilinear=True; po.create_image=False; po.max_chart_size=0; at.generate(co,po)
    if at.atlas_count<=1: break
    dens*=.965
vm,FI,uv=at[0]; vm=vm.astype(int); FI=FI.astype(int); uv=uv*np.array([at.width,at.height]); print('atlas',at.width,at.height,'densidade',round(dens),'peças',at.chart_count,'cheio',round(at.utilization,3) if np.isscalar(at.utilization) else at.utilization,'pontos',len(vm),f'{time.time()-t0:.0f}s')
Va,Na,ga=V[vm],N[vm],gr[vm]
# grelha da bainha no fundo do atlas
gx=np.arange(NC+1); gU=4+gx/NC*(TX-8); gV=TX-HB+2+(YS[0]-YS)/(YS[0]-YS[-1])*(HB-6)
GP=np.concatenate([G,G[:,:1]],1); gn=np.cross(np.roll(G,-1,1)-np.roll(G,1,1),np.gradient(G,axis=0)); gn=norm(gn); gn*=np.sign((gn*(G-[0,0,-.004])*[1,0,1]).sum(-1,keepdims=True)); GN=np.concatenate([gn,gn[:,:1]],1)
o=len(Va); gi_=lambda r,c:o+r*(NC+1)+c; gF=[t for r in range(NR-1) for c in range(NC) for t in((gi_(r,c),gi_(r+1,c),gi_(r,c+1)),(gi_(r,c+1),gi_(r+1,c),gi_(r+1,c+1)))]
VA=np.concatenate([Va,GP.reshape(-1,3)]); NA=np.concatenate([Na,GN.reshape(-1,3)]); UV=np.concatenate([uv,np.stack(np.meshgrid(gU,gV),-1).reshape(-1,2)]); GA=np.r_[ga,np.full((NC+1)*NR,ORD.index('camisola'))]; FA=np.concatenate([FI,np.array(gF)])
q=np.cross(VA[FA[:,1]]-VA[FA[:,0]],VA[FA[:,2]]-VA[FA[:,0]]); print('grelha virada para fora',float(((q*NA[FA[:,0]]).sum(1)>0)[len(FI):].mean()))
# ---------------------------------------------------------------- pontos da textura
pp=[];pn=[];pg=[];px=[];pt=[];pb=[]
for t in FA:
    q=UV[t]; x0,y0=np.floor(q.min(0)).astype(int)-1; x1,y1=np.ceil(q.max(0)).astype(int)+1; X,Y=np.meshgrid(np.arange(max(x0,0),min(x1,TX)),np.arange(max(y0,0),min(y1,TX))); c=np.stack([X+.5,Y+.5],-1).reshape(-1,2); m=np.array([q[1]-q[0],q[2]-q[0]]).T; dt=np.linalg.det(m)
    if abs(dt)<1e-9: continue
    mi=np.linalg.inv(m); bc=(mi@(c-q[0]).T).T; B=np.stack([1-bc.sum(1),bc[:,0],bc[:,1]],1); lim=.75/np.sqrt(abs(dt)); z=(B>-lim).all(1)
    if not z.any(): continue
    B=np.clip(B[z],0,1); B/=B.sum(1,keepdims=True); pp.append(B@VA[t]); pn.append(B@NA[t]); k=z.sum(); pg.append(np.full(k,GA[t[0]])); px.append(c[z].astype(int))
    e=np.stack([VA[t[1]]-VA[t[0]],VA[t[2]]-VA[t[0]]]); gg=e@e.T; gi2=np.linalg.pinv(gg); gu=(gi2@(m[0]))@e; gv=(gi2@(m[1]))@e; pt.append(np.tile(gu,(k,1))); pb.append(np.tile(gv,(k,1)))
pp,pn,pg,px,pt,pb=map(np.concatenate,(pp,pn,pg,px,pt,pb)); pn=norm(pn); _,i=np.unique(px[:,1]*TX+px[:,0],return_index=True); pp,pn,pg,px,pt,pb=(a[i] for a in(pp,pn,pg,px,pt,pb)); print(len(pp),'pontos de textura',f'{time.time()-t0:.0f}s')
Q=pp.copy(); Nd=pn.copy(); CV=np.zeros(len(pp))
for gi,k in enumerate(ORD): z=pg==gi; Q[z],Nd[z],CV[z]=coze(k,pp[z],pn[z])
f=np.linalg.norm(Q-pp,axis=1)>.0125; f|=(Nd*pn).sum(1)<.15; Q[f]=pp[f]; Nd[f]=pn[f]; CV[f]=0; print('sem superfície',round(f.mean(),4),f'{time.time()-t0:.0f}s')
# sombra de contacto, com raios contra o corpo todo
todos=[]; 
for k in fino: d=dict(cabeca=fino['cabeca'],camisola=CAM,calcas=CAL).get(k,fino[k]); todos.append(d); todos+= [esp(d)] if k in('braco','tenis','olho') else []
jt=junta(*[dict(P=d['P'],F=d['F']) for d in todos]); cena=trimesh.Trimesh(jt['P'],jt['F'],process=False); ce=RI(cena); jb=junta(*[dict(P=d['P'],F=d['F']) for d in todos if d is not fino['relogio']]); cb=RI(trimesh.Trimesh(jb['P'],jb['F'],process=False)); cb.intersects_any(np.zeros((1,3)),np.ones((1,3))); # os dois braços usam a mesma pintura e só um tem relógio
E=norm(np.random.default_rng(1).normal(size=(48,3))); ce.intersects_any(np.zeros((1,3)),np.ones((1,3)))
par=(px.sum(1)%2==0); ip=np.where(par)[0]
def luz(I,alc=.16):
    ce=cb if ORD[pg[I[0]]]=='braco' else globals()['ce']; s=np.zeros(len(I)); P_,N_=Q[I]+Nd[I]*.0016,Nd[I]
    for e in E: d=norm(N_*1.02+e); l,ir,_=ce.intersects_location(P_,d,multiple_hits=False); L=np.full(len(I),9.); L[ir]=np.linalg.norm(l-P_[ir],axis=1); s+=np.clip(L/alc,0,1)**.7
    return s/len(E)
with ThreadPoolExecutor(4) as ex: r=np.concatenate(list(ex.map(luz,[q for g in range(len(ORD)) for q in np.array_split(ip[pg[ip]==g],8) if len(q)])))
im=np.zeros((TX,TX)); pe=np.zeros((TX,TX)); ip=np.concatenate([ip[pg[ip]==g] for g in range(len(ORD))]); im[px[ip,1],px[ip,0]]=r; pe[px[ip,1],px[ip,0]]=1; a=gaussian_filter(im,.9)/np.maximum(gaussian_filter(pe,.9),1e-6); AO=a[px[:,1],px[:,0]]; print('sombra',f'{time.time()-t0:.0f}s')
np.savez(M+'/coze.npz',pp=pp,pn=pn,pg=pg,px=px,pt=pt,pb=pb,Q=Q,Nd=Nd,CV=CV,AO=AO); 
import pickle; pickle.dump(dict(Va=Va,Na=Na,ga=ga,uv=uv,FI=FI,Wt=Wt[vm],G=G,GN=gn,YS=YS,NC=NC,NR=NR,ORD=ORD,NCORPO=NCORPO,MAT=MAT,H=H,OSS=OSS,JT=JT,gU=gU,gV=gV,HB=HB,TX=TX,WG=pesos(G[:2].reshape(-1,3),'camisola')),open(M+'/malha.pkl','wb'))
subprocess.run([sys.executable,AQUI+'/pinta.py',D],check=True)
