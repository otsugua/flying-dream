# python3 tools/serra.py relevo.f32 src/serra.bin   (alturas com passo crescente, previsão pelos vizinhos, bytes separados, zlib)
import sys, zlib, numpy as np
h = np.fromfile(sys.argv[1], 'f4').reshape(768, 1536); q = np.round(1800 * np.log1p(np.maximum(h, 0) / 900)).astype('i4')
r = lambda a, i, j: np.roll(np.roll(a, i, 0), j, 1); p = q.copy(); p[:, 1:] -= q[:, :-1]; d = p.copy(); d[1:] -= p[:-1]; z = ((d << 1) ^ (d >> 31)).astype('u2')
b = zlib.compress((z & 255).astype('u1').tobytes() + (z >> 8).astype('u1').tobytes(), 9); open(sys.argv[2], 'wb').write(b); e = 900 * np.expm1(q / 1800) - h
print('%d KB, erro máximo %.2f m, acima de 1750 m: %.0f%%, acima de 2600 m: %.0f%%' % (len(b) // 1024, abs(e).max(), (h > 1750).mean() * 100, (h > 2600).mean() * 100))
