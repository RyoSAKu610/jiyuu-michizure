# PV用BGM＋効果音（120BPM、53秒）。すべて数式で合成。
import numpy as np
from scipy.signal import butter, lfilter, fftconvolve
import wave

SR = 44100
DUR = 53.0
N = int(SR * DUR)
L = np.zeros(N); Rr = np.zeros(N)
rng = np.random.default_rng(7)

def nf(name):  # 音名→周波数
    names = {'C':-9,'C#':-8,'Db':-8,'D':-7,'D#':-6,'Eb':-6,'E':-5,'F':-4,'F#':-3,'Gb':-3,'G':-2,'G#':-1,'Ab':-1,'A':0,'A#':1,'Bb':1,'B':2}
    n, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((names[n] + (o - 4) * 12) / 12)

def add(sig, t0, gain=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= N: return
    seg = sig[: max(0, N - i0)]
    lg = gain * np.sqrt((1 - pan) / 2) * 1.414; rg = gain * np.sqrt((1 + pan) / 2) * 1.414
    L[i0:i0 + len(seg)] += seg * lg; Rr[i0:i0 + len(seg)] += seg * rg

def tt(d): return np.arange(int(d * SR)) / SR
def env(t, a=0.005, d=0.3, s=0.0, rel=None, dur=None):
    e = np.minimum(1, t / max(a, 1e-4))
    e *= s + (1 - s) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4))
    if rel and dur: e *= np.clip((dur - t) / rel, 0, 1)
    return e
def lp(x, fc, order=2):
    b, a = butter(order, min(0.99, fc / (SR / 2)), 'low'); return lfilter(b, a, x)
def hp(x, fc, order=2):
    b, a = butter(order, min(0.99, fc / (SR / 2)), 'high'); return lfilter(b, a, x)
def bp(x, lo, hi):
    b, a = butter(2, [lo / (SR / 2), min(0.99, hi / (SR / 2))], 'band'); return lfilter(b, a, x)

# ---------- 楽器 ----------
def musicbox(f, d=1.6):
    t = tt(d); return (np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*f*2.003*t)*np.exp(-t*6) + 0.12*np.sin(2*np.pi*f*4.01*t)*np.exp(-t*9)) * env(t, 0.002, 0.55)
def piano(f, d=2.2, bright=1.0):
    t = tt(d); s = np.zeros_like(t)
    for h, a, dec in [(1, 1, 1.2), (2, 0.45*bright, 2.6), (3, 0.22*bright, 4), (4, 0.1*bright, 6)]:
        s += a * np.sin(2*np.pi*f*h*t*(1+0.0004*h)) * np.exp(-t*dec)
    return s * np.minimum(1, t/0.004) * np.clip((d - t) / 0.15, 0, 1)
def pad(freqs, d, a=0.6, cutoff=1800):
    t = tt(d); s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.006, 0, 0.0055):
            ph = (f*(1+det)*t) % 1.0; s += (2*ph - 1)
    s = lp(s / (len(freqs)*3), cutoff, 2)
    e = np.minimum(1, t / a) * np.clip((d - t) / 0.6, 0, 1)
    return s * e
def square(f, d, vib=0.004):
    t = tt(d); fm = f * (1 + vib*np.sin(2*np.pi*5.5*t)*np.minimum(1, t/0.15)); ph = np.cumsum(fm) / SR
    s = sum(np.sin(2*np.pi*k*ph)/k for k in (1, 3, 5, 7, 9))
    return s * env(t, 0.006, 0.22, 0.55) * np.clip((d - t)/0.04, 0, 1)
def flute(f, d):
    t = tt(d); fm = f*(1+0.005*np.sin(2*np.pi*5*t)*np.minimum(1, t/0.3)); ph = np.cumsum(fm)/SR
    s = np.sin(2*np.pi*ph) + 0.18*np.sin(4*np.pi*ph) + 0.03*rng.standard_normal(len(t))
    return s * np.minimum(1, t/0.08) * np.clip((d - t)/0.25, 0, 1)
def bass(f, d=0.45):
    t = tt(d); ph = (f*t) % 1.0; s = lp(2*ph-1, 500, 2) + 0.6*np.sin(2*np.pi*f*t)
    return s * env(t, 0.004, 0.25, 0.3) * np.clip((d - t)/0.03, 0, 1)
