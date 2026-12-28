"""Pinta a personagem a partir dos pontos cozidos por gera.py e grava a malha. uso: python3 tools/pessoa/pinta.py <dir de trabalho>"""
import sys, os, json, struct, pickle
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
AQUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,AQUI); from comum import *
M=sys.argv[1]+'/pe'; OUT=os.path.join(AQUI,'..','..','assets'); z=np.load(M+'/coze.npz'); pp,pn,pg,px,pt,pb,Q,Nd,CV,AO=(z[k] for k in('pp','pn','pg','px','pt','pb','Q','Nd','CV','AO')); K=pickle.load(open(M+'/malha.pkl','rb')); globals().update(K); NB=len(OSS); BI={n:i for i,n in enumerate(OSS)}
R=np.sqrt(.5); OMB=H['LeftArm']; DBr=np.array([R,-R,0]); UBr=np.array([R,R,0]); bl=lambda P:np.stack([(P-OMB)@DBr,(P-OMB)@UBr,(P-OMB)[:,2]],1); E1=np.array([-1.,1,1])
mis=lambda c,d,w:c*(1-w[:,None])+np.array(d)*w[:,None]
g2=lambda x,e:np.exp(-(x/e)**2)
def linha(p,L,larg):  # distância a uma linha quebrada
    d=np.full(len(p),9.)
    for a,b in zip(L[:-1],L[1:]): a,b=np.array(a),np.array(b); t=np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1); d=np.minimum(d,np.linalg.norm(p-a-t[:,None]*(b-a),axis=1))
    return d
OL=np.array([.0318,1.6860,.0772]); C=np.zeros((len(pp),3)); FORCA=np.ones(len(pp)); PELE=np.array([.455,.272,.192])
cab_x=np.array([0,.42,.72,.92,1.08,1.24,1.40,1.56,1.95,2.15,2.45,2.80,3.1416]); cab_y=np.array([1.7590,1.7605,1.7630,1.7530,1.7230,1.6900,1.6700,1.6980,1.6990,1.6660,1.6360,1.6170,1.6130])
def couro(q): a=np.arctan2(np.abs(q[:,0]),q[:,2]+.004); return q[:,1]-np.interp(a,cab_x,cab_y)
def pele(q,n):
    m=fbm(q,38,1); c=PELE*(.86+.28*m)[:,None]; c=mis(c,[.56,.235,.165],.35*liso(.45,.75,fbm(q,17,4))); c*=(.95+.10*ruido(q,900,2))[:,None]; return c
