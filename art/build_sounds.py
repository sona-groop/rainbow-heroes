# SPDX-License-Identifier: AGPL-3.0-or-later
# Rainbow Heroes: makes www/sfx from real recordings, as 24-bit, 48,000 Hz, stereo WAV files.
#   python3 art/build_sounds.py <BigSoundBank folder> <VSCO notes folder> <Open World sounds folder> <output folder>
# The recordings and their owners are listed in www/sfx/SOURCES.md.
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
import sys, os, glob, re
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
from fractions import Fraction
BSB, NOTES, OW, OUT = sys.argv[1:5]; R = 48000; os.makedirs(OUT, exist_ok=True)
def load(p):
    x, r = sf.read(p, always_2d=True); x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x[:, :2]
    return resample_poly(x, *(lambda f: (f.numerator, f.denominator))(Fraction(R, r)), axis=0) if r != R else x
cache = {}
def rec(n):
    if n not in cache: cache[n] = load(os.path.join(BSB, n + ".wav"))
    return cache[n]
def rms(x, w=480): m = x.mean(1); n = len(m) // w; return np.sqrt((m[:n * w].reshape(n, w) ** 2).mean(1) + 1e-12)
def fade(x, a=.004, b=.05):
    x = x.copy(); i, o = int(a * R), min(int(b * R), len(x)); x[:i] *= np.linspace(0, 1, i)[:, None]; x[len(x) - o:] *= np.linspace(1, 0, o)[:, None] ** 1.5; return x
# The n-th clear start of a sound in a recording, and a piece of it.
def onsets(x, gap=.15):
    e = rms(x); th = max(np.percentile(e, 40) * 3, e.max() * .18); out = []; last = -9
    for i in range(1, len(e)):
        if e[i] > th and e[i - 1] <= th and (i - last) * .01 > gap: out.append(max(0, i * 480 - 480)); last = i
    return out or [int(np.argmax(e)) * 480]
def cut(n, sec, k=0, a=.004, b=.08, at=None):
    x = rec(n); s = int(at * R) if at is not None else (lambda o: o[min(k, len(o) - 1)])(onsets(x)); y = x[s:s + int(sec * R)]; return fade(y / (np.abs(y).max() + 1e-9), a, b)
# The loudest stretch of a long recording.
def loud(n, sec, a=.02, b=.3):
    e = rms(rec(n)); w = max(1, int(sec * 100)); c = np.convolve(e, np.ones(w), "valid"); return cut(n, sec, at=int(np.argmax(c)) * .01, a=a, b=b)
def shift(x, ratio): f = Fraction(1 / ratio).limit_denominator(200); return resample_poly(x, f.numerator, f.denominator, axis=0)
def f0(x):
    m = x.mean(1); s = int(np.argmax(rms(x))) * 480 + 2400; m = m[s:s + 16384]; m = m * np.hanning(len(m)); S = np.abs(np.fft.rfft(m, 65536)); fr = np.fft.rfftfreq(65536, 1 / R); best = 0; bf = 0
    for q in np.arange(24, 109, .25):
        f = 440 * 2 ** ((q - 69) / 12); v = sum(np.log1p(S[np.argmin(abs(fr - f * h)) - 2:np.argmin(abs(fr - f * h)) + 3].max()) / h for h in range(1, 6)) - .55 * np.log1p(S[max(0, np.argmin(abs(fr - f / 2)) - 2):np.argmin(abs(fr - f / 2)) + 3].max())
        if v > best: best, bf = v, f
    return bf
NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}; bank = {}
for p in sorted(glob.glob(os.path.join(NOTES, "*.wav"))):
    b = os.path.basename(p); kind = "harp" if "Harp" in b else "glock" if "glock" in b else "horn" if "Horn" in b else "flute" if "Flute" in b else "piccolo" if "piccolo" in b else "violin"
    x = load(p); x = x[max(0, onsets(x)[0] - 240):]; x = x / np.abs(x).max(); m = re.search(r"_([A-G])(\d)", b); named = 12 * (int(m[2]) + 1) + NAMES[m[1]]; heard = 69 + 12 * np.log2(f0(x) / 440)
    # Only the harp counts octaves the usual way. The others sound one octave higher than their names.
    real = named + (0 if kind == "harp" else 12); bank.setdefault(kind, []).append((real, x)); print(kind, b, "named", named, "heard %.1f" % heard, "used", real)
def note(kind, midi, sec, vol=1.0):
    base, x = min(bank[kind], key=lambda q: abs(q[0] - midi)); y = shift(x[:int((sec + .1) * R * 2 ** ((midi - base) / 12)) + 2000], 2 ** ((midi - base) / 12)); return fade(y[:int(sec * R)], .002, min(.25, sec * .4)) * vol
def mix(sec, *parts):
    out = np.zeros((int(sec * R), 2))
    for t, x, *p in parts:
        s = int(t * R); x = x[:max(0, len(out) - s)]; g = p[0] if p else 0; out[s:s + len(x)] += x * np.array([min(1, 1 - g), min(1, 1 + g)])
    return out
