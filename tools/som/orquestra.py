"""Os instrumentos da banda sonora da cidade: cordas, coro, trompas, piano de feltro, violoncelos curtos e tambores."""
from base import *
import base
SALA = None
def cordas(m, s, forte=.55, n=16):
    """um naipe: cada músico tem a sua afinação, vibrato, arco e lugar"""
    f0 = midi(m); D = s + 1.55; T = t(D); L = np.zeros((2, T.size)); alto = np.clip((m - 36) / 45, 0, 1)
    for i in range(n):
        vf = rng.uniform(4.7, 6.3); vd = rng.uniform(5, 13) * (.55 + .6 * alto); fase = rng.uniform(0, 6.28); cents = rng.normal() * 5.5 + 3.2 * lento(D, 1.6) + vd * np.sin(2 * np.pi * vf * T * (1 + .02 * np.sin(T * rng.uniform(.5, 1.4) + fase)) + fase)
        x = dente(f0 * 2 ** (cents / 1200)); x *= 1 + .10 * lento(D, 3.)
        x = x + .035 * bp(rng.normal(size=T.size), 900, 5200) * (1 + .5 * lento(D, 8.))
        for fr, dB, Q in ((275 * rng.uniform(.95, 1.05), 3.5, 1.6), (480 * rng.uniform(.93, 1.07), 4, 1.4), (1250, -4, 1.1), (2500 * rng.uniform(.9, 1.1), 5.5, 1.1)): x = pico(x, fr * (1 if m > 50 else .62), dB, Q)
        a = rng.uniform(.10, .32); x *= np.minimum(1, np.maximum(0, T - rng.uniform(0, .06)) / a) ** 1.4; L += pan(x, np.clip((i / (n - 1) * 2 - 1) * .85 + rng.normal() * .06, -1, 1))
    c = (2300 + 3600 * forte) * (.6 + .75 * alto); L = lp(L, c, 1); L = lp(L, min(c * 2.6, 15000), 1); L = hp(L, max(28, f0 * .7)); return L
def coro(m, s, n=12, vogal=.5):
    f0 = midi(m); D = s + 1.55; T = t(D); L = np.zeros((2, T.size)); fem = m >= 57
    A = [(800, 1150, 2850, 3600, 4950), (0, -6, -22, -26, -38)] if fem else [(620, 1050, 2500, 3300, 3900), (0, -6, -12, -17, -24)]; O = [(370, 760, 2750, 3500, 4800), (0, -13, -30, -36, -46)] if fem else [(350, 640, 2400, 3000, 3600), (0, -10, -28, -30, -40)]
    for i in range(n):
        vf = rng.uniform(4.9, 6.1); vd = rng.uniform(12, 26); fase = rng.uniform(0, 6.28); cents = rng.normal() * 7 + 5 * lento(D, 2.) + vd * np.clip((T - .35) / .9, 0, 1) * np.sin(2 * np.pi * vf * T + fase)
        x = lp(dente(f0 * 2 ** (cents / 1200)), 900, 1) + .05 * rng.normal(size=T.size); esc = rng.uniform(.95, 1.06); y = np.zeros(T.size)
        for k in range(5): fr = (A[0][k] * vogal + O[0][k] * (1 - vogal)) * esc; dB = A[1][k] * vogal + O[1][k] * (1 - vogal); y += resso(x, max(fr, f0 * 1.02 if k == 0 else fr), 4.5 + 2.2 * k) * 10 ** (dB / 20)
        y *= np.minimum(1, np.maximum(0, T - rng.uniform(0, .12)) / rng.uniform(.25, .5)) ** 1.6 * (1 + .08 * lento(D, 2.5)); L += pan(y, np.clip((i / (n - 1) * 2 - 1) * .9, -1, 1))
    L = pico(L, 5200, 5, .7) + .05 * np.array([bp(rng.normal(size=T.size), 2500, 9000) for _ in range(2)]) * L.std() * np.minimum(1, T / .5); return hp(L, f0 * .6)
def trompas(m, D=6.2, n=5):
    """crescendo: o metal ganha brilho com a força, como num sopro verdadeiro"""
    f0 = midi(m); T = t(D); L = np.zeros((2, T.size)); e = np.interp(T, [0, .25, 2.7, 3.5, 4.4, D], [0, .16, 1, .92, .5, 0]) ** 1.25
    for i in range(n):
        cents = rng.normal() * 5 + 4 * lento(D, 2.) + 5 * np.sin(2 * np.pi * rng.uniform(4.4, 5.3) * T + rng.uniform(0, 6)) * np.clip(T - 1, 0, 1); x = dente(f0 * 2 ** (cents / 1200)); a = np.zeros(T.size)
        for k, fc in enumerate((330, 700, 1400, 2800)): a += lp(x, fc * (1 + .25 * (m > 48)), 2) * np.clip(1 - np.abs(e * 3 - k), 0, 1) * (1, 1.05, 1.1, 1.15)[k]
        a = pico(a, 480, 4, 1.2); L += pan(satura(a * e * .8, 1.6), np.clip(-.45 + .9 * i / (n - 1), -1, 1))
    return hp(L, f0 * .7)