for gi,k in enumerate(ORD):
    s=pg==gi; p,q,n=pp[s],Q[s],Nd[s]; cv=CV[s]; ao=AO[s]; e=q*np.where(q[:,:1]<0,E1,1); x,y,zz=e.T; X=q[:,0]
    if k=='cabeca':
        c=pele(q,n); tr=e
        def mancha(cx,cy,cz,rx,ry,rz): return np.exp(-(((x-cx)/rx)**2+((y-cy)/ry)**2+((zz-cz)/rz)**2))
        c=mis(c,[.56,.215,.155],.42*mancha(.040,1.655,.070,.022,.018,.03)+.50*mancha(0,1.655,.120,.013,.012,.02)+.45*(x>.0735)*liso(1.64,1.65,y)*liso(1.71,1.70,y)+.18*mancha(0,1.59,.09,.02,.012,.03)); c=mis(c,[.36,.17,.135],.55*(g2(np.hypot((x-OL[0]),(y-OL[1]+.0045)*1.35)-.0125,.0055)*(zz>.055)*(y<1.692)))
        # barba feita há um dia
        ba=liso(1.644,1.632,y)*liso(1.545,1.572,y-.10*np.clip(.05-zz,0,.1))*liso(-.004,.020,zz); ba=np.maximum(ba,liso(.052,.060,x)*liso(1.668,1.640,y)*liso(-.006,.006,zz)*liso(.045,.030,zz)*liso(1.56,1.58,y)); ba*=1-g2(np.hypot(x/1.7,(y-1.6185)),.0125)*(zz>.09)*.9; ba*=1-.75*mancha(.046,1.640,.066,.020,.014,.03); po=ruido(q,1150,3)*.6+ruido(q,1900,8)*.4; c=mis(c,[.120,.092,.082],np.clip(ba*(.20+.50*liso(.50,.74,po)),0,1))
        # lábios
        cu=1.6186-.0011*liso(.007,0,x); ci=1.6262-.0020*liso(.0025,0,x)-.0052*np.clip((x-.004)/.0215,0,1)**1.5; ba_=1.6104+.0072*np.clip(x/.0245,0,1)**2.2; lb=liso(-.0005,.0008,ci-y)*liso(-.0008,.0012,y-ba_)*liso(.0262,.0235,x)*(zz>.085); c=mis(c,[.42,.165,.135],lb*.72); c=mis(c,[.13,.045,.040],.80*g2(y-cu,.0009)*liso(.0265,.0225,x)*(zz>.09)); c*=(1-.16*lb*liso(.4,.7,ruido(q*[1,.12,1],900,5)))[:,None]
        # cabelo rapado, sobrancelhas e pestanas
        a_=np.linalg.norm((e-[.0790,1.6745,-.0060])*[1,.85,1],axis=1); h=couro(q)+.0035*(ruido(q,330,6)-.5); w=liso(-.0030,.0045,h)*liso(.023,.030,a_); den=.62+.38*liso(-.002,.020,h); pt_=ruido(q,1250,1)*.55+ruido(q,2100,9)*.45; c=mis(c,[.052,.040,.033],np.clip(w*den*(.66+.34*liso(.35,.66,pt_)),0,1)); 
        t=np.clip((x-.0125)/.0425,0,1.05); sy=1.7000+.0050*np.sin(np.clip(t,0,1)*2.3)-.0036*t**3; sl=.0052*(1-.66*t**1.8); so=liso(1.35,.35,np.abs(y-sy)/sl)*liso(-.02,.06,(x-.0115)/.0425)*liso(1.03,.95,t)*(zz>.045); fio=liso(.20,.80,ruido(np.stack([x*.9-q[:,1]*.55,q[:,1]*.12+x*.10,zz*.1],1),2300,2)); c=mis(c,[.050,.036,.028],np.clip(so*(.62+.38*fio),0,1)*.84)
        ro=np.hypot((x-OL[0])/.0153,(y-OL[1])/.0053); cil=g2(ro-1.05,.17)*(zz>.068)*(np.abs(y-OL[1])<.009); c=mis(c,[.040,.028,.024],cil*np.where(y>OL[1],.85,.34)); FORCA[s]=.85
        c=mis(c,[.045,.022,.018],.8*np.exp(-(((x-.0064)/.0040)**2+((y-1.6438)/.0026)**2))*(zz>.095))
    elif k in('braco','barriga'):
        c=pele(q,n); FORCA[s]=.85
        if k=='braco':
            b=bl(q); m=b-bl(H['LeftHand'][None])[0]; no=np.zeros(len(q))
            for f in('Index','Middle','Ring','Pinky','Thumb'):
                j=[bl(JT[f'Hand{f}{i}'][None])[0] for i in(1,2,3,4)]
                for i in((0,1,2) if f!='Thumb' else(1,2)): no=np.maximum(no,g2(np.linalg.norm(b-j[i]-[0,.006,0],axis=1),.0085)*(.75 if i else 1.))
                # unhas
                ax=j[3]-j[2]; ax/=np.linalg.norm(ax); up=np.array([0,1.,0]) if f!='Thumb' else norm(np.array([-.18,.62,.76])); up=norm(up-ax*(up@ax)); la=np.cross(ax,up); r_=dict(Index=.0078,Middle=.0079,Ring=.0075,Pinky=.0068,Thumb=.0090)[f]; v=b-j[3]; u1,u2,u3=v@ax,v@la,v@up; L=r_*1.45; un=liso(1.10,.94,np.maximum(np.abs(u2)/(r_*.80),np.abs(u1-r_*.62+L*.5)/(L*.5)))*(u3>r_*.15); bo=liso(.70,.92,np.maximum(np.abs(u2)/(r_*.80),np.abs(u1-r_*.62+L*.5)/(L*.5)))*un
                c=mis(c,[.60,.36,.28],un*.75); c=mis(c,[.24,.12,.09],bo*.55); c=mis(c,[.66,.56,.48],un*liso(.76,.86,(u1-r_*.62+L)/L)*.6)
            c=mis(c,[.52,.200,.140],no*.45); pa=liso(.2,-.5,(n@UBr))*(b[:,0]>.545); c=mis(c,[.60,.345,.255],pa*.45)
            for f,(xx,ang_) in dict(a=(.0205,.5),b=(.052,-.12)).items(): c*=(1-.20*g2(m[:,2]-(xx-.030)-(m[:,0]-.05)*ang_,.0011)*pa*(m[:,0]>.01)*(m[:,0]<.088))[:,None] # linhas da palma
            pel=liso(.60,.80,ruido(b*[60,1,1]*[.02,1,1.3],1300,4))*liso(.25,.34,b[:,0])*liso(.60,.53,b[:,0])*liso(-.3,.4,n@UBr); c=mis(c,[.16,.095,.070],pel*.24)
        else: c*=(1-.35*g2(np.hypot(X,y-1.085),.006)*(zz>0))[:,None]
    elif k=='camisola':
        tec=ruido(q,1500,1)*.5+ruido(q*[1,.25,1],900,2)*.5; c=np.array([.525,.500,.440])*(.84+.16*tec+.14*(fbm(q,20,3)-.5)*2*.5)[:,None]; 
        b=bl(e); mg=(np.hypot(b[:,1],b[:,2])<.10)&(b[:,0]>.10); u=np.where(mg,.182-b[:,0],np.where(y<1.0,y-.905,9.)); z_=(e[:,2]+.012)/np.where(e[:,2]>-.012,.080,.076); go=((np.abs(x)/.083)**2.5+np.abs(z_)**2.5)**.4; go=(go-1-.42*liso(1.485,1.560,y))*.080; go=np.where(y>1.42,go,9.); alongo=np.where(mg,np.arctan2(b[:,1],b[:,2])*.066,np.arctan2(X,zz)*.16)
        for d0 in(.0165,.0195): c*=(1-.30*g2(u-d0,.0009)*(np.sin(alongo*1500)>-.45))[:,None]
        c*=(1-.38*g2(go-.0200,.0012)-.16*g2(u-.0222,.0016))[:,None]; can=(go>0)&(go<.0195); c*=np.where(can,.93+.10*(np.sin(np.arctan2(X,zz)*175)>0),1)[:,None]
        # costura do ombro e da cava, gola e bainha gastas, manchas e vincos sujos
        cava=np.abs(np.where(y>1.318,x-(.193+(np.minimum(y,1.52)-1.318)*(.160-.193)/.20),9)); c*=(1-.24*g2(cava-.006,.0013))[:,None]; c*=(1-.18*g2(zz+.012-.1*(x-.1),.0012)*(y>1.47)*(x>.085)*(x<.17))[:,None]
        c*=(1-.24*liso(.10,-.35,cv*1e3)*1.0)[:,None]; su=liso(.55,.80,fbm(q,13,6)); c=mis(c,[.33,.285,.215],su*.36+.30*liso(.022,.0,np.minimum(u,go))*liso(.35,.65,fbm(q,55,7))); c=mis(c,[.25,.21,.155],.30*liso(.64,.80,fbm(q,30,11))*liso(1.22,1.0,y))
        c=mis(c,[.30,.27,.23],.45*liso(.0022,.0,np.minimum(u,np.abs(go)))); FORCA[s]=.70; ao=.35+.65*ao
    elif k=='calcas':
        sar=np.sin((q[:,1]*1.0+np.arctan2(x-.125,zz)*.085)*2600)*.5+.5; fi=ruido(q*[1,.14,1],1100,2); an=np.where(y<.84,x-.125,x-.09); frente=liso(-.02,.05,zz)
        des=.55*np.exp(-(((y-.70)/.13)**2+((x-.118)/.055)**2))*frente+.55*np.exp(-(((y-.505)/.055)**2+((x-.128)/.05)**2))*frente+.38*np.exp(-(((y-.86)/.06)**2+((x-.085)/.06)**2))*liso(-.02,-.07,zz)+.20*np.exp(-(((y-.45)/.10)**2+((x-.125)/.05)**2))*liso(0,-.05,zz)
        big=0
        for i,(y0,inc) in enumerate(((.905,.30),(.882,.42),(.856,.55),(.828,.66))): big=big+g2(y-y0-(x-.02)*inc-.006*(ruido(q,60,20+i)-.5),.0042)*liso(.015,.045,x)*liso(.145,.11,x)*frente
        for i,(y0,inc) in enumerate(((.535,.10),(.512,-.12),(.488,.12),(.463,-.05))): big=big+.6*g2(y-y0-(x-.125)*inc-.008*(ruido(q,70,30+i)-.5),.0042)*liso(.02,-.03,zz)
        des=np.clip(des*(.65+.7*fbm(q,24,5))+.24*big+.30*liso(.12,.55,cv*1e3)*liso(.35,.65,ruido(q,300,3)),0,1); c=np.array([.050,.088,.165])*(.74+.24*sar*.6+.42*fi)[:,None]; c=mis(c,[.235,.310,.410],des*.80); c*=(.86+.28*fbm(q,15,9))[:,None]; c*=(1-.36*liso(.05,-.45,cv*1e3))[:,None]
        lin=np.zeros(len(q)); pte=lambda s_,f=900:(np.sin(s_*f)>-.35)*1.
        ys=y-.010*liso(0,-.12,zz); 
        for d0 in(.0835,.0865): lin=np.maximum(lin,g2(ys-.900-d0+.0035,.0008)*pte(np.arctan2(X,zz)*.16))
        lin=np.maximum(lin,g2(ys-1.0155,.0008)*pte(np.arctan2(X,zz)*.16)); lin=np.maximum(lin,g2(y-.0600,.0009)*pte(np.arctan2(x-.15,zz+.01)*.066)); cz=np.where(y<.84,zz-.006,9.); 
        for d0 in(.0045,): lin=np.maximum(lin,g2(np.abs(cz)-d0,.0008)*(x<.125)*pte(y)*.9)
        bo=np.sqrt(((x-.158)*.95)**2+((y-.985)*.80)**2)-.062; fr=(zz>0)&(y>.86)&(y<.979); lin=np.maximum(lin,np.maximum(g2(bo-.0022,.0008),g2(bo-.0085,.0008))*fr*pte(np.arctan2(x-.158,y-.985)*.07)*(x<.215)); lin=np.maximum(lin,np.maximum(g2(X-.0225,.0009),g2(X-.0195,.0009))*fr*(y>.900)*pte(y)*(zz>.05))
        xb=(x-.080)*(1+.10*(y-.88)/.07); yb=y-.885; be=np.maximum(np.abs(xb)-.060,np.maximum(yb-.062,-yb-.066+.020*np.abs(xb)/.060)); at_=(zz<0)&(y>.79)&(y<.97); lin=np.maximum(lin,np.maximum(g2(be+.0035,.0008),g2(be+.0085,.0008))*at_*pte(x+y)); c*=(1-.35*g2(be-.0008,.0012)*at_)[:,None]; jg=y-(.968-.018*np.clip(1-x/.12,0,1)); lin=np.maximum(lin,np.maximum(g2(jg-.003,.0008),g2(jg-.0065,.0008))*(zz<0)*pte(x)); lin=np.maximum(lin,np.maximum(g2(X-.004,.0008),g2(X+.004,.0008))*(zz<0)*(y>.86)*(y<.98)*pte(y))
        c=mis(c,[.42,.225,.080],np.clip(lin,0,1)*.80); c*=(1-.30*g2(bo-.0002,.0012)*fr)[:,None]
        c=mis(c,[.32,.36,.41],.60*liso(.0045,.0,y-.032)*liso(.3,.6,ruido(q,400,5))+.30*liso(.0025,.0,np.abs(ys-1.020))); po_=liso(.24,.02,y)*(.25+.75*fbm(q,30,8)); c=mis(c,[.175,.150,.120],po_*.52); c=mis(c,[.075,.065,.055],.40*liso(.66,.82,fbm(q,22,12)))
        rb=np.hypot(X-.0145,y-1.000); bt=(zz>.05)&(rb<.0088); c[bt]=(np.array([.36,.30,.22])*(1.1-.7*liso(.0060,.0085,rb[bt])-.35*g2(rb[bt]-.0045,.0009))[:,None]); FORCA[s]=1.
    elif k=='tenis':
        a_=.10; qx=x-.150; qz=zz+.020; lx=qx*np.cos(a_)-qz*np.sin(a_); lz=qx*np.sin(a_)+qz*np.cos(a_); el=.011*liso(.12,.205,lz)**2; so=y<.0300+el*.5+.005*liso(-.02,-.08,lz); c=np.array([.500,.480,.430])*(.84+.32*fbm(q,40,1))[:,None]; c=np.where(((np.abs(lx)<.013)&(lz<-.080)&(y<.088)&(y>.034)&~so)[:,None],np.array([.085,.135,.20])*(.8+.4*fbm(q,60,2))[:,None],c)
        c=np.where(so[:,None],np.array([.56,.53,.46])*(.80+.36*fbm(q,34,3))[:,None],c); ris=so&(np.abs(y-.0150-el*.6)<.0016)&(n[:,1]>-.6); c[ris]=np.array([.085,.135,.20])*.9; bx=n[:,1]<-.8; c[bx&(y<.03)]=np.array([.20,.165,.125])*(.7+.3*(np.sin(lz[bx&(y<.03)]*520)>0))[:,None]
        ata=np.zeros(len(q)); 
        c*=(1-.45*liso(.05,-.6,cv*1e3))[:,None]; cano=(y>.080)&(n[:,1]>.35)&(lz<.030)&(lz>-.075); c=mis(c,[.13,.125,.120],cano*.75); su=liso(.095,.012,y)*(.20+.80*fbm(q,42,8)); c=mis(c,[.165,.135,.100],np.clip(su*.60+.30*liso(.62,.78,fbm(q,28,4)),0,1)); FORCA[s]=1.
    elif k=='relogio':
        b=bl(q)-bl(H['LeftHand'][None])[0]+[.030,0,0]; r_=np.hypot(b[:,0],b[:,2]); cx=(b[:,1]>.0200)&(r_<.0232); c=np.array([.030,.024,.020])*(.8+.5*fbm(q,90,1))[:,None]; c[cx]=np.array([.34,.335,.33]); mo=cx&(r_<.0163)&(n@UBr>.5); a_=np.arctan2(b[:,2],b[:,0]); c[mo]=[.012,.014,.020]; tk=mo&(r_>.0125)&(r_<.0150)&(np.abs(np.sin(a_*6))<.16); c[tk]=[.62,.60,.54]
        for g_,l,w_ in((.9,.0078,.0011),(2.55,.0118,.0008)): u=b[:,0]*np.cos(g_)+b[:,2]*np.sin(g_); v=-b[:,0]*np.sin(g_)+b[:,2]*np.cos(g_); c[mo&(np.abs(v)<w_)&(u>-.002)&(u<l)]=[.62,.60,.54]
        FORCA[s]=.6
    elif k=='olho':
        r_=np.hypot(x-OL[0],y-OL[1]); a_=np.arctan2(y-OL[1],x-OL[0]); c=np.array([.52,.475,.44])*np.ones((len(q),1)); c=mis(c,[.44,.20,.165],.55*liso(.006,.0125,np.abs(x-OL[0]))+.10*ruido(q,800,1)); fr=zz>OL[2]; ir=fr&(r_<.0060); est=.6+.8*ruido(np.stack([np.cos(a_)*.02,np.sin(a_)*.02,r_*.25],1),900,3); c[ir]=(np.array([.150,.078,.036])*est[:,None]*(.55+.75*liso(.0056,.0030,r_))[:,None])[ir]; c=mis(c,[.020,.012,.010],fr*g2(r_-.0060,.00065)*.85); c=np.where((fr&(r_<.0025))[:,None],[.004,.004,.004],c); c*=(1-.45*liso(.0010,.0055,y-OL[1]))[:,None]; FORCA[s]=.25
    # luz pintada: de cima, com as covas marcadas
    alto=.5+.5*n[:,1]; do=np.clip((n*pn[s]).sum(1),0,1); L=1+((.72+.36*alto+.06*n[:,2])*np.clip(1-(1-do)*1.4,.5,1)*(.52+.52*ao)-1)*FORCA[s]*.85; C[s]=np.clip(c,0,1)*L[:,None]
