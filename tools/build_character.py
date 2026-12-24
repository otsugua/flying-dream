"""Gera assets/char.bin + texturas a partir de dados MakeHuman (CC0) e CMU mocap: um homem e uma mulher com a mesma topologia e quatro roupas.
uso: python3 -I tools/build_character.py <dir ara3d-data/assets> <dir rig> <dir bvh> <executável de tools/pano.cpp>"""
import sys, os, json
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mh import *
from roupas import *
from heroi import pinta
from PIL import Image
A,R,B,PANO=sys.argv[1:5]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets'); S=.1; MB=.03; MUS=.03
SOLTOS=[('Capuz','Head'),('CordaoL1','Spine2'),('CordaoL2','CordaoL1'),('CordaoR1','Spine2'),('CordaoR2','CordaoR1'),('Rabo1','Head'),('Rabo2','Rabo1'),('Rabo3','Rabo2'),('Rabo4','Rabo3')]
CORPO={'h':[('macrodetails/caucasian-male-young',.7),('macrodetails/asian-male-young',.15),('macrodetails/african-male-young',.15),('macrodetails/universal-male-young-averagemuscle-averageweight',.35),('macrodetails/universal-male-young-averagemuscle-minweight',.25),('macrodetails/universal-male-young-maxmuscle-averageweight',.40),('macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions',.55),
 ('eyebrows/eyebrows-trans-up',.35),('eyebrows/eyebrows-angle-up',.30),('eyes/l-eye-height2-incr',.25),('eyes/r-eye-height2-incr',.25),('mouth/mouth-angles-up',.30),('chin/chin-width-decr',.15),('head/head-oval',.30),('nose/nose-scale-horiz-decr',.15)],
'm':[('macrodetails/caucasian-female-young',.7),('macrodetails/asian-female-young',.15),('macrodetails/african-female-young',.15),('macrodetails/universal-female-young-averagemuscle-averageweight',.45),('macrodetails/universal-female-young-averagemuscle-minweight',.30),('macrodetails/universal-female-young-maxmuscle-averageweight',.25),('macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions',.40),
 ('eyebrows/eyebrows-trans-up',.25),('eyebrows/eyebrows-angle-up',.20),('eyes/l-eye-height2-incr',.22),('eyes/r-eye-height2-incr',.22),('mouth/mouth-angles-up',.30),('head/head-oval',.35)]}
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

def componentes(q,n):
    lab=np.arange(n)
    while True:
        mn=lab[q].min(1); l2=lab.copy(); np.minimum.at(l2,q.ravel(),np.repeat(mn,4)); l2=l2[l2]
        if (l2==lab).all(): return lab
        lab=l2
def faces_heroi():
    m=MH(A,R+'/rig.mixamo.json',R+'/weights.mixamo.json'); [m.target(n,f) for n,f in CORPO['h']]; g=m.fit('shoes_shoes01')[2][:,1].min()*S; J={n.replace('mixamorig:',''):m.joint(b['head'])*S-[0,g,0] for n,b in m.rig.items()}; fv=m.base['faceVerts'].reshape(-1,4).astype(int); return escolhe_heroi(m.V*S-[0,g,0],fv[(fv<13380).all(1)],J)
