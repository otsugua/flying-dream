# Junta os planos em folhas de 4 colunas (fundo, móveis, gente, montra): a cor num ficheiro e a transparência noutro. A primeira folha tem as lojas 0 a 14, a segunda as outras.
# python3 tools/montras/montar.py pasta assets/ [primeira ultima nome]
import sys, os, numpy as np
from PIL import Image
a,b,nome=(int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]) if len(sys.argv)>5 else (0,14,'montras')
P=['fundo','meio','gente','frente']; W,H=512,256; n=b-a+1; F=np.zeros((n*H,4*W,4),np.uint8)
for i in range(n):
    for k,p in enumerate(P): F[i*H:(i+1)*H,k*W:(k+1)*W]=np.fromfile(f'{sys.argv[1]}/{a+i}-{p}.bin',np.uint8).reshape(H,W,4)
o=sys.argv[2]
Image.fromarray(F[...,:3]).save(o+nome+'.webp',quality=80,method=6); Image.fromarray(F[...,3]).save(o+nome+'-a.webp',quality=72,method=6)
print([os.path.getsize(o+x)//1024 for x in (nome+'.webp',nome+'-a.webp')],'KB')
