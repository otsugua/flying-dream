"""A personagem do jogo: uma das pessoas da rua (as mesmas de tools/gente.py), feita a partir do mesmo corpo e da mesma roupa,
mas com as malhas verdadeiras reduzidas em vez de anéis, porque se vê sempre de perto e também por dentro. Corpo e roupa MakeHuman (CC0).
uso: PYTHONPATH=<dir com embreex e trimesh> python3 tools/pessoa.py <dir ara3d-data/assets> <dir rig> <dir de node_modules/meshoptimizer> <dir temporário> [nome em gente.py]
     -> assets/pessoa.bin, assets/pessoa.webp. As animações vêm do pessoa.bin que já lá estiver."""
import sys, os, json, struct, subprocess, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); t0=time.time()
from gente import *; from scipy.ndimage import gaussian_filter; from PIL import ImageDraw; import trimesh
MO,TMP=sys.argv[3:5]; AQUI=os.path.dirname(os.path.abspath(__file__)); BIN=OUT+'/pessoa.bin'; T2=2048; EU=P[[p['n'] for p in P].index(sys.argv[5] if len(sys.argv)>5 else 'tshirt')]
norm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def liso(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
b=open(BIN,'rb').read(); n0=struct.unpack('<I',b[:4])[0]; VJ=json.loads(b[4:4+n0]); velho=lambda d:np.frombuffer(b,d[2],d[1],4+n0+d[0]); OSS=[q['n'] for q in VJ['bones']]; NB=len(OSS); BI={n:i for i,n in enumerate(OSS)}
# ---- corpo, com os pés no zero
m=MH(A,R+'/rig.mixamo.json',R+'/weights.mixamo.json'); [m.target(n,f) for n,f in EU['c'] if n in m.tm['targets']]; RA=next((q for q in ('african','asian') if q in EU['pele']),'caucasian'); [m.target(f'expression/units/{RA}/{n}',f) for n,f in (('eyebrows-left-up',.35),('eyebrows-right-up',.35),('eyebrows-left-inner-up',.25),('eyebrows-right-inner-up',.25),('mouth-corner-puller',.22),('mouth-compression',.25))]; sh=lambda n:n.replace('mixamorig:','')
Wv=np.zeros((len(m.V),NB))
for n,l in m.w.items(): l=np.array(l); Wv[l[:,0].astype(int),BI[sh(n)]]+=l[:,1]
Wv/=np.maximum(Wv.sum(1,keepdims=True),1e-9); g=np.array([0,m.fit('shoes_'+EU['sap'][0])[2][:,1].min()*S,0]); J={sh(n):m.joint(q['head'])*S-g for n,q in m.rig.items()}; TA={sh(n):m.joint(q['tail'])*S-g for n,q in m.rig.items()}; V=m.V*S-g
def veste(nome):
    _,a,Q,rf,w=m.fit(nome); W=np.clip(np.einsum('ij,ijk->ik',w,Wv[rf]),0,None); return Q*S-g,W/W.sum(1,keepdims=True),a['faceVerts'].reshape(-1,4).astype(int),a['faceUVs'].reshape(-1,4).astype(int),a['uvs'].reshape(-1,2).astype(float)
# ---- cada peça é reduzida e leva o recorte da sua pintura para um canto da textura
img=np.zeros((T2,T2,3),np.float32); pele_=np.zeros((T2,T2),bool); cheio=np.zeros((T2,T2),bool); usado=Image.new('L',(T2,T2)); lapis=ImageDraw.Draw(usado); RG=np.random.default_rng(4); rz=lambda f:np.asarray(Image.fromarray((RG.random((f,f))*255).astype('u1')).resize((T2,T2),Image.BICUBIC)).astype(np.float32)/255; man=.5*rz(20)+.3*rz(60)+.2*rz(150)
def recorte(tex,u0,u1,R0,k=.84,esc=.80,gasto=.16,pe=False):
    """copia o pedaço [u0,u1] da textura para R0, à escala dada, e devolve a passagem de um uv para o outro"""
    h,l=tex.shape[:2]; u0,u1,R0=map(np.array,(u0,u1,R0)); R1=R0+(u1-u0)*esc; x0,y0=np.round(R0*T2).astype(int); x1,y1=np.round(R1*T2).astype(int); assert x1<=T2 and y1<=T2,(R1,); c=Image.fromarray((np.clip(tex,0,1)*255).astype('u1')).resize((x1-x0,y1-y0),Image.LANCZOS,box=(max(u0[0]*l,0),max((1-u1[1])*h,0),min(u1[0]*l,l),min((1-u0[1])*h,h))); z=(slice(y0,y1),slice(x0,x1)); assert not cheio[z].any(),('recortes sobrepostos',R0,R1); cheio[z]=True; img[z]=np.asarray(c).astype(np.float32)/255*(1.0 if pe else k)*(1-gasto+2*gasto*man[z][:,:,None]); pele_[z]=pe
    return lambda u:np.stack([R0[0]+(u[:,0]-u0[0])*esc,R1[1]-(u[:,1]-u0[1])*esc],1)
TRI=lambda q:np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]])
def reduz(nome,P_,W_,uv_,fv,fu,alvo,ilha,passa,wn=.35,wu=.2):
    """malha com costuras de uv; ilha e passa dizem para onde vai cada uv, face a face"""
    tv,tu=TRI(fv),TRI(fu); g_=np.r_[ilha,ilha]; par,ix_,inv=np.unique(np.stack([tv.ravel(),tu.ravel()],1),axis=0,return_index=True,return_inverse=True); F=inv.reshape(-1,3); Q=P_[par[:,0]]; w=W_[par[:,0]]; gp=np.repeat(g_,3)[ix_]; U=np.zeros((len(par),2))
    for i,f in enumerate(passa): U[gp==i]=f(uv_[par[gp==i,1]])
    for t in U[F]*T2: lapis.polygon([tuple(v) for v in t],fill=255)
    fn=np.cross(P_[tv[:,1]]-P_[tv[:,0]],P_[tv[:,2]]-P_[tv[:,0]]); vn=np.zeros_like(P_); [np.add.at(vn,tv[:,i],fn) for i in range(3)]; N=norm(vn)[par[:,0]]
    if alvo: us=np.where(w.max(0)>.2)[0]; at=np.concatenate([N,U*3,w[:,us]],1); f=TMP+'/'+nome+'.red'; open(f,'wb').write(struct.pack('<4i',len(Q),len(F),at.shape[1],int(os.environ.get(nome.upper(),alvo)))+np.array([wn]*3+[wu]*2+[.25]*len(us),'<f4').tobytes()+Q.astype('<f4').tobytes()+at.astype('<f4').tobytes()+F.astype('<u4').tobytes()); subprocess.run(['node',AQUI+'/simplifica.mjs',MO,f],check=True); F=np.fromfile(f+'.sai','<u4').reshape(-1,3).astype(int)
    u,i=np.unique(F,return_inverse=True); return dict(P=Q[u],U=U[u],W=w[u],F=i.reshape(-1,3))
