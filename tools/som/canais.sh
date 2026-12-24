#!/bin/bash
# Força de cada canal da partitura, para acertar a mistura: canais.sh epica|tecno pasta
Q=$1; D=$2; mkdir -p $D; [ $Q = epica ] && C="cor mel coro pi met per" M=1 || C="bo bat bf sint man eco" M=3
um() { node tools/som/ouve.mjs $1 $5/$1-$3-$4.wav 34 $2 "0:$4" 3 $3 >/dev/null; python3 - $5/$1-$3-$4.wav $3 $4 <<'P'
import sys,numpy as np; from scipy.io import wavfile; from scipy import signal as sg
sr,x=wavfile.read(sys.argv[1]); x=x.T/32768.; x=x[:,sr*4:]; K=sg.sosfilt(sg.butter(2,60,'high',fs=sr,output='sos'),x); h=sg.sosfilt(sg.butter(1,1700,'high',fs=sr,output='sos'),K)*.58+K; print(f"{sys.argv[2]:5s} i={sys.argv[3]}: {-.69+10*np.log10((h**2).sum(0).mean()+1e-12):6.1f} LUFS")
P
}; export -f um; for i in .1 .5 .95; do for c in $C; do echo "$Q $M $c $i $D"; done; done | xargs -P 4 -L 1 bash -c 'um $0 $1 $2 $3 $4' | sort
