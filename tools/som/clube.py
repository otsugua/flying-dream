"""Música das discotecas: um ciclo de house para a cidade normal e um de techno para a Elétrica. Compostos e sintetizados aqui, do zero."""
from base import *
from techno import bombo, prato, palma, aro, super, acorde, ferro, tom, _sala, ribombo
def volta_(D, partes):
    """soma notas estéreo num ciclo: a cauda do fim ouve-se no princípio"""
    n = N(D); y = np.zeros((2, n))
    for at, x, g, p in partes:
        x = (np.atleast_2d(x) if np.ndim(x) == 2 else pan(x, p)) * g; i = N(at) % n
        while x.shape[1]: m = min(n - i, x.shape[1]); y[:, i:i + m] += x[:, :m]; x = x[:, m:]; i = 0
    return y
def respira(D, B, fundo, volta):
    """o bombo empurra o resto para baixo"""
    T = np.arange(N(D)) / SR % B; return 1 - fundo * np.exp(-T / volta) * np.minimum(1, T / .004 + .3)
def cheio(D, x, h, k):
    """reverberação que dá a volta ao ciclo"""
    n = N(D); w = np.zeros((2, n))
    for c in range(2): r = sg.fftconvolve(x[c], h[c]); r = np.pad(r, (0, -r.size % n)).reshape(-1, n).sum(0); w[c] = r
    return x + k * w
def eco(D, x, d, k, n=5):
    y = x.copy(); e = x
    for i in range(n): e = np.roll(e[::-1], N(d), 1) * k; e = np.array([lp(np.tile(c, 2), 4600, 1)[c.size:] for c in e]); y += e
    return y
def brilha(x): return x + .5 * np.array([hp(np.tile(c, 2), 3500, 1)[c.size:] for c in x])
def voz(f0, f1, s, F):
    """vogal cantada: dente de serra por três formantes"""
    T = t(s); q = f0 + (f1 - f0) * np.clip((T - s * .15) / (s * .3), 0, 1); x = dente(midi(q) * (1 + .006 * np.sin(2 * np.pi * 5.6 * T) * np.clip(T / .2, 0, 1))) + .25 * rng.normal(size=T.size) * np.exp(-T / .05); return fade(sum(bp(x, f * .88, f * 1.12) * a for f, a in F) * np.exp(-T / (s * .55)), .012, .06)
AH = ((760, 1.), (1220, .6), (2600, .30)); OH = ((520, 1.), (880, .55), (2450, .18))
def teclas(notas, s, v=1.):
    """acorde de piano elétrico com corpo de órgão"""
    T = t(s + .12); y = 0
    for m in notas: f = midi(m); y = y + np.sin(2 * np.pi * f * T + 1.7 * v * np.exp(-T / .10) * np.sin(2 * np.pi * f * T)) * np.exp(-T / .38) + .34 * np.sin(4 * np.pi * f * T) * np.exp(-T / .16) + .16 * np.sin(6 * np.pi * f * T) * np.exp(-T / .07)
    return fade(satura(y / len(notas) * 1.5, 1.6), .002, .09)