def monta(sx):
    S=.1 if sx=='h' else .1035; m=MH(A,R+'/rig.mixamo.json',R+'/weights.mixamo.json'); [m.target(n,f) for n,f in CORPO[sx]]
    EX=lambda u,f:[m.target('expression/units/%s/%s'%(e,u),f*w) for e,w in (('caucasian',.7),('asian',.15),('african',.15))]
    EX('eyebrows-left-inner-up',.18); EX('eyebrows-right-inner-up',.18); EX('mouth-corner-puller',.12); M={}; img={}
    short=lambda n:n.replace('mixamorig:',''); order=[]; par={short(n):short(b['parent']) for n,b in m.rig.items()}
    def visit(n): order.append(n); [visit(c) for c in sorted(par) if par[c]==n]
    visit('Hips'); order+=[n for n,_ in SOLTOS]; par.update(dict(SOLTOS)); BI={n:i for i,n in enumerate(order)}; W=np.zeros((len(m.V),len(order)))
    for n,l in m.w.items():
        if short(n) in BI: l=np.array(l); W[l[:,0].astype(int),BI[short(n)]]+=l[:,1]
    W/=np.maximum(W.sum(1,keepdims=True),1e-9); V0=m.V.copy(); EX('eye-left-closure',1.); EX('eye-right-closure',1.); V1=m.V; m.V=V0.copy()
    # quanto cada ponto incha quando o músculo por baixo trabalha
    for sd in 'lr': [m.target('armslegs/%s-%s-muscle-incr'%(sd,p),1.) for p in ('upperarm','lowerarm','upperleg','lowerleg')]+[m.target('armslegs/%s-upperarm-shoulder-muscle-incr'%sd,.7)]
    DM=(m.V-V0)*S; m.V=V0
    def par_(p):
        mt,a,P,r,w=m.fit(p); ww=np.clip(np.einsum('ij,ijk->ik',w,W[r]),0,None); ww/=ww.sum(1,keepdims=True); return a,P*S,ww
    sa,sP,sW=par_('shoes_shoes01'); g=np.array([0,float(sP[:,1].min()),0]); sP=sP-g; J={short(n):m.joint(b['head'])*S-g for n,b in m.rig.items()}; TA={short(n):m.joint(b['tail'])*S-g for n,b in m.rig.items()}
    V=V0*S-g; fv=m.base['faceVerts'].reshape(-1,4).astype(int); fu=m.base['faceUVs'].reshape(-1,4).astype(int); buv=m.base['uvs'].reshape(-1,2).astype(float); fb=(fv<13380).all(1); NV=normais(V,tris(fv[fb])); mus=(DM*NV).sum(1); Bv,Bn=V[:13380],NV[:13380]
    def malha(n,P,w,q,qu,uv,part=None,x=None,morph=None,folga=0,mu=True,N=None):
        mm=np.zeros(len(P))
        if mu: j,_=nn(P,Bv); mm=mus[j]
        M[n]=dict(P=P,w=w,q=np.asarray(q,int),qu=np.asarray(qu,int),uv=np.asarray(uv,float),part=part,x=x,morph=morph,folga=np.broadcast_to(np.asarray(folga,float),(len(P),)).copy(),mus=mm,N=N)
    f4=lambda a,k:a[k].reshape(-1,4).astype(int)
    # --- casaco comprido, camisa e calças
    oa,oP,oW=par_('outfit_male_casualsuit05'); oP=oP-g; q,qu=f4(oa,'faceVerts'),f4(oa,'faceUVs'); lab=componentes(q,len(oP)); part=np.zeros(len(oP),int); tx=np.asarray(Image.open(A+'/textures/outfit_male_casualsuit05.jpg').convert('RGB')).astype(int); uv=oa['uvs'].reshape(-1,2).astype(float); fc=uv[qu].mean(1); px=tx[np.clip(((1-fc[:,1])*2047).astype(int),0,2047),np.clip((fc[:,0]*2047).astype(int),0,2047)]; red=px[:,0]-px[:,1]
    for u in np.unique(lab): k=lab==u; part[k]=2 if oP[k][:,1].min()<.3 else 1 if red[k[q[:,0]]].mean()>18 else 0
    for sd in ('Left','Right'): # mangas mais justas ao braço
        J_=[J[sd+b] for b in ('Arm','ForeArm','Hand')]; aw=oW[:,[BI[sd+'Arm'],BI[sd+'ForeArm'],BI[sd+'Hand']]].sum(1); best=None
        for a,b in zip(J_,J_[1:]):
            d=b-a; t=np.clip(((oP-a)@d)/(d@d),0,1); q_=a+t[:,None]*d; e=((oP-q_)**2).sum(1); best=(e,q_) if best is None else (np.minimum(best[0],e),np.where((e<best[0])[:,None],q_,best[1]))
        f=ss(.55,1,aw); oP=best[1]+(oP-best[1])*(1-(.13 if sx=='h' else .20)*f)[:,None]
    cint=J['Spine'][1]-.012; WAIST=1.035 if sx=='h' else round(float(cint),3)
    if sx=='m': # o corte é de homem: afasta-se do corpo onde o atravessaria, camada a camada
        for p,e in ((2,.004),(1,.005),(0,.011)):
            k=np.where(part==p)[0]; r=np.full(len(oP),-1); r[k]=np.arange(len(k)); f=part[q[:,0]]==p; Pk=oP[k]; j,_=nn(Pk,Bv); d=((Pk-Bv[j])*Bn[j]).sum(1); D=Bn[j]*np.maximum(e-d,0)[:,None]*(ss(.0,.01,e-d))[:,None]; Ek=vizinhos(r[q[f]],len(k)); D=alisa(D,Ek,6,.5); Pk=Pk+D*1.25; j,_=nn(Pk,Bv); d=((Pk-Bv[j])*Bn[j]).sum(1); oP[k]=Pk+Bn[j]*np.clip(e*.7-d,0,.02)[:,None]
    keep=~((part[q[:,0]]==0)&(oP[q][:,:,1].max(1)<WAIST-.012)); bra=oW[:,[BI[a+b] for a in('Left','Right') for b in('Arm','ForeArm')]].sum(1); fol=np.where(part==0,.22+.18*bra,np.where(part==2,.10+.30*ss(.75,.25,oP[:,1]),0)); malha('outfit',oP,oW,q,qu,uv,part,folga=fol); M['outfit']['keep']=keep
    jv=[i for i in np.where(part==0)[0] if oP[i][2]<-.05 and abs(oP[i][0])<.06 and 1.15<oP[i][1]<1.35][0]; fj=[(a,b) for a,b in zip(q.ravel(),qu.ravel()) if a==jv][0][1]; cc=V[fv].mean(1); esc=J['Neck'][1]/1.45
    M['_fill']=(V,W,(fv<13380).all(1)&(abs(cc[:,0])>.10*esc)&(abs(cc[:,0])<.30*esc)&(cc[:,1]>1.20*esc),fv,uv[fj])
    malha('shoes',sP,sW,f4(sa,'faceVerts'),f4(sa,'faceUVs'),sa['uvs'].reshape(-1,2))
    # --- hoodie, ganga e ténis
    cab='culturalibre_hair_02' if sx=='h' else 'ponytail01'; ca,kP,kW=par_('hair_'+cab); kP=kP-g; kq,ku=f4(ca,'faceVerts'),f4(ca,'faceUVs'); lk=componentes(kq,len(kP)); tr=np.zeros(len(kP),bool)
    if sx=='m':
        for u in np.unique(lk):
            k=lk==u
            if kP[k][:,1].min()<kP[:,1].max()-.30: tr|=k
    ha,hP,hW=par_('outfit_male_casualsuit02'); hP=hP-g; hq,hu,huv=f4(ha,'faceVerts'),f4(ha,'faceUVs'),ha['uvs'].reshape(-1,2).astype(float); top=hq[:,0]>=886
    Hd=Hoodie(hP[886:],hW[886:],hq[top]-886,hu[top],huv,J,BI,(Bv,Bn),PANO); kp,kw,kq_,ku_,kk=canelado(J,sx,(Bv,Bn),hP[:886]*[1.03,1,1.03],Hd.hem,Hd.P,Hd.w,BI); rP,rw=recolhe(Hd.P,Hd.w,Hd.rib,kp,kw,J); malha('hoodie',rP,rw,Hd.q,Hd.qu,Hd.uv,x=np.clip(.5+Hd.rib/.12,0,1),folga=Hd.solto*.95)
    if sx=='h': im=np.zeros((1536,1536,3)); im[...,2]=1; Hd.normais_finas(im); img['hn']=im
    cb_=Bv[(Bv[:,1]>J['Head'][1]-.005)&(abs(Bv[:,0])<.13)]; cp,cq,cu,cw,cz,cx=Hd.capuz(np.concatenate([cb_,kP[~tr]])); cw=cw*(1-cz)[:,None]; cw[:,BI['Capuz']]+=cz; malha('capuz',cp,cw,cq,cq,cu,folga=.5*cz,x=cx,mu=False)
    bp,bq,bu,bw=Hd.bolso(); i_,_=nn(bp,Hd.P,3); bp=bp+(rP-Hd.P)[i_].mean(1); malha('bolso',bp,bw,bq,bq,bu,folga=(Hd.solto*.95)[i_].mean(1))
    CP=[];CW=[];CQ=[];CU=[]; n=0
    for l,(C,p,q_,u) in zip('LR',Hd.cordoes()):
        t=np.repeat(np.arange(len(C)),6)/(len(C)-1); w=np.zeros((len(p),len(order))); a=ss(.0,.14,t); b=ss(.40,.66,t); w[:,BI['Spine2']]=1-a; w[:,BI['Cordao'+l+'1']]=a*(1-b); w[:,BI['Cordao'+l+'2']]=a*b; J['Cordao'+l+'1']=C[1]; J['Cordao'+l+'2']=C[7]; TA['Cordao'+l+'1']=C[7]; TA['Cordao'+l+'2']=C[-1]; CP.append(p);CW.append(w);CQ.append(q_+n);CU.append(u); n+=len(p)
    CQ=np.concatenate(CQ); malha('cordoes',np.concatenate(CP),np.concatenate(CW),CQ,CQ,np.concatenate(CU),mu=False)
    J['Capuz'],TA['Capuz']=Hd.capB
    jq,ju=hq[~top],hu[~top]; jP=hP[:886].copy(); jW=hW[:886]; E=vizinhos(jq,886); j,_=nn(jP,Bv); d=((jP-Bv[j])*Bn[j]).sum(1); D=Bn[j]*np.maximum(.0055-d,0)[:,None]; jP=jP+alisa(D,E,3,.5)*1.3; j,_=nn(jP,Bv); d=((jP-Bv[j])*Bn[j]).sum(1); jP+=Bn[j]*np.clip(.0045-d,0,.02)[:,None]
    jq,ju,(jP,jW),juv=subdivide(jq,ju,[jP,jW],huv); E=vizinhos(jq,len(jP)); bd=np.ones(len(jP)); bd[np.unique(bordos(jq))]=0; jP=alisa(jP,E,2,.5,bd); malha('ganga',jP,jW,jq,ju,juv,folga=.10+.42*ss(.80,.22,jP[:,1]),x=np.clip(.5+(jP[:,1]-jP[:,1].min()-.018)/.12,0,1))
    malha('canelado',kp,kw,kq_,kq_,ku_,part=kk,folga=.0,mu=False); M['hoodie']['keep']=Hd.rib[Hd.q].max(1)>-.010
    ta,tP,tW=par_('shoes_shoes02'); tP=tP-g; tq,tu,tuv=f4(ta,'faceVerts'),f4(ta,'faceUVs'),ta['uvs'].reshape(-1,2).astype(float); lt=componentes(tq,len(tP)); meia=np.zeros(len(tP))
    for u in np.unique(lt): k=lt==u; meia[k]=1. if tP[k][:,1].max()>.16 else 0.
    tq,tu,(tP,tW,meia),tuv=subdivide(tq,tu,[tP,tW,meia],tuv); E=vizinhos(tq,len(tP)); bd=np.ones(len(tP)); bd[np.unique(bordos(tq))]=0; tP=alisa(tP,E,1,.5,bd); N=normais(tP,tris(tq)); k=(1-meia)*ss(.037,.029,tP[:,1]); h=N*[1,0,1]; h/=np.maximum(np.linalg.norm(h,axis=1,keepdims=True),.15); tP=tP+h*(k*.0055)[:,None]; tP[:,1]=np.maximum(tP[:,1],0); malha('tenis',tP,tW,tq,tu,tuv,part=(meia>.5).astype(int),mu=False)
    # --- fato de herói e linha da capa
    hq_=fv[fb]; fP,fW,fq,fqu,fuv,fd=fato_heroi(V,W,hq_[KH],fu[fb][KH],buv,J); malha('heroi',fP,fW,fq,fqu,fuv,x=np.clip(.5+fd/.12,0,1),folga=.03); fN=normais(fP,tris(fq)); fN=alisa(fN,vizinhos(fq,len(fP)),8,.5); fN/=np.linalg.norm(fN,axis=1,keepdims=True); M['heroi']['N']=fN; L,ln=linha_capa(fP,fN,J); i,_=nn(L,fP); lw=fW[i]; lw[1:-1]=(lw[:-2]+2*lw[1:-1]+lw[2:])/4; queda=capa_descanso(fP,fN,L,J); lw3=[lw]
    for l_ in queda[1:3]: i,_=nn(l_,fP,3); q_=fW[i].mean(1); q_[:,[BI['LeftArm'],BI['RightArm']]]*=.6; q_[1:-1]=(q_[:-2]+2*q_[1:-1]+q_[2:])/4; lw3.append(q_/q_.sum(1,keepdims=True))
    lw=np.concatenate(lw3)
    # --- pele visível: cabeça, pescoço e mãos
    hx=np.zeros(len(V));  al=np.asarray(Image.open(A+'/textures/hair_'+cab+'.png').convert('RGBA').getchannel('A')); uf=ca['uvs'].reshape(-1,2)[ku].mean(1); op=al[np.clip(((1-uf[:,1])*al.shape[0]).astype(int),0,al.shape[0]-1),np.clip((uf[:,0]*al.shape[1]).astype(int),0,al.shape[1]-1)]>(140 if sx=='m' else -1); ko=kq[op]; dens=np.concatenate([kP[np.unique(ko)] if sx=='m' else kP,kP[ko].mean(1),(kP[ko[:,0]]+kP[ko[:,1]])/2,(kP[ko[:,1]]+kP[ko[:,2]])/2]); hd=np.where((V[:,1]>J['Head'][1]-.06)&(np.arange(len(V))<13380))[0]; hx[hd]=np.clip(1-nn(V[hd],dens)[1][:,0]/.015,0,1)
    hide=np.zeros(len(V),bool); hide[oa['deleteVerts']]=1; hide[sa['deleteVerts']]=1; hide[13380:]=1; M['_pele']=(V,W,hx,(V1-V0)*S,hide,fv,fu,buv,cc)
    # --- cabelo, olhos, pestanas, sobrancelhas e óculos
    sk=np.unique(fv[fb&(cc[:,1]>J['Head'][1]-.02)]); kW[:]=0; 
    if sx=='m': # o rabo de cavalo pendura-se de quatro ossos soltos
        y=kP[tr][:,1]; y1,y0=y.max(),y.min(); ys=[y1-.012]+[y1-(y1-y0)*f for f in (.27,.52,.76)]; cen=[kP[tr&(abs(kP[:,1]-v)<.02)].mean(0) for v in ys]; pes=np.zeros((len(kP),5)); t=(y1-kP[:,1])/(y1-y0); ks=[.03,.27,.52,.76]; c_=[ss(a-.07,a+.07,t) for a in ks]; pes[:,0]=1-c_[0]
        for i in range(4): pes[:,i+1]=c_[i]*(1-c_[i+1] if i<3 else 1)*1.
        pes/=pes.sum(1,keepdims=True); kW[~tr,BI['Head']]=1; kW[tr,BI['Head']]=pes[tr,0]
        for i in range(4): kW[tr,BI['Rabo%d'%(i+1)]]=pes[tr,i+1]; J['Rabo%d'%(i+1)]=cen[i]; TA['Rabo%d'%(i+1)]=cen[i+1] if i<3 else np.array([cen[3][0],y0,cen[3][2]])
        print('rabo',tr.sum(),np.array(cen).round(3).tolist(),y0.round(3)); xk=np.where(tr,.30*np.clip(t,0,1)**1.5,np.clip((nn(kP,V[sk])[1][:,0]-.004)/.05,0,.45))
    else:
        kW[:,BI['Head']]=1; xk=(nn(kP,V[sk])[1][:,0]-.004)/.035
        for i in range(4): J['Rabo%d'%(i+1)]=J['Head']+[0,-.02*i,-.08]; TA['Rabo%d'%(i+1)]=J['Head']+[0,-.02*i-.02,-.08]
    malha('cabelo'+sx,kP,kW,kq,ku,ca['uvs'].reshape(-1,2),x=xk,mu=False); M['cabelo'+sx]['fim']=tr; cabW=lambda n:np.eye(len(order))[np.full(n,BI['Head'])]
    ea,eP,_=par_('eyes_low-poly'); eP=eP-g; malha('eyes',eP,cabW(len(eP)),f4(ea,'faceVerts'),f4(ea,'faceUVs'),ea['uvs'].reshape(-1,2),mu=False); eye=[eP[eP[:,0]*s>0].mean(0) for s in (1,-1)]
    la,lP,_=par_('eyelashes_eyelashes01'); m.V=V1; l1=par_('eyelashes_eyelashes01')[1]; m.V=V0; malha('lashes',lP-g,cabW(len(lP)),f4(la,'faceVerts'),f4(la,'faceUVs'),la['uvs'].reshape(-1,2),morph=l1-lP,mu=False)
    ba,bP,_=par_('eyebrows_eyebrow0'+('08' if sx=='h' else '10')); malha('brows'+sx,bP-g,cabW(len(bP)),f4(ba,'faceVerts'),f4(ba,'faceUVs'),ba['uvs'].reshape(-1,2),mu=False)
    OE=np.array([.034,1.6463,.1628]) # os óculos foram desenhados para o homem original: acompanham a posição dos olhos
    gP,gQ,gU,gX=oculos(OE[1]); fE=raio_frente(V,tris(fv[fb]),np.array([.0,.034]),np.array([eye[0][1]+.004]*2)); dz=(fE[0]+.0125)-(.1628+.0); gP=gP*[eye[0][0]/.0338 if sx=='m' else 1.,1,1]+[0,eye[0][1]-OE[1],dz]; malha('oculos',gP,cabW(len(gP)),gQ,gQ,gU,x=gX,mu=False)
    # --- anel de cintura para as abas do casaco
    P0=oP; jq=q[part[q[:,0]]==0]; JT=tris(jq)
    def ray(y,ang,cz=.02):
        o=np.array([0,y,cz]); d=np.array([np.sin(ang),0,np.cos(ang)]); a,b,c_=P0[JT[:,0]],P0[JT[:,1]],P0[JT[:,2]]; e1,e2=b-a,c_-a; h=np.cross(d,e2); det=(e1*h).sum(1); ok=abs(det)>1e-12; f=1/np.where(ok,det,1); s_=o-a; u=f*(s_*h).sum(1); qv=np.cross(s_,e1); v=f*(qv@d); t=f*(e2*qv).sum(1); hit=ok&(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>.03)&(t<.32); return t[hit].max() if hit.any() else None
    NC=37; edge=next(a for a in np.radians(np.arange(4,60,.5)) if ray(WAIST,a) is not None and ray(WAIST,a+.02) is not None and ray(WAIST,-a) is not None); an=np.linspace(edge*1.02,2*np.pi-edge*1.02,NC); ring=[]
    for y in (WAIST+.02,WAIST-.01):
        rr=np.array([ray(y,a) or np.nan for a in an]); i=np.arange(NC); gg=~np.isnan(rr); rr=np.interp(i,i[gg],rr[gg]); rr=np.convolve(np.pad(rr,1,'edge'),[.2,.6,.2],'valid')+.005; ring.append(np.stack([np.sin(an)*rr,np.full(NC,y),.02+np.cos(an)*rr],1))
    ring=np.array(ring); near=np.array([np.argmin(((P0-p)**2).sum(1)+(part!=0)*9) for p in ring.reshape(-1,3)]); rw=oW[near]; kb=[BI['Hips'],BI['Spine'],BI['Spine1']]; r2=np.zeros_like(rw); r2[:,kb]=rw[:,kb]; r2[:,BI['Hips']]+=1-r2.sum(1)
    print(sx,'altura',V[:13380][:,1].max().round(3),'cintura',WAIST,'anca',J['Hips'].round(3),'olhos',eye[0].round(3),'bordo',np.degrees(edge))
    return dict(M=M,J=J,TA=TA,order=order,par=par,eye=eye,ring=(ring.reshape(-1,3),r2,WAIST),capa=(L,ln,lw,queda),img=img)