# ---------------------------------------------------------------- relevo: a normal exata no referencial da textura
gu=pt-pn*(pt*pn).sum(1,keepdims=True); gv=pb-pn*(pb*pn).sum(1,keepdims=True); i_=1/np.maximum(np.maximum(np.linalg.norm(gu,axis=1),np.linalg.norm(gv,axis=1)),1e-9); T,B=gu*i_[:,None],gv*i_[:,None]
aa,bb,ab=(T*T).sum(1),(B*B).sum(1),(T*B).sum(1); u,v=(Nd*T).sum(1),(Nd*B).sum(1); dt=np.maximum(aa*bb-ab*ab,1e-4); tx=(u*bb-v*ab)/dt; ty=(v*aa-u*ab)/dt; tz=np.maximum((Nd*pn).sum(1),.2); l=1/np.sqrt(tx*tx+ty*ty+tz*tz); NM=np.stack([tx*l,ty*l],1); m=np.linalg.norm(NM,axis=1); NM*=np.minimum(1,.93/np.maximum(m,1e-6))[:,None]
def cheia(a,fundo):
    im=np.zeros((TX,TX,a.shape[1]),np.float32)+fundo; cob=np.zeros((TX,TX),bool); im[px[:,1],px[:,0]]=a; cob[px[:,1],px[:,0]]=True
    for i in range(14):
        for dx,dy in((1,0),(-1,0),(0,1),(0,-1)): r=np.roll(np.roll(im,dx,1),dy,0); rc=np.roll(np.roll(cob,dx,1),dy,0); z=rc&~cob; im[z]=r[z]; cob|=z
    return im,cob
