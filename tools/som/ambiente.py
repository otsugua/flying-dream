"""Sons contínuos, em estéreo e sem emenda: vento, chuva, rio, mata, cidade, comboios."""
from base import *
from efeitos import graos, bolhas
def cic(f, x):
    """aplica um filtro a um som cíclico sem estragar a emenda"""
    n = x.shape[-1]; return f(np.concatenate([x, x], -1))[..., n:]
def roda(D, gera):
    """grãos ou bolhas em ciclo: o que passa do fim volta ao princípio"""
    y = gera(D + 1.); n = N(D); z = y[:n].copy(); c = y[n:]; z[:c.size] += c; return z
def E2(f): return np.array([f(), f()])
def v_grave(D=6.): return ruido_eq(D, [(20, -8), (45, 0), (110, -3), (260, -15), (600, -32), (2000, -60)], 2) * (1 + .28 * lento(D, .9)) * (1 + .15 * lento(D, 7, 2))
def v_ar(D=6.): return ruido_eq(D, [(40, -22), (160, -6), (420, 0), (900, -5), (2200, -17), (6000, -36), (12000, -55)], 2) * np.clip(1 + .30 * lento(D, 11, 2) + .22 * lento(D, 2.), .1, 3)
def v_silvo(D=6.):
    x = ruido_eq(D, [(300, -30), (1200, -9), (2800, 0), (6000, -4), (11000, -14), (15000, -24)], 2) * np.clip(1 + .22 * lento(D, 9, 2), .1, 3)
    for f, g in ((1250, .30), (1890, .22), (2760, .16)): x += g * np.array([cic(lambda q: resso(q, f * rng.uniform(.97, 1.03), 26), ruido(D)) for _ in range(2)]) * 9 * np.clip(.4 + .6 * lento(D, .8, 2), 0, 2)
    return x
def v_pano(D=3.):
    def g(d):
        y = np.zeros(N(d)); a = .0
        while a < D: k = rng.uniform(.35, 1); m = N(.075); T = np.arange(m) / SR; fc = rng.uniform(260, 620); x = (bp(rng.normal(size=m), fc * .5, fc * 2.2, 1) + .3 * hp(rng.normal(size=m), 1900, 1) * np.exp(-T / .012)) * np.sin(np.pi * np.clip(T / .06, 0, 1)) ** 1.5; i = N(a); y[i:i + m] += x[:y.size - i] * k; a += rng.uniform(.045, .085)
        return y
    return E2(lambda: roda(D, g))
def chuva(D=5.): return ruido_eq(D, [(100, -30), (400, -18), (1200, -8), (3500, 0), (8000, -2), (13000, -9), (16000, -18)], 2) * (1 + .05 * lento(D, 6, 2)) + .55 * E2(lambda: roda(D, lambda d: graos(d, 1500, lambda: rng.uniform(0, D), 1500, 8000, .0006, .003, 3.)))
def pingos(D=5.): return E2(lambda: roda(D, lambda d: graos(d, 330, lambda: rng.uniform(0, D), 900, 4200, .001, .006, 7.) + 1.2 * graos(d, 110, lambda: rng.uniform(0, D), 260, 800, .004, .011, 4.) + .5 * bolhas(d, 60, lambda: rng.uniform(0, D), 900, 2600)))
def rio(D=6.): return ruido_eq(D, [(60, -14), (250, -4), (600, 0), (1500, -7), (4000, -18), (9000, -32)], 2) * .55 * np.clip(1 + .25 * lento(D, 3, 2), .1, 3) + 1.5 * E2(lambda: roda(D, lambda d: bolhas(d, 520, lambda: rng.uniform(0, D), 260, 1700)))
def mata(D=6.): return ruido_eq(D, [(200, -26), (900, -10), (2600, 0), (5500, -3), (10000, -13), (15000, -26)], 2) * np.clip(.8 + .45 * lento(D, .8) + .22 * lento(D, 5, 2), .06, 3) + .35 * E2(lambda: roda(D, lambda d: graos(d, 700, lambda: rng.uniform(0, D), 2200, 9000, .0006, .003, 1.6)))
def grilos(D=5.):
    T = t(D); y = np.zeros((2, T.size))
    for _ in range(9):
        f = rng.uniform(3900, 4900); n = int(rng.integers(6, 13)); p = D / n; q = np.zeros(T.size); fa = rng.uniform(0, p)
        for i in range(n):
            for j in range(int(rng.integers(3, 5))): c = (fa + i * p + j * .042) % D; d = np.abs(T - c); d = np.minimum(d, D - d); q += np.exp(-(d / .011) ** 4)
        y += pan(np.sin(2 * np.pi * round(f * D) / D * T) * q * rng.uniform(.15, 1) ** 1.5, rng.uniform(-1, 1))
    return y
