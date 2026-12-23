"""Leitura dos dados MakeHuman (CC0) e ajuste de roupa ao corpo."""
import gzip, json, struct, os
import numpy as np
T={'Float32Array':'<f4','Uint32Array':'<u4','Uint16Array':'<u2','Int16Array':'<i2','Uint8Array':'u1'}
def pack(p):
    d=gzip.open(p).read(); n=struct.unpack('<I',d[4:8])[0]; j=json.loads(d[8:8+n]); b=d[8+n:]
    return j['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],a['offset']) for a in j['arrays']}
class MH:
    def __init__(s,assets,rig,weights):
        s.A=assets; s.meta,s.base=pack(assets+'/base.pack'); s.tm,s.t=pack(assets+'/targets.pack')
        s.V=s.base['positions'].reshape(-1,3).astype(np.float64).copy()
        s.rig=json.load(open(rig))['bones']; s.w=json.load(open(weights))['weights']; s.cubes=json.load(open(os.path.join(os.path.dirname(rig),'joints.json')))
        k=next(iter(s.tm['targets'].values())); s.k=k
    def target(s,name,f):
        o,n=s.tm['targets'][name][:2]; sl=slice(o,o+n); idx=np.cumsum(s.t['idx'][sl].astype(np.int64))&0xffff
        d=[]
        for a in 'xyz':
            lo=s.t[a+'lo'][sl].astype(np.int64); hi=s.t[a+'hi'][sl].astype(np.int64)
            c=np.cumsum(lo|(hi<<8))&0xffff; d.append(np.where(c>=32768,c-65536,c))
        D=np.stack(d,1)*s.tscale(name); np.add.at(s.V,idx,D*f)
    def tscale(s,name):
        e=s.tm['targets'][name]; return e[2] if len(e)>2 else 1e-3
    def joint(s,e):
        return s.V[e['vertex_indices']].mean(0) if e['strategy'] in('MEAN','VERTEX') else s.V[s.cubes[e['cube_name']]].mean(0)
    def fit(s,p):
        m,a=pack(s.A+'/proxies/'+p+'.pack'); r=a['refs'].reshape(-1,3); w=a['weights'].reshape(-1,3).astype(np.float64); o=a['offsets'].reshape(-1,3)
        sc=np.array([abs(s.V[q[0],i]-s.V[q[1],i])/q[2] for i,q in enumerate(m['scale'])]) if m.get('scale') else np.ones(3)
        P=(s.V[r]*w[:,:,None]).sum(1)+o*sc
        return m,a,P,r,w
