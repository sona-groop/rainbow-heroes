// SPDX-License-Identifier: AGPL-3.0-or-later
// Rainbow Heroes for phones (Android), Windows and web browsers (iPhone too).
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game and sounds are the same files the Linux app uses.
"use strict";
const NAME = APP_NAME;
const $ = id => document.getElementById(id);
const native = window.AppNative || null;
const KEY = "rainbowhero";
function load() { try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.users) return v; } catch (e) { /* none yet */ } return { last: null, users: {} }; }
const P = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { say("Could not save. The storage for this app may be full.", true); return false; } }
const READER = !!(native && native.isScreenReaderOn && native.isScreenReaderOn());
const DEFAULTS = { speech: true, rate: 1, sounds: true, meadow: true, voices: true, puzzles: true, pictures: true, effectsVolume: 80, big: false, contrast: false };
function fillSettings(s) { s = s || {}; for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k]; for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k]; return s; }
let user = null, signedIn = false, S = fillSettings({}), guestGame = null;
const rng = makeRng((Date.now() ^ 0x5eed) >>> 0);
function storyOf() { const u = user ? P.users[user] : null; if (!u) return guestGame; u.game = fixState(u.game); return u.game; }
function setStory(st) { const u = user ? P.users[user] : null; if (u) { u.game = st; persist(); } else guestGame = st; }
async function hashPin(pin, salt) {
  const text = salt + ":" + pin;
  if (window.crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  let h = 2166136261; for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return "f" + h.toString(16);
}

// ---- Speech: the host's voice (the device's voice) reads every screen, unless turned off.
let lastText = "", alt = false;
function speak(text, urgent) {
  if (!S.speech || !text) return;
  if (native && native.speak) native.speak(text, S.rate, !!urgent);
  else if (window.speechSynthesis) { if (urgent) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = S.rate; u.lang = "en-US"; speechSynthesis.speak(u); }
}
function say(text, urgent, spoken) {
  if (!text) return;
  lastText = spoken || text; alt = !alt;
  $("status").textContent = text + (alt ? "" : " ");
  if (spoken) { const was = S.speech; S.speech = true; speak(spoken, urgent); S.speech = was; } else speak(text, urgent);
}
function hush() { if (native && native.stop) native.stop(); else if (window.speechSynthesis) speechSynthesis.cancel(); }

// ---- Sound: every effect is made by the app (48,000 Hz stereo).
let ac = null; const buffers = {}, loading = {};
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SK.SOUND_RATE }); } catch (e) { try { ac = new AudioContext(); } catch (e2) { ac = null; } } }
  if (ac && ac.state === "suspended") ac.resume();
  return ac;
}
function playSound(name, vol) {
  if (!S.sounds || !audio()) return;
  if (!buffers[name]) { const asked = Date.now(); loadSound(name).then(() => { if (Date.now() - asked < 1500) startSound(name, vol); }); return; }
  startSound(name, vol);
}
// The real recordings are in the sfx folder. If one cannot be read, sounds.js makes the sound.
function loadSound(name) {
  if (!loading[name]) loading[name] = fetch("sfx/" + name + ".wav").then(r => { if (!r.ok) throw new Error("no file"); return r.arrayBuffer(); }).then(d => ac.decodeAudioData(d)).then(b => { b.real = true; buffers[name] = b; })
    .catch(() => { const b = SK.makeSound(name), buf = ac.createBuffer(2, b.l.length, SK.SOUND_RATE); buf.copyToChannel(b.l, 0); buf.copyToChannel(b.r, 1); buffers[name] = buf; });
  return loading[name];
}
const RUN_SOUNDS = ["heart", "shamrock", "egg", "gold", "storm", "rainbow", "catch", "coins", "miss", "dodge", "move"].flatMap(n => [n, n + "_l", n + "_r"]).concat(["go", "right", "streak", "thunder", "umbrella", "pause"]);
function startSound(name, vol) {
  const src = ac.createBufferSource(); src.buffer = buffers[name]; const g = ac.createGain(); g.gain.value = (vol === undefined ? 1 : vol) * S.effectsVolume / 100; src.connect(g).connect(ac.destination); src.start();
}
// ---- Character voices: the character speaks first. Then the focus moves, and the screen is read, so nobody
// talks over anybody. Any key goes on sooner.
let voiceSrc = null, voiceRest = null, voiceTimer = 0;
function dropVoice() { clearTimeout(voiceTimer); voiceRest = null; if (voiceSrc) { voiceSrc.onended = null; try { voiceSrc.stop(); } catch (e) { /* over already */ } voiceSrc = null; } }
function finishVoice(heard) { const rest = voiceRest; dropVoice(); if (rest) rest(heard); }
function playVoice(id, rest) {
  if (!id || !S.voices || !S.sounds || !audio() || ac.state === "closed") { rest(false); return; }
  hush(); voiceRest = rest; voiceTimer = setTimeout(() => finishVoice(false), 2500);
  fetch("voices/" + id + ".wav").then(r => { if (!r.ok) throw new Error("no file"); return r.arrayBuffer(); }).then(d => ac.decodeAudioData(d)).then(b => {
    if (voiceRest !== rest) return;
    clearTimeout(voiceTimer); voiceTimer = setTimeout(() => finishVoice(true), b.duration * 1000 + 700);
    const g = ac.createGain(); g.gain.value = Math.min(1, S.effectsVolume / 80); voiceSrc = ac.createBufferSource(); voiceSrc.buffer = b; voiceSrc.connect(g).connect(ac.destination); voiceSrc.onended = () => finishVoice(true); voiceSrc.start();
  }).catch(() => { if (voiceRest === rest) finishVoice(false); });
}
function picture(id, cls) { const im = el("img", { src: "img/" + id + ".jpg", alt: "Picture: " + PICTURES[id], cls: cls || "scene" }); return im; }
function applyLooks() { document.body.classList.toggle("contrast", !!S.contrast); document.body.classList.toggle("big", !!S.big); }

