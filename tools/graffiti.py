# Graffitis, cartazes e autocolantes originais, num só atlas: python3 -I tools/graffiti.py <pasta com fontes> <saída.webp>
# Fontes livres (OFL / Apache): Rubik Bubbles, Rubik Wet Paint, Rubik Spray Paint, Rubik Marker Hatch, Sedgwick Ave Display, Permanent Marker, Anton, Bebas Neue, Londrina Shadow
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
from scipy import ndimage as nd
D,OUT=sys.argv[1:3]; R=np.random.default_rng(77); F=lambda n,s: ImageFont.truetype(f'{D}/{n}.ttf',int(s))
BU,WE,SP,HA,SE,PM,AN,BE,LO='RubikBubbles-Regular','RubikWetPaint-Regular','RubikSprayPaint-Regular','RubikMarkerHatch-Regular','SedgwickAveDisplay-Regular','PermanentMarker-Regular','Anton-Regular','BebasNeue-Regular','LondrinaShadow-Regular'
def ruido(w,h,f,s): r=np.random.default_rng(s).random((max(2,h//f+2),max(2,w//f+2))); return np.asarray(Image.fromarray((r*255).astype('u1')).resize((w,h),Image.BICUBIC),np.float32)/255
W,H=512,256; K=2 # desenha ao dobro
def letras(t,fonte,tam,rot=9,aperto=.80,sobe=10):
    M=Image.new('L',(W*K,H*K)); P=[]; x=0
    for c in t:
        f=F(fonte,tam*K*R.uniform(.92,1.10)); b=f.getbbox(c); w,h=b[2]-b[0],b[3]-b[1]; g=Image.new('L',(w+80,h+80)); ImageDraw.Draw(g).text((40-b[0],40-b[1]),c,font=f,fill=255); g=g.rotate(R.uniform(-rot,rot),resample=Image.BICUBIC,expand=True); P.append((g,x,R.uniform(-sobe,sobe)*K,h)); x+=(w if c!=' ' else tam*K*.3)*aperto
    tot=x/aperto*aperto; e=min(1,(W*K*.90)/(tot+60)); L=[]
    for g,x0,dy,h in P: g=g.resize((max(1,int(g.width*e)),max(1,int(g.height*e))),Image.LANCZOS); a=Image.new('L',(W*K,H*K)); a.paste(g,(int(W*K/2-(tot*e)/2+x0*e-40*e),int(H*K/2-g.height/2+dy*e)),g); L.append(np.asarray(a,np.float32)/255)
    return L
dil=lambda a,r: np.clip(1.5-nd.distance_transform_edt(a<.5)/1.0+r,0,1) if r>0 else a
def sobre(img,c,a): a=a[:,:,None]; ao=img[:,:,3:]; n=a+ao*(1-a); img[:,:,:3]=np.where(n>1e-4,(np.array(c)*a+img[:,:,:3]*ao*(1-a))/np.maximum(n,1e-4),0); img[:,:,3:]=n
def pinga(a,n,s): # tinta a escorrer
    o=a.copy(); q=np.random.default_rng(s); ys,xs=np.where(a>.6)
    for _ in range(n): i=q.integers(len(ys)); x=xs[i]; y=ys[xs==x].max(); L=int(q.uniform(20,110)); w=q.integers(2,5); o[y:y+L,x-w//2:x+w//2+1]=np.maximum(o[y:y+L,x-w//2:x+w//2+1],1); 
    return o
def gasto(img,s,k=.55): h,w=img.shape[:2]; n=.5*ruido(w,h,70,s)+.3*ruido(w,h,18,s+1)+.2*ruido(w,h,4,s+2); img[:,:,3]*=np.clip((n-.30*k)*9,.0,1)*(.86+.14*ruido(w,h,3,s+5)); img[:,:,:3]*=(.80+.34*ruido(w,h,40,s+3))[:,:,None]; return img
def peca(t,c1,c2,borda,som,s,fonte=BU,tam=150,brilho=True):
    L=letras(t,fonte,tam); img=np.zeros((H*K,W*K,4),np.float32); tudo=np.max(L,0); yy=np.mgrid[0:H*K,0:W*K][0]/(H*K)
    halo=nd.gaussian_filter(dil(tudo,26),5); sobre(img,som,np.clip(halo*1.1,0,1)*.92); ext=np.zeros_like(tudo)
    for i in range(0,20,2): ext=np.maximum(ext,nd.shift(dil(tudo,9),(i,-i*.8),order=0))
    sobre(img,np.array(som)*.35,ext)
    for a in L:
        sobre(img,borda,dil(a,8)); g=np.clip((yy-.25)/.5,0,1)[:,:,None]; cor=np.array(c1)*(1-g)+np.array(c2)*g; pont=nd.gaussian_filter((np.random.default_rng(s).random(a.shape)>.985).astype(np.float32),1.6)*4; cor=np.clip(cor+pont[:,:,None]*.35*(g>.4),0,1); A=(a>.5)*1.; n=A[:,:,None]; img[:,:,:3]=img[:,:,:3]*(1-n)+cor*n; img[:,:,3]=np.maximum(img[:,:,3],A)
        if brilho: d=nd.distance_transform_edt(a>.5); u=np.clip(nd.shift(d,(7,7),order=1)-d,0,8)/8; hi=(d>5)&(d<11)&(nd.sobel(nd.gaussian_filter(a,6),0)>.02)&(nd.sobel(nd.gaussian_filter(a,6),1)>-.01); sobre(img,(1,1,.96),nd.gaussian_filter(hi*1.,1)*.85)
    e=pinga((tudo>.5)*1.,7,s)-(tudo>.5); sobre(img,np.array(c2)*.85,np.clip(e,0,1)); return gasto(img,s)
def tag(t,c,s,fonte=SE,tam=170,ping=6,linha=True):
    L=letras(t,fonte,tam,5,.92,6); a=np.max(L,0); a=nd.gaussian_filter(a,1.4); img=np.zeros((H*K,W*K,4),np.float32); neb=nd.gaussian_filter(a,11)*(np.random.default_rng(s).random(a.shape)>.55); m=pinga(np.clip(a*1.3,0,1),ping,s)
    if linha: im=Image.new('L',(W*K,H*K)); q=ImageDraw.Draw(im); y=H*K*.84; q.line([(W*K*(.14+.72*i/30),y+16*np.sin(i*.35+s)-i*1.4) for i in range(31)],fill=255,width=11); m=np.maximum(m,np.asarray(im,np.float32)/255)
    sobre(img,c,np.clip(np.maximum(m,neb*.55),0,1)); return gasto(img,s,.4)
def stencil(faz,c,s):
    im=Image.new('L',(W*K,H*K)); faz(ImageDraw.Draw(im)); a=nd.gaussian_filter(np.asarray(im,np.float32)/255,1.5); img=np.zeros((H*K,W*K,4),np.float32); neb=np.clip(nd.gaussian_filter(dil(a,16),16)*.5,0,1)*(np.random.default_rng(s).random(a.shape)>.4); sobre(img,c,np.clip(np.maximum(a,neb),0,1)); return gasto(img,s,.45)
def voa(q): # pessoa a voar e pássaros
    q.line([(300,300),(520,240)],fill=255,width=46); q.line([(505,245),(700,120)],fill=255,width=24); q.line([(490,262),(600,330)],fill=255,width=22); q.ellipse((520,180,590,250),fill=255); q.line([(310,295),(130,330)],fill=255,width=28); q.line([(310,305),(150,380)],fill=255,width=26); q.polygon([(470,205),(330,215),(230,170),(290,300)],fill=255)
    for x,y in ((760,300),(840,230),(820,380)): q.line([(x-40,y-20),(x,y+8),(x+40,y-24)],fill=255,width=11)
def gato(q):
    q.ellipse((400,170,620,360),fill=255); q.polygon([(415,215),(430,90),(510,175)],fill=255); q.polygon([(605,215),(590,90),(515,175)],fill=255); q.ellipse((448,225,492,275),fill=0); q.ellipse((528,225,572,275),fill=0); q.polygon([(500,300),(522,300),(511,316)],fill=0); [q.line([(511+d*30,310),(511+d*170,290+e*30)],fill=255,width=6) for d in (-1,1) for e in (0,1)]; f=F(BE,96); q.text((300,390),'NÃO SOU TEU',font=f,fill=255)
G=[peca('VOAR',(.98,.78,.12),(.92,.22,.10),(.03,.03,.05),(.90,.92,.94),1),peca('SONO',(.30,.80,.86),(.10,.20,.62),(.02,.02,.06),(.95,.90,.80),2),peca('ECOZ',(.96,.45,.70),(.45,.12,.55),(.04,.01,.06),(.30,.90,.75),3),peca('NUVEM',(.93,.95,.97),(.48,.66,.80),(.05,.06,.10),(.95,.35,.20),4,tam=130),
 peca('KREO',(.55,.88,.25),(.05,.42,.32),(.02,.04,.03),(.95,.88,.25),5),peca('LUA8',(.88,.88,.90),(.55,.56,.60),(.02,.02,.02),(.12,.12,.14),6),peca('RATO',(.95,.95,.92),(.92,.92,.88),(.04,.04,.04),(.55,.08,.08),7,brilho=False),peca('ALTO',(.98,.55,.12),(.80,.10,.30),(.05,.02,.08),(.20,.70,.90),8),
 tag('Vesgo',(.05,.05,.06),11),tag('não olhes p/ baixo',(.75,.08,.06),12,PM,96,9,False),tag('Zimbro',(.12,.22,.62),13),tag('NINGUÉM DORME',(.92,.92,.90),14,WE,96,5,False),
 tag('milu+',(.85,.20,.50),15),tag('Falco 7',(.08,.42,.22),16),stencil(voa,(.05,.05,.06),17),stencil(gato,(.78,.10,.08),18)]
assert len(G)==16
A=np.zeros((1536,2048,4),np.float32); red=lambda g,w,h: np.asarray(Image.fromarray((np.clip(g,0,1)*255).astype('u1'),'RGBA').resize((w,h),Image.LANCZOS),np.float32)/255
for i,g in enumerate(G): A[i//4*256:i//4*256+256,i%4*512:i%4*512+512]=red(g,W,H)
# ---- cartazes 256 x 384, colados e rasgados
def cartaz(i,fundo,faz,rasga):
    w,h=512,768; im=Image.new('RGB',(w,h),tuple(int(c*255) for c in fundo)); q=ImageDraw.Draw(im); faz(q,im); a=np.asarray(im,np.float32)/255; s=100+i; a*=(.74+.34*ruido(w,h,60,s)+.12*(ruido(w,h,5,s+1)-.5))[:,:,None]; dob=np.ones((h,w)); 
    for x in (w//2,): dob[:,x-2:x+2]*=.80; dob[:,x+2:x+5]*=1.12
    for y in (h//4,h//2,3*h//4): dob[y-2:y+2]*=.82; dob[y+2:y+5]*=1.1
    a*=dob[:,:,None]; rg=ruido(w,h,30,s+2)*.6+ruido(w,h,8,s+3)*.4; yy,xx=np.mgrid[0:h,0:w]; m=np.ones((h,w),np.float32); marg=6+14*rg; m*=(xx>marg)&(xx<w-marg)&(yy>marg)&(yy<h-marg)
    for cx,cy,r in rasga: d=np.hypot((xx/w-cx),(yy/h-cy)*1.5)+(rg-.5)*.22; pel=(d<r+.03)&(d>=r); a[pel]=(.80,.78,.72); m*=(d>=r)
    esc=ruido(w,h,20,s+4); a=a*(1-.25*np.clip(yy/h-.6,0,1)[:,:,None])*np.where(esc>.86,.8,1)[:,:,None]; return np.concatenate([np.clip(a,0,1),m[:,:,None]],2)
def tx(q,t,f,tam,y,c,x=256,larg=460):
    s=tam; 
    while F(f,s).getlength(t)>larg: s-=2
    q.text((x,y),t,font=F(f,s),fill=c,anchor='mm')
def c0(q,i): q.ellipse((86,120,426,460),fill=(240,214,150)); [q.rectangle((0,y,512,y+9),fill=(28,36,66)) for y in range(300,470,26)]; tx(q,'NOITE AZUL',AN,120,580,(240,214,150)); tx(q,'AO VIVO · CAVE 12',BE,56,672,(210,90,60))
def c1(q,i): tx(q,'GATO PERDIDO',AN,96,80,(20,20,20)); q.rectangle((96,150,416,500),fill=(150,146,136)); q.ellipse((186,250,326,390),fill=(36,34,32)); q.polygon([(196,290),(200,190),(256,256)],fill=(36,34,32)); q.polygon([(316,290),(312,190),(256,256)],fill=(36,34,32)); q.ellipse((214,298,240,324),fill=(210,190,90)); q.ellipse((272,298,298,324),fill=(210,190,90)); tx(q,'dá pelo nome de Trovão',PM,40,560,(20,20,20)); tx(q,'não tem medo de alturas',PM,40,620,(20,20,20)); [q.line([(20+i*59,690),(20+i*59,760)],fill=(60,60,60),width=2) for i in range(9)]
def c2(q,i): [q.polygon([(256,330),(256+700*np.cos(a),330+700*np.sin(a)),(256+700*np.cos(a+.13),330+700*np.sin(a+.13))],fill=(214,64,40)) for a in np.arange(0,6.28,.2618)]; q.ellipse((136,210,376,450),fill=(244,226,180)); tx(q,'CIRCO',AN,150,300,(30,24,40)); tx(q,'DO VENTO',BE,70,392,(30,24,40)); q.rectangle((0,600,512,768),fill=(30,24,40)); tx(q,'ENTRADA PELO TELHADO',BE,58,684,(244,226,180))
def c3(q,i): tx(q,'ALUGA-SE',AN,150,170,(180,20,20)); tx(q,'11.º ANDAR',BE,90,330,(20,20,20)); tx(q,'SEM ESCADAS',BE,90,430,(20,20,20)); tx(q,'vista para tudo',PM,58,560,(30,40,120)); q.rectangle((60,630,452,720),outline=(20,20,20),width=6); tx(q,'BATER À JANELA',BE,60,676,(20,20,20))
def c4(q,i): [q.ellipse((256-r,300-r,256+r,300+r),outline=(235,120,150),width=16) for r in range(30,330,42)]; tx(q,'BAILE',AN,190,560,(250,240,225)); tx(q,'ATÉ O SOL NASCER',BE,64,690,(235,120,150))
def c5(q,i): q.rectangle((40,40,472,520),fill=(20,46,48)); q.ellipse((250,90,420,260),fill=(232,226,200)); [q.rectangle((60+i*52,520-h,104+i*52,520),fill=(8,18,20)) for i,h in enumerate((180,260,140,320,210,280,160,240))]; tx(q,'CINEMA LUA',AN,100,600,(20,30,30)); tx(q,'A CIDADE QUE NÃO ACABA',BE,48,694,(150,40,30))
def c6(q,i): tx(q,'PROCURA-SE',AN,130,110,(24,22,20)); q.rectangle((116,200,396,520),fill=(206,190,150)); q.ellipse((206,250,306,360),fill=(60,52,44)); q.polygon([(160,520),(190,400),(322,400),(352,520)],fill=(60,52,44)); tx(q,'QUEM SAIBA VOAR',BE,74,590,(24,22,20)); tx(q,'trazer casaco',PM,52,680,(140,30,20))
def c7(q,i): [q.rectangle((0,y,512,y+48),fill=(236,190,40) if (y//48)%2 else (24,24,26)) for y in range(0,768,48)]; q.rectangle((40,220,472,560),fill=(236,232,220)); tx(q,'OBRAS',AN,170,320,(24,24,26)); tx(q,'PARA SEMPRE',BE,90,470,(180,40,30))
C=[((.10,.14,.28),c0,[(.95,.05,.16)]),((.90,.88,.82),c1,[(.0,.98,.12)]),((.92,.62,.24),c2,[(1.,.52,.20),(.0,.1,.08)]),((.93,.91,.84),c3,[(.1,1.,.10)]),((.22,.08,.26),c4,[(.0,.0,.20)]),((.86,.82,.70),c5,[(.98,.96,.18)]),((.84,.76,.58),c6,[(.5,1.02,.14)]),((.9,.9,.9),c7,[(1.,.0,.22),(.0,.7,.12)])]
for i,(f,z,r) in enumerate(C): A[1024:1408,i*256:i*256+256]=red(cartaz(i,f,z,r),256,384)
# ---- autocolantes 128 x 128
def selo(i):
    im=Image.new('RGBA',(256,256)); q=ImageDraw.Draw(im); cs=[(220,60,40),(240,200,60),(40,120,130),(235,235,225),(30,30,34),(230,120,160),(70,150,80),(60,80,170)]; a,b=cs[i%8],cs[(i*3+4)%8]; 
    if i%4==0: q.ellipse((14,14,242,242),fill=a+(255,)); q.ellipse((32,32,224,224),outline=b+(255,),width=8); q.text((128,128),['8','L','ECO','?'][i//4],font=F(AN,96 if i//4==2 else 140),fill=b+(255,),anchor='mm')
    elif i%4==1: q.rounded_rectangle((8,70,248,190),18,fill=a+(255,)); q.text((128,130),['OLÁ','SONO','NÃO','VOA'][i//4],font=F(BE,104),fill=b+(255,),anchor='mm')
    elif i%4==2: q.polygon([(128,10),(246,226),(10,226)],fill=a+(255,)); q.text((128,160),['!','↑','×','7'][i//4],font=F(AN,120),fill=b+(255,),anchor='mm')
    else: q.rectangle((40,14,216,242),fill=a+(255,)); [q.line([(60,60+j*34),(196,60+j*34-(20 if j%2 else 0))],fill=b+(255,),width=12) for j in range(5)]
    g=np.asarray(im.rotate(R.uniform(-14,14),resample=Image.BICUBIC),np.float32)/255; g=g.copy(); n=ruido(256,256,14,300+i)*.6+ruido(256,256,4,330+i)*.4; g[:,:,3]*=np.clip((n-.24)*12,0,1); g[:,:,:3]*=(.72+.4*ruido(256,256,30,360+i))[:,:,None]; return g
for i in range(16): A[1408:1536,i*128:i*128+128]=red(selo(i),128,128)
# espalha a cor para lá das margens, para não haver orlas escuras
c,a=A[:,:,:3],A[:,:,3]; idx=nd.distance_transform_edt(a<.25,return_distances=False,return_indices=True); c=c[idx[0],idx[1]]; im=Image.fromarray((np.clip(np.dstack([c,a]),0,1)*255).astype('u1'),'RGBA'); im.save(OUT,quality=76,alpha_quality=60,method=6,exact=True)
import os; print(im.size,os.path.getsize(OUT)//1024,'KB')
