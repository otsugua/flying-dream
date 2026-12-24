#!/bin/bash
# As três partes do som, cada uma à parte, no mesmo voo: cenas.sh normal|eletrica|serra pasta
Q=$1; D=$2; for c in musica efeitos ambiente; do node tools/som/cena.mjs $Q $D/c-$Q-$c.wav $c & done; node tools/som/cena.mjs $Q $D/c-$Q.wav & wait
python3 - $D $Q <<'P'
import sys,numpy as np; from scipy.io import wavfile; from scipy import signal as sg
print('             '+' '.join(f'{n:>8s}' for n in ('parado','andar','voo','rápido','rasante','impacto','rua','chuva')))
for c in ('-musica','-efeitos','-ambiente',''):
    sr,x=wavfile.read(f'{sys.argv[1]}/c-{sys.argv[2]}{c}.wav'); x=x.T/32768.; K=sg.sosfilt(sg.butter(2,60,'high',fs=sr,output='sos'),x); h=((sg.sosfilt(sg.butter(1,1700,'high',fs=sr,output='sos'),K)*.58+K)**2).sum(0)
    print(f"{c or 'tudo':12s} "+' '.join(f'{-.69+10*np.log10(h[int(a*sr):int(b*sr)].mean()+1e-12):8.1f}' for a,b in ((1,5),(6,10),(17,24),(28,38),(41,46),(49,50),(51,55),(61,66)))+f'   pico {np.abs(x).max():.2f} no limite {(np.abs(x)>.999).sum()}')
P