def kick(g=1.0):
    t = tt(0.45); f = 45 + 95*np.exp(-t*28); ph = np.cumsum(f)/SR
    return (np.sin(2*np.pi*ph)*np.exp(-t*7) + 0.3*rng.standard_normal(len(t))*np.exp(-t*120)) * g
def snare():
    t = tt(0.3); n = bp(rng.standard_normal(len(t)), 1200, 7000)*np.exp(-t*18); tone = np.sin(2*np.pi*190*t)*np.exp(-t*25)
    return n*0.9 + tone*0.5
def hat(o=False):
    t = tt(0.25 if o else 0.06); return hp(rng.standard_normal(len(t)), 7000, 2)*np.exp(-t*(12 if o else 70))*0.5
def crash(d=2.2):
    t = tt(d); return hp(rng.standard_normal(len(t)), 4500, 2)*np.exp(-t*1.8)*0.7
def boom(d=2.0, f0=55):
    t = tt(d); ph = np.cumsum(f0*(1+1.5*np.exp(-t*6)))/SR
    return np.sin(2*np.pi*ph)*np.exp(-t*1.6) + lp(rng.standard_normal(len(t)), 300)*np.exp(-t*3)*1.2
def riser(d, f0=300, f1=8000):
    t = tt(d); n = rng.standard_normal(len(t)); out = np.zeros_like(t); seg = int(0.05*SR)
    for i in range(0, len(t), seg):
        fc = f0 * (f1/f0) ** (i/len(t)); out[i:i+seg] = bp(n[i:i+seg+2000], max(100, fc*0.6), min(19000, fc*1.4))[:len(out[i:i+seg])]
    return out * (t/d)**2
def sweep_down(d, f0=900, f1=50):
    t = tt(d); f = f0*(f1/f0)**(t/d); ph = np.cumsum(f)/SR
    return (np.sin(2*np.pi*ph)*0.6 + lp(rng.standard_normal(len(t)), 900)*0.5) * np.minimum(1, t/0.05) * np.clip((d-t)/0.3, 0, 1)
def clank(f):
    t = tt(0.9); s = sum(np.sin(2*np.pi*f*r*t)*np.exp(-t*(5+3*k)) for k, r in enumerate([1, 2.76, 5.4, 8.93]))
    return s*np.minimum(1, t/0.001)*0.4
def growl(d):
    t = tt(d); f = 70*(1 - 0.25*t/d); ph = np.cumsum(f*(1+0.08*np.sin(2*np.pi*9*t)))/SR
    s = lp(2*(ph % 1.0)-1, 600) + 0.5*lp(rng.standard_normal(len(t)), 400)
    return s*np.minimum(1, t/0.4)*np.clip((d-t)/0.5, 0, 1)

# ---------- 0–8 序章 ----------
add(pad([nf('A3'), nf('C4'), nf('E4')], 3.2, 0.8), 0.0, 0.16)
add(pad([nf('F3'), nf('A3'), nf('C4')], 3.2, 0.3), 3.0, 0.17)
for t0, n in [(0.25, 'A5'), (0.75, 'C6'), (1.25, 'E6'), (1.75, 'D6'), (2.25, 'C6'), (2.7, 'E6')]: add(musicbox(nf(n)), t0, 0.16, 0.2)
add(riser(3.0, 200, 6000), 3.0, 0.22); add(lp(rng.standard_normal(int(3*SR)), 120)*np.linspace(0, 1, int(3*SR))**2, 3.0, 0.9)
add(boom(2.2, 48), 6.0, 0.9); add(crash(2.0), 6.0, 0.35)
add(pad([nf('G3'), nf('B3'), nf('D4')], 2.1, 0.4), 6.0, 0.14)
for t0, n in [(6.45, 'G5'), (6.8, 'B5'), (7.15, 'D6'), (7.5, 'G6')]: add(musicbox(nf(n), 1.2), t0, 0.15, -0.2)
for k in range(16): add(snare(), 7.0 + k*1.0/16, 0.05 + 0.25*(k/16)**2)

