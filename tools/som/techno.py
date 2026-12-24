"""Os instrumentos da banda sonora da Elétrica: bombo, graves, metais, palmas, acordes e sintetizadores."""
from base import *
def _sala(rt=1.6, br=5200): semente(23); return sala(rt * 1.25, rt, .008, br, .8)
def bombo(D=.55, alto=205., f=43.65, cl=1.):
    T = t(D); q = f + (alto - f) * np.exp(-T / .021) + 60 * np.exp(-T / .07); y = np.sin(2 * np.pi * np.cumsum(q) / SR) * np.interp(T, [0, .0015, .12, .30, D], [0, 1, .85, .28, 0]); y = satura(y, 2.6); y += cl * (hp(rng.normal(size=T.size), 2500) * np.exp(-T / .0022) * .14 + bp(rng.normal(size=T.size), 700, 2600) * np.exp(-T / .006) * .10); return y
def ribombo(D):
    """o grave que rola entre os bombos: o próprio bombo, passado por uma sala e cortado"""
    k = bombo(.5, cl=.2); h = sala(1.6, 1.3, .004, 1500, 1.6)[0]; x = np.zeros(N(D * 3)); 
    for i in range(3): j = N(i * D); x[j:j + k.size] += k[:x.size - j]
    y = sg.fftconvolve(x, h)[N(2 * D):N(3 * D)]; y = lp(np.tile(satura(norma(y), 3.2), 2), 118, 3)[N(D):]; y = hp(np.tile(y, 2), 34, 2)[N(D):N(2 * D)]; T = np.arange(y.size) / SR / D; return y * np.clip((T - .12) / .22, 0, 1) ** 1.3 * np.interp(T, [0, .9, 1], [1, 1, 0])
METAL = (205.3, 304.4, 369.6, 522.7, 540., 800.)
def prato(D, tau, corte=7000., corpo=.6, abre=0.):
    T = t(D); x = sum(np.sign(np.sin(2 * np.pi * f * 1.9 * T + rng.uniform(0, 6))) for f in METAL); x = bp(x, 5200, 13500, 2) * .5 + hp(rng.normal(size=T.size), corte, 2) * corpo; e = np.exp(-T / tau) if not abre else np.interp(T, [0, .004, abre, D], [0, 1, .55, 0]) ** 1.5; return x * e * np.minimum(1, T / .0006)
def palma(D=.42):
    T = t(D); e = sum(np.where(T >= a, np.exp(-(T - a) / .007), 0) for a in (0, .0105, .021)) + np.where(T >= .030, np.exp(-(T - .030) / .085), 0) * .9; x = np.array([bp(rng.normal(size=T.size), 850, 2600) + .35 * hp(rng.normal(size=T.size), 3200) for _ in range(2)]) * e; return reverbera(x, _sala(.7, 7000), .35, .25)
def aro(D=.16): T = t(D); return satura(modos(D, (420, 1130, 1760, 2380), (1, .8, .6, .4), (.018, .014, .010, .008)) + hp(rng.normal(size=T.size), 3000) * np.exp(-T / .004) * .4, 1.6)
def ferro(f, r, i, D=.7, tau=.16): T = t(D); m = np.sin(2 * np.pi * f * r * T) * i * np.exp(-T / (tau * .7)); return reverbera(np.sin(2 * np.pi * f * T + m) * np.exp(-T / tau) * np.minimum(1, T / .001), _sala(1.6, 6000), .35, .5)
def super(f0, s, n=7, det=13., est=.9):
    T = t(s); L = np.zeros((2, T.size))
    for i in range(n): c = (i / (n - 1) * 2 - 1); L += pan(dente(np.full(T.size, f0 * 2 ** (c * det / 1200))), c * est * (1 if i % 2 else -1))
    return L / np.sqrt(n)
def reese(m, D=1.0): f = midi(m); T = t(D); x = sum(dente(np.full(T.size, f * 2 ** (c / 1200))) for c in (-9, 0, 8.5)) * .5 + np.sin(2 * np.pi * f * T) * .9; return fade(x, .003, .02)
def serra(m, D=1.2): f = midi(m); return fade(dente(np.full(N(D), f)), .002, .02)
def acorde(notas, D=.62, tau=.13, c0=5200., c1=380.):
    T = t(D); x = sum(super(midi(m), D, 5, 11.) for m in notas); fc = c1 + c0 * np.exp(-T / (tau * .55)); y = np.zeros_like(x)
    # três filtros fixos que se cruzam: mais leve do que um que varia, e igual ao ouvido
    F = np.geomspace(c1, c1 + c0, 7); P = np.interp(np.log(fc), np.log(F), np.arange(7))
    for k, f in enumerate(F): y += lp(x, f, 4) * np.clip(1 - np.abs(P - k), 0, 1)
    return satura(y * .5, 1.4) * np.exp(-T / tau) * np.minimum(1, T / .002)