KH=faces_heroi()
with Pool(2) as p: H,F=p.map(monta,'hm')
order=H['order']; BI={n:i for i,n in enumerate(order)}
bufs=[]; off=0; meta={'bones':[],'meshes':{},'clips':{},'mb':MB,'mus':MUS,'sexos':[]}
def put(a):
    global off
    b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; bufs.append(b); off+=len(b); return [o,int(a.size),a.dtype.str]
pesos4=lambda w:(lambda si:(si,(lambda s:s/s.sum(1,keepdims=True))(np.take_along_axis(w,si,1))))(np.argsort(-w,1)[:,:4])
def emite(nome,Ds,keep=None):
    """uma malha: topologia, UV e pesos partilhados; posições e normais por corpo (Ds: homem, mulher; None se só existe num)"""
    D=Ds[0] or Ds[1]; q,qu=D['q'],D['qu']
    if keep is not None: q,qu=q[keep],qu[keep]
    T_,U=tris(q),tris(qu); ok=(T_[:,0]!=T_[:,1])&(T_[:,1]!=T_[:,2])&(T_[:,0]!=T_[:,2]); T_,U=T_[ok],U[ok]; fim=D.get('fim'); corte=None
    if fim is not None and fim.any(): z=fim[T_[:,0]]; o=np.argsort(z,kind='stable'); T_,U=T_[o],U[o]; corte=int(3*(~z).sum()) # o rabo de cavalo fica no fim, para se poder não desenhar
    key,inv=np.unique(np.stack([T_.ravel(),U.ravel()],1),axis=0,return_inverse=True); v=key[:,0]
    si,sw=pesos4(D['w'][v]); sw=np.round(sw*255).astype(int); sw[:,0]+=255-sw.sum(1); d={'uv':put(np.round(np.clip(D['uv'][key[:,1]],0,1)*65535).astype('<u2')),'si':put(si.astype('u1')),'sw':put(sw.astype('u1')),'idx':put(inv.ravel().astype('<u2'))}
    if corte: d['corte']=corte
    if D['x'] is not None: d['x']=put(np.round(np.clip(D['x'][v],0,1)*255).astype('u1'))
    if D['part'] is not None: d['part']=put(D['part'][v].astype('u1'))
    d['s']=[]
    for E_ in Ds:
        if E_ is None: d['s'].append(None); continue
        P,N=E_['P'],E_['N'] if E_['N'] is not None else normais(E_['P'],T_); e={'pos':put(np.round(np.concatenate([P[v]-[0,.9,0],(E_['mus'][v]/MUS)[:,None]],1).clip(-1,1)*32767).astype('<i2')),'nrm':put(np.round(np.concatenate([N[v],E_['folga'][v][:,None]],1).clip(-1,1)*127).astype('i1'))}
        if E_['morph'] is not None: e['morph']=put(np.round(np.clip(E_['morph'][v]/MB,-1,1)*32767).astype('<i2'))
        if E_.get('xs') is not None: e['x']=put(np.round(np.clip(E_['xs'][v],0,1)*255).astype('u1'))
        d['s'].append(e)
    meta['meshes'][nome]=d; print(nome,len(v),len(T_))