# ---------- 8–24 実話モンタージュ ----------
BEAT = 0.5
prog = [('A', ['A3', 'C4', 'E4']), ('F', ['F3', 'A3', 'C4']), ('C', ['C4', 'E4', 'G4']), ('G', ['G3', 'B3', 'D4'])]
root = {'A': 'A1', 'F': 'F1', 'C': 'C2', 'G': 'G1'}
for bar in range(8):
    t0 = 8 + bar*2; name, ch = prog[bar % 4]
    add(pad([nf(x) for x in ch], 2.05, 0.05, 2600), t0, 0.12)
    for b in range(4):
        add(kick(), t0 + b*BEAT, 0.55)
        if b % 2 == 1: add(snare(), t0 + b*BEAT, 0.3)
    for e in range(8): add(hat(e % 2 == 1 and e == 7), t0 + e*BEAT/2, 0.22 if e % 2 else 0.14, 0.3)
    r = nf(root[name])
    for e in range(8): add(bass(r * (2 if e % 2 else 1), 0.24), t0 + e*BEAT/2, 0.32)
    if bar in (1, 2, 3, 4, 5, 6): add(crash(1.0), t0, 0.08)
hook = [
    ['A4', 'C5', 'E5', None, 'E5', 'D5', 'C5', None], ['F4', 'A4', 'C5', None, 'C5', 'D5', 'E5', None],
    ['G4', 'C5', 'E5', 'G5', None, 'E5', 'D5', 'C5'], ['B4', 'D5', 'G5', None, 'F5', 'E5', 'D5', None],
    ['A5', None, 'G5', 'E5', None, 'C5', 'D5', 'E5'], ['F5', None, 'E5', 'C5', None, 'A4', 'C5', 'F5'],
    ['E5', 'G5', 'C6', None, 'B5', 'G5', 'E5', 'G5'], ['B4', 'C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5'],
]
for bar, notes in enumerate(hook):
    for e, n in enumerate(notes):
        if n: add(square(nf(n), 0.24), 8 + bar*2 + e*0.25, 0.085, -0.15)
add(riser(2.0, 400, 10000), 22.0, 0.3)
for k in range(8): add(snare(), 23.0 + k*0.125, 0.12 + 0.05*k)

# ---------- 24–28 蹂躙！ ----------
add(boom(2.5, 42), 24.0, 1.0); add(crash(2.5), 24.0, 0.5); add(growl(1.6), 24.0, 0.5)
for f in ['A2', 'E3', 'A3']: add(lp(np.sign(np.sin(2*np.pi*nf(f)*tt(2.0)))*env(tt(2.0), 0.005, 0.8, 0.5), 2200), 24.0, 0.09)
for f in ['F2', 'C3', 'F3']: add(lp(np.sign(np.sin(2*np.pi*nf(f)*tt(1.0)))*env(tt(1.0), 0.005, 0.5, 0.5), 2200), 26.0, 0.09)
for f in ['G2', 'D3', 'G3']: add(lp(np.sign(np.sin(2*np.pi*nf(f)*tt(1.0)))*env(tt(1.0), 0.005, 0.5, 0.5), 2200), 27.0, 0.1)
for b in range(16):
    add(kick(), 24 + b*0.25, 0.5 if b % 2 == 0 else 0.3)
    if b % 4 == 2: add(snare(), 24 + b*0.25, 0.35)
    add(hat(), 24 + b*0.25 + 0.125, 0.18, 0.4)
for t0, n in [(24.0, 'A5'), (24.5, 'C6'), (25.0, 'E6'), (25.5, 'A6'), (26.0, 'F6'), (26.5, 'E6'), (27.0, 'D6'), (27.5, 'B5')]: add(square(nf(n), 0.45, 0.008), t0, 0.08)
for t0 in (24.42, 24.84, 25.26, 25.68, 26.1, 26.52, 26.94, 27.36): add(boom(0.5, 60), t0, 0.35)   # 内なる恐竜の足音

# 28.0 で全部止める
cut = int(28.0*SR); L[cut:] = 0; Rr[cut:] = 0
fade = int(0.02*SR); L[cut-fade:cut] *= np.linspace(1, 0, fade); Rr[cut-fade:cut] *= np.linspace(1, 0, fade)