def tune(kind, notes, step, sec, vol=.6, t0=0, spread=.4): n = len(notes); return [(t0 + i * step, note(kind, m, sec, vol), spread * (2 * i / max(1, n - 1) - 1)) for i, m in enumerate(notes) if m]
def low(x, f): return sosfilt(butter(4, f, fs=R, output="sos"), x, axis=0)
def high(x, f): return sosfilt(butter(4, f, "high", fs=R, output="sos"), x, axis=0)
S = {}
def add(name, x, peak=.75, b=.06): x = high(x, 30); S[name] = fade(x / (np.abs(x).max() + 1e-9) * peak, .002, b)
heart = load(os.path.join(OW, "baby_heartbeat.wav")); cash = load(os.path.join(OW, "cash.wav"))
beat = shift(heart, .62); o = onsets(beat, .12); hb = beat[o[0]:o[0] + int(.62 * R)]; hb = low(hb / np.abs(hb).max(), 900)
add("click", cut("0029", .07, 0, .001, .03), .5, .02)
add("hello", mix(2.2, *tune("harp", [60, 64, 67, 72, 76, 79, 84], .1, 1.4)))
add("right", mix(1.2, *tune("glock", [84, 88, 91, 96], .08, .8, .5), *tune("harp", [72, 76, 79, 84], .08, .8, .4)))
add("wrong", mix(1.0, (0, note("harp", 51, .7, .8)), (.2, note("harp", 48, .8, .8))), .6)
add("heart", mix(1.0, (0, fade(hb, .003, .1)), (.42, note("harp", 69, .55, .35)), (.42, note("harp", 73, .55, .3))), .9)
add("shamrock", mix(.8, *tune("piccolo", [86, 90, 93, 90, 93], .09, .16, .6, 0, 0), (.45, note("flute", 81, .3, .5))), .7)
add("gold", mix(.8, (0, cut("0340", .5, 0, .001, .1)), *tune("glock", [96, 100, 103], .07, .5, .22, .1, 0)), .75)
hen = load(os.path.join(OW, "farm_chicken.wav")); he = rms(hen); hs = max(0, int(np.argmax(np.convolve(he, np.ones(80), "valid")))) * 480; add("egg", fade(hen[hs:hs + int(.8 * R)], .01, .15), .75)
horn = load(os.path.join(OW, "hol_party_horn.wav")); horn = horn[onsets(horn)[0]:][:int(.9 * R)]; add("surprise", mix(1.9, (0, fade(horn / np.abs(horn).max(), .005, .2) * .7), *tune("glock", [84, 88, 91, 96, 100, 103], .08, .9, .4, .5), *tune("harp", [72, 76, 79, 84], .08, 1.0, .4, .5)))
add("treasure", mix(2.7, (0, cut("0137", .2, 1, .003, .08) * .7), (.24, cut("0137", .2, 3, .003, .08) * .8), (.55, loud("0194", 1.4, .02, .6) * .5), *tune("harp", [60, 64, 67, 72, 76, 79, 84, 88], .09, 1.3, .5, .55), (1.3, note("horn", 60, 1.1, .4), -.3), (1.3, note("horn", 67, 1.1, .4), .3), (1.3, note("glock", 96, 1.1, .4))), .8, .3)
add("puzzle", mix(1.5, *tune("glock", [88, 93, 91], .17, .6, .5), *tune("harp", [64, 69, 67], .17, .7, .4), (.6, note("glock", 98, .8, .5)), (.6, note("harp", 74, .8, .5))), .7)
add("hop", mix(1.6, *[(k * .24, cut("0137", .16, k + 2, .003, .08) * .8, k / 2 - 1) for k in range(5)], *tune("harp", [76, 79, 84, 88, 91], .24, .5, .35)))
# The magic friends: a small child's giggle made higher for the fairies, a horse for the unicorns, a baby's laugh made deep for the bears.
ow = lambda n: (lambda x: x / np.abs(x).max())(load(os.path.join(OW, n + ".wav"))); kid = shift(ow("child_giggle")[int(.08 * R):int(1.0 * R)], 1.3); horse = ow("farm_horse_2"); bear = shift(ow("child_laugh")[:int(.62 * R)], .5)
coo = ow("child_laugh")[:int(1.25 * R)]; add("cottage", mix(3.4, (0, (lambda x: fade(x[onsets(x)[0]:][:int(1.3 * R)], .01, .3))(ow("hol_creak_door")) * .55), (.7, fade(ow("hol_fireplace")[R:R + int(2.7 * R)], .5, 1.2))), .7, .8); add("baby", fade(coo, .02, .35), .6)
# Brahms' lullaby (1868), slowly on the harp with a few bells.
LU = [(0, 76), (.3, 76), (.6, 79), (1.5, 76), (1.8, 76), (2.1, 79), (3.0, 76), (3.3, 79), (3.6, 84), (4.2, 83), (4.8, 81), (5.4, 81), (6.0, 79)]; add("lullaby", mix(8.2, *[(t, note("harp", m, 1.8, .6), .15) for t, m in LU], *[(t, note("harp", m, 2.4, .4), -.25) for t, m in ((.6, 48), (1.2, 55), (2.1, 48), (2.7, 55), (3.6, 48), (4.8, 53), (6.0, 48), (6.3, 55), (6.6, 60))], (3.6, note("glock", 96, 1.0, .12)), (6.0, note("glock", 91, 1.4, .12))), .6, .8)
add("giggle", fade(kid, .01, .12), .8); add("fairy", mix(2.2, (0, fade(kid, .01, .12) * .7), *tune("glock", [84, 88, 91, 95, 96, 100, 103], .09, .9, .4, .55)), .75)
add("neigh", mix(2.6, (0, fade(horse[int(.1 * R):int(1.4 * R)], .02, .2) * .8), *tune("harp", [60, 67, 72, 76, 79, 84, 88], .1, 1.1, .5, 1.0)), .8, .3)
add("hug", mix(2.8, (0, low(fade(bear, .03, .2), 1800)), *[(1.05 + i * .28, note("flute", m, .3, .45)) for i, m in enumerate((79, 76, 77, 74, 72))], (1.05, note("harp", 60, 1.6, .6)), (1.6, note("harp", 55, 1.1, .5))), .8, .3)
add("storm", low(loud("3114", 1.3, .05, .5), 700), .95, .4)
add("rainbow", mix(1.3, *tune("harp", [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], .05, .8, .5, 0, 0)))
add("catch", mix(.45, (0, cut("0648", .18, 0, .001, .08) * .8), (.03, note("harp", 84, .4, .5))), .7)
add("coins", loud("0193", .9, .005, .3), .75)
add("miss", cut("1531", .6, 0, .003, .25), .55)
add("dodge", cut("1788", .5, 0, .01, .25), .4)
add("thunder", loud("2718", 2.2, .01, 1.0), .98, .8)
add("umbrella", mix(1.0, (0, cut("1787", .45, 0, .002, .2)), (.12, loud("3533", .5, .02, .3) * .35)), .75)
add("move", cut("0137", .22, 1, .003, .1), .45)
add("streak", mix(1.5, *tune("glock", [79, 84, 88, 91], .09, .9, .5), *tune("harp", [67, 72, 76, 79], .09, 1.1, .5), (.36, note("horn", 60, .9, .35)), (.36, note("horn", 67, .9, .3))))
add("go", mix(2.4, *[(t, note("harp", 67, .4, .7)) for t in (0, .5, 1.0)], (1.5, note("glock", 91, .9, .6)), (1.5, note("harp", 79, .9, .7))))
add("pause", mix(.8, (0, note("harp", 76, .4, .7)), (.16, note("harp", 71, .6, .7))), .6)
add("cheer", loud("0812", 2.6, .1, 1.0), .7, .9)
br = [cut("1961", .45, k, .02, .15) for k in range(7)]
for i, m in enumerate([60, 62, 64, 65, 67, 69, 71]): add("paint%d" % (i + 1), mix(1.3, (0, br[i] * .45), (.12, note("harp", m, 1.1, .7), -.2), (.12, note("harp", m + 12, 1.1, .4), .2)))
add("pot", mix(3.0, (0, loud("0194", 2.2, .02, .8) * .8), *tune("harp", [60, 64, 67, 72, 76, 79, 84], .14, 1.4, .45, .3)), .85, .4)
add("cash", cash[onsets(cash)[0]:][:int(1.6 * R)], .75, .4)
add("upgrade", mix(1.4, *tune("harp", [72, 74, 76, 79], .06, .8, .4), *tune("glock", [88, 91, 96, 100], .08, .8, .45, .22)))
add("ride", mix(1.9, (0, loud("1789", 1.2, .1, .5) * .5), *tune("flute", [79, 83, 86, 91], .12, .2, .5, .25), *tune("harp", [67, 71, 74, 79, 83], .12, 1.0, .5, .2)), .8)
add("shiftstart", mix(1.9, (0, note("horn", 60, .24, .7)), (.22, note("horn", 64, .24, .7)), (.44, note("horn", 67, .24, .7)), (.66, note("horn", 72, 1.0, .8), -.2), (.66, note("horn", 64, 1.0, .45), .2)), .8, .3)
add("shiftend", loud("0135", 3.4, .003, 2.4), .6, 2.2)
add("clover", mix(1.4, *tune("flute", [79, 83, 86, 91], .11, .2, .6), *tune("glock", [91, 95, 98], .11, .8, .35, .4)))
add("sparkle", mix(1.9, (0, loud("0585", 1.7, .1, .8) * .45), *tune("glock", [84, 91, 88, 96, 93, 100, 96, 103], .1, .7, .4)), .7)
add("hooves", loud("0611", 1.9, .02, .4), .8, .4)
add("jig", mix(2.0, *tune("violin", [74, 78, 81, 78, 74, 78, 76, 79, 83, 79, 81, 86], .135, .2, .6, 0, .2), *[(k * .405, note("violin", 62, .25, .4)) for k in range(4)]), .75)
add("wings", mix(2.0, (0, cut("0840", 1.5, 0, .01, .5) * .8), *tune("harp", [72, 76, 79, 83, 84, 88, 91], .08, .9, .35, .5)), .8)
add("gift", mix(2.4, (0, loud("3533", 1.0, .02, .4) * .6), *tune("glock", [84, 79, 76, 79, 84, 88], .17, .9, .5, .7)), .75)
add("badge", mix(1.1, *tune("glock", [84, 88, 91, 96], .07, .9, .6)), .7)
add("grand", mix(4.6, *tune("harp", [48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 88, 91], .11, 2.0, .5), *[(1.35, note("horn", m, 1.8, .4), g) for m, g in ((60, -.5), (64, .4), (67, 0), (72, .1))], (1.7, loud("0812", 2.8, .3, 1.4) * .35)), .85, .9)
add("page", loud("0013", .5, .02, .2), .45)
# The Adventure Club: a race car, a dragon (a horse and thunder, much deeper), his tail, the paint cannon, digging, and a robot.
add("engine", mix(1.7, (0, ow("veh_racer")[int(.42 * R):int(2.1 * R)])), .75, .35)
add("roar", mix(1.9, (0, low(shift(horse[:int(.8 * R)], .42), 2600)), (0, low(loud("2718", 1.6, .05, .7), 500) * .45)), .85, .5)
add("tail", mix(.95, (0, loud("1789", .5, .1, .2), -.8), (.3, loud("1788", .6, .1, .3), .8)), .7, .2)
boom = low(shift(loud("2718", .8, .002, .5), .8), 700); boom = np.tanh(boom / np.abs(boom).max() * 3); wet = ow("splash")
add("cannonsplash", mix(2.6, (0, boom), (1.0, fade(wet[:int(1.4 * R)], .01, .4) * .7)), .85, .4)
add("cannonhit", mix(2.8, (0, boom), (.95, fade(wet[:int(.4 * R)], .004, .2) * .5), *tune("glock", [72, 76, 79, 84, 88, 91], .09, 1.0, .5, 1.05), *tune("harp", [60, 64, 67, 72], .09, 1.2, .5, 1.05)), .85, .4)
add("dig", mix(1.5, *[(t, shift(cut("0137", .3, k, .01, .1), .7) * v) for t, k, v in ((0, 0, .8), (.45, 2, .9), (.9, 4, 1))]), .75, .2)
add("robot", mix(1.7, *[(t, shift(ow("register_beep")[:int(.16 * R)], q) * .5) for t, q in ((0, .8), (.17, 1.06), (.34, .9), (.51, 1.2))], (.75, fade(ow("ratchet")[:int(.8 * R)], .01, .2) * .8)), .7, .2)
# Twenty four seconds of birds. It fades in and out, so one can follow the other.
m = rec("1905"); e = rms(m, 4800); w = 240; score = [(e[i:i + w].max() / (np.median(e[i:i + w]) + 1e-9), i) for i in range(0, max(1, len(e) - w), 10)]; i = min(score)[1] * 4800
add("meadow", fade(m[i:i + 24 * R], 1.0, 1.0), .5, 1.0)
# Short sharp recordings sound too quiet next to the music, so their peaks are rounded until the whole is loud enough.
def even(x, want):
    drive = 1.0
    while np.sqrt((x ** 2).mean()) < want and drive < 40: drive *= 1.15; y = np.tanh(x * drive) * .85; x = y if np.sqrt((y ** 2).mean()) >= want or drive >= 40 else x
    return x
for n in ("cheer", "hooves", "umbrella", "go", "page", "shiftend", "tail", "dig"): S[n] = even(S[n], .07)
for n in ("giggle", "engine", "roar", "heart", "shamrock", "egg", "gold", "storm", "rainbow", "catch", "coins", "miss", "dodge", "move"):
    k = even(np.repeat(S[n].mean(1, keepdims=True), 2, 1), .08); S[n] = k; S[n + "_l"] = k * [1, .08]; S[n + "_r"] = k * [.08, 1]
for n in ("move", "move_l", "move_r"): S[n] = S[n] * .5   # moving is a small sound
for n, x in S.items(): sf.write(os.path.join(OUT, n + ".wav"), x, R, subtype="PCM_24")
print(len(S), "sounds,", sum(os.path.getsize(p) for p in glob.glob(OUT + "/*.wav")) // 1000000, "MB")
