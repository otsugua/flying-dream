"""Sons com lugar na cidade: música de bares, rádios de carros, um músico de rua, máquinas de jogo, loiça, sirene e avarias. Tudo composto e sintetizado aqui."""
from base import *
import base
def anel(D, partes):
    """soma notas num laço: o que passa do fim continua no princípio"""
    n = N(D); y = np.zeros(n)
    for at, x, g in partes:
        i = N(at) % n; x = x * g
        while x.size: m = min(n - i, x.size); y[i:i + m] += x[:m]; x = x[m:]; i = 0
    return y
def corda(f, s, brilho=.5, tau=1.6, pos=.18):
    """corda dedilhada (Karplus-Strong)"""
    h = .5 + .5 * (1 - brilho) * .35; p = SR / f - (1 - h); n = int(p); b = rng.uniform(-1, 1, n); b = lp(np.concatenate([b, b]), 1200 + 7000 * brilho, 1)[n:]; k = max(1, int(n * pos)); b = b - np.roll(b, k); m = N(s); a = 10 ** (-3 / (f * tau * 2.2)); fr = p - n; y = np.zeros(m + n + 2); y[:n] = b
    A = np.zeros(n + 3); A[0] = 1; A[n] -= a * h * (1 - fr); A[n + 1] -= a * (h * fr + (1 - h) * (1 - fr)); A[n + 2] -= a * (1 - h) * fr; x = np.zeros(m); x[:n] = b[:m] if n > m else b; y = sg.lfilter([1.], A, x); return fade(y, .001, min(.08, s * .3))
def violao(f, s, v=.6): x = corda(f, s, .30 + .35 * v, 1.9); return norma(pico(pico(hp(x, 70), 105, 4, 1.6), 210, 3, 1.4), 1.) * v
def baixo(f, s, v=.8): x = corda(f, s, .10, 1.2, .3); T = t(s); y = .6 * norma(lp(x, 700), 1.) + .7 * np.sin(2 * np.pi * f * T) * np.exp(-T / .55) + .25 * np.sin(4 * np.pi * f * T) * np.exp(-T / .3); return fade(y * v, .003, .05)
def rhodes(f, s, v=.6): T = t(s + .25); m = v * 1.6 * np.exp(-T / .5) * np.sin(2 * np.pi * f * T) + .22 * v * np.exp(-T / .05) * np.sin(2 * np.pi * f * 14 * T); y = np.sin(2 * np.pi * f * T + m) * np.exp(-T / 1.5) * (1 + .16 * np.sin(2 * np.pi * 4.7 * T)); return fade(y * v, .003, .22)
def vibra(f, s, v=.6): T = t(s + .6); y = (np.sin(2 * np.pi * f * T) * np.exp(-T / 1.1) + .28 * np.sin(2 * np.pi * f * 4 * T) * np.exp(-T / .16) + .08 * np.sin(2 * np.pi * f * 10 * T) * np.exp(-T / .04)) * (1 + .20 * np.sin(2 * np.pi * 5.3 * T)); return fade(y * v, .002, .3)
def vassoura(s, v): T = t(s); return bp(rng.normal(size=T.size), 1800, 8500) * np.minimum(1, T / .012) * np.exp(-T / (s * .34)) * v
def prato(s, v): T = t(s); return (hp(rng.normal(size=T.size), 6500) * .5 + modos(s, (3300, 4710, 6120, 8230, 9900), (.2, .2, .2, .15, .1), (.25, .22, .2, .15, .1))) * np.exp(-T / (s * .3)) * v
def bombo(v, f0=48., f1=150., tau=.16): T = t(.42); f = f0 + (f1 - f0) * np.exp(-T / .028); return fade(seno(f) * np.exp(-T / tau) * v, .001, .05)
def jazz():
    B = 60 / 104; C = 4 * B; D = 8 * C; sw = lambda b: (int(b) + (.64 if b % 1 > .4 else b % 1)) * B; P = []
    AC = [([51, 55, 58, 62], 36), ([51, 55, 57, 62], 41), ([50, 53, 57, 60], 46), ([50, 53, 56, 59], 43), ([51, 55, 58, 62], 36), ([49, 53, 56, 60], 41), ([50, 53, 57, 60], 46), ([48, 51, 55, 58], 44)]; esc = [58, 60, 62, 63, 65, 67, 68, 70, 72, 74, 75, 77, 79]
    for c, (v, r) in enumerate(AC):
        prox = AC[(c + 1) % 8][1]
        for q, m in enumerate((r, r + (4 if c % 4 == 1 or c % 4 == 3 else 3 if c % 4 == 0 else 4), r + 7, prox + (1 if rng.uniform() < .5 else -1))): P.append((c * C + q * B + rng.normal() * .006, baixo(midi(m), B * .98, .8), .55))
        for b in ((0, 1.5) if c % 2 == 0 else (.5, 2.5)):
            for m in v: P.append((c * C + sw(b) + rng.uniform(0, .012), rhodes(midi(m), B * (1.6 if b == 0 else .7), .42 + .1 * rng.uniform()), .22))
        for q in range(4): P.append((c * C + q * B, prato(.5, .5 if q % 2 else .32), .10)); P.append((c * C + q * B, vassoura(.42, .5 if q % 2 else .28), .13)); q % 2 and P.append((c * C + sw(q + .5), prato(.25, .3), .09))
        if c % 2 == 0: P.append((c * C, bombo(.5, 52, 90, .12), .35))
    k = 6
    for c in range(8):   # a melodia passeia pela escala, com pausas, e pousa em notas do acorde
        for b in ((0, 1, 1.5, 2.5), (.5, 1.5, 2), (0, .5, 1, 2, 3.5), (1, 1.5))[c % 4]:
            k = int(np.clip(k + rng.integers(-2, 3), 0, 12)); m = esc[k]
            if b in (0, 2): m = min((x + 12 * o for x in AC[c][0] for o in (0, 1)), key=lambda x: abs(x - m))
            P.append((c * C + sw(b), vibra(midi(m), B * .8, .5 + .2 * rng.uniform()), .34))
    return satura(anel(D, P) * 1.3, 1.1)