def caixa(uv_,fu): u=uv_[fu].reshape(-1,2); return u.min(0)-.002,u.max(0)+.002
pele=CORES(A+'/textures/skin_'+EU['pele']+'.jpg'); fv=m.base['faceVerts'].reshape(-1,4).astype(int); fu=m.base['faceUVs'].reshape(-1,4).astype(int); buv=m.base['uvs'].reshape(-1,2).astype(float); corpo_=(fv<13380).all(1); cu=buv[fu].mean(1); soma=lambda *p:Wv[:,[i for i,n in enumerate(OSS) if n.startswith(p)]].sum(1)
# braço inteiro, do meio da manga aos dedos
wb=soma('LeftArm','LeftForeArm','LeftHand'); ax=norm(J['LeftForeArm']-J['LeftArm']); al=(V-J['LeftArm'])@ax; cx=V[fv].mean(1); k=corpo_&(wb[fv]>.6).all(1)&(al[fv]>.075).all(1); mh=(cu[k][:,0]>.565)&(cu[k][:,0]<.77)&(cu[k][:,1]<.20); print('braço: mão',mh.sum(),'resto',(~mh).sum(),*caixa(buv,fu[k][~mh]))
braco=reduz('braco',V,Wv,buv,fv[k],fu[k],880,np.where(mh,0,1),[recorte(pele,*caixa(buv,fu[k][mh]),(.699,.555),esc=1.05,pe=True),recorte(pele,*caixa(buv,fu[k][~mh]),(.300,.735),esc=.70,pe=True)])
# cabeça e pescoço: a ilha da cabeça e, por baixo, o bocado de pescoço que vem com o tronco
wc=soma('Head')+soma('Neck'); ca=corpo_&(cu[:,0]>.638)&(cu[:,1]>.146)&(cu[:,1]<.822)&(wc[fv].mean(1)>.35); pc=corpo_&(cu[:,0]>.24)&(cu[:,0]<.52)&(cu[:,1]>.86)&(cx[:,1]>J['Neck'][1]-.085)&(abs(cx[:,0])<.10); bo=corpo_&(cu[:,0]>.75)&(cu[:,0]<.93)&(cu[:,1]<.134)&(cx[:,1]>J['Head'][1]); rb=recorte(np.array([[[.10,.03,.025]]]*2)*np.ones((2,2,1)),(0,0),(.02,.02),(.96,.70),1.,1.,0); f0=recorte(pele,(.638,.146),(.997,.822),(.699,.002),pe=True); k=ca|pc|bo; print('boca',bo.sum()); Vc=V-norm(V-(J['Neck']-[0,.02,.0])*[1,1,1])*[1,.3,1]*(.022*liso(J['Neck'][1]-.005,J['Neck'][1]-.05,V[:,1]))[:,None]*(wc[:]<.98)[:,None]; cabeca=reduz('cabeca',Vc,Wv,buv,fv[k],fu[k],1100,np.where(ca[k],0,np.where(bo[k],2,1)),[f0,recorte(pele,*caixa(buv,fu[pc]),(.460,.735),esc=.70,pe=True),lambda u:rb(u*0+.01)],.5)
# sobrancelhas: pintadas na pele por baixo dos pontos delas
Q,W,q,qu,u=veste('eyebrows_eyebrow001'); im=np.asarray(Image.open(A+'/textures/eyebrows_eyebrow001.png').convert('RGBA')).astype(np.float32)/255; so=nuvem(Q,q,u,qu,im,np.zeros((len(Q),1)),passo=.0012,alfa=.4); z=ca&(cx[:,1]>J['Head'][1]+.05)&(cx[:,2]>J['Head'][2]+.05); sk=nuvem(V,fv[z],buv,fu[z],pele,np.zeros((len(V),1)),passo=.0010); d,i=cKDTree(sk['X']).query(so['X']+[0,.0045,0]); U=f0(sk['U'][i])*T2; mk=np.zeros((T2,T2),np.float32); np.add.at(mk,(U[:,1].astype(int),U[:,0].astype(int)),1.); mk=gaussian_filter(mk,2.2); mk=np.clip(mk/np.percentile(mk[mk>.02],60),0,1)[:,:,None]*.50; img=img*(1-mk)+np.array(EU['cab'][1])*mk
# olhos
Q,_,q,qu,u=veste('eyes_low-poly'); We=np.zeros((len(Q),NB)); We[:,BI['Head']]=1; im=np.asarray(Image.open(A+'/textures/eyes_brown.png').convert('RGBA').convert('RGB')).astype(np.float32)/255; z=Q[q][:,:,2].mean(1)>Q[:,2].min()+.35*np.ptp(Q[:,2]); olhos=reduz('olhos',Q,We,u,q[z],qu[z],0,np.zeros(z.sum(),int),[recorte(im,*caixa(u,qu[z]),(.908,.560),.74,esc=.095,gasto=0)])
# sapato
nS=EU['sap'][0]; Q,W,q,qu,u=veste('shoes_'+nS); z=Q[q].mean(1)[:,0]>0; sapato=reduz('sapato',Q,W,u,q[z],qu[z],380,np.zeros(z.sum(),int),[recorte(CORES(A+'/textures/outfit_'+nS+'.jpg')*np.array(EU['sap'][1]),(0,0),(1,1),(.002,.748),.95,esc=.25)])
# roupa: a cor de quem anda na rua sobre o tecido do molde
pc_,md=EU['roupa'][0]; Q,W,q,qu,u=veste('outfit_'+pc_); lab=np.arange(len(Q))
while True:
    mn=lab[q].min(1); l2=lab.copy(); np.minimum.at(l2,q.ravel(),np.repeat(mn,4)); l2=l2[l2]
    if (l2==lab).all(): break
    lab=l2
