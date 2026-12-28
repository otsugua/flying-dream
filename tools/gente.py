"""Pessoas da cidade: poucos polígonos, com a roupa e a cara pintadas numa textura pequena.
Todas têm a mesma malha (mesmos índices, uv e pesos); mudam as posições, que vão numa textura, e a pintura.
Cada pessoa nasce de um corpo MakeHuman (CC0) vestido; a malha simples é encostada por fora e a cor é lida da pele e da roupa.
uso: python3 -I tools/gente.py <dir ara3d-data/assets> <dir rig>   -> assets/gente.bin, assets/gente.webp"""
import sys, os, json
from multiprocessing import Pool
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mh import *
from PIL import Image
from scipy.spatial import cKDTree
A,R=sys.argv[1:3]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','assets'); S=.1; TX=256
OSSOS=['Hips','Spine','Spine2','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot']; BI={n:i for i,n in enumerate(OSSOS)}
PARA={'Hips':'Hips','Spine':'Spine','Spine1':'Spine','Spine2':'Spine2','LeftShoulder':'Spine2','RightShoulder':'Spine2','Neck':'Neck','Head':'Head'}
def dono(n):
    if n in PARA: return PARA[n]
    if 'Hand' in n: return n[:4 if n[0]=='L' else 5]+'Hand'
    if 'Toe' in n: return n[:4 if n[0]=='L' else 5]+'Foot'
    return n if n in BI else 'Head'
MAC='macrodetails/'
def corpo(sx,et,id_,musc='average',peso='average',extra=()):
    g='male' if sx=='h' else 'female'; ids=[('young',.55),('old',.45)] if id_=='middleage' else [(id_,1.)]; return [q for i,f in ids for q in ((MAC+'%s-%s-%s'%(et,g,i),f),(MAC+'universal-%s-%s-%smuscle-%sweight'%(g,i,musc,peso),f))]+list(extra)
