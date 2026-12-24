# procura estalos: na entrada do laço e na volta, a diferença entre amostras não pode passar da normal
import sys, numpy as np, ver, base
D = {}
for m in sys.argv[1:]: D |= ver.gera(m)
for k, (x, l, n, _) in D.items():
    if not l: continue
    x = np.atleast_2d(x); i, f = base.N(l[0]), base.N(l[1]); d = np.abs(np.diff(x, axis=1)).max(0); z = np.concatenate([x[:, f - 400:f], x[:, i:i + 400]], 1); e = np.abs(np.diff(z, axis=1)).max(0)[399]; r = np.sqrt((x[:, i:f] ** 2).mean()); g = x[:, f - 4800:f].std() / r, x[:, i:i + 4800].std() / r
    print(f'{k}: entrada {d[i - 1] / np.percentile(d, 99.9):.2f} volta {e / np.percentile(d, 99.9):.2f} nível fim/início {g[0]:.2f}/{g[1]:.2f}', '' if max(e, d[i - 1]) < 1.6 * np.percentile(d, 99.9) else ' <<<<')