im,cob=cheia(C,0.); 
srgb=np.clip(im,0,1)**(1/2.2); srgb[~cob]=srgb[cob].mean(0); srgb=(srgb*255+.5).astype('u1'); Image.fromarray(srgb).save(OUT+'/pessoa.webp',quality=88,method=6); Image.fromarray(srgb).save(M+'/cor.png')
r,_=cheia(np.c_[NM*.5+.5,AO],np.array([.5,.5,1.])); r=r.reshape(TX//2,2,TX//2,2,3).mean((1,3)); g=np.concatenate([r[:,:,0],r[:,:,1],r[:,:,2]],0); Image.fromarray((np.clip(g,0,1)*255+.5).astype('u1'),'L').save(OUT+'/pessoa_r.webp',quality=90,method=6); Image.fromarray((np.clip(r,0,1)*255+.5).astype('u1')).save(M+'/relevo.png')
# ---------------------------------------------------------------- ficheiro
velho=OUT+('/pessoa.bin' if os.path.exists(OUT+'/pessoa.bin') else '/jogador.bin'); b=open(velho,'rb').read(); n0=struct.unpack('<I',b[:4])[0]; J=json.loads(b[4:4+n0]); get=lambda d:np.frombuffer(b,d[2],d[1],4+n0+d[0]).copy(); assert [q['n'] for q in J['bones']]==OSS,'os ossos têm de manter a ordem'
CL={k:dict(c,q=get(c['q']),hip=get(c['hip'])) for k,c in J['clips'].items()}
buf=[];off=0
def put(a):
    global off; d=a.tobytes(); d+=b'\0'*(-len(d)%4); e=[off,int(a.size),a.dtype.str]; buf.append(d); off+=len(d); return e
# lado direito dos braços, ténis e olhos: espelho do esquerdo, com a mesma pintura
TR=np.array([BI[n.replace('Left','§').replace('Right','Left').replace('§','Right')] for n in OSS]); P_=[];N_=[];U_=[];W_=[];G_=[];S_=[]; I_=[];o=0;nc=0
def solto(P,g):
    k=ORD[g]; e=P*np.where(P[:,:1]<0,E1,1)
    if k=='camisola': b=bl(e); mg=np.hypot(b[:,1],b[:,2])<.11; return np.where(mg,.95*liso(.06,.17,b[:,0]),0)+np.where(~mg,.40*liso(1.45,1.30,P[:,1]),0)*(1-.95*liso(.06,.17,b[:,0])*mg)
    if k=='calcas': return .16+.62*liso(.55,.06,P[:,1])*(P[:,1]>.04)*1.-.16*liso(.93,.97,P[:,1])
    if k=='cabeca': # pálpebra de cima: quanto desce ao piscar
        d=e-OL; r=np.linalg.norm(d,axis=1); h=d[:,1]; return np.where((d[:,2]>.0)&(np.abs(d[:,0])<.0175),liso(.0205,.0155,r)*liso(-.0012,.0012,h)*liso(.0150,.0075,h),0)
    return np.zeros(len(P))
for g,k in enumerate(ORD):
    t=FI[ga[FI[:,0]]==g]; u,i=np.unique(t,return_inverse=True); i=i.reshape(-1,3); 
    for lado in range(2 if k in('braco','tenis','olho') else 1):
        P_.append(Va[u]*(E1 if lado else 1)); N_.append(Na[u]*(E1 if lado else 1)); U_.append(uv[u]); W_.append(Wt[u][:,TR] if lado else Wt[u]); G_.append(np.full(len(u),MAT[k])); S_.append(solto(Va[u],g)); I_.append((i[:,[0,2,1]] if lado else i)+o); o+=len(u)
        if g<=NCORPO-1: nc+=len(i)*3
P_,N_,U_,W_,G_,S_,I_=map(np.concatenate,(P_,N_,U_,W_,G_,S_,I_))
def quatro(W): si=np.argsort(-W,1)[:,:4]; sw=np.take_along_axis(W,si,1); sw=sw/sw.sum(1,keepdims=True); si[sw<.004]=0; q=np.round(sw*255).astype(int); q[:,0]+=255-q.sum(1); return si.astype('u1'),q.astype('u1')
si,sw=quatro(W_); rsi,rsw=quatro(WG); filho={'Hips':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head'}
def cauda(n):
    h=H[n]; s=n[:5] if n[:5] in('Right',) else n[:4]; b=n[len(s):] if s in('Left','Right') else n
    if n in filho: return H[filho[n]]
    if n=='Head': return h+[0,.19,0]
    if b=='ToeBase': return h+[.008*np.sign(h[0]),-.01,.08]
    if b=='Hand': return H[s+'HandMiddle1']
    if b.startswith('Hand'): v=JT[b[:-1]+str(int(b[-1])+1)]; return v*(E1 if s=='Right' else 1)
    return H[s+{'Shoulder':'Arm','Arm':'ForeArm','ForeArm':'Hand','UpLeg':'Leg','Leg':'Foot','Foot':'ToeBase'}[b]]
ar=lambda v:[round(float(a),5) for a in v]
meta=dict(bones=[dict(n=n,p=J['bones'][i]['p'],h=ar(H[n]),t=ar(cauda(n))) for i,n in enumerate(OSS)],corpo=dict(pos=put(np.round(np.c_[P_-[0,.9,0],np.zeros(len(P_))]*32767).astype('<i2')),nrm=put(np.round(np.c_[N_,S_]*127).astype('i1')),uv=put(np.round(U_/TX*65535).clip(0,65535).astype('<u2')),si=put(si),sw=put(sw),mat=put(G_.astype('u1')),idx=put(I_.astype('<u2').ravel()),nc=int(nc)),
  bainha=dict(nc=NC,nr=NR,pos=put(G.astype('<f4').ravel()),nrm=put(np.round(GN[:,:NC]*127).astype('i1').ravel()),si=put(rsi.ravel()),sw=put(rsw.ravel()),uv=[round(float(a),5) for a in(gU[0]/TX,gU[-1]/TX)],v=ar(gV/TX)),olhos=ar(OL),clips={k:dict(c,q=put(c['q']),hip=put(c['hip'])) for k,c in CL.items()})
j=json.dumps(meta,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open(OUT+'/pessoa.bin','wb').write(struct.pack('<I',len(j))+j+b''.join(buf)); print(len(P_),'pontos',len(I_),'triângulos; bin',os.path.getsize(OUT+'/pessoa.bin'),'cor',os.path.getsize(OUT+'/pessoa.webp'),'relevo',os.path.getsize(OUT+'/pessoa_r.webp'))
