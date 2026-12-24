"""Efeitos curtos, em mono: o jogo dá-lhes lugar, distância e espaço."""
from base import *
def vaz(D): return np.zeros(N(D))
def graos(D, n, quando, fa, fb, da, db, q=2.2, gan=None):
    """muitos grãos minúsculos de ruído: areia, neve, folhas, papel"""
    y = vaz(D + .1)
    for _ in range(n):
        d = np.exp(rng.uniform(np.log(da), np.log(db))); m = N(d * 5); T = np.arange(m) / SR; f = np.exp(rng.uniform(np.log(fa), np.log(fb))); g = resso(rng.normal(size=m), f, q) * np.exp(-T / d) * np.minimum(1, T / .0004); at = quando(); i = N(np.clip(at, 0, D)); k = min(m, y.size - i); y[i:i + k] += g[:k] * rng.uniform(.2, 1) ** 1.6 * (gan(at) if gan else 1)
    return y[:N(D)]
def bolhas(D, n, quando, fa, fb, sobe=1.6):
    y = vaz(D + .1)
    for _ in range(n): f = np.exp(rng.uniform(np.log(fa), np.log(fb))); d = 9. / f + .006; T = t(d * 5); g = np.sin(2 * np.pi * np.cumsum(f * (1 + (sobe - 1) * T / (d * 5))) / SR) * np.exp(-T / d) * np.minimum(1, T / .0008); i = N(np.clip(quando(), 0, D)); k = min(g.size, y.size - i); y[i:i + k] += g[:k] * rng.uniform(.2, 1) ** 2
    return y[:N(D)]
def sopro(D, pts, fc, larg=1., cor=.6, tremor=.0):
    """ar que passa: a frequência central segue a curva fc=[(t,Hz)...]"""
    T = t(D); x = ruido(D, cor); F = np.geomspace(120, 9500, 12); c = np.interp(T, [p[0] for p in fc], np.log([p[1] for p in fc])); y = vaz(D)
    for f in F: y += bp(x, f / 1.42, min(f * 1.42, 17000), 1) * np.exp(-((c - np.log(f)) / (.52 * larg)) ** 2)
    e = env(D, *pts); return y * e * (1 + tremor * lento(D, 14.) * .4)
def baque(D, f, tau, k=1., cl=1200., queda=.6):
    T = t(D); y = np.sin(2 * np.pi * np.cumsum(f * (1 + queda * np.exp(-T / .022))) / SR) * np.exp(-T / tau) * k; return y + lp(rng.normal(size=T.size), cl) * np.exp(-T / .012) * .5 * k
