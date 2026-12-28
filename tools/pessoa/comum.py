"""ferramentas comuns ao gerador e à pintura"""
import numpy as np
from scipy.ndimage import map_coordinates
norm=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def liso(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
RG=np.random.default_rng(7).random((24,24,24))
def ruido(p,f,o=0): return map_coordinates(RG,(p*f+o*3.7).T,order=1,mode='grid-wrap')
def fbm(p,f,o=0,k=4): return sum(ruido(p,f*2**i,o+i)*.5**i for i in range(k))/sum(.5**i for i in range(k))