for n in order: meta['bones'].append({'n':n,'p':BI.get(H['par'][n],-1)})
for X_ in (H,F):
    r=lambda v:[round(float(x),5) for x in v]; rp,rw,wa=X_['ring']; si,sw=pesos4(rw); L,ln,lw,qd=X_['capa']; ci,cw=pesos4(lw)
    meta['sexos'].append({'h':[r(X_['J'][n]) for n in order],'t':[r(X_['TA'][n]) for n in order],'eye':[r(e) for e in X_['eye']],'ring':{'n':37,'cz':.02,'y':wa,'pos':put(rp.astype('<f4')),'si':put(si.astype('u1')),'sw':put(sw.astype('<f4'))},'capa':{'n':len(L),'r':len(qd),'rest':put(qd.astype('<f4')),'pos':put(L.astype('<f4')),'nor':put(ln.astype('<f4')),'si':put(ci.astype('u1')),'sw':put(cw.astype('<f4'))}})
# --- pele: atlas próprio só com cara, mãos e pescoço, à resolução original
V,W,hx,mo,hide,fv,fu,buv,c=H['M']['_pele']; nk=H['J']['Neck'][1]; ok=(fv<13380).all(1); k=ok&~hide[fv].any(1)&(((c[:,1]>1.27)&(abs(c[:,0])<.105)&((c[:,1]>1.40)|((c[:,2]>.02)&(abs(c[:,0])<.075))))|(abs(c[:,0])>.42)); k|=ok&(c[:,1]>nk-.045)&(abs(c[:,0])<.10)
AW,AH=1152,1392; TL=[((1304,366,2046,1756),(0,0),0,1.),((736,1630,1574,2036),(744,0),1,1.),((544,30,994,430),(744,842),1,1.),((6,276,98,372),(880,1296),0,1.),((1460,276,1552,372),(980,1296),0,1.),((6,734,324,944),(744,1298),0,.4)] # (recorte, destino, rodado, escala)
sf=buv*[2048,-2048]+[0,2048]; fi=np.where(k)[0]; mc=sf[fu[fi]].mean(1); nu=np.zeros((len(fv),4,2)); hit=np.zeros(len(fv),bool)
for (x0,y0,x1,y1),(tx,ty),ro,e in TL:
    gg=fi[(mc[:,0]>x0)&(mc[:,0]<x1)&(mc[:,1]>y0)&(mc[:,1]<y1)]; u=sf[fu[gg]]-[x0,y0]; u=np.stack([u[...,1],x1-x0-u[...,0]],-1) if ro else u; nu[gg]=u*e+[tx,ty]; hit[gg]=1
