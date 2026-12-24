"""Ferramentas de síntese: tudo o que se ouve no jogo é feito aqui de raiz, sem gravações de ninguém."""
import numpy as np
from scipy import signal as sg
SR = 48000
rng = np.random.default_rng(7)
def semente(n):
    global rng; rng = np.random.default_rng(n)
def N(s): return int(round(s * SR))
def t(s): return np.arange(N(s)) / SR
def ruido(s, cor=0., ch=1):
    """ruído com espectro 1/f^cor (0 branco, 1 rosa, 2 castanho); já é cíclico, por isso dá laços sem emenda"""
    n = N(s); f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]; out = []
    for _ in range(ch):
        X = (rng.normal(size=f.size) + 1j * rng.normal(size=f.size)) * np.maximum(f, 20.) ** (-cor / 2); X[0] = 0; x = np.fft.irfft(X, n); out.append(x / (x.std() + 1e-12))
    return np.array(out) if ch > 1 else out[0]
def ruido_eq(s, pontos, ch=1):
    """ruído cíclico com a curva dada: [(Hz, dB), ...]"""
    n = N(s); f = np.fft.rfftfreq(n, 1 / SR); lf = np.log(np.maximum(f, 5.)); P = sorted(pontos); g = 10 ** (np.interp(lf, [np.log(p[0]) for p in P], [p[1] for p in P]) / 20); out = []
    for _ in range(ch):
        X = (rng.normal(size=f.size) + 1j * rng.normal(size=f.size)) * g; X[0] = 0; x = np.fft.irfft(X, n); out.append(x / (x.std() + 1e-12))
    return np.array(out) if ch > 1 else out[0]
def lento(s, hz, ch=1):
    """curva aleatória suave e cíclica, desvio 1, que não passa de hz"""
    n = N(s); k = max(1, int(hz * s)); out = []
    for _ in range(ch):
        T = np.arange(n) / n; x = np.zeros(n)
        for i in range(1, k + 1): x += np.cos(2 * np.pi * i * T + rng.uniform(0, 2 * np.pi)) * rng.normal() / np.sqrt(i ** .5)
        out.append(x / (x.std() + 1e-12))
    return np.array(out) if ch > 1 else out[0]
def filt(x, tipo, fc, ordem=2):
    fc = np.clip(np.atleast_1d(fc), 5, SR * .49); return sg.sosfilt(sg.butter(ordem, fc if len(fc) > 1 else fc[0], tipo, fs=SR, output='sos'), x)
lp = lambda x, f, o=2: filt(x, 'lowpass', f, o)
hp = lambda x, f, o=2: filt(x, 'highpass', f, o)
bp = lambda x, a, b, o=2: filt(x, 'bandpass', [a, b], o)
def pico(x, f, dB, Q=1.):
    A = 10 ** (dB / 40); w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * Q); c = np.cos(w); b = [1 + a * A, -2 * c, 1 - a * A]; d = [1 + a / A, -2 * c, 1 - a / A]; return sg.lfilter(np.array(b) / d[0], np.array(d) / d[0], x)
def resso(x, f, Q):
    b, a = sg.iirpeak(min(f, SR * .48), Q, fs=SR); return sg.lfilter(b, a, x)
def svf(x, fc, q=.7, modo='lp'):
    """filtro com corte que varia no tempo, por blocos curtos com estado contínuo"""
    fc = np.broadcast_to(fc, x.shape[-1:]); y = np.empty_like(x); B = 64; z1 = z2 = 0.; n = x.shape[-1]
    if x.ndim == 2: return np.array([svf(c, fc, q, modo) for c in x])
    for i in range(0, n, B):
        g = np.tan(np.pi * min(fc[i], SR * .45) / SR); k = 1 / q; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; blk = x[i:i + B]
        # em forma de espaço de estados
        A = np.array([[2 * a1 - 1, -2 * a2], [2 * a2, 1 - 2 * a3]]); Bm = np.array([2 * a2, 2 * a3])
        for j, v in enumerate(blk):
            v3 = v - z2; v1 = a1 * z1 + a2 * v3; v2 = z2 + a2 * z1 + a3 * v3; z1 = 2 * v1 - z1; z2 = 2 * v2 - z2
            y[i + j] = v2 if modo == 'lp' else (v1 if modo == 'bp' else v - k * v1 - v2)
    return y
def dente(f, fase=None):
    """dente de serra limpo (polyBLEP) com frequência por amostra"""
    d = f / SR; p = (np.cumsum(d) + (rng.uniform() if fase is None else fase)) % 1.; y = 2 * p - 1; a = p < d; b = p > 1 - d; u = p[a] / d[a]; y[a] -= u + u - u * u - 1; u = (p[b] - 1) / d[b]; y[b] -= u * u + u + u + 1; return y