def cidade(D=6.):
    T = t(D); y = ruido_eq(D, [(25, -4), (60, 0), (140, -6), (400, -16), (1200, -28), (4000, -48)], 2) * (1 + .14 * lento(D, .7, 2))
    for f, g in ((60, .10), (100, .12), (120, .10), (181, .05), (243, .035)): f = round(f * D) / D; y += g * np.array([np.sin(2 * np.pi * f * T + rng.uniform(0, 6)) for _ in range(2)]) * (1 + .4 * lento(D, .5, 2))
    return y
def neon(D=6.):
    T = t(D); y = .5 * ruido_eq(D, [(25, 0), (70, 0), (180, -9), (700, -22), (3000, -40)], 2)
    for h in range(1, 22): f = round(50 * h * D) / D; y += (.42 if h in (1, 2) else .5 / h) * np.array([np.sin(2 * np.pi * f * T + rng.uniform(0, 6)) for _ in range(2)]) * (1 + .35 * lento(D, 1.2, 2))
    y += .5 * E2(lambda: roda(D, lambda d: graos(d, 60, lambda: rng.uniform(0, D) ** 1., 2500, 9000, .0008, .004, 2.))); f = round(207 * D) / D; return y + .12 * np.array([np.sin(2 * np.pi * f * T + 2.5 * np.sin(2 * np.pi * T / D * 2 + c)) for c in (0, 1.6)])
def comboio(D=4.):
    y = ruido_eq(D, [(25, -6), (55, 0), (120, -2), (320, -9), (900, -16), (2600, -22), (7000, -40)], 2) * (1 + .12 * lento(D, 9, 2)); m = np.zeros(N(D + 1))
    for i in range(4):
        for j in (0, .135): a = N(i * 1. + j + .05); x = modos(.35, (96, 310, 740, 1480, 2350), (1.4, .7, .4, .25, .12), (.05, .035, .022, .014, .01)); m[a:a + x.size] += x * (1 if j == 0 else .7)
    n = N(D); z = m[:n]; z[:N(1)] += m[n:n + N(1)]; return y + 1.5 * z
def mono(D=4.):
    T = t(D); y = .5 * ruido_eq(D, [(60, -8), (300, -4), (1200, 0), (4000, -10), (9000, -26)], 2); w = 2.4 * np.sin(2 * np.pi * T / D)
    for f, g in ((92, .8), (184, .7), (276, .35), (552, .3), (828, .16), (1380, .10), (2208, .05)): f = round(f * D) / D; y += g * np.array([np.sin(2 * np.pi * f * T + w * f / 300 + rng.uniform(0, 6)) for _ in range(2)])
    return y
def vapor(D=3.): return ruido_eq(D, [(300, -26), (1500, -8), (4000, 0), (9000, -3), (14000, -12)], 2) * (1 + .1 * lento(D, 14, 2))
def vidros(D=3.):
    def g(d):
        y = np.zeros(N(d) + N(.1))
        for _ in range(190): f = rng.uniform(1900, 6800); x = modos(.06, (f, f * 1.63), (1, .5), (.006, .003), .0003); i = N(rng.uniform(0, D)); y[i:i + x.size] += x * rng.uniform(.1, 1) ** 2
        return y[:N(d)]
    return E2(lambda: roda(D, g)) + .10 * ruido_eq(D, [(60, 0), (160, -4), (600, -30)], 2)
SONS = {k: (lambda f=f: (f(), 'ciclo', 0)) for k, f in dict(vgrave=v_grave, var=v_ar, vsilvo=v_silvo, vpano=v_pano, chuva=chuva, pingos=pingos, rio=rio, mata=mata, grilos=grilos, cidade=cidade, neon=neon, comboio=comboio, mono=mono, vapor=vapor, vidros=vidros).items()}