def casa():
    B = 60 / 124; D = 64 * B; bo = bombo(.42, 190., 49.); ch = [prato(.09, .020) for _ in range(4)]; ab = prato(.30, .085, 6800., .7, .15); pa = [palma() for _ in range(3)]; rm = aro(); rd = prato(.6, .20, 6200., .3); P, S, H = [], [], []
    # quatro acordes de fá menor, dois compassos cada: fá menor 9, ré bemol maior 7, si bemol menor 9, dó sétima alterada
    A = [([56, 60, 63, 67], 29), ([56, 60, 65, 68], 37), ([53, 56, 60, 65, 68], 34), ([52, 58, 63, 67], 36)]
    for i in range(64):
        if i < 61: P.append((i * B, bo, .80, 0)) # nos últimos três tempos o bombo cala-se, para voltar em força
        S.append(((i + .5) * B, ab, .24 if i % 16 != 15 else .30, .12)); i % 2 and S.append((i * B, pa[i // 2 % 3], .40, 0))
        for q in range(4): S.append(((i + q / 4 + (.030 if q % 2 else 0)) * B, ch[(i + q) % 4], (.05, .10, .07, .12)[q] * rng.uniform(.85, 1.1), -.35 if q % 2 else .3))
        if i >= 32: S.append((i * B, rd, .10, -.2))
        if i % 8 in (1, 6): S.append(((i + .75) * B, rm, .13, .45))
        if i % 16 == 15: [S.append(((i + k / 4) * B, pa[k % 3], .16 + .05 * k, 0)) for k in (1, 2, 3)]
    for c in range(8):
        v, r = A[c % 4]; c0 = c * 8
        for b, o, l in ((.5, 0, .45), (1.25, 0, .22), (1.75, 12, .30), (2.5, 0, .45), (3.25, 7, .22), (3.75, 10, .22), (4.5, 0, .45), (5.25, 0, .22), (5.75, 12, .30), (6.5, 3, .30), (7.0, 5, .30), (7.5, 7, .35)):
            f = midi(r + o); s = l * B + .05; T = t(s); x = np.sin(2 * np.pi * f * T) + .95 * lp(dente(np.full(T.size, f)), 1100, 2) * np.exp(-T / .20); P.append(((c0 + b) * B, fade(satura(x, 1.5), .003, .03), .30, 0))
        for b, l, g in ((0, .30, 1.), (.75, .16, .7), (1.5, .30, .9), (2.75, .16, .7), (3.5, .28, .85), (4.75, .16, .7), (5.5, .30, .9), (6.25, .16, .6), (7, .22, .75)): H.append(((c0 + b) * B, teclas(v, l * B + .10, g), .30 * g, -.18 if int(b * 4) % 2 else .18))
        for m in v: H.append((c0 * B, sum(np.array([fade(lp(x, 900 + 500 * (c % 4), 2), .5, 1.)]) for x in super(midi(m), 8 * B + .8, 5, 13.)) if 0 else np.array([fade(lp(x, 760 + 420 * (c > 3), 2), .45, .9) for x in super(midi(m), 8 * B + .8, 5, 13.)]), .085, 0))
    # vozes cortadas e a linha de sinos da segunda metade
    for b, a, z, l, F in ((6.5, 67, 68, .5, AH), (7.25, 68, 67, .5, OH), (14.5, 72, 70, .7, AH), (22.5, 67, 65, .5, OH), (23.25, 65, 67, .5, AH), (30.5, 63, 65, .9, AH)):
        for k in (0, 32): H.append(((b + k) * B, voz(a, z, l * B * 2, F), .34, .3 if b % 2 else -.3))
    M = [(0, 79), (.75, 80), (1.5, 75), (3, 72), (4.5, 75), (5.25, 79), (8, 77), (8.75, 80), (9.5, 84), (11, 80), (13, 77), (16, 77), (16.75, 80), (17.5, 77), (19, 75), (20.5, 72), (21.25, 75), (24, 76), (24.75, 79), (25.5, 82), (27, 79), (28.5, 75), (30, 76)]
    for b, m in M: T = t(.9); f = midi(m); H.append(((32 + b) * B, fade(np.sin(2 * np.pi * f * T + 1.1 * np.exp(-T / .12) * np.sin(2 * np.pi * f * 3 * T)) * np.exp(-T / .24), .002, .1), .15, .25))
    h = volta_(D, H); h = eco(D, h, .75 * B, .30, 4); h = cheio(D, h, _sala(1.5, 6000), .16); d = respira(D, B, .62, .13); s = cheio(D, volta_(D, S), _sala(.8, 7500), .08); y = volta_(D, P); return satura((y * .92 + np.array([hp(np.tile(c, 2), 130, 2)[N(D):] for c in h]) * d * 2.5 + brilha(s) * 1.9) * .52, 1.7)
def cave():
    B = 60 / 134; D = 64 * B; bo = bombo(.5, 215., 45.); ch = [prato(.08, .017, 8000., .8) for _ in range(4)]; ab = prato(.34, .09, 6500., .7, .18); pa = palma(); rb = ribombo(B); P, S, H = [], [], []; fe = [ferro(f, r, i, .5, w) for f, r, i, w in ((277.2, 1.41, 3.4, .10), (415.3, 2.76, 2.2, .07), (155.6, 3.33, 4.4, .14))]
    for i in range(64):
        
        if i < 56: P.append((i * B, bo, .78, 0)); P.append((i * B, rb, .30, 0)) # dois compassos sem bombo antes de recomeçar
        S.append(((i + .5) * B, ab, .22, 0)); i % 4 == 2 and i >= 16 and S.append((i * B, pa, .30, 0))
        for q in range(4): S.append(((i + q / 4) * B, ch[(i * 3 + q) % 4], (.04, .10, .0, .13)[q], .4 if q == 3 else -.3))
        for q, k, g in ((3, 0, .20), (6, 1, .15), (11, 0, .16), (14, 2, .22)):
            if i % 4 == q // 4: S.append(((i + q % 4 / 4) * B, fe[k], g * (1 if i >= 8 else .5), (-.5, .5, .1)[k]))
        if i % 16 > 13: [S.append(((i + q / 4) * B, tom(98 - 12 * q), .22, .4 - .25 * q)) for q in range(4)]
    # linha ácida de dezasseis passos em dó sustenido frígio, com o filtro a abrir e a fechar ao longo do ciclo
    L = [(37, 1), (37, 0), (49, 0), (38, 1), (0, 0), (37, 0), (44, 1), (37, 0), (40, 0), (0, 0), (37, 1), (50, 0), (49, 0), (0, 0), (38, 1), (37, 0)]; n = N(D); F = np.zeros(n); G = np.zeros(n); C = np.zeros(n); pas = B / 4; u = -1
    for k in range(256):
        m, ac = L[k % 16]; m = m + (3 if 128 <= k < 192 and m else 0); a, b = N(k * pas), min(n, N((k + 1) * pas)); T = np.arange(b - a) / SR; ab_ = .5 - .5 * np.cos(2 * np.pi * k / 256)
        if m: f = midi(m); F[a:b] = f if u < 0 or not ac else f + (u - f) * np.exp(-T / .018); u = f; G[a:b] = np.minimum(1, T / .003) * np.interp(T, [0, pas * .72, pas * .95], [1, .62, 0]) * (1.25 if ac else .85); C[a:b] = 240 + (420 + 2500 * ab_) * np.exp(-T / (.075 if ac else .045)) * (1.35 if ac else 1)
        else: F[a:b] = u; C[a:b] = 240
    x = dente(np.maximum(F, 20)); x = svf(x * .8, np.clip(C, 60, 9000), 5.2); x = satura(x * G * .9, 2.4); H.append((0, x, .30, 0))
    # punhaladas menores e um manto escuro
    for c in range(8):
        n3 = [(49, 52, 56, 61), (49, 52, 56, 61), (50, 54, 57, 62), (49, 52, 56, 59)][c // 2 % 4]
        for b in ((2.5, 5.75) if c % 2 else (.75, 2.5, 6.5)): H.append(((c * 8 + b) * B, acorde(n3, .5, .11, 3600., 300.), .26, 0))
        for m in n3[:3]: H.append((c * 8 * B, np.array([fade(lp(q, 420 + 60 * c, 2), .6, .9) for q in super(midi(m - 12), 8 * B + .8, 5, 17.)]), .10, 0))
    for b, l, g in ((30, 2, .16), (56, 8, .24)): T = t(l * B); H.append((b * B, np.array([bp(rng.normal(size=T.size), 900, 7000) for _ in range(2)]) * (T / l / B) ** 2.2, g, 0))
    for q in range(16): S.append(((60 + q / 4) * B, pa, .05 + .015 * q, 0))
    h = volta_(D, H); h = eco(D, h, .75 * B, .34, 4); h = cheio(D, h, _sala(2.2, 5200), .15); d = respira(D, B, .55, .10); s = cheio(D, volta_(D, S), _sala(1.1, 7000), .13); y = volta_(D, P); return satura((y * .95 + np.array([hp(np.tile(c, 2), 120, 2)[N(D):] for c in h]) * d * 2.3 + brilha(s) * 2.0) * .54, 1.9)
L = lambda f: (lambda: (f(), 'ciclo', 0))
SONS = dict(casa=L(casa), cave=L(cave))