GANGA=(.23,.31,.42); 
P=[ # corpo, pele, cabelo (cor), sobrancelhas, roupa [(peça, modo por zona)], sapatos, saia
 dict(n='riscas',c=corpo('h','caucasian','middleage',extra=[('head/head-age-incr',.3),('stomach/stomach-tone-decr',.5)]),pele='middleage_caucasian_male',cab=('short04',(.17,.12,.085)),roupa=[('male_casualsuit03',dict(baixo=('dye',GANGA),cima=('risca',(.42,.36,.30),(.20,.13,.12))))],sap=('shoes01',(.8,.75,.7)),bigode=1),
 dict(n='operario',c=corpo('h','caucasian','middleage','max',extra=[('head/head-square',.4)]),pele='middleage_caucasian_male',cab=('short04',(.13,.10,.08)),roupa=[('male_worksuit01',dict(baixo=('dye',(.21,.25,.27)),cima=('liso',(.52,.27,.10))))],sap=('shoes02',(1,1,1)),dentro=(.52,.27,.10)),
 dict(n='fato',c=corpo('h','asian','middleage'),pele='middleage_asian_male',cab=('short02',(.06,.055,.055)),roupa=[('toigo_male_double-breasted_suit',dict(baixo=('dye',(.145,.15,.165)),cima=('dif',(1.05,1.05,1.05))))],sap=('shoes04',(1,1,1)),saia='casaco'),
 dict(n='tshirt',c=corpo('h','african','young','max'),pele='young_african_male',cab=('short01',(.045,.040,.038)),roupa=[('male_casualsuit04',dict(baixo=('dye',(.24,.235,.22)),cima=('liso',(.46,.17,.10))))],sap=('shoes02',(1,1,1))),
 dict(n='velho',c=corpo('h','caucasian','old',extra=[('head/head-age-incr',.5)]),pele='old_caucasian_male',cab=('short04',(.52,.51,.49)),roupa=[('male_casualsuit01',dict(baixo=('dif',(1.0,.93,.82)),cima=('dif',(.95,.80,.60))))],sap=('shoes01',(.55,.5,.45))),
 dict(n='leggings',c=corpo('m','caucasian','young'),pele='young_caucasian_female',cab=('ponytail01',(.30,.19,.10)),roupa=[('female_sportsuit01',dict(baixo=('liso',(.055,.055,.065)),cima=('liso',(.40,.43,.42))))],sap=('shoes02',(1.1,1.1,1.1)),barriga=(.40,.43,.42)),
 dict(n='vestido',c=corpo('m','african','middleage'),pele='middleage_african_female',cab=('afro01',(.05,.042,.04)),roupa=[('toigo_halter_dress_midi',dict(baixo=('dif',(1.25,.9,.8)),cima=('dif',(1.25,.9,.8))))],sap=('shoes03',(1.6,1.4,1.3)),saia='vestido'),
 dict(n='escritorio',c=corpo('m','asian','young'),pele='young_asian_female',cab=('bob02',(.055,.045,.045)),roupa=[('female_elegantsuit01',dict(baixo=('dif',(1.5,1.5,1.45)),cima=('dif',(1.9,1.8,1.7))))],sap=('shoes03',(1.4,1.4,1.4)),saia='vestido'),
 dict(n='casaco',c=corpo('m','caucasian','old',extra=[('head/head-age-incr',.4)]),pele='old_caucasian_female',cab=('rehmanpolanski_hair_bun_brown',(.46,.44,.42)),roupa=[('toigo_female_double-breasted_suit',dict(baixo=('dye',(.17,.155,.15)),cima=('dye',(.33,.24,.155))))],sap=('shoes01',(.5,.42,.4)),saia='casaco'),
 dict(n='ganga',c=corpo('m','african','young'),pele='young_african_female',cab=('elvs_double_mh_braid',(.06,.045,.04)),roupa=[('female_casualsuit01',dict(baixo=('dye',GANGA),cima=('liso',(.50,.39,.17))))],sap=('shoes02',(1,1,1))),
]
# ---- a malha comum, em anéis à volta de cada osso: (parte, lados, [(posição ao longo do eixo, ossos e pesos)])
CORES=lambda p: np.asarray(Image.open(p).convert('RGB')).astype(np.float32)/255
# a cara leva mais pontos de textura do que a nuca
FRENTE=np.cumsum([0,.55,.55,.6,.75,1.35,1.75,1.75,1.75,1.75,1.35,.75,.6,.55,.55]); FRENTE=FRENTE/FRENTE[-1]; TAB=[-1.,-.88,-.66,-.44,-.22,-.02,.18,.40,.66,.89,1.]; ALTO=np.cumsum([0,.5,1.25,1.35,1.35,1.3,1.25,1.0,.7,.5,.4]); ALTO=ALTO/ALTO[-1]
def malha():
    V=[];F=[];FL=[]; tubos=[]; n=0
    def tubo(nome,lados,aneis,uv,tampa0=False,tampa1=False,perto_so=False,saltar=2,salta_an=()):
        nonlocal n; o=n; K=len(aneis); e=1.6/TX; uv=(uv[0]+e,uv[1]+e,uv[2]-e,uv[3]-e)
        for i,(t,w) in enumerate(aneis):
            for k in range(lados+1): # a costura repete o primeiro lado, com outro uv
                V.append(dict(parte=nome,t=t,ang=2*np.pi*(k%lados)/lados,an=i,k=k,w=w,uv=(uv[0]+(uv[2]-uv[0])*(FRENTE[k] if nome=='cabeca' else k/lados),uv[1]+(uv[3]-uv[1])*(ALTO[i] if nome=='cabeca' else i/(K-1))))); n+=1
        q=lambda i,k: o+i*(lados+1)+k
        for i in range(K-1):
            for k in range(lados): F.append((q(i,k),q(i,k+1),q(i+1,k+1))); F.append((q(i,k),q(i+1,k+1),q(i+1,k)))
        lin=[i for i in range(K) if i not in salta_an]; cols=list(range(0,lados+1,saltar)); cols=cols if cols[-1]==lados else cols+[lados]
        for a,b in zip(lin[:-1],lin[1:]):
            for c,d in zip(cols[:-1],cols[1:]): FL.append((q(a,c),q(a,d),q(b,d))); FL.append((q(a,c),q(b,d),q(b,c)))
        for lado,i in ((tampa0,0),(tampa1,K-1)):
            if not lado: continue
            for k in range(1,lados-1): F.append((q(i,0),q(i,k),q(i,k+1)) if i else (q(i,0),q(i,k+1),q(i,k)))
            for c,d in zip(cols[1:-2],cols[2:-1]): FL.append((q(i,0),q(i,c),q(i,d)) if i else (q(i,0),q(i,d),q(i,c)))
        tubos.append((nome,o,K,lados))
    # tronco (de baixo para cima), 12 lados
    tubo('tronco',12,[(0.,{'Hips':1}),(.14,{'Hips':1}),(.30,{'Hips':.6,'Spine':.4}),(.46,{'Spine':1}),(.62,{'Spine':.4,'Spine2':.6}),(.76,{'Spine2':1}),(.88,{'Spine2':1}),(.96,{'Spine2':1}),(1.,{'Spine2':.8,'Neck':.2})],(.0,.0,.5,.40),True,True,saltar=2,salta_an=(2,4,6))
    tubo('pescoco',8,[(0.,{'Spine2':.6,'Neck':.4}),(1.,{'Neck':.4,'Head':.6})],(.5,.0,.75,.045),saltar=2)
    tubo('cabeca',14,[(i/10,{'Head':1}) for i in range(11)],(.5,.05,1.,.55),saltar=2,salta_an=(1,3,5,7,9))
    for s,x in (('Left',0),('Right',1)):
        tubo('braco'+s,7,[(-.10,{'Spine2':.55,s+'Arm':.45}),(.06,{'Spine2':.2,s+'Arm':.8}),(.24,{s+'Arm':1}),(.42,{s+'Arm':1}),(.50,{s+'Arm':.5,s+'ForeArm':.5}),(.58,{s+'ForeArm':1}),(.78,{s+'ForeArm':1}),(.97,{s+'ForeArm':.6,s+'Hand':.4})],(.0,.40,.28,.74),True,False,saltar=2,salta_an=(1,3,5,6))
        tubo('mao'+s,6,[(0.,{s+'ForeArm':.4,s+'Hand':.6}),(.35,{s+'Hand':1}),(.70,{s+'Hand':1}),(1.,{s+'Hand':1})],(.28,.40,.44,.60),False,True,saltar=2,salta_an=(1,2))
        tubo('polegar'+s,3,[(0.,{s+'Hand':1}),(1.,{s+'Hand':1})],(.44,.40,.5,.50),False,True,saltar=9)
        tubo('perna'+s,8,[(-.04,{'Hips':.65,s+'UpLeg':.35}),(.10,{'Hips':.15,s+'UpLeg':.85}),(.26,{s+'UpLeg':1}),(.44,{s+'UpLeg':1}),(.50,{s+'UpLeg':.5,s+'Leg':.5}),(.56,{s+'Leg':1}),(.70,{s+'Leg':1}),(.86,{s+'Leg':1}),(.965,{s+'Leg':.7,s+'Foot':.3})],(.5,.56,.86,1.),False,False,saltar=2,salta_an=(1,3,5,7))
        tubo('pe'+s,6,[(0.,{s+'Foot':1}),(.30,{s+'Foot':1}),(.62,{s+'Foot':1}),(.86,{s+'Foot':1}),(1.,{s+'Foot':1})],(.0,.76,.28,1.),True,True,saltar=2,salta_an=(1,3))
    tubo('saia',12,[(0.,{'Hips':1}),(.34,{'Hips':.8}),(.67,{'Hips':.5}),(1.,{'Hips':.34})],(.28,.76,.5,1.),False,False,saltar=2,salta_an=(1,2))
    return V,F,FL,tubos