hip=J['Hips'][1]; bx=np.array([Q[lab==l][:,1].mean()<hip+.03 or Q[lab==l][:,1].min()<hip-.3 for l in lab[q[:,0]]]); D=CORES(A+'/textures/outfit_'+pc_+'_dye.jpg'); h=D.shape[0]; L=D.mean(2)
if pc_=='male_casualsuit04': # tapa o desenho do peito com o tecido das costas
    y0,y1,x0,x1=[int(v*h) for v in (.095,.235,.485,.630)]; dx=int(.375*h); w=np.minimum.outer(np.minimum(np.arange(y1-y0),np.arange(y1-y0)[::-1]),np.full(x1-x0,999)); w=np.clip(np.minimum(w,np.minimum(np.arange(x1-x0),np.arange(x1-x0)[::-1])[None])/14,0,1); L[y0:y1,x0:x1]=L[y0:y1,x0:x1]*(1-w)+L[y0:y1,x0-dx:x1-dx]*w
# a camisola cai por fora das calças, e os pesos são alisados para a manga e a axila não fazerem bicos
cm=np.unique(q[~bx]); so_=np.zeros(len(Q),bool); so_[cm]=True; hy=Q[cm][:,1].min(); d_=np.where(so_,1-liso(hy+.02,hy+.24,Q[:,1]),0); eixo=np.c_[np.zeros(len(Q)),Q[:,1],np.full(len(Q),J['Hips'][2])]; Q=Q+norm(Q-eixo)*(.012*d_)[:,None]-np.array([0,.062,0])*d_[:,None]
_,po=np.unique(np.round(Q/2e-4).astype(int),axis=0,return_inverse=True); po=po.ravel(); ar=np.concatenate([po[q[:,[i,(i+1)%4]]] for i in range(4)]); ar=np.unique(np.sort(ar,1),axis=0); ar=ar[ar[:,0]!=ar[:,1]]; Wp=np.zeros((po.max()+1,NB)); Wp[po]=W; gr=np.bincount(ar.ravel(),minlength=len(Wp)); cimaP=np.zeros(len(Wp),bool); cimaP[po[so_]]=True
for _ in range(7): Y=np.zeros_like(Wp); np.add.at(Y,ar[:,0],Wp[ar[:,1]]); np.add.at(Y,ar[:,1],Wp[ar[:,0]]); Y/=np.maximum(gr,1)[:,None]; Wp=np.where(cimaP[:,None],.5*Wp+.5*Y,Wp)
W=Wp[po]; ct=np.unique(q[bx]); _,i=cKDTree(Q[ct]).query(Q[cm]); t=(1-liso(hy-.03,hy+.09,Q[cm][:,1]))[:,None]; pn=[BI[l+b] for l in ('Left','Right') for b in ('UpLeg','Leg')]; Wt=W[ct[i]].copy(); Wt[:,pn]*=.55; Wt/=Wt.sum(1,keepdims=True); W[cm]=W[cm]*(1-t)+Wt*t # a barra acompanha as calças, mas só em parte as pernas
bar=hy-.062; t=liso(bar-.02,bar+.05,Q[ct][:,1])[:,None]; Q[ct]-=norm(Q[ct]-eixo[ct]*[1,0,1]-[0,1,0]*Q[ct]*1.)*.016*t; tapada=bx&(Q[q][:,:,1].min(1)>bar+.045); print('calças tapadas',tapada.sum(),'de',bx.sum()); fica=~tapada; q,qu,bx=q[fica],qu[fica],bx[fica]
linha=int(h*(1-u[qu[~bx]][:,:,1].min()+.004)); C=np.zeros_like(D); c=L[:linha]; me=np.median(c[(c>.70)&(c<.90)]); deb=gaussian_filter(((c>.93)*1.),.8)[:,:,None]; c=np.clip(c/me,.80,1.05)[:,:,None]; c=1+(c-1)*1.7; C[:linha]=np.array(md['cima'][1])*c*(1-deb*.34); c=L[linha:]; C[linha:]=np.array(md['baixo'][1])*np.clip(c/np.percentile(c,70),.35,1.35)[:,:,None]
f=recorte(C,*caixa(u,qu),(.002,.002),1.,esc=.74,gasto=.13); camisola=reduz('camisola',Q,W,u,q[~bx],qu[~bx],1150,np.zeros((~bx).sum(),int),[f],.6); calcas=reduz('calcas',Q,W,u,q[bx],qu[bx],1000,np.zeros(bx.sum(),int),[f],.5)
# ---- junta tudo: 0 pele, 1 camisola, 2 calças, 3 sapatos, 5 olhos. A cabeça vai no fim, para se poder esconder
TR=np.array([BI[n.replace('Left','§').replace('Right','Left').replace('§','Right')] for n in OSS]); esp=lambda d:dict(P=d['P']*[-1,1,1],U=d['U'],W=d['W'][:,TR],F=d['F'][:,[0,2,1]]); L_=[(camisola,1),(calcas,2),(braco,0),(esp(braco),0),(sapato,3),(esp(sapato),3),(cabeca,0),(olhos,5)]; PP=[];UV=[];WW=[];MM=[];GG=[];FF=[];o=0; nc=0
for i,(d,mt) in enumerate(L_):
    PP.append(d['P']);UV.append(d['U']);WW.append(d['W']);MM.append(np.full(len(d['P']),mt));GG.append(np.full(len(d['P']),i));FF.append(d['F']+o);o+=len(d['P'])
    if i<6: nc+=3*len(d['F'])