// ---- Building pages -----------------------------------------------------------------------
const TABS = [["cottage", "Cottage"], ["story", "Play"], ["daily", "Daily Goals"], ["brain", "Puzzles and Trivia"], ["tale", "Story"], ["settings", "Settings"], ["about", "About"]];
let backFn = null, pageId = "", keyFn = null, timers = [];
function clearTimers() { timers.forEach(t => clearTimeout(t)); timers = []; }
function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
function el(tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { if (k === "text") e.textContent = props[k]; else if (k === "cls") e.className = props[k]; else e.setAttribute(k, props[k]); }
  for (const kid of kids || []) if (kid) e.appendChild(kid);
  return e;
}
function btn(label, fn, desc, aria) {
  const b = el("button", { type: "button", text: label });
  if (aria || desc) b.setAttribute("aria-label", (aria || label) + (desc ? ". " + desc : ""));
  b.addEventListener("click", () => { audio(); playSound("click", 0.5); fn(); });
  return b;
}
const p_ = (text, cls) => el("p", { text: text, cls: cls || "" });
const reading = (text, label) => el("div", { cls: "reading", tabindex: "-1", role: "region", "aria-label": label || "Text", text: text });
function storyShown() { const g = storyOf(); return !g || storyOn(g); }   // without the story, its tab is hidden
function nav(current) {
  const n = el("nav", { "aria-label": "Tabs" });
  TABS.forEach(([id, label]) => { if (id === "tale" && !storyShown()) return; const b = btn(label, () => openTab(id)); if (id === current) { b.setAttribute("aria-current", "page"); b.className = "current"; } n.appendChild(b); });
  return n;
}
function page(id, title, kids, focus, back, tab) {
  clearTimers(); stopRun(); dropVoice(); keyFn = null;
  pageId = id; backFn = back || null;
  const m = $("main"); m.innerHTML = "";
  if (tab !== null && signedIn) m.appendChild(nav(tab || ""));
  const h = el("h1", { text: title, tabindex: "-1" }); m.appendChild(h);
  for (const k of kids) if (k) m.appendChild(k);
  document.title = title + " - " + NAME; if (focus !== "wait") (focus || h).focus(); window.scrollTo(0, 0);
}
function openTab(id) { if (!signedIn) return; ({ story: () => storyPage(), cottage: () => cottageTab(), daily: () => dailyTab(), brain: () => brainTab(), tale: () => taleTab(), settings: () => settingsPage(), about: () => helpPage(() => enter()) })[id](); }

