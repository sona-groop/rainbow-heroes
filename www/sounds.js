// SPDX-License-Identifier: AGPL-3.0-or-later
// Rainbow Heroes: the sounds. The real recordings are in
// the sfx folder. If one cannot be read, the same sound is made here, by a small
// synthesizer, at 48,000 samples a second in stereo. The Linux app saves them
// as 24-bit WAV files; the phone, Windows and web app plays them with Web Audio.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";
function SonaSoundKit() {
var SOUND_RATE = 48000;
function sbuf(sec) { var n = Math.max(1, Math.ceil(sec * SOUND_RATE)); return { l: new Float32Array(n), r: new Float32Array(n) }; }
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
var WAVES = {
  square: function (x) { return x < 0.5 ? 0.55 : -0.55; },
  pulse: function (x) { return x < 0.25 ? 0.55 : -0.55; },
  tri: function (x) { return 4 * Math.abs(x - 0.5) - 1; },
  saw: function (x) { return 2 * x - 1; },
  sine: function (x) { return Math.sin(6.2832 * x); }
};
function tone(b, t0, dur, f0, f1, kind, vol, pan, env, vib) {
  var R = SOUND_RATE, s0 = Math.floor(t0 * R), n = Math.min(Math.floor(dur * R), b.l.length - s0);
  if (n <= 0) return;
  var w = WAVES[kind] || WAVES.sine, L = b.l, Rr = b.r;
  var gl = vol * Math.min(1, 1 - (pan || 0)), gr = vol * Math.min(1, 1 + (pan || 0));
  var full = Math.floor(dur * R);
  var att = env === "pad" ? Math.min(0.25, dur / 3) * R : 0.004 * R, rel = Math.min(0.06, dur / 4) * R;
  var decay = env === "pluck" ? Math.exp(-5 / full) : 1, df = (f1 - f0) / full / R;
  var ph = 0, e2 = 1, f = f0 / R, vm = 1;
  for (var i = 0; i < n; i++) {
    if (vib && (i & 31) === 0) vm = 1 + vib * Math.sin(2 * Math.PI * 5.5 * i / R);
    ph += f * vm; if (ph >= 1) ph -= 1;
    f += df;
    var e = e2; e2 *= decay;
    if (i < att) e *= i / att;
    if (i > full - rel) e *= (full - i) / rel;
    var v = w(ph) * e, k = s0 + i;
    L[k] += v * gl; Rr[k] += v * gr;
  }
}
function noise(b, t0, dur, vol, pan, bright, decay) {
  var R = SOUND_RATE, s0 = Math.floor(t0 * R), n = Math.floor(dur * R);
  var last = 0, seed = 12345 + s0;
  var gl = vol * Math.min(1, 1 - (pan || 0)), gr = vol * Math.min(1, 1 + (pan || 0));
  for (var i = 0; i < n; i++) {
    var k = s0 + i; if (k >= b.l.length) break;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    var w = seed / 0x3fffffff - 1;
    var v = bright ? w - last * 0.9 : last * 0.9 + w * 0.1 * 3;
    last = w;
    var e = Math.exp(-(decay || 8) * i / R) * (i < 48 ? i / 48 : 1) * (i > n - 200 ? (n - i) / 200 : 1);
    b.l[k] += v * e * gl; b.r[k] += v * e * gr;
  }
}
function arp(b, t0, notes, step, kind, vol, pan, len) { notes.forEach(function (m, i) { tone(b, t0 + i * step, len || step * 1.6, mtof(m), mtof(m), kind, vol, pan, "pluck"); }); }

// ---- Sound effects (all made here) -----------------------------------------------------------------------
var SOUND_GUIDE = {
  click: "a mouse click when you press a button", hello: "a harp when you sign in", right: "bells and a harp when a rainbow makes your next catches triple", wrong: "two low harp strings when something cannot be done",
  cottage: "a creaking door and a crackling fire: you are home in your cottage", baby: "a baby laughing: you are with the babies in the nursery", lullaby: "a slow harp lullaby: you sing to the babies", treasure: "digging, falling coins and a rising harp: you found a treasure", heart: "a real heartbeat: a heart is falling", shamrock: "a quick piccolo tune: a shamrock is falling", gold: "a coin dropping in a cup: gold is falling", egg: "a hen clucking: an Easter egg is falling", hop: "quick little hops when the Easter Bunny delivers", engine: "a race car: the car ahead of you goes there", roar: "a dragon roaring: rainbow fire comes from there", tail: "a swish: the dragon swings his tail", cannonsplash: "a cannon and a splash: the shot missed", cannonhit: "a cannon and bells: a gray ship is painted", dig: "digging in the sand for dinosaur bones", robot: "beeps and ratchets: Bolt the Robot", giggle: "a tiny giggle: a fairy is hiding there", fairy: "a giggle and bells when the fairies deliver", neigh: "a horse and a harp when the unicorns deliver", hug: "a deep, warm chuckle and a soft flute when the Kindness Bears deliver", puzzle: "three curious notes: a puzzle popped up", surprise: "a party horn and bells for a surprise", storm: "low, far away thunder: a storm is coming, move away", rainbow: "a harp sweeping up: a rainbow is falling",
  "catch": "a cork popping and a harp string when you catch something", coins: "coins landing when you catch gold", miss: "a small splash when you miss", dodge: "a gust of wind in a flag when a storm misses you", thunder: "loud thunder when a storm gets you", umbrella: "cloth snapping open when your umbrella blocks a storm",
  move: "a quick step in leaves when you move", streak: "bells, harp and horns for every ten in a row", go: "three harp notes and a bell when a run begins", pause: "two harp notes when the run pauses or goes on", cheer: "people clapping at the end of a run",
  paint1: "a paint brush and a harp, one note higher for each color", pot: "a pot of gold pouring out", cash: "a cash register", hooves: "a galloping horse when animals join you or deliver", jig: "a fiddle jig when leprechauns join you or deliver", wings: "beating wings and a harp when cupids join you or deliver", upgrade: "harp and bells when you buy something for your hero", ride: "wind, a flute and a harp for a new land or a time jump",
  shiftstart: "a horn call when a shift begins", shiftend: "a church bell when a shift is over", clover: "a flute and bells when a golden shamrock appears", sparkle: "sleigh bells for rainbow sparkle",
  meadow: "a quiet meadow with birds and a breeze while your helpers work",
  gift: "wrapping paper and bells for the daily gift", badge: "bells for a new badge", grand: "a long harp, horns and clapping for a Grand Rainbow", page: "cloth rustling when you change clothes"
};
var SOUNDS = {
  engine: function (b) { tone(b, 0, 1.4, 90, 190, "saw", 0.3, 0, "pad"); tone(b, 0, 1.4, 135, 285, "square", 0.12, 0, "pad"); },
  roar: function (b) { tone(b, 0, 1.2, 170, 60, "saw", 0.4, 0, "pad"); noise(b, 0, 1.2, 0.3, 0, false, 3); },
  tail: function (b) { noise(b, 0, 0.35, 0.4, -0.7, true, 5); noise(b, 0.25, 0.4, 0.4, 0.7, true, 5); },
  cannonsplash: function (b) { tone(b, 0, 0.6, 110, 35, "sine", 0.8, 0, "pluck"); noise(b, 0, 0.3, 0.5, 0, false, 12); noise(b, 0.9, 0.6, 0.35, 0, true, 6); },
  cannonhit: function (b) { tone(b, 0, 0.6, 110, 35, "sine", 0.8, 0, "pluck"); noise(b, 0, 0.3, 0.5, 0, false, 12); arp(b, 0.9, [72, 76, 79, 84, 88], 0.08, "tri", 0.3, 0, 0.5); },
  dig: function (b) { [0, 0.4, 0.8].forEach(function (t) { noise(b, t, 0.25, 0.4, 0, true, 14); }); },
  robot: function (b) { [880, 1175, 988, 1319].forEach(function (f, i) { tone(b, i * 0.16, 0.12, f, f, "square", 0.14, 0, "pluck"); }); for (var i = 0; i < 6; i++) noise(b, 0.7 + i * 0.07, 0.03, 0.3, 0, true, 60); },
  click: function (b) { tone(b, 0, 0.04, 1400, 1200, "sine", 0.25, 0, "pluck"); },
  hello: function (b) { arp(b, 0, [60, 64, 67, 72, 76, 79, 84], 0.09, "tri", 0.22, 0, 0.7); },
  right: function (b) { arp(b, 0, [72, 76, 79, 84], 0.07, "tri", 0.35, 0); tone(b, 0.28, 0.35, mtof(88), mtof(88), "sine", 0.18, 0, "pluck"); },
  wrong: function (b) { tone(b, 0, 0.35, 262, 247, "tri", 0.3, 0, "pluck"); tone(b, 0.18, 0.4, 220, 220, "tri", 0.25, 0, "pluck"); },
  heart: function (b) { [0, 0.17].forEach(function (t) { tone(b, t, 0.16, 95, 55, "sine", 0.7, 0, "pluck"); tone(b, t, 0.1, 190, 120, "tri", 0.25, 0, "pluck"); }); tone(b, 0.32, 0.5, mtof(69), mtof(69), "tri", 0.25, 0, "pluck"); tone(b, 0.32, 0.5, mtof(73), mtof(73), "sine", 0.2, 0, "pluck"); },
  shamrock: function (b) { arp(b, 0, [79, 81, 83, 86, 83, 86], 0.075, "pulse", 0.2, 0, 0.12); arp(b, 0, [67, 74], 0.225, "tri", 0.22, 0, 0.25); },
  gold: function (b) { arp(b, 0, [96, 100, 103, 100, 103, 108], 0.055, "sine", 0.24, 0, 0.35); },
  egg: function (b) { [0, 0.12, 0.24, 0.42].forEach(function (t, i) { tone(b, t, i === 3 ? 0.3 : 0.08, 520, i === 3 ? 900 : 430, "saw", 0.2, 0, "pluck"); }); },
  hop: function (b) { for (var i = 0; i < 5; i++) { tone(b, i * 0.22, 0.12, 180, 420, "sine", 0.4, i / 2 - 1, "pluck"); noise(b, i * 0.22 + 0.12, 0.06, 0.2, i / 2 - 1, true, 40); } },
  giggle: function (b) { for (var i = 0; i < 6; i++) tone(b, i * 0.11, 0.1, 1250 - i * 60, 900 - i * 40, "tri", 0.35, 0, "pluck"); },
  fairy: function (b) { for (var i = 0; i < 5; i++) tone(b, i * 0.11, 0.1, 1250 - i * 60, 900 - i * 40, "tri", 0.25, 0, "pluck"); arp(b, 0.5, [84, 88, 91, 95, 96, 100, 103], 0.08, "sine", 0.2, 0, 0.6); },
  neigh: function (b) { for (var i = 0; i < 9; i++) tone(b, i * 0.08, 0.09, 900 - i * 45, 700 - i * 40, "saw", 0.16, 0, ""); arp(b, 0.6, [60, 67, 72, 76, 79, 84], 0.09, "tri", 0.25, 0, 0.7); },
  hug: function (b) { for (var i = 0; i < 4; i++) tone(b, i * 0.2, 0.17, 170 - i * 8, 120 - i * 6, "tri", 0.5, 0, "pluck"); arp(b, 0.7, [67, 64, 65, 62, 60], 0.24, "sine", 0.25, 0, 0.5); },
  puzzle: function (b) { arp(b, 0, [76, 81, 79], 0.16, "tri", 0.3, 0, 0.3); tone(b, 0.55, 0.5, mtof(86), mtof(88), "sine", 0.25, 0, "pluck"); },
  cottage: function (b) { tone(b, 0, 0.5, 220, 320, "saw", 0.12, 0, "pad", 0.05); [0.7, 0.85, 1.1, 1.2].forEach(function (t) { tone(b, t, 0.03, 900, 300, "tri", 0.2, 0); }); },
  baby: function (b) { [0, 0.18, 0.36, 0.54].forEach(function (t, i) { tone(b, t, 0.14, 620 + 60 * i, 520 + 60 * i, "tri", 0.3, 0); }); },
  lullaby: function (b) { [[0, 76], [0.3, 76], [0.6, 79], [1.4, 76], [1.7, 76], [2, 79]].forEach(function (n) { arp(b, n[0], [n[1]], 0.1, "tri", 0.3, 0, 0.8); }); },
  treasure: function (b) { tone(b, 0, 0.2, 180, 120, "saw", 0.2, 0, "pad", 0.02); arp(b, 0.3, [60, 64, 67, 72, 76, 79, 84], 0.08, "tri", 0.3, 0, 0.6); },
  surprise: function (b) { tone(b, 0, 0.6, 330, 440, "saw", 0.2, 0, "pad", 0.02); arp(b, 0.4, [72, 76, 79, 84, 88, 91], 0.07, "tri", 0.25, 0, 0.5); },
  storm: function (b) { noise(b, 0, 0.9, 0.7, 0, false, 3); tone(b, 0, 0.8, 70, 42, "saw", 0.22, 0, "pad"); },
  rainbow: function (b) { arp(b, 0, [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], 0.045, "tri", 0.2, 0, 0.4); },
  "catch": function (b) { tone(b, 0, 0.09, 400, 1000, "sine", 0.45, 0, "pluck"); tone(b, 0.06, 0.25, mtof(84), mtof(84), "tri", 0.25, 0, "pluck"); },
  coins: function (b) { [0, 0.07, 0.13, 0.22].forEach(function (t, i) { tone(b, t, 0.4, 2400 + i * 310, 2400 + i * 310, "sine", 0.18, 0, "pluck"); tone(b, t, 0.25, 3700 + i * 270, 3700 + i * 270, "sine", 0.08, 0, "pluck"); }); },
  miss: function (b) { tone(b, 0, 0.35, 420, 190, "sine", 0.3, 0, "pluck"); },
  dodge: function (b) { noise(b, 0, 0.4, 0.14, 0, true, 7); },
  thunder: function (b) { noise(b, 0, 0.12, 0.6, 0, true, 25); noise(b, 0.04, 1.4, 1.0, -0.2, false, 2.5); noise(b, 0.2, 1.2, 0.6, 0.4, false, 3); tone(b, 0.03, 1.1, 60, 35, "sine", 0.4, 0, "pluck"); },
  umbrella: function (b) { tone(b, 0, 0.5, 160, 420, "tri", 0.4, 0, "pluck", 0.12); noise(b, 0, 0.08, 0.3, 0, true, 40); },
  move: function (b) { noise(b, 0, 0.12, 0.2, 0, true, 20); tone(b, 0, 0.09, 500, 750, "sine", 0.14, 0, "pluck"); },
  streak: function (b) { arp(b, 0, [67, 72, 76, 79], 0.08, "pulse", 0.2, 0); tone(b, 0.32, 0.6, mtof(84), mtof(84), "tri", 0.3, 0, "pluck"); tone(b, 0.32, 0.6, mtof(76), mtof(76), "tri", 0.2, 0, "pluck"); },
  go: function (b) { [0, 0.5, 1].forEach(function (t) { tone(b, t, 0.14, 660, 660, "tri", 0.3, 0, ""); }); tone(b, 1.5, 0.7, 1320, 1320, "tri", 0.32, 0, "pluck"); },
  pause: function (b) { tone(b, 0, 0.2, 660, 660, "sine", 0.25, 0, "pluck"); tone(b, 0.15, 0.3, 495, 495, "sine", 0.25, 0, "pluck"); },
  cheer: function (b) { for (var i = 0; i < 90; i++) { var t = (i * 0.019) % 1.5; noise(b, t, 0.09, 0.07, ((i * 53) % 20) / 10 - 1, true, 25); } for (var k = 0; k < 6; k++) tone(b, 0.1 + k * 0.17, 0.3, 500 + k * 60, 800 + k * 40, "sine", 0.05, k % 2 ? 0.6 : -0.6, "pluck"); arp(b, 0, [72, 76, 79, 84], 0.12, "tri", 0.2, 0); },
  pot: function (b) { for (var i = 0; i < 26; i++) { var f = 2000 + ((i * 577) % 1900); tone(b, i * 0.06, 0.35, f, f, "sine", 0.12, ((i * 7) % 11) / 5.5 - 1, "pluck"); } arp(b, 0, [60, 64, 67, 72, 76, 79, 84], 0.13, "tri", 0.24, 0, 0.7); },
  cash: function (b) { tone(b, 0, 0.05, 2000, 2000, "square", 0.08, 0, "pluck"); noise(b, 0.05, 0.15, 0.2, 0, true, 30); tone(b, 0.2, 0.8, 2637, 2637, "sine", 0.18, 0, "pluck"); tone(b, 0.2, 0.8, 3520, 3520, "sine", 0.08, 0, "pluck"); },
  hooves: function (b) { for (var i = 0; i < 8; i++) { var t = Math.floor(i / 2) * 0.3 + (i % 2) * 0.11, p = i / 4 - 0.9; tone(b, t, 0.07, i % 2 ? 620 : 780, i % 2 ? 380 : 480, "tri", 0.45, p, "pluck"); noise(b, t, 0.04, 0.25, p, true, 60); } arp(b, 0.9, [72, 76, 79], 0.1, "tri", 0.2, 0, 0.35); },
  jig: function (b) { [74, 78, 81, 78, 74, 78, 76, 79, 83, 79, 81, 86].forEach(function (m, i) { tone(b, i * 0.1, 0.12, mtof(m), mtof(m), "saw", 0.13, 0.1, "", 0.004); if (i % 3 === 0) { tone(b, i * 0.1, 0.28, mtof(50), mtof(50), "tri", 0.25, -0.2, "pluck"); noise(b, i * 0.1, 0.04, 0.2, -0.2, true, 50); } }); },
  wings: function (b) { for (var i = 0; i < 9; i++) noise(b, i * 0.085, 0.08, 0.35 - i * 0.025, i / 4 - 1, false, 18); arp(b, 0.35, [72, 76, 79, 83, 84, 88, 91], 0.07, "sine", 0.24, 0.1, 0.7); },
  upgrade: function (b) { tone(b, 0, 0.35, 300, 1200, "tri", 0.2, 0, "pad"); arp(b, 0.25, [84, 88, 91, 96, 100], 0.05, "sine", 0.22, 0, 0.4); },
  ride: function (b) { noise(b, 0, 1.0, 0.25, -0.5, true, 3); noise(b, 0.2, 0.9, 0.25, 0.5, true, 3); arp(b, 0.2, [67, 71, 74, 79, 74, 79, 83], 0.11, "tri", 0.26, 0, 0.35); },
  shiftstart: function (b) { [[60, 0], [64, 0.15], [67, 0.3], [72, 0.45]].forEach(function (n) { tone(b, n[1], n[0] === 72 ? 0.7 : 0.16, mtof(n[0]), mtof(n[0]), "saw", 0.12, -0.2, "pad", 0.004); tone(b, n[1], n[0] === 72 ? 0.7 : 0.16, mtof(n[0] + 7), mtof(n[0] + 7), "tri", 0.14, 0.2, "pad"); }); },
  shiftend: function (b) { [[79, 0], [76, 0.4], [72, 0.8]].forEach(function (n, i) { tone(b, n[1], 1.2, mtof(n[0]), mtof(n[0]), "sine", 0.3, (i - 1) * 0.3, "pluck"); tone(b, n[1], 0.8, mtof(n[0]) * 2.76, mtof(n[0]) * 2.76, "sine", 0.06, (i - 1) * 0.3, "pluck"); }); },
  clover: function (b) { arp(b, 0, [79, 83, 86, 91, 86, 91], 0.09, "tri", 0.25, 0, 0.3); arp(b, 0.05, [91, 95, 98, 103], 0.13, "sine", 0.12, 0.3, 0.4); },
  sparkle: function (b) { for (var i = 0; i < 30; i++) { var m = [84, 86, 88, 91, 93, 96, 98, 100][(i * 5) % 8]; tone(b, i * 0.045, 0.4, mtof(m), mtof(m), "sine", 0.1, ((i * 3) % 7) / 3.5 - 1, "pluck"); } },
  // Twelve seconds that fade in and out, so they can follow each other all through a shift.
  meadow: function (b) {
    var R = SOUND_RATE, n = b.l.length, a = 0, c = 0, rng = 77;
    for (var i = 0; i < n; i++) { rng = (rng * 1103515245 + 12345) & 0x7fffffff; var w = rng / 0x3fffffff - 1; a += (w - a) * 0.03; c += (w - c) * 0.02; var g = 0.35 + 0.2 * Math.sin(6.2832 * i / R / 6); b.l[i] += a * g; b.r[i] += c * g; }
    [[0.8, 3100, -0.7], [2.9, 2500, 0.6], [4.6, 3500, -0.2], [6.7, 2800, 0.8], [8.6, 3200, -0.8], [10.2, 2400, 0.3]].forEach(function (x, k) { for (var j = 0; j < 3 + k % 3; j++) tone(b, x[0] + j * 0.16, 0.1, x[1] * (j % 2 ? 1.15 : 1), x[1] * (j % 2 ? 0.95 : 1.2), "sine", 0.09, x[2], "pluck"); });
    arp(b, 1.5, [60, 67, 72, 76], 0.5, "tri", 0.07, -0.3, 1.6); arp(b, 7, [57, 64, 69, 72], 0.5, "tri", 0.07, 0.3, 1.6);
    var f = R * 0.8; for (var q = 0; q < f; q++) { b.l[q] *= q / f; b.r[q] *= q / f; b.l[n - 1 - q] *= q / f; b.r[n - 1 - q] *= q / f; }
  },
  gift: function (b) { noise(b, 0, 0.3, 0.15, 0, true, 9); arp(b, 0.25, [84, 79, 76, 79, 84, 88], 0.15, "sine", 0.28, 0, 0.6); },
  badge: function (b) { tone(b, 0, 0.08, 300, 900, "sine", 0.4, 0, "pluck"); arp(b, 0.08, [84, 88, 91, 96], 0.06, "tri", 0.22, 0.3); },
  grand: function (b) { var n = [48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 88, 91, 96]; n.forEach(function (m, i) { tone(b, i * 0.1, 0.9, mtof(m), mtof(m), "tri", 0.16, i / 6 - 1, "pluck"); }); [60, 64, 67, 72].forEach(function (m, i) { tone(b, 1.3, 1.6, mtof(m), mtof(m), "tri", 0.13, (i - 1.5) / 2, "pad", 0.003); }); },
  page: function (b) { noise(b, 0, 0.25, 0.2, -0.6, false, 10); noise(b, 0.1, 0.2, 0.1, 0.6, true, 18); }
};
var SOUND_LEN = { engine: 1.5, roar: 1.3, tail: 0.8, cannonsplash: 1.6, cannonhit: 1.8, dig: 1.2, robot: 1.2, click: 0.06, hello: 1.4, right: 0.7, wrong: 0.7, heart: 0.9, shamrock: 0.7, gold: 0.7, egg: 0.8, hop: 1.3, surprise: 1.4, treasure: 1.6, baby: 0.8, cottage: 1.5, lullaby: 3.2, puzzle: 1.1, giggle: 0.8, fairy: 1.6, neigh: 1.8, hug: 2.2, storm: 1.0, rainbow: 0.95, "catch": 0.35, coins: 0.7, miss: 0.4, dodge: 0.45, thunder: 1.5, umbrella: 0.6, move: 0.15, streak: 1.0, go: 2.3, pause: 0.5, cheer: 1.7,
  pot: 2.0, cash: 1.1, hooves: 1.5, jig: 1.4, wings: 1.6, upgrade: 1.0, ride: 1.3, gift: 1.8, shiftstart: 1.3, shiftend: 2.1, clover: 1.0, sparkle: 1.8, meadow: 12, badge: 0.5, grand: 3.0, page: 0.4 };
// One note of the scale for each color of the rainbow.
[60, 62, 64, 65, 67, 69, 71].forEach(function (m, i) {
  SOUND_LEN["paint" + (i + 1)] = 1.0;
  SOUNDS["paint" + (i + 1)] = function (b) { noise(b, 0, 0.35, 0.1, -0.4, true, 8); tone(b, 0.05, 0.8, mtof(m), mtof(m), "tri", 0.35, 0, "pluck"); tone(b, 0.05, 0.8, mtof(m + 12), mtof(m + 12), "sine", 0.2, 0.3, "pluck"); };
});
// The sounds of a run also come from the left and from the right.
["giggle", "engine", "roar", "heart", "shamrock", "egg", "gold", "storm", "rainbow", "catch", "coins", "miss", "dodge", "move"].forEach(function (n) {
  [["_l", 1, 0.1], ["_r", 0.1, 1]].forEach(function (s) {
    SOUND_LEN[n + s[0]] = SOUND_LEN[n];
    SOUNDS[n + s[0]] = function (b) { SOUNDS[n](b); for (var i = 0; i < b.l.length; i++) { b.l[i] *= s[1]; b.r[i] *= s[2]; } };
  });
});
var SOUND_NAMES = Object.keys(SOUNDS);
function finish(b) { for (var c = 0; c < 2; c++) { var ch = c ? b.r : b.l; for (var i = 0; i < ch.length; i++) ch[i] = Math.tanh(ch[i] * 1.1) * 0.92; } return b; }
function makeSound(name) { var b = sbuf(SOUND_LEN[name] || 0.6); if (SOUNDS[name]) SOUNDS[name](b); return finish(b); }

function kick(b, t, v) { tone(b, t, 0.18, 120, 40, "sine", v || 0.7, 0, "pluck"); }
function snare(b, t, v, p) { noise(b, t, 0.14, v || 0.25, p || 0, true, 22); tone(b, t, 0.08, 220, 180, "tri", (v || 0.25) * 0.6, 0, "pluck"); }

// 24-bit PCM WAV, 48,000 Hz, two channels.
function wavBytes(b) {
  var n = b.l.length, data = n * 6, out = new Uint8Array(44 + data), v = new DataView(out.buffer);
  var str = function (o, s) { for (var i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, "RIFF"); v.setUint32(4, 36 + data, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, SOUND_RATE, true); v.setUint32(28, SOUND_RATE * 6, true); v.setUint16(32, 6, true); v.setUint16(34, 24, true);
  str(36, "data"); v.setUint32(40, data, true);
  var o = 44;
  for (var i = 0; i < n; i++) for (var c = 0; c < 2; c++) {
    var ch = c ? b.r : b.l;
    var s = Math.round(Math.max(-1, Math.min(1, ch[i])) * 8388607); if (s < 0) s += 16777216;
    out[o++] = s & 255; out[o++] = (s >> 8) & 255; out[o++] = (s >> 16) & 255;
  }
  return out;
}
return { SOUND_RATE: SOUND_RATE, SOUND_GUIDE: SOUND_GUIDE, SOUND_NAMES: SOUND_NAMES, makeSound: makeSound, wavBytes: wavBytes };
}
var SK = SonaSoundKit();