def eixos(d,frente=(0,0,1)):
    d=d/np.linalg.norm(d); f=np.array(frente,float); f=f-d*(f@d); f/=np.linalg.norm(f); l=np.cross(f,d); return d,f,l
def nuvem(P_,q,uv,qu,img,W,passo=.0042,alfa=None,cor=None,comp=None):
    """pontos com cor em cima de uma malha"""
    t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); tu=np.concatenate([qu[:,[0,1,2]],qu[:,[0,2,3]]]); a,b,c=(P_[t[:,i]] for i in range(3)); ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)*.5; ok=ar>1e-12; t,tu,ar=t[ok],tu[ok],ar[ok]
    rg=np.random.default_rng(5); n=np.maximum(1,rg.poisson(ar/passo**2*2.2)); i=np.repeat(np.arange(len(t)),n); r=rg.random((len(i),2)); s=np.sqrt(r[:,0]); B=np.stack([1-s,s*(1-r[:,1]),s*r[:,1]],1); X=(P_[t[i]]*B[:,:,None]).sum(1); U=(uv[tu[i]]*B[:,:,None]).sum(1); w=(W[t[i]]*B[:,:,None]).sum(1)
    N=np.cross(P_[t[:,1]]-P_[t[:,0]],P_[t[:,2]]-P_[t[:,0]]); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12; h,l=img.shape[:2]; px=np.clip((U[:,0]%1*l).astype(int),0,l-1); py=np.clip(((1-U[:,1]%1)*h).astype(int),0,h-1); C=img[py,px]
    k=np.ones(len(X),bool)
    if C.shape[1]>3: k=C[:,3]>(alfa or .4); C=C[:,:3]
    return dict(X=X[k],N=N[i][k],C=C[k],W=w[k],q=(i%len(q))[k] if len(t)==2*len(q) else np.zeros(k.sum(),int),U=U[k])