def dedilha(m, D=.7): return reverbera(acorde((m,), D, .15, 7000., 500.), _sala(1.4, 7000), .16, .0)
def manto(m, s=3.3):
    D = s + 1.55; f = midi(m); T = t(D); L = np.zeros((2, T.size))
    for i in range(9): c = i / 4 - 1; L += pan(dente(f * 2 ** ((c * 15 + 5 * lento(D, .8)) / 1200) * (2 if i in (3, 7) else 1)) * (.5 if i in (3, 7) else 1), c * (1 if i % 2 else -1))
    L += .10 * np.array([bp(rng.normal(size=T.size), 500, 4200) for _ in range(2)]); mv = 1 + .35 * lento(D, .7); L = lp(L, 700, 2) + .4 * lp(L, 2400, 2) * mv; x = reverbera(L * np.minimum(1, T / .5), _sala(2.6, 4200), .5, 0.); return (*laco(x, 1.5, s, 1.), m)
def sirene(m=65, s=3.3):
    """uma nota longa e nervosa, em FM, para as quebras"""
    D = s + 1.3; T = t(D); f = midi(m) * 2 ** (.18 * np.sin(2 * np.pi * T * 5.1) * np.clip(T, 0, 1) / 12); p = 2 * np.pi * np.cumsum(f) / SR; x = np.sin(p + 2.2 * np.sin(p * .5) * (1 + .5 * np.sin(2 * np.pi * .5 * T)) + .8 * np.sin(p * 3.01)); x = reverbera(lp(x, 3400) * np.minimum(1, T / .4), _sala(2.4, 5200), .8, 0.); return (*laco(x, 1.2, s, .7), m)
def sobe(D=3.7): T = t(D); x = np.array([rng.normal(size=T.size) for _ in range(2)]); F = np.geomspace(300, 9000, 9); P = np.interp(T, [0, D * .97, D], [0, 8, 8]); y = sum(bp(x, f * .7, min(f * 1.5, 16000), 1) * np.clip(1 - np.abs(P - k), 0, 1) for k, f in enumerate(F)); y += .25 * super(110, D, 5, 22) * 0; return y * np.interp(T, [0, D * .97, D * .985, D], [.02, 1, .6, 0]) ** 1.7
def queda(D=3.2): T = t(D); q = 31 + 90 * np.exp(-T / .16); x = satura(np.sin(2 * np.pi * np.cumsum(q) / SR) * np.exp(-T / .75), 2.) + lp(rng.normal(size=T.size), 2600) * np.exp(-T / .10) * .5; return reverbera(x, _sala(2.4, 3600), .5, .4)
def tom(f): T = t(.5); return satura(np.sin(2 * np.pi * np.cumsum(f * (1 + .8 * np.exp(-T / .03))) / SR) * np.exp(-T / .12), 1.8) + bp(rng.normal(size=T.size), 400, 1800) * np.exp(-T / .01) * .12
S = lambda x, m=0, a=.0005, b=.02: (fade(x, a, b), None, m)
BPM = 130.; TEMPO = 60 / BPM
SONS = dict(bo=lambda: S(bombo()), rib=lambda: S(ribombo(TEMPO), 29, .001, .004), hf=lambda: S(prato(.11, .024)), hf2=lambda: S(prato(.10, .017, 8200., .8)), ha=lambda: S(prato(.42, .1, 6500., .7, .2)), rd=lambda: S(prato(.7, .22, 6000., .30)), pl=lambda: S(palma()), ar=lambda: S(aro()), fe1=lambda: S(ferro(311.1, 1.41, 3.2)), fe2=lambda: S(ferro(523.25, 2.76, 2.1, .6, .10)), fe3=lambda: S(ferro(174.6, 3.33, 4.5, .9, .2)), fe4=lambda: S(ferro(830.6, 1.19, 1.6, .5, .07)), to1=lambda: S(tom(87.3)), to2=lambda: S(tom(130.8)), sobe=lambda: S(sobe(), 0, .01, .02), queda=lambda: S(queda(), 0, .0005, .6), si=lambda: sirene(), ac1=lambda: S(acorde((53, 56, 60, 63)), 53), ac2=lambda: S(acorde((49, 53, 56, 60)), 49), se29=lambda: S(serra(29), 29), se41=lambda: S(serra(41), 41), re29=lambda: S(reese(29), 29), re36=lambda: S(reese(36), 36))
for _m in (53, 60, 67, 74, 81): SONS[f'de{_m}'] = lambda m=_m: S(dedilha(m), m, .0005, .15)
for _m in (41, 48, 55, 62, 69): SONS[f'ma{_m}'] = lambda m=_m: manto(m)
