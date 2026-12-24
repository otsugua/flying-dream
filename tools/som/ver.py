import sys, importlib, time, zlib; from multiprocessing import Pool; import numpy as np, base
def um(a):
    mod, n = a; m = importlib.import_module(mod); m.semente(zlib.crc32(n.encode())); T = time.time(); x, l, nota = m.SONS[n](); return n, np.asarray(x, 'f4'), l, nota, time.time() - T
def gera(mod, so=None):
    m = importlib.import_module(mod); L = [(mod, n) for n in m.SONS if not so or n in so]
    with Pool(4) as p: return {r[0]: r[1:] for r in p.imap_unordered(um, L, 1)}
def espectro(ax_im, x, w, h, fmax=16000):
    from scipy import signal as sg; x = np.atleast_2d(x).mean(0); f, t, S = sg.stft(x, base.SR, nperseg=2048, noverlap=2048 - max(64, min(512, x.size // w + 1))); S = 20 * np.log10(np.abs(S) + 1e-7); S -= S.max(); q = np.geomspace(35, fmax, h); r = np.array([S[np.searchsorted(f, v)] for v in q]); r = r[:, np.linspace(0, r.shape[1] - 1, w).astype(int)]; return np.clip((r[::-1] + 80) / 80, 0, 1)
def folha(D, nome, w=230, h=150, cols=8):
    from PIL import Image, ImageDraw; K = list(D); W = Image.new('RGB', (cols * (w + 6), -(-len(K) // cols) * (h + 18)), (20, 20, 20)); d = ImageDraw.Draw(W)
    for i, k in enumerate(K):
        im = espectro(None, D[k][0], w, h); c = np.stack([np.clip(im * 1.6, 0, 1), np.clip(im * 1.6 - .5, 0, 1), np.clip(.35 * np.sin(im * 3.1) + np.clip(im * 3 - 2, 0, 1), 0, 1)], -1); X, Y = i % cols * (w + 6), i // cols * (h + 18); W.paste(Image.fromarray((c * 255).astype('u1')), (X, Y + 14)); d.text((X + 2, Y + 1), f"{k} {D[k][0].shape[-1] / base.SR:.2f}s", fill=(230, 230, 230))
    W.save(nome)
if __name__ == '__main__':
    T = time.time(); D = gera(sys.argv[1], sys.argv[3:] or None); D = {k: D[k] for k in importlib.import_module(sys.argv[1]).SONS if k in D}; folha(D, sys.argv[2]); print(sys.argv[1], len(D), round(sum(v[0].shape[-1] for v in D.values()) / base.SR, 1), 's; em', round(time.time() - T, 1), 's; mais lentos', sorted(((round(v[3], 1), k) for k, v in D.items()))[-3:], 'nan', [k for k, v in D.items() if not np.isfinite(v[0]).all()])
