# 표지 영상 배경음 (이슈 2개 9.6초, 3개 12.6초). 직접 합성해서 저작권 문제가 없다.
import json, numpy as np, wave
K = len(json.load(open('data.json'))['issues'])
SR, D = 48000, 3.6 + 3 * K
N = int(SR * D); mix = np.zeros((N + SR * 2, 2)); rng = np.random.default_rng(3)
T = lambda d: np.arange(int(SR * d)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(x, t, g, pan=0.0):
    i = int(t * SR); x = x[:len(mix) - i]
    mix[i:i + len(x), 0] += x * g * (1 - pan); mix[i:i + len(x), 1] += x * g * (1 + pan)
def mallet(m, d=.8):
    t = T(d); f = hz(m)
    return np.minimum(t / .002, 1) * (np.sin(2*np.pi*f*t) * np.exp(-t*6) + .3 * np.sin(8*np.pi*f*t) * np.exp(-t*24))
def bass(m, d):
    t = T(d); f = hz(m)
    return (np.sin(2*np.pi*f*t) + .35 * np.sin(4*np.pi*f*t)) * np.minimum(t/.006, 1) * np.minimum((d-t)/.05, 1) * np.exp(-t*2)
def noise(d, lo, hi):
    x = np.fft.rfft(rng.standard_normal(int(SR * d))); f = np.fft.rfftfreq(int(SR * d), 1 / SR)
    x[(f < lo) | (f > hi)] = 0; x = np.fft.irfft(x, int(SR * d)); return x / np.abs(x).max()
t = T(.28); kick = np.sin(2*np.pi*(48*t + 3.6*(1-np.exp(-28*t)))) * np.exp(-t*13)
hat = noise(.08, 6500, 15000) * np.exp(-T(.08) * 55)
clap = noise(.2, 900, 6000) * np.exp(-T(.2) * 26)
def whoosh(d): return noise(d, 400, 4000) * np.sin(np.pi * T(d) / d) ** 2
B = .6
chords = [(48, [60, 64, 67, 71]), (45, [60, 64, 67, 69]), (41, [60, 65, 69, 72]), (43, [59, 62, 67, 74])]
for b in range(6 + 5 * K):
    s = b * B; root, ch = chords[0] if b < 3 or b >= 3 + 5 * K else chords[1 + (b - 3) // 5 % 3]
    if b < 5 + 5 * K:
        put(kick, s, .4); put(hat, s + B/2, .1, .2); put(bass(root - 12, B * .8), s, .2); put(bass(root, B * .3), s + B/2, .1)
        if b % 2: put(clap, s, .14)
    for j, m in enumerate(ch):
        put(mallet(m, .5), s + (j % 2) * B/2, .07, (j - 1.5) * .3)
for k, m in enumerate([72, 76, 79][:K]):            # 이슈가 바뀔 때마다 한 음씩 위로
    s = 1.8 + 3 * k; put(whoosh(.6), s - .05, .2); put(mallet(m + 12, 1.2), s + .9, .3); put(mallet(m + 7, 1.2), s + .96, .2)
    for j in range(9): put(mallet(84 + j % 3, .08), s + .08 + j * .085, .06)
put(whoosh(.6), 1.75 + 3 * K, .2)
for j, m in enumerate([72, 76, 79, 84]): put(mallet(m, 1.4), 2.4 + 3 * K + j * .06, .2, (j - 1.5) * .3)
o = mix[:N]; o[-int(.3*SR):] *= np.linspace(1, 0, int(.3*SR))[:, None]; o = np.tanh(o / np.abs(o).max() * 1.4) * .8
w = wave.open('audio.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((o * 32767).astype('<i2').tobytes()); w.close()