def piano(m, D=4.6):
    """piano de feltro: martelo macio, três cordas quase afinadas, tampo de madeira"""
    f0 = midi(m); T = t(D); y = np.zeros((2, T.size)); B = 4e-4 * 2 ** ((m - 60) / 14); g = 0
    for c, (det, p) in enumerate(((-.55, -.35), (.0, .05), (.62, .4))):
        for k in range(1, 26):
            f = f0 * k * np.sqrt(1 + B * k * k) * 2 ** (det / 1200)
            if f > 9000: break
            a = np.exp(-k * .36 * (1 + (m - 60) / 60)) * abs(np.sin(np.pi * k * .121)) * (1.5 if k == 1 else 1); tau = 2.6 * 2 ** (-(m - 60) / 17) / (1 + .22 * k); x = a * (.72 * np.exp(-T / (tau * .32)) + .28 * np.exp(-T / (tau * 1.7))) * np.sin(2 * np.pi * f * T + rng.uniform(0, .6)); y += pan(x, p * (1 if k % 2 else -1) * .6)
    y *= 1 - np.exp(-T / .0035); mart = lp(rng.normal(size=T.size), 420) * np.exp(-T / .022) * .35 + bp(rng.normal(size=T.size), 1500, 3800) * np.exp(-T / .006) * .03; tampo = sum(resso(mart, f, 14) for f in (92, 147, 214, 331)) * 1.2; y += (mart * .5 + tampo) * .22; return fade(lp(y, 6500, 1), .0005, .6)
def spicc(m, D=1.0, n=10):
    f0 = midi(m); T = t(D); L = np.zeros((2, T.size))
    for i in range(n):
        x = dente(f0 * 2 ** ((rng.normal() * 6) / 1200) * (1 + .006 * np.exp(-T / .03))); x += .5 * bp(rng.normal(size=T.size), 700, 4200) * np.exp(-T / .02); at = rng.uniform(0, .012); e = np.clip((T - at) / .014, 0, 1) * np.exp(-np.maximum(0, T - at) / rng.uniform(.10, .15)); x = lp(x, 900 + 3200 * np.exp(-.05 * m), 1)
        for fr, dB, Q in ((180, 4, 1.4), (330, 4, 1.4), (1700, 4, 1)): x = pico(x, fr, dB, Q)
        L += pan(x * e, np.clip(-.6 + 1.2 * i / (n - 1), -1, 1))
    return hp(lp(L, 7000, 1), f0 * .7)
def tambor(f=58, D=3.4, forca=1., pele=1.):
    T = t(D); q = f * (1 + .55 * np.exp(-T / .035) * forca); y = np.sin(2 * np.pi * np.cumsum(q) / SR) * np.exp(-T / .55) * 1.1
    for r, a, d in ((1.59, .5, .28), (2.14, .38, .2), (2.30, .3, .18), (2.65, .25, .14), (2.92, .2, .12), (3.5, .16, .09), (4.1, .12, .07)): y += a * np.exp(-T / d) * np.sin(2 * np.pi * f * r * T * (1 + .02 * np.exp(-T / .03)) + rng.uniform(0, 6)) * pele
    y += lp(rng.normal(size=T.size), 1100 + 2600 * forca) * np.exp(-T / .018) * .9 * forca + bp(rng.normal(size=T.size), 200, 900) * np.exp(-T / .07) * .35; return satura(y * .7, 1.3 + .7 * forca)
def pratos(D=5.2, sobe=None):
    T = t(D); y = np.zeros((2, T.size))
    for c in range(2):
        for f in np.exp(rng.uniform(np.log(380), np.log(13000), 150)): y[c] += np.sin(2 * np.pi * f * T + rng.uniform(0, 6.28)) * rng.uniform(.3, 1) * (np.exp(-T / (2.4 * (900 / f) ** .35)) if sobe is None else 1)
        y[c] += rng.normal(size=T.size) * 4 * (np.exp(-T / .5) if sobe is None else 1)
    y = hp(y, 700); return y if sobe is None else y * np.interp(T, [0, sobe, sobe + .03, D], [0, 1, .8, 0]) ** 2.2
def _sala(a, b, c, d, e):
    semente(11); return sala(a, b, c, d, e)
def _sus(f, m, s, mol, **k): return (*laco(reverbera(f(m, s, **k), _sala(2.6, 2.1, .018, 5200, 1.1), mol, 0.), 1.5, s, 1.), m)
def _curto(x, mol, cauda, a, b, m): return fade(reverbera(x, _sala(2.6, 2.1, .018, 5200, 1.1), mol, cauda), a, b), None, m
def _pele(f, d, k, mol, cauda, b): return fade(reverbera(tambor(f, d, k), _sala(3.2, 2.8, .02, 4200, 1.3), mol, cauda), .0005, b), None, 0
SONS = {}
for _m in (28, 33, 38, 43, 48, 53, 58, 63, 68, 73, 78, 83): SONS[f'co{_m}'] = lambda m=_m: _sus(cordas, m, 2.9, .35)
for _m in (48, 53, 58, 63, 68, 73): SONS[f'ch{_m}'] = lambda m=_m: _sus(coro, m, 3.1, .5)
for _m in (38, 45, 52, 59): SONS[f'tr{_m}'] = lambda m=_m: _curto(trompas(m, 5.6), .5, 0., .005, .4, m)
for _m in (41, 49, 57, 65, 73, 81): SONS[f'pi{_m}'] = lambda m=_m: (piano(m, 3.8), None, m)
for _m in (38, 45, 52, 59, 66): SONS[f'sp{_m}'] = lambda m=_m: _curto(spicc(m), .45, .35, .001, .3, m)
SONS.update(bum=lambda: _pele(46, 3.0, 1., .55, .3, .8), tam1=lambda: _pele(71, 1.8, .8, .5, .2, .7), tam2=lambda: _pele(88, 1.5, .55, .45, .2, .6), prato=lambda: (fade(pratos(4.6), .001, 1.5), None, 0), sobe=lambda: (fade(pratos(4.4, 3.9), .01, .3), None, 0))