# --- passos: calcanhar e ponta, e o que está debaixo
def _dois(f, a=.0, b=.062): i = b * rng.uniform(.8, 1.25); return soma(.42, (0, f(1.), 1.), (i, f(.6), .55))
def p_betao(k): D = .2; return baque(D, rng.uniform(88, 118), .022, .8, 900) + modos(D, (rng.uniform(300, 380), rng.uniform(740, 900), 1650), (.35, .2, .1), (.012, .007, .004)) + graos(D, 16, lambda: rng.exponential(.020), 1800, 7000, .0006, .003, 1.5) * .45 * k
def p_metal(k): D = .4; f = rng.uniform(.94, 1.06); return soma(D, (0, p_betao(k), .7), (0, modos(D, np.array((212, 388, 655, 1012, 1490, 2130)) * f, (.5, .45, .3, .22, .14, .08), (.10, .085, .06, .045, .03, .02)), .55))
def p_relva(k): D = .3; return graos(D, 80, lambda: abs(rng.normal(.035, .035)), 1500, 7500, .0008, .005, 1.2) * .5 + baque(D, 78, .018, .55, 500)
def p_neve(k): D = .34; return graos(D, 170, lambda: abs(rng.normal(.06, .045)), 700, 4600, .0008, .004, 2.) * .42 + graos(D, 50, lambda: abs(rng.normal(.07, .03)), 300, 900, .003, .008, 3.) * .25 + baque(D, 70, .025, .35, 400)
def p_molha(k): D = .34; return soma(D, (0, p_betao(.3), .7), (0, bp(rng.normal(size=N(D)), 900, 6500) * np.exp(-t(D) / .030) * np.minimum(1, t(D) / .004), .30), (.012, bolhas(D, 14, lambda: rng.exponential(.045), 700, 2600), .35))
# --- corpo e ar
def tecido(D=.5, n=3): return sum(sopro(D, [(0, 0), (a, 0), (a + .025, rng.uniform(.5, 1)), (a + .10, .22), (a + .22, 0), (D, 0)], [(0, 700), (a + .03, rng.uniform(1100, 1900)), (D, 480)], .9, .8, 1.) for a in np.sort(rng.uniform(0, D * .45, n)))
def descola(D=1.5): return sopro(D, [(0, 0), (.05, .7), (.16, 1), (.6, .4), (D, 0)], [(0, 240), (.14, 900), (.5, 1500), (D, 600)], 1.1, .9, .5) + soma(D, (0, baque(.5, 62, .10, .9, 500), .8), (.05, tecido(.6, 4), .5))
def acelera(D=2.4): x = sopro(D, [(0, 0), (.06, .55), (.22, 1), (.9, .42), (D, 0)], [(0, 180), (.2, 1500), (.7, 2300), (D, 700)], 1.2, .8, .6); y = sopro(D, [(0, 0), (.10, 1), (.5, .5), (1.6, 0), (D, 0)], [(0, 110), (.2, 190), (D, 90)], .8, 1.2); return x + 1.1 * y + soma(D, (.02, baque(.8, 48, .20, 1., 260), .9), (.1, tecido(.8, 6), .55))
def estrondo(D=5.5):
    T = t(D); w = .11; on = lambda a: np.where((T >= a) & (T < a + w), 1 - 2 * (T - a) / w, 0); x = lp(on(.0) + .8 * on(.16), 900) * 1.4 + bp(rng.normal(size=T.size), 500, 5000) * np.exp(-T / .03) * .5; r = lp(rng.normal(size=T.size), 160, 2) * 5 * np.exp(-T / 1.5) * np.clip(T / .1, 0, 1) * (1 + .5 * lento(D, 5)); e = sum(np.roll(x, N(a)) * g for a, g in ((.42, .3), (.71, .22), (1.15, .14), (1.8, .08))); return satura(x + r * .42 + lp(e, 700), 1.5)
def aterra(f=66, D=.6): return baque(D, f, .06, 1., 800) + soma(D, (0, p_betao(1), .8), (.03, p_betao(.7), .5), (.02, tecido(.5, 3), .45), (0, graos(.4, 40, lambda: rng.exponential(.05), 1500, 6000, .0008, .004, 1.5), .25))
def impacto(D=3.2):
    T = t(D); x = baque(D, 38, .34, 1.5, 420, 1.5) + baque(D, 74, .10, .8, 1500); x += satura(lp(rng.normal(size=T.size), 3200) * np.exp(-T / .045), 2) * .55 + lp(rng.normal(size=T.size), 220) * np.exp(-T / .5) * 1.6; pedra = graos(D, 150, lambda: .05 + rng.exponential(.42), 500, 5200, .001, .009, 5., lambda a: np.exp(-a / 1.1)) * .8; return satura(x, 1.4) + pedra + soma(D, (.05, sopro(1.6, [(0, 0), (.1, 1), (1.6, 0)], [(0, 300), (.2, 1000), (1.6, 300)], 1.2), .5))