def seno(f, fase=0.): return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, np.shape(f))) / SR + fase)
def env(s, *pts):
    """envolvente por pontos (tempo, valor), com curvas suaves"""
    T = t(s); a = np.array(pts, float); return np.interp(T, a[:, 0], a[:, 1])
def decai(s, tau, ataque=.002): T = t(s); return np.exp(-T / tau) * np.minimum(1, T / ataque)
def modos(s, F, A, D, ataque=.0008):
    T = t(s); y = np.zeros(T.size)
    for f, a, d in zip(F, A, D):
        if f < SR * .47: y += a * np.exp(-T / d) * np.sin(2 * np.pi * f * T + rng.uniform(0, 6.28))
    return y * np.minimum(1, T / ataque)
def soma(s, *partes):
    """partes: (instante, som, ganho)"""
    n = N(s); est = any(np.ndim(p[1]) == 2 for p in partes); y = np.zeros((2, n) if est else n)
    for at, x, g in partes:
        i = N(at); m = min(n - i, x.shape[-1])
        if m > 0: y[..., i:i + m] += g * x[..., :m]
    return y
def sala(s, rt=2., pre=.012, brilho=5000., grave=1., ecos=()):
    """resposta de um espaço: reflexões soltas no início e cauda difusa que perde agudos; estéreo"""
    n = N(s); T = np.arange(n) / SR; out = []
    for c in range(2):
        x = rng.normal(size=n); y = np.zeros(n)
        for a, b, k in ((60, 300, grave), (300, 1200, 1.), (1200, 4000, .72), (4000, 11000, .42)):
            if a < brilho * 1.4: y += bp(x, a, min(b, brilho * 1.5)) * np.exp(-6.9 * T / (rt * k)) * (1. if b < 5000 else .7)
        y *= np.minimum(1, T / .03) ** .5
        for _ in range(14): i = N(rng.uniform(.004, .075)); y[i:i + 40] += rng.normal() * 2.2 * np.hanning(40)[: n - i]
        for at, g in ecos: i = N(at * rng.uniform(.96, 1.04)); m = min(n - i, 900); y[i:i + m] += g * 6 * rng.normal(size=m) * np.exp(-np.arange(m) / 220)
        out.append(np.concatenate([np.zeros(N(pre)), y])[:n])
    h = np.array(out); return h / np.sqrt((h ** 2).sum(axis=1).mean())
def reverbera(x, h, molhado=.3, cauda=None):
    x = np.atleast_2d(x); x = x if x.shape[0] == 2 else np.repeat(x, 2, 0); n = x.shape[1] + (h.shape[1] if cauda is None else N(cauda)); y = np.zeros((2, n)); y[:, :x.shape[1]] += x
    for c in range(2): w = sg.fftconvolve(x[c], h[c])[:n]; y[c, :w.size] += w * molhado
    return y
def pan(x, p): a = (p + 1) * np.pi / 4; return np.array([x * np.cos(a), x * np.sin(a)]) * 1.2
def laco(x, ini, s, xf):
    """nota que se sustenta: toca até ini+s e volta a ini. O fim cruza-se com o que vem antes de ini, e por isso não há emenda"""
    x = np.atleast_2d(x); i, f, m = N(ini), N(ini + s), N(xf); y = x[:, :f].copy(); w = np.linspace(0, 1, m); y[:, f - m:] = x[:, f - m:f] * np.cos(w * np.pi / 2) + x[:, i - m:i] * np.sin(w * np.pi / 2); return y, (ini, ini + s)
def fade(x, a=.002, b=.02):
    x = x.copy(); n = x.shape[-1]; i, j = max(1, N(a)), min(n, max(1, N(b))); x[..., :i] *= np.linspace(0, 1, i); x[..., n - j:] *= np.linspace(1, 0, j) ** 1.5; return x
def satura(x, k): return np.tanh(x * k) / np.tanh(k)
def norma(x, pico_=.9): return x * pico_ / (np.abs(x).max() + 1e-9)
def corta(x, dB=-60, mini=.05):
    """tira o silêncio do fim"""
    e = np.abs(np.atleast_2d(x)).max(0); m = e.max() * 10 ** (dB / 20); i = np.nonzero(e > m)[0]; n = max(N(mini), (i[-1] if i.size else 0) + 1); return x[..., :n]
midi = lambda m: 440. * 2 ** ((m - 69) / 12)
