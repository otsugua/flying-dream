# Junta os planos numa folha de 4 colunas (fundo, móveis, gente, montra) x 15 linhas: a cor num ficheiro e a transparência noutro.  python3 tools/montras/montar.py pasta assets/
import sys, os, numpy as np
from PIL import Image
P=['fundo','meio','gente','frente']; W,H=512,256; F=np.zeros((15*H,4*W,4),np.uint8)
for i in range(15):
    for k,p in enumerate(P): F[i*H:(i+1)*H,k*W:(k+1)*W]=np.fromfile(f'{sys.argv[1]}/{i}-{p}.bin',np.uint8).reshape(H,W,4)
o=sys.argv[2]
Image.fromarray(F[...,:3]).save(o+'montras.webp',quality=80,method=6); Image.fromarray(F[...,3]).save(o+'montras-a.webp',quality=72,method=6)
print([os.path.getsize(o+n)//1024 for n in ('montras.webp','montras-a.webp')],'KB')