def mao(D=.3): return soma(D, (0, p_betao(.8), .5), (.01, graos(.25, 40, lambda: abs(rng.normal(.05, .04)), 1800, 7000, .0008, .004, 1.3), .5), (0, tecido(.3, 1), .6))
def raspa(D=1.2): return soma(D, (0, baque(.6, 72, .08, 1.2, 1400), 1.), (0, sopro(D, [(0, 0), (.015, 1), (.25, .5), (D, 0)], [(0, 2600), (.3, 1400), (D, 500)], 1.0, .4, 1.6), .9), (.02, graos(1., 120, lambda: rng.exponential(.18), 900, 6500, .0008, .006, 2.5), .6), (.02, tecido(.7, 4), .6))
def viragem(D=.75): return sopro(D, [(0, 0), (.09, .8), (.2, 1), (D, 0)], [(0, 420), (.2, 1500), (D, 2400)], .7, .6, .5) + soma(D, (.02, tecido(.6, 3), .5))
def saida(D=2.2): return sopro(D, [(0, 0), (.05, 1), (.35, .7), (D, 0)], [(0, 500), (.18, 2600), (.8, 1700), (D, 500)], .9, .6, .4) + soma(D, (0, baque(.9, 52, .22, 1., 300), .9))
def cai(D=2.0): return soma(D, (0, tecido(1.1, 5), 1.)) + .7 * sopro(D, [(0, 0), (.5, .4), (1.6, 1), (D, 0)], [(0, 260), (D, 1300)], 1.)
def pirueta(D=.95): return sum(sopro(D, [(0, 0), (a, 0), (a + .1, g), (a + .3, 0), (D, 0)], [(0, 500), (a + .1, 1500), (D, 700)], .7, .5, .6) for a, g in ((.0, .8), (.22, 1.), (.46, .7))) + soma(D, (.05, tecido(.8, 5), .7))
# --- coisas da cidade
def chapa(D=.9): f = rng.uniform(.9, 1.1); return baque(D, 82, .05, .9, 700) + modos(D, np.array((118, 187, 263, 341, 472, 618, 905)) * f, (.8, .7, .5, .45, .3, .2, .1), (.12, .16, .11, .09, .07, .05, .03)) * .8 + soma(D, (.07, modos(.4, np.array((143, 224, 390)) * f, (.5, .4, .2), (.05, .04, .03)), .5), (.05, graos(.6, 22, lambda: rng.exponential(.12), 2400, 6500, .001, .008, 9.), .25))
def alarme(D=5.0):
    T = t(D); x = sum(np.sign(np.sin(2 * np.pi * f * T)) * .5 + np.sin(2 * np.pi * f * 2 * T) * .3 for f in (415, 497)); x = pico(bp(x, 380, 3600), 1500, 6, 1.5); g = ((T % .92) < .46).astype(float); g = lp(g, 40, 1); return x * g * np.interp(T, [0, 4.55, 4.6, D], [1, 1, 0, 0]) * .6
def toldo(D=.9): T = t(D); f = 92 * (1 + .5 * np.sin(2 * np.pi * 5 * T) * np.exp(-T / .15) + .5 * np.exp(-T / .05)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-T / .13) + sopro(D, [(0, 0), (.01, 1), (.12, .3), (D, 0)], [(0, 900), (.2, 420), (D, 260)], 1.) * .9 + soma(D, (.02, modos(.6, (640, 1180, 1930), (.2, .12, .06), (.09, .06, .04)), .5), (.18, tecido(.6, 3), .7))
def bandeira(D=.8): return sum(sopro(D, [(0, 0), (a, 0), (a + .008, g), (a + .07, .1), (a + .11, 0), (D, 0)], [(0, 900), (D, 600)], 1.1, .7) for a, g in zip(np.cumsum(rng.uniform(.06, .13, 6)), (1, .9, .75, .6, .4, .25)))
def lampadas(D=1.5): return soma(D, *[(rng.uniform(0, .30), modos(1.1, np.array((1, 2.32, 4.25, 6.6)) * f, (1, .5, .25, .1), (.22, .11, .05, .03)), rng.uniform(.3, 1)) for f in rng.uniform(1700, 3900, 7)])
def asas(D=2.6):
    y = vaz(D)
    for _ in range(11):
        a = rng.uniform(0, .35); p = rng.uniform(.085, .115); g = rng.uniform(.4, 1)
        for i in range(17): b = a + i * p * (1 + .012 * i); b < D - .1 and np.add.at(y, slice(N(b), N(b) + N(.07)), (sopro_curto() * g * np.exp(-i / 9.))[:y[N(b):N(b) + N(.07)].size])
    return y