for f_ in fi[~hit[fi]]: # tiras do pescoço e do pulso mesmo ao lado de um recorte: encostam-se a ele
    x,y=mc[list(fi).index(f_)]; D=[np.hypot(max(b[0]-x,0,x-b[2]),max(b[1]-y,0,y-b[3])) for b,_,_,_ in TL]; i=int(np.argmin(D))
    if D[i]<48:
        (x0,y0,x1,y1),(tx,ty),ro,e=TL[i]; u=(sf[fu[f_]]-[x0,y0]).clip([1,1],[x1-x0-1,y1-y0-1]); u=np.stack([u[:,1],x1-x0-u[:,0]],-1) if ro else u; nu[f_]=u*e+[tx,ty]; hit[f_]=1
fora_=k&~hit; print('faces fora do atlas',int(fora_.sum()),'no pescoço',int((fora_&(c[:,1]>nk-.06)&(c[:,1]<nk+.08)).sum())); k&=hit; au=nu[k].reshape(-1,2); au_,ai=np.unique(au.round(3),axis=0,return_inverse=True)
pele_=[dict(P=X_['M']['_pele'][0],w=X_['M']['_pele'][1],q=fv[k],qu=ai.reshape(-1,4),uv=au_/[AW,-AH]+[0,1],part=None,x=None,morph=X_['M']['_pele'][3],folga=np.zeros(len(V)),mus=np.zeros(len(V)),N=normais(X_['M']['_pele'][0],tris(fv[ok]))) for X_ in (H,F)]; pele_[0]['x']=hx; pele_[1]['xs']=F['M']['_pele'][2]
emite('skin',pele_); emite('outfit',[X_['M']['outfit'] for X_ in (H,F)],H['M']['outfit']['keep'])
fk_=H['M']['_fill'][2]; emite('fill',[dict(P=X_['M']['_fill'][0],w=X_['M']['_fill'][1],q=fv[fk_],qu=np.zeros_like(fv[fk_]),uv=np.array([X_['M']['_fill'][4]]),part=np.zeros(len(V),int),x=None,morph=None,folga=np.zeros(len(V)),mus=np.zeros(len(V)),N=None) for X_ in (H,F)])
emite('hoodie',[X_['M']['hoodie'] for X_ in (H,F)],H['M']['hoodie']['keep']|F['M']['hoodie']['keep'])
for n in ('shoes','canelado','capuz','bolso','cordoes','ganga','tenis','heroi','eyes','lashes','oculos'): emite(n,[X_['M'][n] for X_ in (H,F)])
emite('cabeloh',[H['M']['cabeloh'],None]); emite('cabelom',[None,F['M']['cabelom']]); emite('browsh',[H['M']['browsh'],None]); emite('browsm',[None,F['M']['browsm']])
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

