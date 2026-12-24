"""Pinta o fato do Rasante, um herói original do jogo: grafite e marfim, asas que nascem no peito e seguem pelos braços, e um emblema
de voo rasante (a curva que desce, roça a linha do chão e volta a subir). A pintura faz-se em função da posição no corpo."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image,ImageFilter
from roupas import tris,normais,ss,alisa,vizinhos
GRAFITE=np.array([46,50,56]); MARFIM=np.array([226,218,200]); MAR=np.array([14,104,104]); OURO=np.array([214,158,62]); FUNDO=np.array([30,33,38])
def pinta(P,w,q,qu,uv,J,order,tam,out):
    H=W=tam; pos=np.zeros((H,W,3)); nor=np.zeros((H,W,3)); bra=np.zeros((H,W)); per=np.zeros((H,W)); cob=np.zeros((H,W),bool); N=normais(P,tris(q)); I={n:i for i,n in enumerate(order)}; wb=w[:,[I[a+b] for a in('Left','Right') for b in('Arm','ForeArm','Hand')]].sum(1); wp=w[:,[I[a+b] for a in('Left','Right') for b in('UpLeg','Leg','Foot','ToeBase')]].sum(1); N=alisa(N,vizinhos(q,len(P)),10,.5); N/=np.linalg.norm(N,axis=1,keepdims=True); A=np.concatenate([P,N,wb[:,None],wp[:,None]],1)
    for f,g in zip(tris(q),tris(qu)):
        t=uv[g]*[W,-H]+[0,H]; e1,e2=t[1]-t[0],t[2]-t[0]; det=e1[0]*e2[1]-e1[1]*e2[0]
        if abs(det)<1e-9: continue
        x0,y0=np.floor(t.min(0)-3).astype(int).clip(0); x1,y1=np.minimum(np.ceil(t.max(0)+3).astype(int),[W-1,H-1]); X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); dx,dy=X-t[0,0],Y-t[0,1]; u=(dx*e2[1]-dy*e2[0])/det; v=(e1[0]*dy-e1[1]*dx)/det; d=np.minimum(np.minimum(u,v),1-u-v); m=.0 if False else -2.2/np.sqrt(abs(det)); k=d>=m; Yi,Xi=Y[k].astype(int),X[k].astype(int); dentro=d[k]>=-1e-6; livre=~cob[Yi,Xi]|dentro; Yi,Xi=Yi[livre],Xi[livre]; b=np.stack([1-u-v,u,v],-1)[k][livre]; r=b@A[f]; pos[Yi,Xi]=r[:,:3]; nor[Yi,Xi]=r[:,3:6]; bra[Yi,Xi]=r[:,6]; per[Yi,Xi]=r[:,7]; cob[Yi[dentro[livre]],Xi[dentro[livre]]]=1
    feito=np.abs(pos).sum(2)>0; x,y,z=pos[...,0],pos[...,1],pos[...,2]; ax=abs(x); n=nor/np.maximum(np.linalg.norm(nor,axis=2,keepdims=True),1e-6); esq=1.0
    ob,co,pu=J['LeftArm'],J['LeftForeArm'],J['LeftHand']; pa=np.stack([ax,y,z],-1); d1=(co-ob)/np.linalg.norm(co-ob); d2=(pu-co)/np.linalg.norm(pu-co); L1,L2=np.linalg.norm(co-ob),np.linalg.norm(pu-co); s1=(pa-ob)@d1; s2=(pa-co)@d2; sb=np.where(s1<L1,s1,L1+np.maximum(s2,0)) # caminho ao longo do braço
    cima=np.cross(d1,[0,0,1.]); cima*=np.sign(cima[1]); na=np.stack([n[...,0]*np.sign(x),n[...,1],n[...,2]],-1); alto=na@cima; braco=bra>.5
    # --- distâncias assinadas (m) a cada desenho: positivas dentro
    ye=J['Spine2'][1]; frente=z>.02; yf=ye-.018+.30*np.maximum(ax-.012,0)**.92*1.55; yc=ye+.020+1.02*ax; asaT=np.where(frente,y-yf,y-yc)*.78; asaB=(alto-(.02+.62*ss(.02,L1+L2*.42,sb)))*.045; asaB=np.minimum(asaB,(L1+L2*.40-sb)*.5); m=ss(.12,.62,bra); asa=asaT*(1-m)+asaB*m
    gola=y-(J['Neck'][1]-.012-.20*(z-J['Neck'][2])); asa=np.minimum(asa,-gola)
    t=ss(1.30,.62,y); lado=(np.abs(na[...,0])-(.80-.02*t))*.09; lado=np.minimum(lado,np.minimum(ye-.035-y+.0,y-.54)*.6); lado=np.where(braco,-1,lado); lado=np.minimum(lado,-asa-.006)
    luva=np.where(braco,(sb-(L1+L2*.50)+.022*na[...,2])*.9,-1); bota=np.where(per>.5,(.375+.045*np.clip(na[...,2],0,1)-y),-1)
    cinto=.0165-abs(y-(J['LeftUpLeg'][1]+.075-.010*np.clip(n[...,2],0,1))); cinto=np.where(braco,-1,cinto)
    al=lambda d,e=.0007: ss(-e,e,d); cor=np.ones((H,W,3))*GRAFITE; h=np.zeros((H,W)); mix=lambda c,C,a: c*(1-a[...,None])+C*a[...,None]
    cor=mix(cor,MAR,al(lado)); cor=mix(cor,MARFIM,al(asa)); cor=mix(cor,MAR,al(luva)); cor=mix(cor,MARFIM,al(bota)); cor=mix(cor,FUNDO,al(cinto)); cor=mix(cor,FUNDO,al(gola)); h+=.0009*al(asa,.002)+.0008*al(luva,.002)+.0009*al(bota,.002)+.0016*al(cinto,.0015)
    for d,l in ((asa,.0022),(luva,.0022),(bota,.0024),(gola,.0018)): k=al(.0014-abs(d+l*.5)); cor=mix(cor,OURO,k); h-=.0010*al(.0016-abs(d-.0016),.0009)
    h-=.0009*al(.0011-abs(lado),.0009)
    # nervuras do abdómen e das costas, muito leves
    nerv=np.where((~braco)&(per<.5),1,0)*ss(.0,.012,-asa)*ss(.0,.01,-lado); yy=(y-1.02)/.052; g=np.exp(-((yy-np.round(yy))*.052/.0022)**2)*ss(.085,.060,ax)*ss(1.24,1.20,y)*ss(1.05,1.07,y)*frente; h-=.0011*g*nerv; h-=.0009*np.exp(-(x/.0018)**2)*nerv*ss(1.02,1.05,y); cor=cor*(1-.10*(g*nerv)[...,None])
    # joelheiras e cotovelos
    # emblema: a curva que roça o chão, e o sol
    ex,ey=x/.062,(y-(ye+.052))/.062; f=frente&(~braco); cur=1.10*(ex+.10)**2-.42; tg=2.2*(ex+.10); esp=.20*(1-.55*ss(.0,1.,abs(ex+.10)))*(1+.35*ss(-.25,.05,ex)); de=(esp/2-abs(ey-cur)/np.sqrt(1+tg**2))*.062; de=np.minimum(de,(np.minimum(ex+.92,.86-ex))*.062); so=(.135-np.hypot(ex-.02,ey-.30))*.062; ch=np.minimum((.045-abs(ey+.70)),(.62-abs(ex+.04))*.5)*.062; em=np.maximum(np.maximum(de,so),ch); em=np.where(f,em,-1); cor=mix(cor,FUNDO,al(em+.0022)); cor=mix(cor,OURO,al(em)); h+=.0010*al(em+.0012,.0008)
    fiv=np.where(frente,np.minimum(.0135-abs(y-(J['LeftUpLeg'][1]+.065)),.024-ax-.35*abs(y-(J['LeftUpLeg'][1]+.065))),-1); cor=mix(cor,OURO,al(fiv)); h+=.0012*al(fiv,.001)
    # dobras finas de tecido esticado nas articulações
    img=np.where(feito[...,None],cor,FUNDO).clip(0,255).astype('u1'); hh=np.asarray(Image.fromarray((h*2e5+128).clip(0,255).astype('u1')).filter(ImageFilter.GaussianBlur(.6))).astype(float)/2e5
    def der(a,e): d=np.zeros_like(a); s=[slice(None)]*a.ndim; r=[slice(None)]*a.ndim; s[e]=slice(2,None); r[e]=slice(None,-2); c=[slice(None)]*a.ndim; c[e]=slice(1,-1); d[tuple(c)]=(a[tuple(s)]-a[tuple(r)])/2; return d
    mu=np.linalg.norm(der(pos,1),axis=2).clip(2e-4,.01); mv=np.linalg.norm(der(pos,0),axis=2).clip(2e-4,.01); liso=(mu<.006)&(mv<.006)&feito; sx=np.where(liso,der(hh,1)/mu,0).clip(-1.2,1.2); sy=np.where(liso,der(hh,0)/mv,0).clip(-1.2,1.2); nm=np.stack([-sx,sy,np.ones_like(sx)],-1); nm/=np.linalg.norm(nm,axis=2,keepdims=True)
    Image.fromarray(img).save(out+'/heroi.webp',quality=86,method=6); Image.fromarray(((nm*.5+.5)*255).round().astype('u1')).save(out+'/heroi_n.webp',quality=80,method=6)
if __name__=='__main__':
    z=np.load(sys.argv[1]); o=[str(n) for n in z['order']]; pinta(z['P'],z['w'],z['q'],z['qu'],z['uv'],dict(zip(o,z['J'])),o,1280,sys.argv[2]); print([(n,os.path.getsize(sys.argv[2]+'/'+n)) for n in ('heroi.webp','heroi_n.webp')])