_SC = []
def sopro_curto():
    if len(_SC) < 24: T = t(.07); fc = rng.uniform(500, 1300); _SC.append(bp(rng.normal(size=T.size), fc * .6, fc * 2.4, 1) * np.sin(np.pi * np.clip(T / .055, 0, 1)) ** 2 + hp(rng.normal(size=T.size), 3000, 1) * np.exp(-((T - .02) / .006) ** 2) * .25); return _SC[-1]
    return _SC[rng.integers(24)]
def papel(D=.6): return graos(D, 90, lambda: abs(rng.normal(.18, .13)), 1800, 9000, .0005, .004, 1.6) + .3 * sopro(D, [(0, 0), (.15, 1), (D, 0)], [(0, 1200), (D, 1800)], .8)
def trovao(perto, D=7.):
    T = t(D); y = np.zeros(T.size); at = 0.
    if perto > .6:
        for _ in range(9): a = rng.exponential(.09); i = N(a); m = N(.5); q = np.arange(m) / SR; y[i:i + m] += (lp(rng.normal(size=m), 7000 * perto) * np.exp(-q / rng.uniform(.01, .05)) * rng.uniform(.4, 1.2))
        y += hp(rng.normal(size=T.size), 1800) * np.exp(-T / .05) * .5
    for _ in range(int(9 + 7 * (1 - perto))): a = rng.exponential(.9 + 1.2 * (1 - perto)); d = rng.uniform(.25, 1.1); x = lp(rng.normal(size=T.size), rng.uniform(90, 260) + 340 * perto, 2); y += x * 3.4 * rng.uniform(.3, 1) * np.where(T > a, np.minimum(1, (T - a) / (.012 + .1 * (1 - perto))) * np.exp(-np.maximum(0, T - a) / d), 0) * (1 + .5 * lento(D, 9))
    y += lp(rng.normal(size=T.size), 62, 2) * 9 * np.exp(-T / 2.4) * np.clip(T / .3, 0, 1); return fade(satura(norma(y), 1.6), .001, 2.)
def nave(D=3.0, f=78.):
    T = t(D); v = np.tanh((T - D * .42) * 3.2); dop = 1 - .16 * v; x = sum(dente(f * r * dop) * g for r, g in ((1, .8), (1.503, .5), (2.01, .4), (3.02, .22))) ; x = lp(x, 900) + .3 * bp(x, 1400, 3600); s = sopro(D, [(0, 0), (D * .42, 1), (D, 0)], [(0, 700), (D * .42, 2300), (D, 420)], 1.); e = 1 / (1 + ((T - D * .42) / .34) ** 2); return (x * .55 + s * .9) * e * np.minimum(1, (D - T) / .3)
def splash(k, D=1.8): T = t(D); return (bp(rng.normal(size=T.size), 300, 7500) * np.exp(-T / (.08 + .14 * k)) * np.minimum(1, T / .006) + baque(D, 70, .09, 1.1 * k, 500) + bolhas(D, int(60 + 90 * k), lambda: .04 + rng.exponential(.28), 350, 2400) * .5 + graos(D, 160, lambda: .15 + rng.exponential(.32), 2500, 9000, .0005, .002, 2.) * .4)
def sino(f=196., D=7.): T = t(D); R = (.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166, 5.433, 6.796); A = (.55, .7, .62, .35, 1, .3, .32, .28, .3, .2, .12); d = (3.6, 2.6, 2.1, 1.5, 1.4, .8, .7, .6, .4, .25, .16); return modos(D, np.array(R) * f, A, d, .001) + modos(D, np.array(R) * f * 1.0022, A, d, .001) * .6 + bp(rng.normal(size=T.size), 900, 4200) * np.exp(-T / .012) * .5
def campainha(notas, D=1.9): return soma(D, *[(i * .21, modos(1.5, np.array((1, 2.0, 3.01, 4.8)) * midi(m), (1, .28, .12, .05), (.42, .22, .1, .05), .003), 1.) for i, m in enumerate(notas)])
# --- bichos
def assobio(pts, D, vib=0., harm=.12, sop=.02):
    T = t(D); a = np.array(pts); f = np.interp(T, a[:, 0], a[:, 1]); g = np.interp(T, a[:, 0], a[:, 2]); g = lp(g, 90, 1); p = 2 * np.pi * np.cumsum(f * (1 + vib * np.sin(2 * np.pi * 27 * T))) / SR; return (np.sin(p) + harm * np.sin(2 * p) + harm * .4 * np.sin(3 * p)) * g + sop * rng.normal(size=T.size) * g