// ---- Sign in ------------------------------------------------------------------------------------
function signInPage(first) {
  user = null; signedIn = false;
  const names = Object.keys(P.users).sort((a, b) => (b === P.last) - (a === P.last) || a.localeCompare(b));
  const people = names.map(n => btn(n, () => signIn(n), (P.users[n].salt ? "Has a password. " : "") + (P.users[n].game && P.users[n].game.name ? "Hero: " + P.users[n].game.name : "No game yet"), "Sign in as " + n));
  const fresh = btn("New profile", () => newProfilePage(), "Make a profile so your game is saved");
  page("signin", "Welcome to " + NAME, [p_(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
    ...people, fresh, btn("Play as a guest", () => useProfile(null), "Nothing is saved"), btn("Help", () => helpPage(() => signInPage()))], people[0] || fresh, null, null);
  playSound("hello");
  say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, or play as a guest.", true);
}
function signIn(n) {
  const u = P.users[n]; if (!u.salt) { useProfile(n); return; }
  const inp = el("input", { type: "password", id: "pw", autocomplete: "current-password" });
  const go = async () => { if (await hashPin(inp.value, u.salt) === u.hash) useProfile(n); else { playSound("wrong"); say("That password is not right. Try again.", true); inp.value = ""; inp.focus(); } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  page("password", "Password for " + n, [el("label", { for: "pw", text: "Password" }), inp, btn("Sign in", go), btn("Back", () => signInPage())], inp, () => signInPage(), null);
  say("Type the password for " + n + ", then press Sign in.", true);
}
function newProfilePage(keepGuest, made) {
  const name = el("input", { type: "text", id: "nm", maxlength: "30", autocomplete: "off" }), pw = el("input", { type: "password", id: "p1" }), pw2 = el("input", { type: "password", id: "p2" });
  const back = () => (made ? storyPage() : signedIn ? accountPage() : signInPage());
  const make = btn("Make my profile", async () => {
    const n = name.value.trim(); let err = "";
    if (!n) err = "Type your name first."; else if (Object.keys(P.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + "."; else if (pw.value !== pw2.value) err = "The two passwords are not the same.";
    if (err) { playSound("wrong"); say(err, true); return; }
    const salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : "";
    P.users[n] = { salt: salt, hash: salt ? await hashPin(pw.value, salt) : "", settings: fillSettings({}), game: keepGuest && !user ? guestGame : null };
    if (made) { persist(); playSound("hello"); made(n); return; }
    user = n; persist(); useProfile(n, true);
  });
  page("newprofile", "New profile", [el("label", { for: "nm", text: "Your name" }), name, el("label", { for: "p1", text: "Password (you can leave it empty)" }), pw, el("label", { for: "p2", text: "Type the password again" }), pw2, make, btn("Back", back)], name, back, null);
  say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
}
function useProfile(n, fresh) {
  user = n; signedIn = true;
  if (n) { const u = P.users[n]; u.settings = fillSettings(u.settings); u.game = fixState(u.game); S = u.settings; P.last = n; persist(); }
  else { S = fillSettings({}); guestGame = null; }
  applyLooks();
  enter(n ? (fresh ? "Welcome, " + n + "!" : "Welcome back, " + n + "!") : "Hi, guest! Your game will not be saved. To make a profile, open the Cottage tab and choose My profile.");
}

// ---- Game: continue, or start a new hero -------------------------------------------------------
let st = null, shown = null;
function storyPage(greet) {
  const g = storyOf();
  if (!g || !g.name) {
    page("story", "Rainbow Heroes", [p_("Make a new hero to begin.")], null, null, "story");
    return beginNew(greet);
  }
  const cont = btn("Continue as " + g.name, () => play(g), rankOf(g) + (g.run ? ", in the middle of a run" : ""));
  const fresh = btn("Start over with a new hero", () => confirmNew());
  page("story", "Rainbow Heroes", [p_(g.name + ". Rank: " + rankOf(g) + ". " + purse(g) + (g.run ? " You are in the middle of a run." : "")), cont, fresh, btn("See my progress", () => progressPage())], cont, null, "story");
  keyFn = e => { if (e.key === "1") { cont.click(); return true; } if (e.key === "2") { fresh.click(); return true; } return false; };
  say((greet ? greet + " " : "") + "Play. Press 1 to continue as " + g.name + ", or 2 to start over.", true);
}
function beginNew(greet) {
  const g = newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0, user || "");
  setStory(g); play(g, greet);
}
function confirmNew() {
  const g = storyOf(), no = btn("No, keep " + g.name, () => storyPage());
  page("new", "Start over?", [p_("This replaces " + g.name + "'s game, with all the money, gold, upgrades and badges. It cannot be undone."), no, btn("Yes, start over", () => beginNew())], no, () => storyPage(), "story");
  say("Start over? This replaces " + g.name + "'s game. Choose No or Yes.", true);
}
function play(g, greet) { st = g; comeBack(g); if (g.run) g.run.paused = true; showScreen(view(st), greet); }
// Every choice changes the game, and the game is saved right away.
function act(fn) {
  let next;
  try { next = fn(); } catch (e) { say("Something went wrong: " + e.message, true); return; }
  setStory(st); showScreen(next);
}
function showScreen(scr, greet) {
  if (scr.app) { ({ account: accountPage, progress: progressPage, journal: journalPage })[scr.app](); return; }
  shown = scr;
  if (scr.run) return runPage(scr, greet);
  const kids = [S.pictures && scr.pic ? picture(scr.pic) : null, reading(scr.text, "Text")];
  let focus = null;
  if (scr.input) {
    const inp = el("input", { type: "text", id: "answer", maxlength: "40", autocomplete: "off" });
    const send = () => { if (!inp.value.trim()) { say("Type something first.", true); inp.focus(); return; } const v = inp.value; act(() => scr.input.go(v)); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); send(); } });
    kids.push(el("label", { for: "answer", text: scr.input.label }), inp, btn("Enter", send));
    focus = inp;
  }
  const bs = scr.choices.map((c, i) => btn((i < 9 ? (i + 1) + ". " : (i === 9 ? "0. " : "")) + c.label, () => act(() => c.go())));
  kids.push(...bs);
  kids.push(btn("Hear it again", () => { dropVoice(); say(scr.text, true); }, "Key R"));
  kids.push(btn(user ? "Save and leave" : "Leave the game", () => { hush(); setStory(st); storyPage(user ? "Your game is saved." : ""); }, user ? "Your game saves after every choice" : "Guests' games are not saved"));
  const first = focus || bs[0];
  page("game", scr.title, kids, scr.voice ? "wait" : first, scr.back ? () => act(scr.back) : () => storyPage(), st.page === "daily" ? "daily" : BRAIN_PAGES.indexOf(st.page) >= 0 ? "brain" : COTTAGE_PAGES.indexOf(st.page) >= 0 ? "cottage" : TALE_PAGES.indexOf(st.page) >= 0 ? "tale" : "story");
  keyFn = e => {
    const n = e.key === "0" ? 10 : parseInt(e.key, 10);
    if (n >= 1 && n <= Math.min(10, scr.choices.length)) { play_("click"); act(() => scr.choices[n - 1].go()); return true; }
    if (e.key === "r" || e.key === "R") { say(scr.text, true); return true; }
    if (scr.pic && (e.key === "v" || e.key === "V")) { say("The picture: " + PICTURES[scr.pic], true); return true; }
    if (st.kind && (e.key === "g" || e.key === "G")) { act(() => collectClovers(st)); return true; }
    if (st.kind && (e.key === "s" || e.key === "S")) { say(statusLine(st), true); return true; }
    if (st.kind && (e.key === "h" || e.key === "H")) { say(hintLine(st), true); return true; }
    if (st.kind && (e.key === "t" || e.key === "T")) { say(todayLine(st), true); return true; }
    if (st.kind && (e.key === "x" || e.key === "X")) { act(() => openFinds(st)); return true; }
    if (st.kind && (e.key === "d" || e.key === "D")) { act(() => openDaily(st)); return true; }
    if (st.kind && (e.key === "w" || e.key === "W")) { act(() => openWords(st)); return true; }
    if (st.kind && (e.key === "a" || e.key === "A")) { act(() => openClub(st)); return true; }
    if (st.kind && (e.key === "b" || e.key === "B")) { act(() => openNursery(st)); return true; }
    if (st.kind && (e.key === "c" || e.key === "C")) { act(() => openCottage(st)); return true; }
    if (st.kind && (e.key === "o" || e.key === "O")) { act(() => openTale(st)); return true; }
    if (st.kind && (e.key === "f" || e.key === "F")) { act(() => followTrail(st)); return true; }
    if (st.kind && (e.key === "p" || e.key === "P")) { act(() => openPuzzle(st)); return true; }
    return false;
  };
  if (scr.sound) play_(scr.sound, scr.voice && S.voices ? 0.3 : 1);
  const rest = heard => {
    if (scr.voice) first.focus();
    if (/You earned the badge|New achievement/.test(scr.text)) later(900, () => play_("badge"));
    if (/Surprise!/.test(scr.text)) later(1500, () => play_("surprise"));
    if (/Treasure!/.test(scr.text) && scr.sound !== "treasure") later(/Surprise!/.test(scr.text) ? 3400 : 700, () => play_("treasure"));
    say((greet ? greet + " " : "") + (heard ? scr.plain : scr.text), true); lastText = scr.text;
  };
  if (scr.voice) playVoice(scr.voice, rest); else rest(false);
}
// While a game screen is open: say the news (a golden shamrock, the end of a shift) and play the meadow.
let meadowNext = 0, away = false;
function idle() {
  if (pageId !== "game" || !st || !st.kind || !shown || shown.run || shown.input || away || voiceRest) return;
  const news = idleNews(st, S.puzzles);
  if (st.shift && S.meadow && !document.hidden && Date.now() >= meadowNext) { meadowNext = Date.now() + 11500; play_("meadow", 0.4); }
  if (!news) return;
  setStory(st); play_(/Surprise!/.test(news) ? "surprise" : /Treasure!/.test(news) ? "treasure" : /puzzle popped up/.test(news) ? "puzzle" : /shift is finished/.test(news) ? "shiftend" : /golden shamrock/.test(news) ? "clover" : "badge"); say(news, false);
}
setInterval(idle, 4000);
function play_(name, vol) { playSound(name, vol); }
// ---- The Rainbow Run. runTick runs ten times a second.
const RUN_KEYS = [["left", "Left", "Left arrow or A"], ["middle", "Middle", "Up arrow, Down arrow or S"], ["right", "Right", "Right arrow or D"], ["time", "Time left", "T"], ["count", "What I caught", "C"], ["where", "Where am I", "W"], ["pause", "Pause or go on", "P"]];
const KEYMAP = { ArrowLeft: "left", a: "left", A: "left", ArrowUp: "middle", ArrowDown: "middle", s: "middle", S: "middle", ArrowRight: "right", d: "right", D: "right", t: "time", T: "time", c: "count", C: "count", w: "where", W: "where", p: "pause", P: "pause" };
let runSky = null, runLanes = null, runTimer = null, runLast = 0, runSave = 0, runBox = null;
function stopRun() { if (runTimer) { clearInterval(runTimer); runTimer = null; } }
function runOut(out) {
  for (const m of out.msgs) { if (m.sound) play_(m.sound); if (m.text) say(m.text, m.urgent); }
  if (out.status && runBox) runBox.textContent = out.status;
  if (st.run && runSky) {
    const it = itemPicture(st), key = it ? it.lane + it.pic : "";
    if (key !== runSky.key) { runSky.key = key; runSky.cells.forEach((c, i) => { c.textContent = ""; if (it && it.lane === i) c.appendChild(picture(it.pic, "falling")); }); }
  }
  if (st.run && runLanes) runLanes.forEach((b, i) => b.classList.toggle("here", i === st.run.lane));
  if (out.finished) { stopRun(); setStory(st); showScreen(view(st)); setStory(st); }
}
function runDo(k) { audio(); runOut(runKey(st, k)); }
function runPage(scr, greet) {
  runBox = el("p", { cls: "reading", id: "run", text: "" });
  const bs = RUN_KEYS.map(([k, label, key]) => { const b = el("button", { type: "button", text: label, "aria-label": label + ". Key " + key }); b.addEventListener("click", () => runDo(k)); return b; });
  runLanes = bs.slice(0, 3); runSky = null; let sky = null;
  if (S.pictures) { const cells = [0, 1, 2].map(() => el("div", {})); sky = el("div", { cls: "sky", "aria-hidden": "true" }, cells); runSky = { cells: cells, key: "" }; }
  if (audio()) RUN_SOUNDS.forEach(loadSound);
  const menu = btn("Run menu", () => act(scr.back), "Key Escape");
  page("game", scr.title, [runBox, sky, el("div", { cls: "lanes", role: "group", "aria-label": "Move" }, bs.slice(0, 3)), ...bs.slice(3), menu], bs[1], () => act(scr.back), "story");
  keyFn = e => { const k = KEYMAP[e.key]; if (k) { runDo(k); return true; } return false; };
  if (scr.sound) play_(scr.sound);
  say((greet ? greet + " " : "") + scr.text, true);
  runLast = Date.now(); runSave = 0;
  runTimer = setInterval(() => {
    const now = Date.now(), dt = Math.min(0.5, (now - runLast) / 1000); runLast = now;
    runSave += dt; if (runSave > 5) { runSave = 0; setStory(st); }
    runOut(runTick(st, dt));
  }, 100);
}
// ---- The Puzzles and Trivia tab is a part of the game. ----
function brainTab() {
  const g = storyOf(); if (!g || !g.name || !g.kind) { storyPage("Make your hero first. Then you can play the puzzles."); return; }
  st = g; act(() => openBrain(g));
}
// Everything starts in the cottage. A new hero is made there first.
function enter(greet) {
  const g = storyOf(); if (!g || !g.name || !g.kind) { storyPage(greet); return; }
  st = g; if (g.run) g.run.paused = true; const scr = openCottage(g); setStory(g); showScreen(scr, greet);
}
function dailyTab() {
  const g = storyOf(); if (!g || !g.name || !g.kind) { storyPage("Make your hero first. Then your daily goals begin."); return; }
  st = g; act(() => openDaily(g));
}
function taleTab() {
  const g = storyOf(); if (!g || !g.name || !g.kind) { storyPage("Make your hero first. Then the story begins."); return; }
  st = g; act(() => openTale(g));
}
// The cottage is a part of the game too. Without a hero, only the profile is there.
function cottageTab() {
  const g = storyOf(); if (!g || !g.name || !g.kind) { accountPage(); return; }
  st = g; act(() => openCottage(g));
}
// ---- Progress ----
function progressPage() {
  const g = storyOf(), has = g && g.name && g.kind, text = has ? progressText(g) : "No hero yet. Start the game to make one.";
  if (has) setStory(g);
  const kept = user ? "Your progress is saved for " + user + "." : "You are a guest, so this progress is not saved. Make a profile to keep it.", body = reading(text, "Progress");
  page("progress", "Progress", [body, p_(kept), user ? null : btn("Make a profile and keep my game", () => newProfilePage(true)), btn("All my records", () => journalPage()), btn("Back to my cottage", () => cottageTab())], body, () => cottageTab(), "cottage");
  say("Progress. " + (has ? todayLine(g) + " " : "") + kept + " The whole list has focus.", true);
}
// ---- Records ----------------------------------------------------------------------------------------
function journalPage() {
  const g = storyOf();
  const text = g && g.name ? journal(g) : "No hero yet. Start the game to make one.";
  const body = reading(text, "Records");
  page("journal", "Records", [body, btn("Back to my progress", () => progressPage())], body, () => progressPage(), "cottage");
  say("Records. " + (g && g.name ? g.name + ", " + rankOf(g) + ". " : "") + "The records have focus.", true);
}
// ---- Sign in tab, settings, help ----------------------------------------------------------------------
function accountPage() {
  const items = [];
  let text;
  if (user) {
    const g = storyOf();
    text = "You are signed in as " + user + ". Your game and your progress save by themselves after every choice." + (g && g.name ? " Your hero is " + g.name + "." : "");
    items.push(p_(text), btn("Save my game now", () => { const okSaved = persist(); playSound(okSaved ? "badge" : "wrong"); if (okSaved) say("Saved! Your game is safe.", true); }), btn("Change my password", () => passwordPage()), btn("Sign out or switch profile", () => signInPage()), btn("Make a new profile", () => newProfilePage()));
  } else {
    text = "You are a guest, so your game is not saved yet. Make a profile to keep it.";
    items.push(p_(text), btn("Make a profile and keep my game", () => newProfilePage(true)), btn("Sign in as someone else", () => signInPage()));
  }
  items.push(p_("Your game is kept on this device only, in this app's own storage. Nothing is sent anywhere."));
  const g = storyOf(), has = g && g.name && g.kind, back = () => (has ? cottageTab() : storyPage());
  if (has) items.splice(1, 0, reading(profileText(g), "My hero"));
  items.push(btn(has ? "Back to my cottage" : "Back to the game", back));
  page("account", "My profile", items, items.find(x => x.tagName === "BUTTON"), back, "cottage");
  say("My profile. " + text + (has ? " " + profileText(g) : ""), true);
}
function passwordPage() {
  const u = P.users[user], old = el("input", { type: "password", id: "op" }), pw = el("input", { type: "password", id: "np" }), pw2 = el("input", { type: "password", id: "np2" });
  const ok = btn("Change password", async () => {
    if (u.salt && await hashPin(old.value, u.salt) !== u.hash) { playSound("wrong"); say("The old password is not right.", true); return; }
    if (pw.value !== pw2.value) { playSound("wrong"); say("The two new passwords are not the same.", true); return; }
    u.salt = pw.value ? Math.random().toString(36).slice(2) + Date.now().toString(36) : ""; u.hash = u.salt ? await hashPin(pw.value, u.salt) : "";
    persist(); accountPage(); say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
  });
  page("password2", "Change my password", (u.salt ? [el("label", { for: "op", text: "Old password" }), old] : []).concat([el("label", { for: "np", text: "New password (empty for none)" }), pw, el("label", { for: "np2", text: "Type the new password again" }), pw2, ok, btn("Back", () => accountPage())]), u.salt ? old : pw, () => accountPage(), "cottage");
  say("Change your password.", true);
}
// This one belongs to the game of the player, not to the settings.
function storyBox() {
  const g = storyOf(); if (!g || !g.kind) return null;
  const c = el("input", { type: "checkbox", id: "s_story" }); c.checked = storyOn(g); c.addEventListener("change", () => { const t = chooseStory(g, c.checked); setStory(g); playSound("click"); say(t, true); });
  return el("label", {}, [c, document.createTextNode(" Play with the story")]);
}
function settingsPage() {
  const check = (key, label, after) => { const c = el("input", { type: "checkbox", id: "s_" + key }); c.checked = !!S[key]; c.addEventListener("change", () => { S[key] = c.checked; persist(); if (after) after(); playSound("click"); }); return el("label", {}, [c, document.createTextNode(" " + label)]); };
  const range = (key, label, lo, hi, step) => { const r = el("input", { type: "range", id: "s_" + key, min: lo, max: hi, step: step }); r.value = S[key]; r.addEventListener("change", () => { S[key] = parseFloat(r.value); persist(); }); return el("label", {}, [document.createTextNode(label + " "), r]); };
  const first = check("speech", "Voice (reads every screen and the calls in a Rainbow Run)");
  page("settings", "Settings", [first, range("rate", "Voice speed", 0.5, 2.5, 0.1), check("sounds", "Sound effects"), check("meadow", "Meadow sounds during a shift"), check("voices", "Character voices"), check("puzzles", "Puzzles that pop up while I play"), storyBox(), range("effectsVolume", "Effects volume", 0, 100, 5),
    check("pictures", "Pictures"), check("big", "Large text", applyLooks), check("contrast", "High contrast", applyLooks), p_(user ? "Settings are saved for " + user + "." : "You are a guest: settings are not saved."), btn("Help", () => helpPage(() => settingsPage()))], first.querySelector("input"), () => enter(), "settings");
  say("Settings. Voice, sounds and looks.", true);
}
function helpPage(back) {
  const body = reading(HELP_TEXT + "\n\nSound effects:\n" + Object.keys(SK.SOUND_GUIDE).map(k => SK.SOUND_GUIDE[k]).join(".\n") + ".", "Help");
  page("help", "About and Help", [body, btn("Back", back)], body, back, signedIn ? "about" : null);
  say("About and Help. The help text has focus.", true);
}
// ---- Keys, Back button ------------------------------------------------------------------------------
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { hush(); e.preventDefault(); if (backFn) backFn(); return; }
  if (voiceRest) { finishVoice(true); if (/^(Enter| |Tab|Shift|Control|Alt)$/.test(e.key)) { e.preventDefault(); return; } }
  if (e.key === "F1") { e.preventDefault(); if (pageId !== "help") helpPage(signedIn ? () => enter() : () => signInPage()); return; }
  if (e.key === "F2") { e.preventDefault(); S.speech = !S.speech; persist(); if (!S.speech) hush(); else say("Voice on.", true); return; }
  if (e.key === "F3") { e.preventDefault(); S.sounds = !S.sounds; persist(); say(S.sounds ? "Sound effects on." : "Sound effects off.", true); return; }
  if (e.key === "F5" && lastText) { e.preventDefault(); say(lastText, true); return; }
  const typing = e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (keyFn && !typing && !e.ctrlKey && !e.altKey && !e.metaKey && keyFn(e)) { e.preventDefault(); return; }
  if (native && e.ctrlKey && /^[1-7]$/.test(e.key) && signedIn) { e.preventDefault(); openTab(TABS[parseInt(e.key, 10) - 1][0]); }
});
window.appBack = () => { if (backFn) { backFn(); return true; } return false; };
window.appResume = () => { away = false; };
window.appPause = () => { finishVoice(true); hush(); away = true; if (ac) ac.suspend(); if (st && st.run && st.page === "run" && pageId === "game") { act(shown.back); hush(); } };
signInPage(true);