def tecnobar():
    B = 60 / 122; D = 32 * B; P = []; R = [33, 33, 36, 31]
    for i in range(32):
        P.append((i * B, bombo(1., 46, 190, .15), .9)); P.append((i * B + B / 2, prato(.12, .9), .16)); i % 2 and P.append((i * B, bp(rng.normal(size=N(.16)), 900, 5200) * decai(.16, .045), .20))
        for j, (o, v) in enumerate(((0, 0), (12, .8), (0, 1), (7 if i % 4 == 3 else 12, .7))):
            if v: f = midi(R[i // 8] + o); s = B / 4 * .9; x = dente(np.full(N(s), f)) + .5 * dente(np.full(N(s), f * 1.006)); P.append((i * B + j * B / 4, fade(lp(x, 420 + 900 * (.5 + .5 * np.sin(i / 32 * 2 * np.pi)), 2), .002, .02), .20 * v))
        if i % 4 == 2:
            for m in (57, 60, 64, 67): s = .22; x = dente(np.full(N(s), midi(m + (R[i // 8] - 33)))); P.append((i * B + B * .75, fade(bp(x, 350, 2600) * decai(s, .09), .002, .03), .16))
    return satura(anel(D, P) * 1.1, 1.5)
def radio():
    """rádio de carro: violão e voz de sopro, com o altifalante pequeno"""
    B = 60 / 128; C = 4 * B; D = 8 * C; P = []; AC = [([57, 60, 64, 67], 45), ([54, 60, 64, 66], 50), ([55, 59, 62, 66], 43), ([56, 59, 62, 65], 40), ([57, 60, 64, 67], 45), ([54, 60, 64, 66], 50), ([55, 59, 62, 66], 43), ([52, 56, 59, 62], 40)]
    for c, (v, r) in enumerate(AC):
        for b, m in ((0, r), (1.5, r), (2, r + 7), (3.5, r + 7)): P.append((c * C + b * B, baixo(midi(m), B * 1.1, .7), .45))
        for b in (0, 1, 2.5, 3.5) if c % 2 == 0 else (.5, 1.5, 3):
            for m in v: P.append((c * C + b * B + rng.uniform(0, .010), violao(midi(m), B * .9, .5), .20))
        for q in range(8): P.append((c * C + q * B / 2, bp(rng.normal(size=N(.05)), 4000, 11000) * decai(.05, .014), .10 if q % 2 else .16))
    M = [(0, 76, 1.5), (1.5, 74, .5), (2, 72, 2), (4.5, 71, 1), (6, 69, 1.5), (8, 71, 1), (9, 74, 1), (10, 78, 2.5), (13, 77, 1), (14, 74, 2), (16, 72, 1.5), (17.5, 76, 1.5), (20, 74, 1), (21, 72, 1), (22, 69, 2), (24.5, 71, 1), (26, 74, 1.5), (28, 71, 1), (29, 68, 2.5)]
    for b, m, l in M: s = l * B + .12; T = t(s); f = midi(m) * (1 + .004 * np.sin(2 * np.pi * 5.2 * T) * np.clip(T / .3, 0, 1)); x = seno(f) + .35 * seno(2 * f) + .16 * seno(3 * f) + .10 * bp(rng.normal(size=T.size), 1500, 5000); P.append((b * B, fade(x, .05, .11), .22))
    y = anel(D, P); y = np.concatenate([y, y]); return satura(pico(bp(y, 260, 4600, 2), 1100, 5, 1.) * 1.5, 2.2)[N(D):]
def guitarra():
    """músico de rua: dedilhado em mi menor com a melodia por cima"""
    B = 60 / 92; C = 4 * B; AC = [(40, 55, 59, 64), (48, 55, 60, 64), (43, 55, 59, 62), (42, 54, 57, 62), (40, 55, 59, 64), (45, 57, 60, 64), (47, 57, 62, 66), (47, 57, 63, 66)] * 2; D = len(AC) * C; P = []
    ME = {0: [(0, 71), (1.5, 74), (2.5, 76)], 1: [(0, 79), (2, 76)], 2: [(0, 74), (1, 71), (2.5, 74)], 3: [(0, 69), (2, 66), (3, 69)], 4: [(0, 71), (1.5, 76), (3, 78)], 5: [(0, 79), (1, 81), (2, 76)], 6: [(0, 78), (2, 74)], 7: [(0, 75), (2, 71)], 8: [(0, 76), (.5, 79), (1.5, 83)], 9: [(0, 84), (1.5, 83), (2.5, 79)], 10: [(0, 78), (1, 79), (2, 74)], 11: [(0, 78), (2, 81)], 12: [(0, 83), (1.5, 79), (3, 76)], 13: [(0, 76), (1, 72), (2, 69)], 14: [(0, 71), (1.5, 74), (2.5, 78)], 15: [(0, 75), (2, 78)]}
    for c, (b, *v) in enumerate(AC):
        for q, m in enumerate((b, v[0], v[1], v[2], b + (7 if c % 2 else 12), v[1], v[2], v[0])): P.append((c * C + q * B / 2 + rng.normal() * .007, violao(midi(m), B * (3.4 if q in (0, 4) else 1.7), (.75 if q == 0 else .50 if q == 4 else .36) + .06 * rng.uniform()), .5))
        for q, m in ME[c]: P.append((c * C + q * B + rng.normal() * .008, violao(midi(m), B * 2.4, .85), .55))
    return anel(D, P)
def arcada(D=14.):
    P = []; qd = lambda f, s, w=.5: (lambda T: np.where((f * T) % 1 < w, 1., -1.))(t(s))
    for _ in range(5):   # cinco máquinas, cada uma com a sua frase aos saltos
        at = rng.uniform(0, D); r = int(rng.integers(60, 76)); w = rng.choice([.125, .25, .5]); p = rng.uniform(.07, .13)
        for rep in range(3):
            at0 = at + rep * rng.uniform(2.6, 4.6)
            for i, o in enumerate(rng.choice([0, 3, 5, 7, 10, 12, 15, 19], size=int(rng.integers(5, 12)))): P.append((at0 + i * p, fade(qd(midi(r + o), p * .9, w), .001, .01), .10))
    for _ in range(16): s = rng.uniform(.10, .5); T = t(s); f = np.geomspace(rng.uniform(200, 1800), rng.uniform(120, 2600), T.size); P.append((rng.uniform(0, D), fade(np.sign(seno(f)), .001, .03), .06))
    for _ in range(9): s = .35; P.append((rng.uniform(0, D), lp(rng.normal(size=N(s)), 2400) * decai(s, .10), .16))
    return lp(anel(D, P), 6500) + .03 * ruido_eq(D, [(60, 0), (300, -8), (2000, -26)])
def loica(D=16.):
    P = []
    for _ in range(26): f = rng.uniform(1900, 4300); P.append((rng.uniform(0, D), modos(.5, (f, f * 2.32, f * 3.9, f * 1.47), (1, .5, .25, .3), (.09, .05, .02, .07)), rng.uniform(.04, .30) ** 1.2))
    for _ in range(5): P.append((rng.uniform(0, D), modos(.4, (430, 910, 1650), (1, .6, .3), (.03, .02, .012)), .28))
    for at in (3.1, 10.6): s = 2.3; T = t(s); P.append((at, bp(rng.normal(size=T.size), 1600, 7800) * np.interp(T, [0, .15, 1.7, 2.1, s], [0, .7, 1, .3, 0]) * (1 + .5 * lento(s, 24)), .12))   # vapor da máquina de café
    return anel(D, P) + .05 * ruido_eq(D, [(90, 0), (400, -3), (1200, -14), (5000, -34)])
def maquinas(D=6.):
    T = t(D); y = ruido_eq(D, [(40, 0), (110, -2), (300, -10), (900, -20), (4000, -40)]) * (1 + .35 * np.sin(2 * np.pi * round(1.15 * D) / D * T) ** 3); P = [(i * D / 7 + rng.uniform(0, .04), modos(.25, (140, 260, 610), (1, .6, .2), (.06, .04, .02)), .8 * rng.uniform(.5, 1)) for i in range(7)]; return y + anel(D, P) + .3 * np.sin(2 * np.pi * round(100 * D) / D * T)
def sirene(D=6.4):
    n = N(D); T = np.arange(n) / SR; f = 520 + 210 * (.5 - .5 * np.cos(2 * np.pi * T / 3.2)) ** .8; f *= round(f.mean() * D) / (f.mean() * D); y = np.zeros(n)
    for h, g in ((1, 1), (2, .55), (3, .5), (4, .2), (5, .22)): y += g * np.sin(2 * np.pi * h * np.cumsum(f) / SR)
    return pico(np.concatenate([y, y]), 1300, 6, .9)[n:]
def tosse():
    """motor que não pega"""
    s = 3.2; T = t(s); y = np.zeros(T.size); p = 0.
    while p < 2.5: x = modos(.13, (62, 124, 187, 410, 890), (1, .8, .5, .25, .12), (.05, .04, .03, .015, .008)); i = N(p); y[i:i + x.size] += x * (.7 + .3 * rng.uniform()); p += .118 + .012 * np.sin(p * 3) + (.03 if p > 2.1 else 0)
    y += .16 * bp(rng.normal(size=T.size), 700, 2600) * (T < 2.5) * (1 + .6 * np.sin(2 * np.pi * 8.4 * T)); return fade(y, .01, .3)
def corta():
    s = 2.2; T = t(s); f = 100 * np.exp(-T / .7); z = sum(np.sin(2 * np.pi * h * np.cumsum(f) / SR) / h for h in range(1, 9)); return soma(s, (0, z * np.exp(-T / .5), .5), (0, modos(.6, (55, 88, 190, 460), (1, .7, .3, .2), (.16, .12, .05, .02)), .9), (0, hp(rng.normal(size=N(.05)), 2000) * decai(.05, .008), .4))
def volta():
    s = 1.8; T = t(s); f = 100 * (1 - np.exp(-T / .16)); z = sum(np.sin(2 * np.pi * h * np.cumsum(f) / SR) / h for h in range(1, 9)); c = [(a, modos(.1, (900, 2300, 4100), (1, .6, .4), (.012, .008, .005)), .4) for a in (.05, .16, .22, .41, .47, .73)]; return soma(s, (0, z * env(s, (0, 0), (.2, .8), (.6, .4), (s, 0)), .5), (0, modos(.5, (70, 140, 260), (1, .6, .3), (.1, .07, .04)), .7), *c)
def palmas(s=3.4):
    y = np.zeros(N(s))
    for _ in range(7):
        r = rng.uniform(.20, .29); p = rng.uniform(0, .3); fc = rng.uniform(900, 1700); fim = rng.uniform(1.8, 3.1)
        while p < fim: x = bp(rng.normal(size=N(.05)), fc * .7, fc * 2.2) * decai(.05, .009, .001); i = N(p); y[i:i + x.size] += x * rng.uniform(.6, 1); p += r * rng.uniform(.92, 1.08)
    return fade(y, .002, .3)
def campainha(): return soma(1.3, (0, modos(1.1, (1760, 2794, 4435), (1, .4, .2), (.32, .18, .09)), .6), (.13, modos(1.1, (1397, 2217, 3520), (1, .4, .2), (.36, .2, .1)), .5))
L = lambda f: (lambda: (f(), 'ciclo', 0)); S = lambda f, dB=0.: (lambda: (fade(corta_(f()), .0005, .05), None, dB))
corta_ = base.corta
SONS = dict(jazz=L(jazz), tecnobar=L(tecnobar), radio=L(radio), guitarra=L(guitarra), arcada=L(arcada), loica=L(loica), maquinas=L(maquinas), sirene=L(sirene), tosse=S(tosse), corta=S(corta), volta=S(volta), palmas=S(palmas), campainha=S(campainha))