def ave1(): return _canto(rng.uniform(3200, 4300), 7, (.05, .11), (.03, .09), .45)
def _canto(f0, n, dd, pp, var):
    P = [(0, f0, 0)]; a = .01
    for _ in range(n): d = rng.uniform(*dd); f = f0 * np.exp(rng.normal() * var * .5); P += [(a, f, 0), (a + d * .2, f * rng.uniform(.95, 1.25), 1), (a + d * .75, f * rng.uniform(.75, 1.2), .8), (a + d, f * .85, 0)]; a += d + rng.uniform(*pp)
    return assobio(P + [(a + .05, f0, 0)], a + .06)
def trilo(): f = rng.uniform(4000, 5200); P = [(0, f, 0)]; a = .01; k = int(rng.integers(11, 18)); [(P.extend([(a + i * .052, f * 1.12, 0), (a + i * .052 + .012, f * 1.1, .3 + .7 * i / k), (a + i * .052 + .036, f * .86, .6 * (.3 + .7 * i / k)), (a + i * .052 + .044, f * .84, 0)])) for i in range(k)]; return assobio(P, a + k * .052 + .05)
def melro(): P = [(0, 2100, 0)]; a = .01; [P.extend([(a + q, 2000 * 2 ** (n / 12), 0), (a + q + .03, 2000 * 2 ** (n / 12), 1), (a + q + d - .04, 2000 * 2 ** ((n + rng.normal() * .8) / 12), .9), (a + q + d, 2000 * 2 ** (n / 12), 0)]) for q, n, d in ((0, 0, .22), (.26, 5, .16), (.46, 3, .30), (.82, 8, .10), (.94, 12, .12))]; return assobio(P, 1.2, .004)
def mocho(D=1.9): return lp(assobio([(0, 372, 0), (.05, 380, .8), (.28, 372, .7), (.36, 366, 0), (.62, 372, 0), (.70, 384, 1), (1.2, 376, .8), (1.5, 360, 0), (D, 360, 0)], D, .006, .16, .03), 1500)
def gaivota(): P = [(0, 1100, 0)]; a = .01; [P.extend([(a + i * .34, 980, 0), (a + i * .34 + .05, 1500, 1), (a + i * .34 + .14, 1380, .9), (a + i * .34 + .27, 900, 0)]) for i in range(int(rng.integers(3, 6)))]; x = assobio(P, a + 5 * .34 + .1, .02, .5, .05); return pico(satura(x, 2.2), 2600, 7, 1.4)
# --- menu
def ui(f, D=.16, tau=.03, k=1.): return modos(D, (f, f * 2.76, f * 5.4), (1, .22, .07), (tau, tau * .5, tau * .25), .0012) * k + lp(rng.normal(size=N(D)), 2600) * np.exp(-t(D) / .002) * .12
def ui_escolhe(): return soma(.6, (0, ui(784, .5, .09), .8), (.055, ui(1175, .5, .13), .8))
def ui_volta(): return soma(.5, (0, ui(784, .4, .07), .8), (.055, ui(523, .4, .10), .8))
def ui_aba(): return soma(.3, (0, sopro(.22, [(0, 0), (.05, 1), (.22, 0)], [(0, 900), (.1, 2600), (.22, 1500)], .6), .5), (.03, ui(988, .2, .035), .6))
def ui_abre(): return soma(1.2, (0, sopro(.9, [(0, 0), (.2, 1), (.9, 0)], [(0, 300), (.3, 1300), (.9, 500)], .9), .5), (.02, ui(392, .9, .22), .5), (.09, ui(587, .9, .28), .5))
def ui_fecha(): return soma(1.0, (0, sopro(.8, [(0, 0), (.12, 1), (.8, 0)], [(0, 1200), (.3, 500), (.8, 250)], .9), .5), (.02, ui(587, .8, .16), .5), (.09, ui(392, .8, .22), .5))
def mudanca(D=3.6): return sopro(D, [(0, 0), (1.1, 1), (1.7, .7), (D, 0)], [(0, 160), (1.2, 1500), (D, 260)], 1., .9, .3) + soma(D, (.55, modos(3., (196, 294, 392, 588), (.5, .35, .3, .16), (1.1, .9, .7, .5), .25), .35))
S = lambda x, dB=0., a=.0005, b=.03: (fade(corta(np.asarray(x)), a, b), None, dB)
SONS = {}
def _v(nome, n, f, dB=0., **k):
    for i in range(n): SONS[f'{nome}{i + 1}'] = lambda f=f: S(f(), dB, **k)