PP,UV,WW,MM,GG,FF=map(np.concatenate,(PP,UV,WW,MM,GG,FF)); fn=np.cross(PP[FF[:,1]]-PP[FF[:,0]],PP[FF[:,2]]-PP[FF[:,0]]); _,s_=np.unique(np.c_[np.round(PP/2e-4).astype(int),GG],axis=0,return_inverse=True); s_=s_.ravel(); NN=np.zeros((s_.max()+1,3)); [np.add.at(NN,s_[FF[:,i]],fn) for i in range(3)]; NN=norm(NN)[s_]
# sombra de contacto, medida com raios
E=norm(np.random.default_rng(1).normal(size=(96,3))); ce=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(PP,FF,process=False)); ao=np.zeros(len(PP)); y=PP[:,1]
for e in E: d=norm(NN*1.02+e); l,ir,_=ce.intersects_location(PP+NN*.004,d,multiple_hits=False); t=np.full(len(PP),9.); t[ir]=np.linalg.norm(l-(PP+NN*.004)[ir],axis=1); ao+=np.clip(t/.22,0,1)**.7/len(E)
z=MM!=5; ao=np.where(z,ao,.85); print('sombra',np.percentile(ao,[2,20,50,90]).round(2))
# quanto mexe com o vento: a barra da camisola, as mangas e as pernas das calças
br=np.abs(PP[:,0])>.24; so=np.where(MM==1,np.where(br,.40*liso(.24,.40,np.abs(PP[:,0])),.12+.7*liso(J['Spine1'][1],J['LeftUpLeg'][1]-.02,y)),0)+np.where(MM==2,.05+.45*liso(J['LeftLeg'][1]+.05,.14,y),0)
# ---- o mesmo tratamento que o jogo dá a quem anda na rua (pele mais neutra)
from scipy.ndimage import distance_transform_edt; i=distance_transform_edt(np.asarray(usado)==0,return_distances=False,return_indices=True); img,pele_=img[i[0],i[1]],pele_[i[0],i[1]] # à volta de cada recorte repete-se a cor da margem
lin=np.clip(img,0,1)**2.2; lu=(lin*[.3,.55,.15]).sum(2,keepdims=True); k_=(.42*pele_)[:,:,None]; lin=(lin*(1-k_)+lu*[1.22,.97,.78]*k_)*1.12; fim=Image.fromarray((np.clip(lin,0,1)**(1/2.2)*255).round().astype('u1')); fim.save(OUT+'/pessoa.webp',quality=86,method=6); fim.save(TMP+'/pintura.png')
buf=[]; off=0
def put(a):
    global off; q=a.tobytes(); q+=b'\0'*(-len(q)%4); e=[off,int(a.size),a.dtype.str]; buf.append(q); off+=len(q); return e