def gesto(name,f,t0,t1,fps=30):
    """movimento de uma só vez (travar, arrancar): o rumo da anca sai à parte, em `yaw`, e a velocidade ao longo do percurso em `v`"""
    J,F_,ft=bvh(B+'/'+f+'.bvh'); ix={j['n']:i for i,j in enumerate(J)}; G0,P0_=fk(J,F_[0]); leg=abs(P0_[ix['LeftUpLeg']][1]-P0_[ix['LeftFoot']][1]); at=lambda t: fk(J,F_[1+int(np.clip(round(t/ft),0,len(F_)-2))]); n=int(round((t1-t0)*fps))+1; T_=t0+np.arange(n)/fps
    a,b=at(t0)[1][0],at(t1)[1][0]; dr=np.arctan2(b[0]-a[0],b[2]-a[2]); Y=rot('Y',-np.degrees(dr)); fr=[];hp=[];yw=[];ve=[]
    for t in T_:
        G,P=at(t); x=Y@(P[ix['LeftUpLeg']]-P[ix['RightUpLeg']]); y=np.arctan2(-x[2],x[0]); yw.append(y); Z=rot('Y',-np.degrees(y))@Y; fr.append([quat(Z@G[ix[j]]@G0[ix[j]].T) for j in MAP.values()]); hp.append(P[0]/leg); d=(at(t+.05)[1][0]-at(t-.05)[1][0])/.1/leg; ve.append((Y@d)[2])
    fr=np.array(fr); yw=np.unwrap(yw); hp=np.array(hp); h=np.zeros((n,3)); h[:,1]=hp[:,1]; print(name,n,'yaw',np.degrees(yw).round().astype(int).tolist()[::3],'v',np.round(ve,2).tolist()[::3]); meta['clips'][name]={'n':n,'bones':[BI[b] for b in MAP],'q':put(np.round(fr*32767).astype('<i2')),'hip':put(h.astype('<f4')),'dur':(n-1)/fps,'speed':0,'yaw':[round(float(v),4) for v in yw],'v':[round(float(v),4) for v in ve]}