# ---------- 28–38 転落 ----------
add(growl(2.4), 28.15, 0.55)
dr = tt(9.5); drone = (np.sin(2*np.pi*nf('A1')*dr) + 0.7*np.sin(2*np.pi*nf('A#1')*dr)) * (0.6+0.4*np.sin(2*np.pi*0.7*dr)) * np.minimum(1, dr/1.0) * np.clip((9.5-dr)/1.5, 0, 1)
add(lp(drone, 400), 28.3, 0.22)
for k in range(9): add(boom(0.5, 50), 28.6 + k*0.95, 0.35); add(boom(0.4, 45), 28.6 + k*0.95 + 0.22, 0.2)
add(pad([nf('A3'), nf('C4'), nf('F4')], 2.6, 0.6, 1200), 30.5, 0.1)
for k in range(18): add(clank(rng.uniform(1400, 3600)), 30.5 + k*0.14 + rng.uniform(0, 0.08), 0.18, rng.uniform(-0.8, 0.8))
add(boom(1.8, 40), 33.0, 0.8); add(hp(rng.standard_normal(int(0.6*SR)), 1500)*np.exp(-tt(0.6)*6), 33.0, 0.35)
add(sweep_down(2.0, 900, 40), 34.5, 0.5)
for t0, n in [(36.6, 'E6'), (37.0, 'A5'), (37.35, 'C6'), (37.7, 'B5')]: add(musicbox(nf(n), 2.0), t0, 0.17, rng.uniform(-0.5, 0.5))

# ---------- 38–53 再会 ----------
ch2 = [(38, 2, ['F3', 'A3', 'C4', 'F4']), (40, 2, ['G3', 'B3', 'D4', 'G4']), (42, 1, ['E3', 'G3', 'B3', 'E4']), (43, 1, ['A3', 'C4', 'E4', 'A4']), (44, 2, ['F3', 'A3', 'C4', 'F4']), (46, 1.2, ['G3', 'B3', 'D4', 'G4']), (47.2, 5.8, ['C3', 'G3', 'C4', 'E4', 'G4'])]
for t0, d, ch in ch2:
    for k, n in enumerate(ch): add(piano(nf(n), d + 0.6), t0 + k*0.035, 0.14, -0.3 + k*0.15)
    add(pad([nf(n) for n in ch[1:]], d + 0.3, 0.5, 2000), t0, 0.09)
    add(bass(nf(ch[0]) / 2, d), t0, 0.22)
mel = [(38.0, 'A4', 0.5), (38.5, 'C5', 0.5), (39.0, 'F5', 1.0), (40.0, 'D5', 0.5), (40.5, 'E5', 0.5), (41.0, 'G5', 1.0), (42.0, 'E5', 0.33), (42.33, 'D5', 0.33), (42.66, 'C5', 0.34), (43.0, 'B4', 0.5), (43.5, 'A4', 0.5),
       (44.0, 'C5', 0.5), (44.5, 'F5', 0.5), (45.0, 'A5', 1.0), (46.0, 'G5', 0.4), (46.4, 'F5', 0.4), (46.8, 'E5', 0.4), (47.2, 'C6', 3.5)]
for t0, n, d in mel: add(flute(nf(n), d + 0.15), t0, 0.12, 0.15); add(musicbox(nf(n)*2, 1.2), t0, 0.05, 0.3)
add(riser(2.0, 500, 9000), 42.0, 0.16); add(crash(3.0), 44.0, 0.35)
for b in range(6):
    add(kick(0.7), 44 + b*0.5, 0.35)
    if b % 2 == 1: add(snare(), 44 + b*0.5, 0.14)
add(boom(2.5, 50), 47.2, 0.5); add(crash(3.5), 47.2, 0.35)
for k, n in enumerate(['C6', 'E6', 'G6', 'C7']): add(musicbox(nf(n), 2.5), 47.25 + k*0.09, 0.1, -0.4 + k*0.25)

# ---------- 仕上げ：残響・音量・フェード ----------
irt = tt(2.4); ir = rng.standard_normal(len(irt)) * np.exp(-irt*2.4); ir = lp(ir, 5000); ir /= np.sqrt(np.sum(ir**2))
wetL = fftconvolve(L, ir)[:N]; wetR = fftconvolve(Rr, ir[::-1] if False else np.roll(ir, 37))[:N]
outL = L + 0.28*wetL; outR = Rr + 0.28*wetR
endf = int(1.6*SR); outL[-endf:] *= np.linspace(1, 0, endf)**1.5; outR[-endf:] *= np.linspace(1, 0, endf)**1.5
peak = max(np.max(np.abs(outL)), np.max(np.abs(outR))); outL /= peak/0.89; outR /= peak/0.89
outL = np.tanh(outL*1.15)/np.tanh(1.15); outR = np.tanh(outR*1.15)/np.tanh(1.15)
data = (np.stack([outL, outR], 1)*32000).astype(np.int16)
import os; os.makedirs('out', exist_ok=True)
with wave.open('out/music.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(data.tobytes())
print('music ok', DUR, 's')