_v('betao', 5, lambda: _dois(p_betao), -4); _v('metal', 4, lambda: _dois(p_metal), -4); _v('relva', 4, lambda: _dois(p_relva), -5); _v('neve', 4, lambda: _dois(p_neve), -4); _v('molha', 4, lambda: _dois(p_molha), -4)
_v('tecido', 4, lambda: tecido(.55, int(rng.integers(2, 5))), -6, b=.1); _v('descola', 2, descola, 0, b=.3); _v('acelera', 2, acelera, 0, b=.5); _v('estrondo', 1, estrondo, 3, b=1.); _v('aterra', 3, lambda: aterra(rng.uniform(58, 74)), -1, b=.1); _v('impacto', 2, impacto, 3, b=.6); _v('mao', 3, mao, -5); _v('raspa', 2, raspa, 0, b=.2); _v('vira', 2, viragem, -3, b=.1); _v('saida', 1, saida, 0, b=.4); _v('cai', 1, cai, -3, b=.3); _v('roda', 2, pirueta, -2, b=.1)
_v('chapa', 3, chapa, 0, b=.1); _v('alarme', 1, alarme, -5, b=.1); _v('toldo', 2, toldo, 0, b=.1); _v('pano', 2, bandeira, -4); _v('luz', 3, lampadas, -7, b=.2); _v('asas', 2, asas, -2, b=.3); _v('papel', 3, papel, -8, b=.1); _v('nave', 2, lambda: nave(3., rng.uniform(64, 96)), 0, b=.3); _v('agua', 3, lambda: splash(rng.uniform(.4, 1)), 0, b=.3); _v('sino', 1, sino, 0, b=1.5); _v('porta', 1, lambda: campainha((79, 76, 72)), -7, b=.3); _v('mono', 1, lambda: campainha((72, 79, 84, 91)), -8, b=.3)
_v('tperto', 2, lambda: trovao(1.), 4, b=1.); _v('tmeio', 2, lambda: trovao(.5), 2, b=1.); _v('tlonge', 1, lambda: trovao(.0), 0, b=1.)
_v('ave', 3, ave1, -10); _v('trilo', 1, trilo, -11); _v('melro', 1, melro, -10); _v('mocho', 1, mocho, -9); _v('gaivota', 2, gaivota, -9)
SONS.update(uimove=lambda: S(ui(1046, .12, .018), -12), uimuda=lambda: S(ui(880, .2, .045), -10), uiescolhe=lambda: S(ui_escolhe(), -9), uivolta=lambda: S(ui_volta(), -9), uiaba=lambda: S(ui_aba(), -9), uiabre=lambda: S(ui_abre(), -9, b=.2), uifecha=lambda: S(ui_fecha(), -9, b=.2), mudanca=lambda: S(mudanca(), -3, b=.6))