iw=np.argsort(-WW,1)[:,:4]; w4=np.take_along_axis(WW,iw,1); w4/=w4.sum(1,keepdims=True); w4=np.round(w4*255).astype(int); w4[:,0]+=255-w4.sum(1)
M=dict(pos=put(np.round(np.c_[PP-[0,.9,0],ao]*32767).astype('<i2')),nrm=put(np.round(np.c_[NN,so]*127).astype('i1')),uv=put(np.round(UV*65535).astype('<u2')),si=put(iw.astype('u1')),sw=put(w4.astype('u1')),mat=put(MM.astype('u1')),idx=put(FF.astype('<u2').ravel()),nc=int(nc)); CL={}
for k,c in VJ['clips'].items(): c=dict(c); [c.__setitem__(q,put(velho(c[q]))) for q in ('q','hip')]; CL[k]=c
j=json.dumps(dict(quem=EU['n'],bones=[dict(n=n,p=q['p'],h=[round(float(v),5) for v in J[n]],t=[round(float(v),5) for v in TA[n]]) for n,q in zip(OSS,VJ['bones'])],corpo=M,clips=CL)).encode(); j+=b' '*(-len(j)%4); open(BIN,'wb').write(struct.pack('<I',len(j))+j+b''.join(buf)); print(EU['n'],len(PP),'pontos',len(FF),'triângulos',[len(d['F']) for d,_ in L_],'bin',os.path.getsize(BIN),'webp',os.path.getsize(OUT+'/pessoa.webp'),'altura',y.max().round(3),f'{time.time()-t0:.0f}s')
