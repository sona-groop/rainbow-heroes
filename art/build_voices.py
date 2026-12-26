# SPDX-License-Identifier: AGPL-3.0-or-later
# Rainbow Heroes: makes www/voices, the voices of the characters, as 24-bit, 48,000 Hz, stereo WAV files.
#   python3 art/build_voices.py <en_US-libritts_r-medium.onnx> <characters.json> <output folder> [part of parts]
# It needs piper-tts, numpy, scipy and soundfile. characters.json holds the CHARACTERS and the clues of the Word Hunt from www/world.js:
#   node -e 'eval(require("fs").readFileSync("www/world.js","utf8")+";console.log(JSON.stringify(CHARACTERS.concat(WORDS.map(function(w){return{id:\"w_\"+w.id,who:w.who,lines:w.lines}}))))')
# Copyright (C) 2026 Carol and Josh (jhdrummer3).
import sys, os, json
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
from fractions import Fraction
from piper import PiperVoice, SynthesisConfig
model, chars, out = sys.argv[1:4]; part, parts = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (0, 1)
# Speaker number, how much higher (over 1) or deeper (under 1) than the speaker, and speed (over 1 is faster).
CAST = {
    "rabbit": (450, 1.28, 1.12), "little": (105, 1.32, 1.08), "baby": (150, 1.36, .95), "pony": (225, 1.0, 1.0), "scooter": (735, 1.22, 1.15), "swan": (345, .96, .92), "cloud": (165, 1.16, .92), "deer": (45, 1.05, 1.08), "train": (330, .94, 1.05), "archer": (555, 1.12, 1.05),
    "dolphin": (195, 1.22, 1.12), "balloonist": (360, 1.16, 1.05), "chariot": (420, 1.05, 1.0), "dragon": (615, .74, .95), "wizard": (750, .98, .95), "shamrock": (255, 1.1, 1.0), "moonlight": (840, .94, .9), "king": (720, .86, .95), "queen": (510, 1.08, .92), "phoenix": (570, 1.14, 1.0),
    "bunny": (810, 1.24, 1.12), "dewdrop": (60, 1.42, 1.05), "thistledown": (315, 1.32, 1.05), "moonpetal": (285, 1.2, .95), "fernlight": (525, 1.3, 1.0), "silvermane": (690, 1.0, .95), "bluebell": (675, 1.12, 1.05), "comet": (705, 1.18, 1.18), "snowdrift": (780, 1.06, .95),
    "honeypatch": (90, .84, .95), "brambles": (435, .8, 1.0), "mittens": (0, 1.18, .98), "maple": (870, .76, .88),
    "gray": (780, 1.3, .86),
    # The Adventure Club.
    "zip": (735, 1.02, 1.12), "barnacle": (870, .84, .98), "stomper": (105, 1.4, .98), "bolt": (165, 1.02, .95), "lucky": (330, .92, .98),
    # The babies: small, high voices, a little slower.
    "peanut": (150, 1.42, .92), "dumpling": (435, 1.4, .9), "pip": (60, 1.52, 1.0), "twinkle": (315, 1.5, .95), "cuddles": (675, 1.46, .95), "dimple": (165, 1.48, .92), "nibbles": (810, 1.46, 1.02), "puff": (525, 1.44, .92),
    "sprinkle": (255, 1.44, .98), "marshmallow": (285, 1.42, .9), "daisy": (225, 1.46, .92), "waddle": (195, 1.5, 1.0), "buttons": (420, 1.48, .95), "biscuit": (705, 1.44, 1.05), "tad": (105, 1.5, .95), "rosie": (510, 1.5, .98) }
v = PiperVoice.load(model); os.makedirs(out, exist_ok=True); jobs = [(c, i) for c in json.load(open(chars)) for i in range(3)]
# To record only some phrases again, more slowly: REDO="rabbit_1 maple_3" SLOWER=1.1
again = os.environ.get("REDO", "").split(); slower = 1.17 * float(os.environ.get("SLOWER", 1)); jobs = [(c, i) for c, i in jobs if not again or "%s_%d" % (c["id"], i + 1) in again]
for c, i in jobs[part::parts]:
    who, pitch, speed = CAST[c["who"][i] if "who" in c else c["id"]]   # each clue of the Word Hunt has its own speaker
    x = np.concatenate([a.audio_float_array for a in v.synthesize(c["lines"][i], SynthesisConfig(speaker_id=who, length_scale=pitch / speed * slower, noise_scale=.6, noise_w_scale=.7))])
    f = Fraction(48000 / 22050 / pitch).limit_denominator(400); x = resample_poly(x, f.numerator, f.denominator)
    e = np.abs(x) > .012 * np.abs(x).max() + .004; k = np.flatnonzero(e); x = x[max(0, k[0] - 1500):k[-1] + 6000]; x = sosfilt(butter(2, 70, "high", fs=48000, output="sos"), x)
    loud = np.sqrt((x[np.abs(x) > .02 * np.abs(x).max()] ** 2).mean()); x = np.tanh(x / loud * .16) * .9; n = 1200; x[:240] *= np.linspace(0, 1, 240); x[-n:] *= np.linspace(1, 0, n)
    # The voice has no more detail than 16 bits. Rounding to them makes the downloads smaller; the file is still 24-bit.
    x = np.round(x * 32767) / 32768; sf.write(os.path.join(out, "%s_%d.wav" % (c["id"], i + 1)), np.stack([x, x], 1), 48000, subtype="PCM_24")
