"""Gera os seis bancos de som: docs/som/*.mp3 e src/som.json (onde está cada som dentro do ficheiro).
Uso: python3 tools/som/montar.py [banco ...]      Precisa de numpy, scipy e ffmpeg."""
import sys, os, json, hashlib, subprocess, tempfile, glob, numpy as np
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI); os.chdir(AQUI)
import ver, base, importlib; from scipy import signal as sg; from scipy.io import wavfile
RAIZ = os.path.join(AQUI, '..', '..'); SAIDA = os.path.join(RAIZ, 'docs', 'som'); IND = os.path.join(RAIZ, 'src', 'som.json')
BANCOS = dict(efeitos=(32000, 1, 80), ambiente=(32000, 2, 112), orquestra=(32000, 2, 128), techno=(44100, 2, 160), rua=(32000, 1, 72), clube=(32000, 2, 112))   # taxa, canais, kbps
VOLTA = .06   # folga à volta de cada laço, para o MP3 não estragar a emenda
def volume(x):
    """força ouvida: média das partes mais fortes, com menos peso para graves e agudos extremos"""
    x = np.atleast_2d(x); y = sum(base.hp(base.lp(c, 9000, 1), 180, 1) ** 2 for c in x) / len(x); n = base.N(.05); m = np.convolve(y, np.ones(n) / n, 'valid')[::n // 4] if y.size > n else np.array([y.mean()]); m = np.sort(m)[::-1]; return np.sqrt(m[:max(1, len(m) // 6)].mean())
def monta(nome):
    sr, ch, kb = BANCOS[nome]; D = ver.gera(nome); ordem = list(importlib.import_module(nome).SONS); P = []; pos = 0.; ind = {}
    def junta(x): nonlocal pos; P.append(x); pos += x.shape[-1] / base.SR
    nada = lambda s: np.zeros((ch, base.N(s))); c = nada(.3); T = np.arange(c.shape[1]) / base.SR; c += .9 * np.exp(-((T - .1) / .00016) ** 2); junta(c)   # estalo de acerto: diz ao jogo quanto o descodificador atrasou o ficheiro
    for k in ordem:
        x, l, nota, _ = D[k]; x = np.atleast_2d(np.asarray(x, float)); x = x.mean(0, keepdims=True) if ch == 1 else (np.repeat(x, 2, 0) if x.shape[0] == 1 else x)
        if not (l or l == 'ciclo'): # começa logo: tira o silêncio da frente
            e = np.abs(x).max(0); i = max(0, np.nonzero(e > e.max() * .004)[0][0] - base.N(.001)); x = x[:, i:]
        v = volume(x); pk = np.abs(x).max(); x = x * .89 / pk; v *= .89 / pk; g = .16 / v; g *= 10 ** ((nota if nome == 'efeitos' else 0) / 20); w = base.N(VOLTA)
        if l == 'ciclo': d = x.shape[1]; junta(x[:, -w:]); a = pos; junta(x); junta(x[:, :w]); s = [a, d / base.SR, 0, d / base.SR]
        elif l: a = pos; junta(x); i = base.N(l[0]); junta(x[:, i:i + w]); s = [a, l[1], *l]
        else: a = pos; junta(x); s = [a, x.shape[1] / base.SR]
        junta(nada(.05)); ind[k] = [round(v_, 6) for v_ in s[:2]] + [round(g, 4), nota if nome != 'efeitos' else 0] + [round(v_, 6) for v_ in s[2:]]
    y = np.concatenate(P, 1); q = np.gcd(sr, base.SR); y = sg.resample_poly(y, sr // q, base.SR // q, axis=1) if sr != base.SR else y; y = np.clip(y, -1, 1)
    with tempfile.TemporaryDirectory() as td:
        w, m = os.path.join(td, 'a.wav'), os.path.join(td, 'a.mp3'); wavfile.write(w, sr, (y.T * 32767).astype('<i2')); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-ar', str(sr), m], check=True); b = open(m, 'rb').read()
    f = f'{nome}-{hashlib.sha256(b).hexdigest()[:8]}.mp3'; os.makedirs(SAIDA, exist_ok=True)
    for v in glob.glob(os.path.join(SAIDA, nome + '-*.mp3')): os.remove(v)
    open(os.path.join(SAIDA, f), 'wb').write(b); print(nome, len(ind), 'sons', round(pos, 1), 's', len(b) // 1024, 'KB'); return dict(f=f, sr=sr, ch=ch, sons=ind)
if __name__ == '__main__':
    I = json.load(open(IND)) if os.path.exists(IND) else {}
    for n in sys.argv[1:] or BANCOS: I[n] = monta(n)
    json.dump(I, open(IND, 'w'), separators=(',', ':'), ensure_ascii=False)