def faz(ip):
    p=P[ip]; m=MH(A,R+'/rig.mixamo.json',R+'/weights.mixamo.json'); [m.target(n,f) for n,f in p['c'] if n in m.tm['targets']]; falta=[n for n,_ in p['c'] if n not in m.tm['targets']]
    sh=lambda n:n.replace('mixamorig:',''); W=np.zeros((len(m.V),len(OSSOS)))
    for n,l in m.w.items(): l=np.array(l); W[l[:,0].astype(int),BI[dono(sh(n))]]+=l[:,1]
    W/=np.maximum(W.sum(1,keepdims=True),1e-9); par_=lambda q:(lambda t:(t[0],t[1],t[2]*S,np.clip(np.einsum('ij,ijk->ik',t[4],W[t[3]]),0,None)))(m.fit(q))
    _,sa,sP,sW=par_('shoes_'+p['sap'][0]); g=np.array([0,sP[:,1].min(),0]); J={sh(n):m.joint(b['head'])*S-g for n,b in m.rig.items()}; TA={sh(n):m.joint(b['tail'])*S-g for n,b in m.rig.items()}
    f4=lambda a,k:a[k].reshape(-1,4).astype(int); tex=lambda n:CORES(A+'/textures/'+n); nv=[]; pan=[]
    V=m.V*S-g; fv=m.base['faceVerts'].reshape(-1,4).astype(int); fu=m.base['faceUVs'].reshape(-1,4).astype(int); buv=m.base['uvs'].reshape(-1,2).astype(float); fb=(fv<13380).all(1)
    pele=nuvem(V,fv[fb],buv,fu[fb],tex('skin_'+p['pele']+'.jpg'),W); esconde=np.zeros(len(pele['X']),bool)
    hip=J['Hips'][1]; rg=np.random.default_rng(ip)
    # roupa
    for pc,md in p['roupa']:
        _,a,Q,w=par_('outfit_'+pc); Q=Q-g; q=f4(a,'faceVerts'); qu=f4(a,'faceUVs'); uv=a['uvs'].reshape(-1,2).astype(float); lab=np.arange(len(Q))
        while True:
            mn=lab[q].min(1); l2=lab.copy(); np.minimum.at(l2,q.ravel(),np.repeat(mn,4)); l2=l2[l2]
            if (l2==lab).all(): break
            lab=l2
        ymin={l:Q[lab==l][:,1].min() for l in np.unique(lab)}; ymed={l:Q[lab==l][:,1].mean() for l in np.unique(lab)}; ext='.jpg'; T_=nuvem(Q,q,uv,qu,tex('outfit_'+pc+ext),w); D_=nuvem(Q,q,uv,qu,tex('outfit_'+pc+'_dye'+ext),w); 
        cl=lab[q[:,0]][T_['q']]; baixo=np.array([ymed[l]<hip+.03 or ymin[l]<hip-.3 for l in cl]); C=T_['C'].copy(); y=T_['X'][:,1]
        for zona,k in (('baixo',baixo),('cima',~baixo)):
            mo=md[zona]; b=np.array(mo[1])
            if mo[0]=='dye': L=D_['C'].mean(1)[k]; L=L/max(np.percentile(L,70),.05); C[k]=b*np.clip(L,.35,1.5)[:,None]
            elif mo[0]=='dif': C[k]=T_['C'][k]**1.15*b
            else:
                X=T_['X'][k]; r=.5+.5*np.sin(X[:,1]*23+3*np.sin(X[:,0]*17+X[:,1]*9)+2*np.sin(X[:,2]*21)); C[k]=b*(.84+.26*r)[:,None]
                if mo[0]=='risca': an=np.arctan2(X[:,0],X[:,2]); st=(np.sin(X[:,1]*165)>.15); C[k]=np.where(st[:,None],C[k],np.array(mo[2])*(.84+.26*r)[:,None])
        T_['C']=C; T_['baixo']=baixo; T_['tipo']=np.where(baixo,2,1); T_['cl']=cl; T_['ymin']=np.array([ymin[l] for l in cl]); nv.append(T_); dv=a['deleteVerts']
        # pele tapada pela roupa: perto e por dentro
        tr=cKDTree(T_['X']); d,i=tr.query(pele['X'],k=6); dn=((T_['X'][i]-pele['X'][:,None])*pele['N'][:,None]).sum(2).max(1); esconde|=(d[:,0]<.035)&(dn>-.004); dz=np.zeros(len(V),bool); dz[dv.astype(int)[dv<len(V)]]=True; esconde|=dz[fv[fb]].all(1)[pele['q']]
    sT=nuvem(sP-g,f4(sa,'faceVerts'),sa['uvs'].reshape(-1,2).astype(float),f4(sa,'faceUVs'),tex('outfit_'+p['sap'][0]+'.jpg'),sW); sT['C']=sT['C']*np.array(p['sap'][1])*.85; sT['tipo']=np.full(len(sT['X']),3); d,_=cKDTree(sT['X']).query(pele['X']); esconde|=(d<.03)&(pele['X'][:,1]<.10)
    if p.get('barriga'): k=(pele['X'][:,1]<J['Spine2'][1]+.02)&(pele['X'][:,1]>J['LeftUpLeg'][1]-.02)&(pele['W'][:,[BI[q] for q in OSSOS if 'Arm' in q or 'Hand' in q]].sum(1)<.3); X=pele['X']; pele['C'][k]=np.array(p['barriga'])*(.84+.26*(.5+.5*np.sin(X[k,1]*23+3*np.sin(X[k,0]*17))))[:,None]
    if p.get('dentro'): # o que se vê por baixo do fato-macaco: camisola de manga comprida
        k=(pele['X'][:,1]<J['Neck'][1]-.02)&(pele['W'][:,[BI['LeftHand'],BI['RightHand'],BI['Head']]].sum(1)<.5); X=pele['X']; pele['C'][k]=np.array(p['dentro'])*(.8+.3*(.5+.5*np.sin(X[k,1]*31+2*np.sin(X[k,0]*23))))[:,None]
    cb,ccor=p['cab']; _,a,Q,w=par_('hair_'+cb); Q=Q-g; im=np.asarray(Image.open(A+'/textures/hair_'+cb+'.png').convert('RGBA')).astype(np.float32)/255; hT=nuvem(Q,f4(a,'faceVerts'),a['uvs'].reshape(-1,2).astype(float),f4(a,'faceUVs'),im,w,alfa=.45); L=hT['C'].mean(1); L=L/max(np.percentile(L,75),.02); hT['C']=np.array(ccor)*np.clip(L,.5,1.5)[:,None]; hT['tipo']=np.full(len(L),4)
    X=pele['X']; ey=J.get('Head')[1]; d,_=cKDTree(hT['X']).query(X); k=(d<.013)&(X[:,1]>ey+.03); pele['C'][k]=pele['C'][k]*.35+np.array(ccor)*.65
    if p.get('bigode'):
        olho=ey+.10; k=(X[:,2]>X[X[:,1]>ey][:,2].max()-.030)&(abs(X[:,1]-(ey+.043))<.0065)&(abs(X[:,0])<.027); pele['C'][k]=pele['C'][k]*.25+np.array(ccor)*.75
    # olhos e sobrancelhas
    _,a,Q,w=par_('eyes_low-poly'); Q=Q-g; oT=nuvem(Q,f4(a,'faceVerts'),a['uvs'].reshape(-1,2).astype(float),f4(a,'faceUVs'),np.asarray(Image.open(A+'/textures/eyes_%s.png'%('brown' if 'caucasian' not in p['pele'] else ('grey' if ip%2 else 'brownlight'))).convert('RGBA')).astype(np.float32)/255,w,passo=.0032,alfa=.1); oT['tipo']=np.full(len(oT['X']),0); 
    for sg in (1,-1): # olho pintado: branco, íris e pupila
        k=oT['X'][:,0]*sg>0; Y=oT['X'][k]; ce=Y.mean(0); fz=Y[:,2].max(); d=np.hypot(Y[:,0]-ce[0],Y[:,1]-ce[1]+.0006); oT['C'][k]=np.where((d<.0028)[:,None],.02,np.where((d<.0062)[:,None],np.array([.16,.10,.06]) if ip%3 else np.array([.20,.27,.30]),np.array([.70,.67,.63])))
    _,a,Q,w=par_('eyebrows_eyebrow001'); Q=Q-g; bT=nuvem(Q,f4(a,'faceVerts'),a['uvs'].reshape(-1,2).astype(float),f4(a,'faceUVs'),np.asarray(Image.open(A+'/textures/eyebrows_eyebrow001.png').convert('RGBA')).astype(np.float32)/255,w,passo=.0030,alfa=.55); bT['tipo']=np.full(len(bT['X']),0); bT['C'][:]=np.array(ccor)*.9
    pele['tipo']=np.zeros(len(X),int); pele={k:v[~esconde] if isinstance(v,np.ndarray) and len(v)==len(esconde) else v for k,v in pele.items()}
    tudo=[pele,oT,bT,hT,sT]+nv; X=np.concatenate([q['X'] for q in tudo]); C=np.concatenate([q['C'] for q in tudo]); NN=np.concatenate([q['N'] for q in tudo]); Wt=np.concatenate([q['W'] for q in tudo]); tp=np.concatenate([q['tipo'] for q in tudo]); s=np.maximum(Wt.sum(1,keepdims=True),1e-9); Wt=Wt/s
    # ---- quem é de que parte
    G=lambda *n:Wt[:,[BI[i] for i in n]].sum(1); solta=np.zeros(len(X),bool); cr=J['LeftUpLeg'][1]-.075; tip=p.get('saia')
    if tip: solta=(tp<3)&(tp>0)&(X[:,1]<J['LeftUpLeg'][1]+.03)
    if tip=='casaco': cima=np.concatenate([np.zeros(sum(len(q['X']) for q in tudo[:5]),bool)]+[~q['baixo'] for q in nv]); solta&=cima
    Vm,F,FL,tub=malha(); pos=np.zeros((len(Vm),3)); nor=np.zeros_like(pos); braco={}; masc={}
    def ancora(nome):
        s='Left' if 'Left' in nome else 'Right'
        if nome=='tronco': return np.array([0,cr,J['Hips'][2]*.5+J['Spine'][2]*.5]),np.array([0,J['Neck'][1]+.012,J['Neck'][2]*.5+J['Spine2'][2]*.5]),(G('Hips','Spine','Spine2','Neck')+(G('LeftUpLeg','RightUpLeg') if 1 else 0)>.55)&(~solta|(tip=='vestido'))&(tp!=4)
        if nome=='pescoco': return J['Neck']+[0,-.045,-.004],J['Head']+[0,.035,.000],(G('Neck')>.35)&(tp==0)
        if nome=='cabeca': return None,None,(G('Head','Neck')>.62)&((tp==0)|(tp==4))&(X[:,1]>J['Head'][1]-.02)
        if nome.startswith('braco'): return J[s+'Arm'],J[s+'Hand'],(G(s+'Arm',s+'ForeArm',s+'Hand')>.42)&(tp<3)
        if nome.startswith('mao'): return J[s+'Hand'],J[s+'Hand']+(TA[s+'HandMiddle3']-J[s+'Hand'])*1.0,(G(s+'Hand',s+'ForeArm')>.5)&(tp<3)
        if nome.startswith('polegar'): return J[s+'HandThumb1'],TA[s+'HandThumb3'],G(s+'Hand')>.5
        if nome.startswith('perna'): return J[s+'UpLeg'],J[s+'Foot'],(G(s+'UpLeg',s+'Leg',s+'Foot')>.36)&(tp<3)&~solta&(X[:,0]*(1 if s=='Left' else -1)>.0)
        if nome in ('peLeft','peRight'): return None,None,(X[:,1]<J[s+'Foot'][1]+.03)&(X[:,0]*(1 if s=='Left' else -1)>0)&((tp==3)|(tp==0))
        return np.array([0,J['LeftUpLeg'][1]+.03,J['Hips'][2]]),None,solta
    def raio(c,d,u,k,h,da,q=88,pad=None):
        Y=X[k]-c; a=Y@d; r=Y@u; lat=np.sqrt(np.maximum((Y**2).sum(1)-a*a-r*r,0)); s=(abs(a)<h)&(r>0)&(lat<np.maximum(r*da,.006)); return np.percentile(r[s],q) if s.sum()>3 else pad
    for nome,o,K,L in tub:
        a,b,k=ancora(nome); masc[nome]=k; s='Left' if 'Left' in nome else 'Right'; Vs=Vm[o:o+K*(L+1)]
        if nome=='cabeca':
            Hx=X[k]; topo=Hx[:,1].max(); queixo=X[(tp==0)&k&(X[:,2]>J['Head'][2]+.06)][:,1].min(); c=np.array([0,(topo+queixo)*.5+.004,J['Head'][2]+.018]); H=(topo-queixo)*.5; tab=TAB; centro=c
            for v in Vs:
                yy=tab[v['an']]; ang=v['ang']+np.pi; ph=np.arcsin(np.clip(yy,-1,1)); u=np.array([np.sin(ang)*np.cos(ph),np.sin(ph),np.cos(ang)*np.cos(ph)])
                if abs(yy)>.99: u=np.array([0,np.sign(yy),0.]); 
                r=None; Y=X[k]-c; rr=np.linalg.norm(Y,axis=1); cs=Y@u/rr
                meio=v['k']==7 and 2<=v['an']<=5
                for lim in ((.9988,.994) if meio else (.994,.985,.965,.92)):
                    z=cs>lim
                    if z.sum()>12: r=np.percentile(rr[z],96 if meio else 82); break
                r=r or .09; pos[o+v['an']*(L+1)+v['k']]=c+u*r*1.01; nor[o+v['an']*(L+1)+v['k']]=u
            continue
        if nome in ('peLeft','peRight'):
            Q=X[k]; z0,z1=Q[:,2].min(),Q[:,2].max(); fz=[0.004,.27,.58,.84,.985]
            for v in Vs:
                i=v['an']; z=z0+(z1-z0)*fz[i]; q=Q[abs(Q[:,2]-z)<.022]; x0,x1=np.percentile(q[:,0],[4,96]); yt=min(np.percentile(q[:,1],96),J[s+'Foot'][1]+.025); xc=(x0+x1)/2; hw=(x1-x0)/2*(.86 if i in(0,4) else 1); e=v['k']%L; dx,dy=[(-1,.0),(-1,.42),(-.52,1.),(.52,1.),(1,.42),(1,.0)][e]; pos[o+i*(L+1)+v['k']]=[xc+dx*hw,.0+yt*dy,z]; nor[o+i*(L+1)+v['k']]=np.array([dx,dy*1.4-.3,(.5 if i==4 else -.5 if i==0 else 0)])
            continue
        if nome=='saia':
            if not tip: # sem saia: encolhida dentro das ancas
                for v in Vs: pos[o+v['an']*(L+1)+v['k']]=J['Hips']; nor[o+v['an']*(L+1)+v['k']]=[0,1,0]
                continue
            Q=X[k]; b=np.array([0,np.percentile(Q[:,1],1.)+.004,a[2]])
        ax=b-a; Ln=np.linalg.norm(ax); d,f,l=eixos(ax,(0,0,1) if not nome.startswith('mao') else (0,0,1)); ult={}
        if nome.startswith('mao'): f=J[s+'HandIndex1']-J[s+'HandPinky1']; f-=d*(f@d); f/=np.linalg.norm(f); l=np.cross(f,d)
        for i in range(K):
            t=Vs[i*(L+1)]['t']; c=a+ax*t; 
            if nome.startswith('perna') and t<.5: c=c+(J[s+'Leg']-(a+ax*.5))*(t/.5 if t>0 else 0)
            elif nome.startswith('perna'): c=c+(J[s+'Leg']-(a+ax*.5))*((1-t)/.5)
            if nome.startswith('braco'): el=J[s+'ForeArm']; c=J[s+'Arm']+(el-J[s+'Arm'])*(t/.5) if t<.5 else el+(J[s+'Hand']-el)*((t-.5)/.5)
            if nome.startswith('mao'):
                sl=X[k]-a; al=sl@d; zz=abs(al-Ln*t)<.012; c=a+d*Ln*min(t,.96)+((np.median((X[k][zz]-a-np.outer(al[zz],d)),0)) if zz.sum()>9 else 0)
            hh={'tronco':.020,'saia':.03}.get(nome,.016)
            for kk in range(L+1):
                v=Vs[i*(L+1)+kk]; an=v['ang']+np.pi+(np.pi/L if nome.startswith(('mao','braco')) else 0); u=f*np.cos(an)+l*np.sin(an); da=.55*2*np.pi/L*.5
                r=raio(c,d,u,k,hh,da); 
                if r is None: r=ult.get(kk) or raio(c,d,u,k,.05,.6) or {'mao':.02,'pol':.008}.get(nome[:3],.05)
                if nome.startswith('mao') and i==K-1: r*=.55
                if nome.startswith('polegar'): r=min(r,.012)*(1. if i==0 else .55)
                if nome=='tronco' and i==K-1: r=min(r,.072)
                if nome=='pescoco': r=np.clip(r,.045,.064 if 'male_' in p['pele'] and 'female' not in p['pele'] else .056)
                if nome.startswith('perna') and tip=='vestido' and t<.6: r*=.80
                if nome=='saia': r*=(.90,1.0,1.04,1.04)[i] if tip=='vestido' else 1.02
                if nome.startswith('braco') and i==0: r=min(r,.05)
                ult[kk]=r; j=o+i*(L+1)+kk; pos[j]=c+u*r*(1/np.cos(np.pi/L)*.5+.5); nor[j]=u
    # normais de vértice, soldando a costura
    fi=np.array(F); fn=np.cross(pos[fi[:,1]]-pos[fi[:,0]],pos[fi[:,2]]-pos[fi[:,0]]); sg=np.sign((fn*nor[fi].mean(1)).sum(1)); 
    N2=np.zeros_like(pos); [np.add.at(N2,fi[:,i],fn*sg[:,None]) for i in range(3)]
    for nome,o,K,L in tub:
        for i in range(K): a_,b_=o+i*(L+1),o+i*(L+1)+L; N2[a_]=N2[b_]=N2[a_]+N2[b_]
    ln=np.linalg.norm(N2,axis=1,keepdims=True); N2=np.where(ln>1e-12,N2/np.maximum(ln,1e-12),nor)
    # ---- pintura
    img=np.zeros((TX,TX,3),np.float32); cob=np.zeros((TX,TX),bool); tinta=np.zeros((TX,TX),np.float32); uv=np.array([v['uv'] for v in Vm])*TX; arv={n:(cKDTree(X[masc[n]] if n!='cabeca' else (X[masc[n]]-centro)/np.linalg.norm(X[masc[n]]-centro,axis=1,keepdims=True)*.1),np.where(masc[n])[0]) for n,*_ in tub if masc[n].sum()>50}; C=C*np.where(tp==4,1.,np.clip(.80+.24*NN[:,1]+.10*NN[:,2],.5,1.15))[:,None]; dono_=np.zeros(len(Vm),int)
    for j,(nome,o,K,L) in enumerate(tub): dono_[o:o+K*(L+1)]=j
    for t in fi:
        nome=tub[dono_[t[0]]][0]
        if 'Right' in nome or nome not in arv: continue
        q=uv[t]; x0,y0=np.floor(q.min(0)).astype(int)-1; x1,y1=np.ceil(q.max(0)).astype(int)+1; gx,gy=np.meshgrid(np.arange(max(x0,0),min(x1,TX)),np.arange(max(y0,0),min(y1,TX))); pt=np.stack([gx+.5,gy+.5],-1).reshape(-1,2); M=np.array([q[1]-q[0],q[2]-q[0]]).T; dt=np.linalg.det(M)
        if abs(dt)<1e-6: continue
        bc=(np.linalg.inv(M)@(pt-q[0]).T).T; B=np.stack([1-bc.sum(1),bc[:,0],bc[:,1]],1); z=(B>-.02).all(1)
        if not z.any(): continue
        B=np.clip(B[z],0,1); px=pt[z].astype(int); Xp=B@pos[t]; Np=B@N2[t]; tr,ii=arv[nome]; dd,ix=tr.query((Xp-centro)/np.linalg.norm(Xp-centro,axis=1,keepdims=True)*.1 if nome=='cabeca' else Xp+Np*.02,k=14 if nome=='cabeca' else 5); ix=ii[ix]; w=1/(dd+.0012)**2
        if nome=='cabeca': rr_=np.linalg.norm(X[ix]-centro,axis=2); w=w*(rr_>np.where(dd<.0032,rr_,0).max(1,keepdims=True)-.004)
        if nome=='cabeca': cbl=(tp[ix]==4); mu=cbl.mean(1)>.34; w=np.where(mu[:,None],cbl*1.,w)
        tpm=np.take_along_axis(tp[ix],w.argmax(1)[:,None],1); w=w*(tp[ix]==tpm); w/=w.sum(1,keepdims=True); col=(C[ix]*w[:,:,None]).sum(1); img[px[:,1],px[:,0]]=col; cob[px[:,1],px[:,0]]=True; tinta[px[:,1],px[:,0]]=np.isin(tp[ix[:,0]],(1,2))*np.where(tp[ix[:,0]]==1,1.,.5)
    for _ in range(14): # alarga para fora das peças
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): r=np.roll(np.roll(img,dx,1),dy,0); rc=np.roll(np.roll(cob,dx,1),dy,0); rt=np.roll(np.roll(tinta,dx,1),dy,0); n_=rc&~cob; img[n_]=r[n_]; tinta[n_]=rt[n_]; cob|=n_
    # gasto: contraste, manchas e bainhas sujas
    yy,xx=np.mgrid[0:TX,0:TX]/TX; rz=lambda s,f:np.asarray(Image.fromarray((np.random.default_rng(s).random((f,f))*255).astype('u1')).resize((TX,TX),Image.BICUBIC)).astype(np.float32)/255
    man=.5*rz(ip,24)+.3*rz(ip+50,60)+.2*rz(ip+90,128); img*=(.80+.40*man)[:,:,None]; lum=img.mean(2,keepdims=True); img=np.clip(lum+(img-lum)*.90,0,1); perna=(xx>.5)&(xx<.86)&(yy>.56); su=np.clip((yy-.88)/.12,0,1)*perna*(.35+.65*man); img=img*(1-su[:,:,None]*.55)+np.array([.16,.13,.10])*su[:,:,None]*.35
    Image.fromarray((np.clip(np.concatenate([img,(1-tinta[:,:,None]*.5)],2),0,1)*255).astype('u1'),'RGBA').save(os.environ.get('SAI','/tmp')+'/t%d.png'%ip)
    print(p['n'],'falta',falta,'altura',round(X[:,1].max(),3),'vert',len(Vm),'tri',len(F),'longe',len(FL),'saia',bool(tip),flush=True)
    return dict(pos=pos,nor=N2,img=img,tinta=tinta,J=np.array([J[n] for n in OSSOS]),ff=np.where(sg[:,None]<0,fi[:,[0,2,1]],fi),dedo=TA['LeftHandMiddle3'],topo=float(X[:,1].max()))