still('idle','113_21',.2,11.2,1.4,10); still('wait','40_10',.1,6.0,1.0,10)
clip('walk','07_01',.8,1.5,40); clip('jog','16_35',.5,1.0,32); clip('run','09_01',.5,1.0,32); clip('sprint','104_37',.6,.85,28)
gesto('trava','127_05',.58,1.40); gesto('arranca','104_53',.80,1.85)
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
pele('skin_young_caucasian_male.jpg','skin.webp'); pele('skin_young_caucasian_female.jpg','skin_m.webp')
def fios(src,dst,size): # cabelo: só luminância e transparência
    im=Image.open(X+src).convert('RGBA').resize((size,size),Image.LANCZOS); a=np.asarray(im).astype(float); l=a[...,:3].mean(2); w=a[...,3]>40; hi=np.percentile(l[w],97); l=np.where(w,np.clip(l/hi,0,1),.35)*255; Image.merge('RGBA',(Image.fromarray(l.astype('u1')),)*3+(im.getchannel('A'),)).save(OUT+'/'+dst,quality=72,alpha_quality=80,method=6); print(dst,os.path.getsize(OUT+'/'+dst))
fios('hair_culturalibre_hair_02.png','hair.webp',768); fios('hair_ponytail01.png','hair_m.webp',1024); fios('eyelashes_eyelashes01.png','lashes.webp',256); fios('eyebrows_eyebrow008.png','brows.webp',256); fios('eyebrows_eyebrow010.png','brows_m.webp',256); save('eyes_brown.png','eyes.png',128,optimize=True)