if __name__=='__main__':
    lista=[int(a) for a in os.environ.get('SO','').split(',') if a] or range(len(P))
    with Pool(min(4,len(lista))) as pl: rs=pl.map(faz,lista,1)
    V,F,FL,tub=malha(); n=len(V); fi=np.array(F); al=rs[0]['ff']; mapa={tuple(sorted(t)):t for t in map(tuple,al)}
    fl=np.array(FL); r0=rs[0]; fn=np.cross(r0['pos'][fl[:,1]]-r0['pos'][fl[:,0]],r0['pos'][fl[:,2]]-r0['pos'][fl[:,0]]); s=(fn*r0['nor'][fl].mean(1)).sum(1); fl=np.where(s[:,None]<0,fl[:,[0,2,1]],fl)
    wi=np.zeros((n,2),'u1'); ww=np.zeros((n,2),'u1')
    for i,v in enumerate(V): w=sorted(v['w'].items(),key=lambda q:-q[1])[:2]; t=sum(q for _,q in w); [(wi.__setitem__((i,k),BI[b]),ww.__setitem__((i,k),round(q/t*255))) for k,(b,q) in enumerate(w)]; ww[i,0]=255-ww[i,1]
    partes=[(nm,o,(o+K*(L+1))) for nm,o,K,L in tub]; buf=[]; off=0; meta=dict(ossos=OSSOS,n=n,nomes=[P[i]['n'] for i in lista],partes=partes,saia=[bool(P[i].get('saia')) for i in lista],topo=[round(r['topo'],3) for r in rs])
    def put(a):
        global off; b=a.tobytes(); b+=b'\0'*(-len(b)%4); e=[off,int(a.size),a.dtype.str]; buf.append(b); off+=len(b); return e
    meta['uv']=put(np.round(np.array([v['uv'] for v in V])*65535).clip(0,65535).astype('<u2')); meta['wi']=put(wi); meta['ww']=put(ww); meta['tri']=put(al.astype('<u2').ravel()); meta['longe']=put(fl.astype('<u2').ravel())
    meta['pos']=put(np.round(np.stack([r['pos'] for r in rs])/2.2*32767).astype('<i2')); meta['nor']=put(np.round(np.stack([r['nor'] for r in rs])*127).astype('i1')); meta['J']=put(np.stack([r['J'] for r in rs]).astype('<f4'))
    j=json.dumps(meta).encode(); j+=b' '*(-len(j)%4); open(OUT+'/gente.bin','wb').write(np.array([len(j)],'<u4').tobytes()+j+b''.join(buf)); 
    W=Image.new('RGBA',(TX*5,TX*((len(rs)+4)//5)))
    for i,r in enumerate(rs): W.paste(Image.fromarray((np.clip(np.concatenate([r['img'],1-r['tinta'][:,:,None]*.5],2),0,1)*255).astype('u1'),'RGBA'),(i%5*TX,i//5*TX))
    W.save(OUT+'/gente.webp',quality=82,alpha_quality=70,method=6,exact=True); print(n,'vértices',len(al),'triângulos, ao longe',len(fl),'bin',os.path.getsize(OUT+'/gente.bin'),'webp',os.path.getsize(OUT+'/gente.webp'))