# hoodie e ganga: normais das pregas simuladas em cima, as da ganga em baixo; cor da ganga no mesmo mapa
hn=H['img']['hn']; hn=np.round((hn*.5+.5)*255).astype('u1'); gn=np.asarray(Image.open(X+'outfit_male_casualsuit02_normal.jpg').convert('RGB').resize((1536,1536),Image.LANCZOS)); gc=np.asarray(Image.open(X+'outfit_male_casualsuit02.jpg').convert('RGB').resize((1536,1536),Image.LANCZOS)); y=628; vz=np.arange(1536)[:,None,None]; vx=np.arange(1536)[None,:,None]; baixo=(vz>=y)&(vx<1150)
hn=np.where(baixo,gn,hn); Image.fromarray(hn).resize((1280,1280),Image.LANCZOS).save(OUT+'/hoodie_n.jpg',quality=82); gc=np.where(baixo,gc,90).astype('u1'); Image.fromarray(gc).crop((0,y,1150,1536)).resize((920,726),Image.LANCZOS).save(OUT+'/ganga.jpg',quality=80); [print(n,os.path.getsize(OUT+'/'+n)) for n in ('hoodie_n.jpg','ganga.jpg')]
h=H['M']['heroi']; pinta(h['P'],h['w'],h['q'],h['qu'],h['uv'],H['J'],order,1280,OUT); [print(n,os.path.getsize(OUT+'/'+n)) for n in ('heroi.webp','heroi_n.webp')]
if os.environ.get('HEROI'): np.savez_compressed(os.environ['HEROI'],**{k:h[k] for k in ('P','w','q','qu','uv')},J=np.array([H['J'][n] for n in order]),order=np.array(order),capaL=H['capa'][0],capaR=H['capa'][3],capaRm=F['capa'][3],Pm=F['M']['heroi']['P'])
