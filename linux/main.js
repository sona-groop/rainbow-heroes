// SPDX-License-Identifier: AGPL-3.0-or-later
// Rainbow Heroes for Linux: GTK 3, run with GJS.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// The game and sounds are shared with the phone, Windows and web app (in ../www).
imports.gi.versions.Gtk = "3.0";
imports.gi.versions.Gdk = "3.0";
imports.gi.versions.Atk = "1.0";
imports.gi.versions.GdkPixbuf = "2.0";
const { Gtk, Gdk, GLib, Gio, Atk, GdkPixbuf } = imports.gi;
const System = imports.system;
let Gst = null;
try { imports.gi.versions.Gst = "1.0"; Gst = imports.gi.Gst; Gst.init(null); } catch (e) { Gst = null; }

const APP_ID = "org.sona.RainbowHero";
const HERE = GLib.path_get_dirname(System.programPath || System.programInvocationName);
const WWW = GLib.getenv("RAINBOW_HERO_WWW") || GLib.build_filenamev([HERE, "..", "www"]);
const SILENT = !!GLib.getenv("RAINBOW_HERO_SILENT");   // tests: no speech, no sound
function readText(path) { const [, bytes] = GLib.file_get_contents(path); return new TextDecoder().decode(bytes); }
const FILES = ["sounds.js", "world.js", "hero.js"];
const NS = (0, eval)(FILES.map(f => readText(GLib.build_filenamev([WWW, f]))).join("\n;\n") +
  "\n;({ VERSION, APP_NAME, SK, HELP_TEXT, CLOCK, LANDS, idleNews, statusLine, collectClovers, hintLine, openPuzzle, followTrail, openFinds, openNursery, openDaily, openClub, openWords, WORDS, openCottage, openTale, storyOn, chooseStory, TALE_PAGES, comeBack, COTTAGE_PAGES, profileText, BABIES, openBrain, BRAIN_PAGES, progressText, todayLine, PICTURES, itemPicture, SKILLS, BADGES, makeRng, newState, fixState, view, journal, rankOf, purse, runTick, runKey, robotStep })");
const NAME = NS.APP_NAME;

// ---- Settings and profiles ---------------------------------------------------------------
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), "rainbow-hero"]);
const PROFILES = GLib.build_filenamev([CONFIG_DIR, "profiles.json"]);
const DEFAULTS = { speech: true, speakMenus: null, rate: 175, sounds: true, meadow: true, voices: true, puzzles: true, pictures: true, effectsVolume: 80, large: false, contrast: false };
function loadStore() { try { const st = JSON.parse(readText(PROFILES)); st.users = st.users || {}; return st; } catch (e) { return { last: null, users: {} }; } }
function saveStore(st) { try { GLib.mkdir_with_parents(CONFIG_DIR, 0o700); GLib.file_set_contents(PROFILES, JSON.stringify(st, null, 1)); GLib.chmod(PROFILES, 0o600); return true; } catch (e) { return false; } }
function hashPin(pin, salt) { return GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, salt + ":" + pin, -1); }
let readerCache = null;
function screenReaderRunning() {
  if (readerCache !== null) return readerCache;
  try { const [, out] = GLib.spawn_command_line_sync("pgrep -f -i -c /linda-|orca"); readerCache = parseInt(new TextDecoder().decode(out), 10) > 0; } catch (e) { readerCache = false; }
  return readerCache;
}
function fillSettings(s) {
  s = s || {};
  for (const k in DEFAULTS) if (!(k in s)) s[k] = DEFAULTS[k];
  for (const k of Object.keys(s)) if (!(k in DEFAULTS)) delete s[k];
  // With a screen reader, it reads the buttons itself; the host still reads every screen.
  if (s.speakMenus === null) s.speakMenus = !screenReaderRunning();
  return s;
}

// ---- Speech and sound ---------------------------------------------------------------------
class Speaker {
  constructor() { this.pipe = null; this.proc = null; if (SILENT) return; try { this.proc = Gio.Subprocess.new(["python3", GLib.build_filenamev([HERE, "speak_helper.py"])], Gio.SubprocessFlags.STDIN_PIPE); this.pipe = this.proc.get_stdin_pipe(); } catch (e) { this.proc = null; } }
  send(line) { if (!this.pipe) return; try { this.pipe.write_all(new TextEncoder().encode(line + "\n"), null); } catch (e) { this.pipe = null; } }
  say(text, urgent, rate) { this.send("SAY " + Math.round(rate || 175) + " " + (urgent ? 1 : 0) + " 0 " + String(text).replace(/\s+/g, " ")); }
  stop() { this.send("STOP"); }
  close() { this.stop(); if (this.proc) this.proc.force_exit(); }
}
class Audio {
  constructor(settings) {
    this.settings = settings; this.playing = new Set();
    this.dir = GLib.build_filenamev([GLib.get_user_cache_dir(), "rainbow-hero", "sounds-" + NS.VERSION]);
    this.ok = Gst !== null && Gst.ElementFactory.find("playbin") !== null && !SILENT;
    this.real = GLib.build_filenamev([WWW, "sfx"]);   // the real recordings
    if (this.ok && !GLib.file_test(this.real, GLib.FileTest.IS_DIR)) { try { this.maker = Gio.Subprocess.new(["gjs", GLib.build_filenamev([HERE, "makesounds.js"]), this.dir, WWW], Gio.SubprocessFlags.NONE); } catch (e) { this.maker = null; } }
  }
  path(name) { const real = GLib.build_filenamev([this.real, name + ".wav"]); if (GLib.file_test(real, GLib.FileTest.EXISTS)) return real; return GLib.build_filenamev([this.dir, name + ".wav"]); }
  play(name, vol) {
    if (!this.ok || !this.settings.sounds || this.playing.size > 20 || !GLib.file_test(this.path(name), GLib.FileTest.EXISTS)) return;
    const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return;
    pb.set_property("uri", GLib.filename_to_uri(this.path(name), null)); pb.set_property("volume", Math.max(0, Math.min(1.5, (vol === undefined ? 1 : vol) * this.settings.effectsVolume / 100)));
    const bus = pb.get_bus(); bus.add_signal_watch();
    bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) { pb.set_state(Gst.State.NULL); bus.remove_signal_watch(); this.playing.delete(pb); } });
    this.playing.add(pb); pb.set_state(Gst.State.PLAYING);
  }
  // A character speaks. done() runs when the recording is over. Returns false when it cannot be played.
  voice(id, done) {
    const file = GLib.build_filenamev([WWW, "voices", id + ".wav"]);
    if (!this.ok || !this.settings.sounds || !this.settings.voices || !GLib.file_test(file, GLib.FileTest.EXISTS)) return false;
    const pb = Gst.ElementFactory.make("playbin", null); if (!pb) return false;
    pb.set_property("uri", GLib.filename_to_uri(file, null)); pb.set_property("volume", Math.min(1, this.settings.effectsVolume / 80));
    const bus = pb.get_bus(); bus.add_signal_watch(); this.talker = { pb: pb, bus: bus };
    bus.connect("message", (_b, msg) => { if (msg.type === Gst.MessageType.EOS || msg.type === Gst.MessageType.ERROR) { this.stopVoice(); done(); } });
    pb.set_state(Gst.State.PLAYING); return true;
  }
  stopVoice() { const t = this.talker; this.talker = null; if (t) { t.pb.set_state(Gst.State.NULL); t.bus.remove_signal_watch(); } }
  stopAll() { this.stopVoice(); for (const pb of this.playing) pb.set_state(Gst.State.NULL); this.playing.clear(); if (this.maker) this.maker.force_exit(); }
}

// ---- The window --------------------------------------------------------------------------------
const TABS = [["cottage", "Cotta_ge"], ["story", "_Play"], ["daily", "_Daily Goals"], ["brain", "P_uzzles and Trivia"], ["tale", "S_tory"], ["settings", "Setti_ngs"], ["about", "_About"]];
class Win {
  constructor(app) {
    this.store = loadStore(); this.user = null; this.signedIn = false; this.timers = [];
    this.settings = fillSettings({}); this.guestGame = null;
    this.speaker = new Speaker(); this.audio = new Audio(this.settings);
    this.rng = NS.makeRng((Date.now() ^ 0x5eed) >>> 0);
    this.win = new Gtk.ApplicationWindow({ application: app, title: NAME, default_width: 960, default_height: 760 });
    this.css = new Gtk.CssProvider();
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), this.css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    const outer = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL });
    this.stack = new Gtk.Stack({ vexpand: true });
    this.status = new Gtk.Label({ label: "", wrap: true, xalign: 0, margin: 8, selectable: true });
    this.status.get_style_context().add_class("status");
    outer.pack_start(this.stack, true, true, 0); outer.pack_start(this.status, false, false, 0);
    this.win.add(outer);
    this.win.connect("key-press-event", (_w, ev) => this.onKey(ev));
    this.win.connect("set-focus", (_w, widget) => this.onFocus(widget));
    this.win.connect("delete-event", () => { this.quit(); return false; });
    this.applyStyle();
    this.signInPage(true);
    if (!GLib.getenv("RAINBOW_HERO_SELFTEST")) this.idleTimer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 4, () => { try { this.idle(); } catch (e) { logError(e); } return GLib.SOURCE_CONTINUE; });
    this.win.show_all();
  }
  // ---- helpers
  // spoken: what the host says, when it differs from what is shown (the Spelling Bee word). It is spoken even if the voice is off.
  say(text, urgent, spoken) { if (!text) return; this.lastText = spoken || text; this.status.set_text(text); if (spoken) this.speaker.say(spoken, urgent, this.settings.rate); else if (this.settings.speech) this.speaker.say(text, urgent, this.settings.rate); }
  name(widget, name, desc) {
    const acc = widget.get_accessible();
    if (acc) { if (name) Atk.Object.prototype.set_name.call(acc, name); if (desc) Atk.Object.prototype.set_description.call(acc, desc); }
    if (desc) widget.set_tooltip_text(desc);
    return widget;
  }
  button(label, fn, desc, spoken) {
    const b = Gtk.Button.new_with_mnemonic(label);
    b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); });
    this.name(b, spoken || label.replace(/_/g, ""), desc);
    const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_xalign(0); }
    return b;
  }
  // A plain button whose label has no mnemonic (for text that may hold underscores).
  plain(label, fn, desc) { const b = new Gtk.Button({ label: label }); b.connect("clicked", () => { this.audio.play("click", 0.5); fn(); }); this.name(b, label, desc); const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_xalign(0); } return b; }
  label(text, cls) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: false }); if (cls) l.get_style_context().add_class(cls); return l; }
  reading(text, name) { const l = new Gtk.Label({ label: text, wrap: true, xalign: 0, selectable: true, can_focus: true }); l.get_style_context().add_class("reading"); if (name) this.name(l, name); return l; }
  entry(labelText, secret) {
    const box = new Gtk.Box({ spacing: 8 }), e = new Gtk.Entry({ visibility: !secret }), l = Gtk.Label.new_with_mnemonic(labelText);
    l.set_mnemonic_widget(e); this.name(e, labelText.replace(/_/g, "").replace(/:$/, ""));
    box.pack_start(l, false, false, 0); box.pack_start(e, true, true, 0); return [box, e];
  }
  // A photograph or 3D picture, with its description for screen readers.
  picture(id, width, height) {
    const im = new Gtk.Image({ halign: Gtk.Align.START });
    this.setPicture(im, id, width, height); return im;
  }
  setPicture(im, id, width, height) {
    if (!id) { im.clear(); return; }
    try { im.set_from_pixbuf(GdkPixbuf.Pixbuf.new_from_file_at_scale(GLib.build_filenamev([WWW, "img", id + ".jpg"]), width, height, true)); this.name(im, "Picture: " + NS.PICTURES[id]); } catch (e) { im.clear(); }
  }
  navBar(current) {
    const bar = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 7, min_children_per_line: 2 });
    TABS.forEach(([id, label], i) => {
      if (id === "tale" && this.storyOf() && !NS.storyOn(this.storyOf())) return;   // without the story, its tab is hidden
      const b = this.button(label + (id === current ? " (open)" : ""), () => this.openTab(id), "Control+" + (i + 1), label.replace(/_/g, "") + " tab" + (id === current ? ", open" : ""));
      if (id === current) b.get_style_context().add_class("current");
      bar.add(b);
    });
    return bar;
  }
  clearTimers() { for (const t of this.timers) GLib.source_remove(t); this.timers = []; }
  later(ms, fn) { const id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => { this.timers = this.timers.filter(t => t !== id); fn(); return false; }); this.timers.push(id); }
  page(id, title, widgets, focus, back, tab) {
    this.clearTimers(); this.stopRun(); this.dropVoice(); this.keyFn = null;
    const old = this.stack.get_child_by_name(id); if (old) this.stack.remove(old);
    const box = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin: 18 });
    if (tab !== null && this.signedIn) box.pack_start(this.navBar(tab || ""), false, false, 0);
    const h = this.label(title, "title"); box.pack_start(h, false, false, 0);
    for (const w of widgets) if (w) box.pack_start(w, false, false, 0);
    const scroll = new Gtk.ScrolledWindow({ hscrollbar_policy: Gtk.PolicyType.NEVER }); scroll.add(box);
    this.stack.add_named(scroll, id); scroll.show_all(); this.stack.set_visible_child_name(id);
    this.pageId = id; this.backFn = back || null; this.win.set_title(title + " - " + NAME);
    if (focus) { this.quiet = true; focus.grab_focus(); this.quiet = false; }
  }
  onFocus(widget) {
    if (!widget || this.quiet || !this.settings.speech || !this.settings.speakMenus) return;
    const acc = widget.get_accessible(); let text = acc ? Atk.Object.prototype.get_name.call(acc) || "" : "";
    if (widget instanceof Gtk.CheckButton) text += widget.get_active() ? ", on" : ", off";
    if (widget instanceof Gtk.Scale) text += ", " + Math.round(widget.get_value());
    if (widget instanceof Gtk.Label && widget.get_selectable()) text = widget.get_text().slice(0, 300);
    const desc = acc ? Atk.Object.prototype.get_description.call(acc) : ""; if (desc && !(widget instanceof Gtk.Label)) text += ". " + desc;
    if (text) { this.audio.play("click", 0.3); this.speaker.say(text, true, this.settings.rate); }
  }
  applyStyle() {
    const size = this.settings.large ? 24 : 17;
    const colors = this.settings.contrast
      ? "window, scrolledwindow, viewport, box, label, flowbox, flowboxchild { background: #000; color: #fff; } button { background: #000; color: #ff0; border: 3px solid #ff0; } button:focus { background: #ff0; color: #000; } button label { background: transparent; color: inherit; } .current { border-width: 6px; }"
      : "window, viewport { background: #fff3f7; color: #2b1026; } button { background: #ffffff; color: #2b1026; border: 2px solid #7a1f5c; border-radius: 12px; } button:focus { background: #e2f6e4; outline: 4px solid #1b7f3b; } .current { background: #f2c14e; font-weight: bold; } .status { background: #e2f6e4; } .reading { background: #ffffff; padding: 12px; } .title { color: #7a1f5c; }";
    this.css.load_from_data(`* { font-size: ${size}px; } .title { font-size: ${size + 10}px; font-weight: bold; } .big { font-size: ${size + 4}px; font-weight: bold; } button { padding: 8px; } ${colors}`);
  }
  persist() { return saveStore(this.store); }
  storyOf() { const u = this.user ? this.store.users[this.user] : null; if (!u) return this.guestGame; u.game = NS.fixState(u.game); return u.game; }
  setStory(s) { const u = this.user ? this.store.users[this.user] : null; if (u) { u.game = s; this.persist(); } else this.guestGame = s; }
  openTab(id) {
    if (!this.signedIn) return;
    ({ story: () => this.storyPage(), cottage: () => this.cottageTab(), daily: () => this.dailyTab(), brain: () => this.brainTab(), tale: () => this.taleTab(), settings: () => this.settingsPage(), about: () => this.helpPage(() => this.enter()) })[id]();
  }
  // ---- sign in
  signInPage(first) {
    this.signedIn = false; this.user = null;
    const names = Object.keys(this.store.users).sort((a, b) => (b === this.store.last) - (a === this.store.last) || a.localeCompare(b));
    const people = names.map(n => this.plain(n, () => this.signIn(n), (this.store.users[n].salt ? "Has a password. " : "") + (this.store.users[n].game && this.store.users[n].game.name ? "Hero: " + this.store.users[n].game.name : "No game yet")));
    const fresh = this.button("_New profile", () => this.newProfilePage(), "Make a profile so your game is saved");
    this.page("signin", "Welcome to " + NAME, [this.label(names.length ? "Who is playing today? Choose your name. Your game and settings are saved for you." : "Make a profile to save your game, or play as a guest."),
      ...people, fresh, this.button("Play as a _guest", () => this.useProfile(null), "Nothing is saved"), this.button("_Help", () => this.helpPage(() => this.signInPage())), this.button("_Quit", () => this.quit())], people[0] || fresh, null, null);
    this.audio.play("hello");
    this.say((first ? "Welcome to " + NAME + "! " : "") + "Who is playing today? Choose your name, make a new profile, or play as a guest. Press F1 for help.", false);
  }
  signIn(name) {
    const u = this.store.users[name]; if (!u.salt) { this.useProfile(name); return; }
    const [box, e] = this.entry("_Password:", true);
    const ok = this.button("_Sign in", () => { if (hashPin(e.get_text(), u.salt) === u.hash) this.useProfile(name); else { this.audio.play("wrong"); this.say("That password is not right. Try again.", true); e.set_text(""); e.grab_focus(); } });
    e.connect("activate", () => ok.clicked());
    this.page("password", "Password for " + name, [box, ok, this.button("_Back", () => this.signInPage())], e, () => this.signInPage(), null);
    this.say("Type the password for " + name + ", then press Enter.", true);
  }
  newProfilePage(keepGuest, made) {
    const [nb, name] = this.entry("_Name:", false), [pb, pin] = this.entry("_Password (you can leave it empty):", true), [pb2, pin2] = this.entry("_Type the password again:", true);
    const back = () => (made ? this.storyPage() : this.signedIn ? this.accountPage() : this.signInPage());
    const make = this.button("_Make my profile", () => {
      const n = name.get_text().trim(); let err = "";
      if (!n) err = "Type your name first."; else if (n.length > 30) err = "Use a shorter name, 30 letters or fewer.";
      else if (Object.keys(this.store.users).some(k => k.toLowerCase() === n.toLowerCase())) err = "There is already a profile called " + n + ".";
      else if (pin.get_text() !== pin2.get_text()) err = "The two passwords are not the same.";
      if (err) { this.audio.play("wrong"); this.say(err, true); return; }
      const salt = pin.get_text() ? GLib.uuid_string_random() : "";
      this.store.users[n] = { salt: salt, hash: salt ? hashPin(pin.get_text(), salt) : "", settings: fillSettings({}), game: keepGuest && !this.user ? this.guestGame : null };
      if (!saveStore(this.store)) this.say("Your profile could not be saved to disk.", true);
      if (made) { this.audio.play("hello"); made(n); return; }
      this.useProfile(n, true);
    });
    name.connect("activate", () => pin.grab_focus());
    this.page("newprofile", "New profile", [nb, pb, pb2, make, this.button("_Back", back)], name, back, null);
    this.say("Make a new profile. Type your name. A password is only needed if you want one. Then press Make my profile.", true);
  }
  useProfile(name, fresh) {
    this.user = name; this.signedIn = true;
    if (name) { const u = this.store.users[name]; u.settings = fillSettings(u.settings); u.game = NS.fixState(u.game); this.settings = u.settings; this.store.last = name; saveStore(this.store); }
    else { this.settings = fillSettings({}); this.guestGame = null; }
    this.audio.settings = this.settings; this.applyStyle();
    this.enter(name ? (fresh ? "Welcome, " + name + "!" : "Welcome back, " + name + "!") : "Hi, guest! Your game will not be saved. To make a profile, open the Cottage tab and choose My profile.");
  }
  // ---- the game
  storyPage(greet) {
    const g = this.storyOf();
    if (!g || !g.name) { this.beginNew(greet); return; }
    const cont = this.plain("1. Continue as " + g.name, () => this.play(g), NS.rankOf(g) + (g.run ? ", in the middle of a run" : ""));
    const fresh = this.plain("2. Start over with a new hero", () => this.confirmNew());
    this.page("story", "Rainbow Heroes", [this.label(g.name + ". Rank: " + NS.rankOf(g) + ". " + NS.purse(g) + (g.run ? " You are in the middle of a run." : "")), cont, fresh, this.button("See m_y progress", () => this.progressPage())], cont, null, "story");
    this.keyFn = k => { if (k === "1") { cont.clicked(); return true; } if (k === "2") { fresh.clicked(); return true; } return false; };
    this.say((greet ? greet + " " : "") + "Play. Press 1 to continue as " + g.name + ", or 2 to start over.", true);
  }
  beginNew(greet) { const g = NS.newState((Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0, this.user || ""); this.setStory(g); this.play(g, greet); }
  confirmNew() {
    const g = this.storyOf(), no = this.button("_No, keep " + g.name, () => this.storyPage());
    this.page("new", "Start over?", [this.label("This replaces " + g.name + "'s game, with all the money, gold, upgrades and badges. It cannot be undone."), no, this.button("_Yes, start over", () => this.beginNew())], no, () => this.storyPage(), "story");
    this.say("Start over? This replaces " + g.name + "'s game. Choose No or Yes.", true);
  }
  play(g, greet) { this.st = g; NS.comeBack(g); if (g.run) g.run.paused = true; this.showScreen(NS.view(g), greet); }
  // While a game screen is open: say the news (a golden shamrock, the end of a shift) and play the meadow.
  idle() {
    if (this.pageId !== "game" || !this.st || !this.st.kind || !this.shown || this.shown.run || this.shown.input || this.voiceRest) return;
    const news = NS.idleNews(this.st, this.settings.puzzles);
    if (this.st.shift && this.settings.meadow && GLib.get_monotonic_time() >= (this.meadowNext || 0)) { this.meadowNext = GLib.get_monotonic_time() + 11.5e6; this.audio.play("meadow", 0.4); }
    if (!news) return;
    this.setStory(this.st); this.audio.play(/Surprise!/.test(news) ? "surprise" : /Treasure!/.test(news) ? "treasure" : /puzzle popped up/.test(news) ? "puzzle" : /shift is finished/.test(news) ? "shiftend" : /golden shamrock/.test(news) ? "clover" : "badge"); this.say(news, false);
  }
  // Every choice changes the game, and the game is saved right away.
  act(fn) {
    let next;
    try { next = fn(); } catch (e) { logError(e); this.say("Something went wrong: " + e.message, true); return; }
    this.setStory(this.st); this.showScreen(next);
  }
  showScreen(scr, greet) {
    if (scr.app) { ({ account: () => this.accountPage(), progress: () => this.progressPage(), journal: () => this.journalPage() })[scr.app](); return; }
    this.shown = scr;
    if (scr.run) { this.runPage(scr, greet); return; }
    const kids = [this.settings.pictures && scr.pic ? this.picture(scr.pic, 480, 270) : null, this.reading(scr.text, "Text")];
    let focus = null;
    if (scr.input) {
      const [box, e] = this.entry(scr.input.label + ":", false);
      e.set_max_length(40);
      const send = () => { if (!e.get_text().trim()) { this.audio.play("wrong"); this.say("Type something first.", true); e.grab_focus(); return; } const v = e.get_text(); this.act(() => scr.input.go(v)); };
      e.connect("activate", send);
      kids.push(box, this.button("_Enter", send));
      focus = e;
    }
    const bs = scr.choices.map((c, i) => this.plain((i < 9 ? (i + 1) + ". " : (i === 9 ? "0. " : "")) + c.label, () => this.act(() => c.go())));
    kids.push(...bs);
    kids.push(this.button("_Hear it again", () => { this.dropVoice(); this.say(scr.text, true); }, "Key R"));
    kids.push(this.button(this.user ? "_Save and leave" : "_Leave the game", () => { this.speaker.stop(); this.setStory(this.st); this.storyPage(this.user ? "Your game is saved." : ""); }, this.user ? "Your game saves after every choice" : "Guests' games are not saved"));
    const first = focus || bs[0];
    this.page("game", scr.title, kids, scr.voice ? null : first, scr.back ? () => this.act(scr.back) : () => this.storyPage(), this.st.page === "daily" ? "daily" : NS.BRAIN_PAGES.indexOf(this.st.page) >= 0 ? "brain" : NS.COTTAGE_PAGES.indexOf(this.st.page) >= 0 ? "cottage" : NS.TALE_PAGES.indexOf(this.st.page) >= 0 ? "tale" : "story");
    this.keyFn = k => {
      const n = k === "0" ? 10 : parseInt(k, 10);
      if (n >= 1 && n <= Math.min(10, scr.choices.length)) { this.audio.play("click", 0.5); this.act(() => scr.choices[n - 1].go()); return true; }
      if (k === "r" || k === "R") { this.say(scr.text, true); return true; }
      if (scr.pic && (k === "v" || k === "V")) { this.say("The picture: " + NS.PICTURES[scr.pic], true); return true; }
      if (this.st.kind && (k === "g" || k === "G")) { this.act(() => NS.collectClovers(this.st)); return true; }
      if (this.st.kind && (k === "s" || k === "S")) { this.say(NS.statusLine(this.st), true); return true; }
      if (this.st.kind && (k === "h" || k === "H")) { this.say(NS.hintLine(this.st), true); return true; }
      if (this.st.kind && (k === "t" || k === "T")) { this.say(NS.todayLine(this.st), true); return true; }
      if (this.st.kind && (k === "x" || k === "X")) { this.act(() => NS.openFinds(this.st)); return true; }
      if (this.st.kind && (k === "d" || k === "D")) { this.act(() => NS.openDaily(this.st)); return true; }
      if (this.st.kind && (k === "w" || k === "W")) { this.act(() => NS.openWords(this.st)); return true; }
      if (this.st.kind && (k === "a" || k === "A")) { this.act(() => NS.openClub(this.st)); return true; }
      if (this.st.kind && (k === "b" || k === "B")) { this.act(() => NS.openNursery(this.st)); return true; }
      if (this.st.kind && (k === "c" || k === "C")) { this.act(() => NS.openCottage(this.st)); return true; }
      if (this.st.kind && (k === "o" || k === "O")) { this.act(() => NS.openTale(this.st)); return true; }
      if (this.st.kind && (k === "f" || k === "F")) { this.act(() => NS.followTrail(this.st)); return true; }
      if (this.st.kind && (k === "p" || k === "P")) { this.act(() => NS.openPuzzle(this.st)); return true; }
      return false;
    };
    if (scr.sound) this.audio.play(scr.sound, scr.voice && this.settings.voices ? 0.3 : 1);
    const rest = heard => {
      if (scr.voice) { this.quiet = true; first.grab_focus(); this.quiet = false; }
      if (/You earned the badge|New achievement/.test(scr.text)) this.later(900, () => this.audio.play("badge"));
      if (/Surprise!/.test(scr.text)) this.later(1500, () => this.audio.play("surprise"));
      if (/Treasure!/.test(scr.text) && scr.sound !== "treasure") this.later(/Surprise!/.test(scr.text) ? 3400 : 700, () => this.audio.play("treasure"));
      this.say((greet ? greet + " " : "") + (heard ? scr.plain : scr.text), true); this.lastText = scr.text;
    };
    if (scr.voice) this.playVoice(scr.voice, rest); else rest(false);
  }
  // A character speaks first. Then the focus moves and the screen is read, so nobody talks over anybody. Any key goes on sooner.
  dropVoice() { this.voiceRest = null; this.audio.stopVoice(); }
  finishVoice() { const rest = this.voiceRest; this.dropVoice(); if (rest) rest(true); }
  playVoice(id, rest) {
    this.speaker.stop(); this.voiceRest = rest;
    if (!this.audio.voice(id, () => { if (this.voiceRest === rest) this.finishVoice(); })) { this.voiceRest = null; rest(false); return; }
    this.later(9000, () => { if (this.voiceRest === rest) this.finishVoice(); });
  }
  // ---- the Rainbow Run. runTick runs ten times a second.
  stopRun() { if (this.runTimer) { GLib.source_remove(this.runTimer); this.runTimer = 0; } }
  runOut(out) {
    for (const m of out.msgs) {
      if (m.sound) this.audio.play(m.sound);
      if (m.text) { this.lastText = m.text; this.status.set_text(m.text); if (this.settings.speech) this.speaker.say(m.text, m.urgent, this.settings.rate); }
    }
    if (out.status && this.runStatus) this.runStatus.set_text(out.status);
    if (this.runPics && this.st.run) {
      const it = NS.itemPicture(this.st), key = it ? it.lane + it.pic : "";
      if (key !== this.runPicKey) { this.runPicKey = key; this.runPics.forEach((im, i) => this.setPicture(im, it && it.lane === i ? it.pic : null, 256, 144)); }
      this.runLanes.forEach((b, i) => { const c = b.get_style_context(); if (i === this.st.run.lane) c.add_class("current"); else c.remove_class("current"); });
    }
    if (out.finished) { this.stopRun(); this.setStory(this.st); this.showScreen(NS.view(this.st)); this.setStory(this.st); }
  }
  runDo(k) { this.runOut(NS.runKey(this.st, k)); }
  tickRun(dt) { this.runSave = (this.runSave || 0) + dt; if (this.runSave > 5) { this.runSave = 0; this.setStory(this.st); } this.runOut(NS.runTick(this.st, dt)); }
  runPage(scr, greet) {
    this.runStatus = this.reading("", "Run status");
    const KEYS = [["left", "Left", "Left arrow or A"], ["middle", "Middle", "Up arrow, Down arrow or S"], ["right", "Right", "Right arrow or D"], ["time", "Time left", "T"], ["count", "What I caught", "C"], ["where", "Where am I", "W"], ["pause", "Pause or go on", "P"]];
    const bs = KEYS.map(([k, label, key]) => { const b = new Gtk.Button({ label: label + " (" + key + ")" }); b.connect("clicked", () => this.runDo(k)); this.name(b, label, "Key " + key); return b; });
    const lanes = new Gtk.Box({ spacing: 8, homogeneous: true }), more = new Gtk.FlowBox({ selection_mode: Gtk.SelectionMode.NONE, max_children_per_line: 4, min_children_per_line: 2 });
    bs.forEach((b, i) => { if (i < 3) { b.set_size_request(-1, 120); const l = b.get_child(); if (l instanceof Gtk.Label) { l.set_line_wrap(true); l.set_max_width_chars(16); l.set_justify(Gtk.Justification.CENTER); } lanes.pack_start(b, true, true, 0); } else more.add(b); });
    this.runLanes = bs.slice(0, 3); this.runPics = null; this.runPicKey = "";
    const sky = new Gtk.Box({ spacing: 8, homogeneous: true });
    if (this.settings.pictures) { this.runPics = [0, 1, 2].map(() => new Gtk.Image()); this.runPics.forEach(im => sky.pack_start(im, true, true, 0)); sky.set_size_request(-1, 144); }
    const menu = this.button("Run _menu (Escape)", () => this.act(scr.back));
    this.page("game", scr.title, [this.runStatus, sky, lanes, more, menu], bs[1], () => this.act(scr.back), "story");
    const MAP = { Left: "left", a: "left", A: "left", Up: "middle", Down: "middle", s: "middle", S: "middle", Right: "right", d: "right", D: "right", t: "time", T: "time", c: "count", C: "count", w: "where", W: "where", p: "pause", P: "pause" };
    this.keyFn = k => { if (MAP[k]) { this.runDo(MAP[k]); return true; } return false; };
    if (scr.sound) this.audio.play(scr.sound);
    this.say((greet ? greet + " " : "") + scr.text, true);
    this.runSave = 0;
    let last = GLib.get_monotonic_time();
    if (!this.noRunTimer) this.runTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
      const now = GLib.get_monotonic_time(), dt = Math.min(0.5, (now - last) / 1e6); last = now;
      try { this.tickRun(dt); } catch (e) { logError(e); }
      return this.runTimer ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
    });
  }
  // The Puzzles and Trivia tab is a part of the game.
  brainTab() {
    const g = this.storyOf(); if (!g || !g.name || !g.kind) { this.storyPage("Make your hero first. Then you can play the puzzles."); return; }
    this.st = g; this.act(() => NS.openBrain(g));
  }
  // Everything starts in the cottage. A new hero is made there first.
  enter(greet) {
    const g = this.storyOf(); if (!g || !g.name || !g.kind) { this.storyPage(greet); return; }
    this.st = g; if (g.run) g.run.paused = true; const scr = NS.openCottage(g); this.setStory(g); this.showScreen(scr, greet);
  }
  dailyTab() {
    const g = this.storyOf(); if (!g || !g.name || !g.kind) { this.storyPage("Make your hero first. Then your daily goals begin."); return; }
    this.st = g; this.act(() => NS.openDaily(g));
  }
  taleTab() {
    const g = this.storyOf(); if (!g || !g.name || !g.kind) { this.storyPage("Make your hero first. Then the story begins."); return; }
    this.st = g; this.act(() => NS.openTale(g));
  }
  // The cottage is a part of the game too. Without a hero, only the profile is there.
  cottageTab() {
    const g = this.storyOf(); if (!g || !g.name || !g.kind) { this.accountPage(); return; }
    this.st = g; this.act(() => NS.openCottage(g));
  }
  progressPage() {
    const g = this.storyOf(), has = g && g.name && g.kind, text = has ? NS.progressText(g) : "No hero yet. Start the game to make one.";
    if (has) this.setStory(g);
    const kept = this.user ? "Your progress is saved for " + this.user + "." : "You are a guest, so this progress is not saved. Make a profile to keep it.", body = this.reading(text, "Progress");
    this.page("progress", "Progress", [body, this.label(kept), this.user ? null : this.button("_Make a profile and keep my game", () => this.newProfilePage(true)), this.button("All m_y records", () => this.journalPage()), this.button("_Back to my cottage", () => this.cottageTab())], body, () => this.cottageTab(), "cottage");
    this.say("Progress. " + (has ? NS.todayLine(g) + " " : "") + kept + " The whole list has focus.", true);
  }
  journalPage() {
    const g = this.storyOf(), text = g && g.name ? NS.journal(g) : "No hero yet. Start the game to make one.";
    const body = this.reading(text, "Records");
    this.page("journal", "Records", [body, this.button("_Back to my progress", () => this.progressPage())], body, () => this.progressPage(), "cottage");
    this.say("Records. " + (g && g.name ? g.name + ", " + NS.rankOf(g) + ". " : "") + "The records have focus.", true);
  }
  // ---- account, settings, help
  accountPage() {
    const items = [];
    let text;
    if (this.user) {
      const g = this.storyOf();
      text = "You are signed in as " + this.user + ". Your game and your progress save by themselves after every choice." + (g && g.name ? " Your hero is " + g.name + "." : "");
      items.push(this.label(text), this.button("_Save my game now", () => { const okSaved = saveStore(this.store); this.audio.play(okSaved ? "badge" : "wrong"); this.say(okSaved ? "Saved! Your game is safe." : "Could not save. Is the disk full?", true); }),
        this.button("_Change my password", () => this.passwordPage()), this.button("Sign out or s_witch profile", () => this.signInPage()), this.button("Make a _new profile", () => this.newProfilePage()));
    } else {
      text = "You are a guest, so your game is not saved yet. Make a profile to keep it.";
      items.push(this.label(text), this.button("_Make a profile and keep my game", () => this.newProfilePage(true)), this.button("Sign _in as someone else", () => this.signInPage()));
    }
    items.push(this.label("Your game is kept on this computer, in your own folder: " + PROFILES + ". Nothing is sent anywhere."));
    const g = this.storyOf(), has = g && g.name && g.kind, back = () => (has ? this.cottageTab() : this.storyPage());
    if (has) items.splice(1, 0, this.reading(NS.profileText(g), "My hero"));
    items.push(this.button(has ? "_Back to my cottage" : "_Back to the game", back));
    this.page("account", "My profile", items, items.find(x => x instanceof Gtk.Button), back, "cottage");
    this.say("My profile. " + text + (has ? " " + NS.profileText(g) : ""), true);
  }
  passwordPage() {
    const u = this.store.users[this.user];
    const [ob, old] = this.entry("_Old password:", true), [pb, pin] = this.entry("_New password (empty for none):", true), [pb2, pin2] = this.entry("_Type the new password again:", true);
    const ok = this.button("_Change password", () => {
      if (u.salt && hashPin(old.get_text(), u.salt) !== u.hash) { this.audio.play("wrong"); this.say("The old password is not right.", true); return; }
      if (pin.get_text() !== pin2.get_text()) { this.audio.play("wrong"); this.say("The two new passwords are not the same.", true); return; }
      u.salt = pin.get_text() ? GLib.uuid_string_random() : ""; u.hash = u.salt ? hashPin(pin.get_text(), u.salt) : "";
      saveStore(this.store); this.accountPage(); this.say(u.salt ? "Your new password is saved." : "Your password is removed.", true);
    });
    this.page("password2", "Change my password", (u.salt ? [ob] : []).concat([pb, pb2, ok, this.button("_Back", () => this.accountPage())]), u.salt ? old : pin, () => this.accountPage(), "cottage");
    this.say("Change your password. " + (u.salt ? "Type your old password first." : "Type a new password, twice."), true);
  }
  // This one belongs to the game of the player, not to the settings.
  storyBox() {
    const g = this.storyOf(); if (!g || !g.kind) return null;
    const c = Gtk.CheckButton.new_with_mnemonic("Play with the stor_y"); c.set_active(NS.storyOn(g)); this.name(c, "Play with the story");
    c.connect("toggled", () => { const t = NS.chooseStory(g, c.get_active()); this.setStory(g); this.audio.play("click"); this.say(t, true); }); this.storyCheck = c; return c;
  }
  settingsPage() {
    const st = this.settings;
    const check = (label, key, after) => { const c = Gtk.CheckButton.new_with_mnemonic(label); c.set_active(!!st[key]); this.name(c, label.replace(/_/g, "")); c.connect("toggled", () => { st[key] = c.get_active(); this.persist(); if (after) after(); this.audio.play("click"); }); return c; };
    const scale = (label, key, lo, hi, step) => { const box = new Gtk.Box({ spacing: 8 }), sc = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, lo, hi, step); sc.set_value(st[key]); sc.set_hexpand(true);
      const l = Gtk.Label.new_with_mnemonic(label); l.set_mnemonic_widget(sc); this.name(sc, label.replace(/_/g, "").replace(/:$/, ""));
      sc.connect("value-changed", () => { st[key] = Math.round(sc.get_value()); this.persist(); }); box.pack_start(l, false, false, 0); box.pack_start(sc, true, true, 0); return box; };
    const first = check("_Voice (reads every screen and the calls in a Rainbow Run)", "speech");
    this.page("settings", "Settings", [first, check("Read _buttons aloud as I move", "speakMenus"), scale("Voice _speed:", "rate", 90, 320, 5),
      check("Sound e_ffects", "sounds"), check("_Meadow sounds during a shift", "meadow"), check("Character _voices", "voices"), check("Pu_zzles that pop up while I play", "puzzles"), this.storyBox(), scale("Effects vo_lume:", "effectsVolume", 0, 100, 5),
      check("Pi_ctures", "pictures"), check("_Large text", "large", () => this.applyStyle()), check("High c_ontrast", "contrast", () => this.applyStyle()),
      this.label(this.user ? "Settings are saved for " + this.user + "." : "You are a guest: settings are not saved."), this.button("He_lp", () => this.helpPage(() => this.settingsPage()))], first, () => this.enter(), "settings");
    this.say("Settings. Voice, sounds and looks.", true);
  }
  helpPage(back) {
    const text = NS.HELP_TEXT + "\n\nSound effects:\n" + Object.keys(NS.SK.SOUND_GUIDE).map(k => NS.SK.SOUND_GUIDE[k]).join(".\n") + ".";
    const l = this.reading(text, "Help"), b = this.button("_Back", back);
    this.page("help", "About and Help", [l, b], l, back, this.signedIn ? "about" : null);
    this.say("About and Help. The help text has focus. Press Escape to go back.", true);
  }
  onKeyName(name) { if (name === "Escape") { this.speaker.stop(); if (this.backFn) this.backFn(); return true; } return this.keyFn ? this.keyFn(name) : false; }
  onKey(ev) {
    const name = Gdk.keyval_name(ev.get_keyval()[1]) || "", st = this.settings, mods = ev.get_state()[1], ctrl = mods & Gdk.ModifierType.CONTROL_MASK;
    if (this.voiceRest) { this.finishVoice(); if (/^(Return|KP_Enter|space|Tab|ISO_Left_Tab|Shift_[LR]|Control_[LR]|Alt_[LR])$/.test(name)) return true; }
    if (name === "F1") { if (this.pageId !== "help") this.helpPage(this.signedIn ? () => this.enter() : () => this.signInPage()); return true; }
    if (name === "F2") { st.speech = !st.speech; this.persist(); if (!st.speech) this.speaker.stop(); this.speaker.say(st.speech ? "Voice on." : "Voice off.", true, st.rate); return true; }
    if (name === "F3") { st.sounds = !st.sounds; this.persist(); this.say(st.sounds ? "Sound effects on." : "Sound effects off.", true); return true; }
    if (name === "F5") { if (this.lastText) this.say(this.lastText, true); return true; }
    if (ctrl && /^[1-7]$/.test(name) && this.signedIn) { this.openTab(TABS[parseInt(name, 10) - 1][0]); return true; }
    if (name === "Escape") { this.speaker.stop(); if (this.backFn) this.backFn(); return true; }
    const focus = this.win.get_focus(), typing = focus instanceof Gtk.Entry || focus instanceof Gtk.TextView;
    if (this.keyFn && !typing && !(mods & (Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.MOD1_MASK))) {
      if (this.keyFn(name.replace(/^KP_/, ""))) return true;
    }
    return false;
  }
  quit() { if (this.idleTimer) { GLib.source_remove(this.idleTimer); this.idleTimer = 0; } this.clearTimers(); this.stopRun(); this.audio.stopAll(); this.speaker.close(); this.persist(); this.win.destroy(); }
}
function logError(e) { try { printerr("Rainbow Heroes: " + e.message + "\n" + e.stack); } catch (x) { /* nothing */ } }
// A check for tests: play the game with the keys on a hidden screen, then quit.
function selfTest(w) {
  const check = (c, m) => { if (!c) throw new Error("self test: " + m); };
  w.store.users.Sam = { salt: "s1", hash: hashPin("pw", "s1"), settings: fillSettings({}), game: null };
  w.noRunTimer = true;
  w.useProfile("Sam");
  for (const t of TABS) w.openTab(t[0]);
  w.openTab("story");
  check(w.pageId === "game" && w.shown.input, "a new game starts with the name box");
  const e = w.win.get_focus(); check(e instanceof Gtk.Entry, "the name box has focus"); e.set_text("Casey"); e.activate();
  check(w.st.money === 80000 && w.st.gold === 20000, "a player starts with 80,000 and 20,000");
  check(w.st.page === "kind" && w.keyFn("1") && w.st.page === "withstory" && w.keyFn("1") && w.st.withStory === true && w.st.page === "cottage" && /This is where the magic begins/.test(w.lastText) && w.keyFn("1") && w.st.page === "hub", "choose the hero, start in the cottage, then go outside"); w.settingsPage(); w.onKeyName("Escape"); check(w.st.page === "cottage" && w.pageId === "game", "Settings leads back to the cottage"); w.keyFn("1");
  check(w.keyFn("2") && w.keyFn("1") && w.keyFn("1") && w.st.helpers[0] === 6, "buy a helper"); w.onKeyName("Escape"); w.onKeyName("Escape"); check(w.st.page === "hub", "home again");
  check(w.keyFn("1") && w.keyFn("1") && w.st.shift && w.st.page === "hub", "start a shift");
  const real = NS.CLOCK.now; let skip = 0; NS.CLOCK.now = () => real() + skip;
  skip = 15 * 60000; w.idle(); check(w.st.clovers === 1 && /golden shamrock/.test(w.lastText), "a golden shamrock is announced"); check(w.keyFn("g") && w.st.clovers === 0 && w.st.stats.goldens === 1, "G collects it");
  skip = 31 * 60000; w.idle(); check(!w.st.shift && /shift is finished/.test(w.lastText), "the end of the shift is announced"); check(w.keyFn("s") && /No shift/.test(w.lastText), "S says how things are"); NS.CLOCK.now = real;
  check(/questionnaire/.test(w.shown.text) || w.st.survey, "a questionnaire waits"); w.st.page = "hub"; w.showScreen(NS.view(w.st)); check(w.shown.title === "After your shift" && w.keyFn("1") && w.keyFn("1") && w.keyFn("1") && w.st.stats.surveys === 1 && /A hint for you/.test(w.lastText), "the questionnaire after a shift"); w.onKeyName("Escape");
  w.st.puzzleTime = 0; w.st.last = real() - 4000; w.idle(); check(w.st.puzzle && /A puzzle popped up! Press P/.test(w.lastText) && w.st.page === "hub", "a puzzle pops up and nothing moves"); check(w.keyFn("h") && /^Hint: /.test(w.lastText), "H gives a hint");
  check(w.keyFn("p") && w.shown.title === "Puzzle" && w.keyFn(String(w.st.puzzle.list.indexOf(w.st.puzzle.right) + 1)) && w.st.stats.puzzles === 1 && /You solved it/.test(w.lastText), "P opens it, and it is solved"); check(w.keyFn("3") && w.st.page === "hub", "back to what I was doing");
  check(w.keyFn("f") && w.shown.title === "Riddle trail: find it" && w.keyFn(String(w.st.trail.list.indexOf(w.st.trail.place) + 1)) && /You found/.test(w.lastText) && w.keyFn("4") && /A clue: /.test(w.lastText), "F finds a riddle trail"); check(w.keyFn(String(w.st.trail.list.indexOf(w.st.trail.who) + 1)) && w.st.stats.trails === 1 && /double pay/.test(w.lastText) && w.keyFn("3") && w.st.page === "hub", "found and delivered");
  check(w.keyFn("8") && w.keyFn("6") && w.shown.title === "Achievements" && w.keyFn("2") && w.st.page === "daily", "achievements and daily goals"); w.st.page = "hub"; w.showScreen(NS.view(w.st));
  w.openTab("brain"); check(w.shown.title === "Puzzles and trivia" && w.keyFn("1") && w.shown.title === "Rainbow mix", "the puzzle tab and a surprise game"); w.openTab("story"); w.openTab("brain"); check(w.st.page === "roundplay" && w.st.round.n === 0, "the game goes on");
  for (let i = 0; i < 5; i++) { if (w.st.round.item.show) w.keyFn("1"); w.keyFn(String(w.st.round.item.list.indexOf(w.st.round.item.right) + 1)); } check(w.st.stats.rounds === 1 && /You got 5 of 5 right/.test(w.lastText) && w.keyFn("4") && w.st.page === "hub", "five right, then home");
  check(w.keyFn("t") && /^Today you earned/.test(w.lastText), "T tells today's progress"); check(w.keyFn("x") && w.shown.title === "My treasures" && w.keyFn("1") && w.shown.title === "Treasure hunt", "X and a treasure hunt"); { const spot = w.st.hunt.spot, f0 = w.st.stats.finds; w.keyFn(spot ? "1" : "7"); check(/closer to/.test(w.lastText) && w.keyFn(String(spot + 1)) && w.st.stats.finds > f0 && /Treasure! You found a /.test(w.lastText) && w.keyFn("3") && w.st.page === "hub", "it says what the treasure is"); }
  check(w.keyFn("b") && w.shown.title === "Rainbow Nursery" && w.keyFn("7") && w.keyFn("1") && w.shown.title === "Daisy", "B, and the baby lamb"); w.finishVoice(); w.keyFn("1"); check(w.st.stats.care === 1 && w.st.babies.daisy.love > 0 && /Yum!/.test(w.shown.text) && w.shown.pic === "lamb", "Daisy is fed"); w.finishVoice(); w.st.page = "hub"; w.showScreen(NS.view(w.st));
  w.openTab("tale"); check(/^Chapter 1: /.test(w.shown.title) && w.keyFn("1") && w.keyFn("1") && w.keyFn("1"), "the story tab"); w.finishVoice(); check(w.keyFn("3") && /^Old Maple laughs/.test(w.lastText) && w.st.tale.picks[2] === 1 && w.keyFn("o") && w.st.tale.part === 4, "a story choice, and O"); w.settingsPage(); w.storyCheck.set_active(false); check(w.st.withStory === false && /without the story/.test(w.lastText), "the story is off"); w.openTab("tale"); check(w.st.page === "withstory" && w.keyFn("1") && w.st.page === "tale" && w.st.tale.part === 4, "and on again"); w.openTab("cottage"); check(w.shown.title === "My cottage" && w.keyFn("6") && w.keyFn("4") && w.shown.title === "The magic book", "the cottage and the magic book"); w.onKeyName("Escape"); w.keyFn("2"); check(w.shown.title === "How fast my helpers are", "the workshop"); w.st.page = "hub"; w.showScreen(NS.view(w.st)); check(w.keyFn("c") && w.keyFn("7") && w.pageId === "account" && /signed in as Sam/.test(w.lastText) && /Your hero: /.test(w.lastText), "the profile is in the cottage"); w.onKeyName("Escape"); check(w.st.page === "cottage" && w.pageId === "game", "back in the cottage"); w.keyFn("8"); { const l = w.win.get_focus(); check(l instanceof Gtk.Label && /How close you are/.test(l.get_text()) && !/undefined|NaN/.test(l.get_text()) && /saved for Sam/.test(w.lastText) && JSON.parse(readText(PROFILES)).users.Sam.game.track.count >= 1, "the progress tab"); } w.journalPage(); w.onKeyName("Escape"); check(w.pageId === "progress", "back to the progress"); w.openTab("story"); w.keyFn("1"); check(w.st.page === "hub", "on with the game");
  check(w.keyFn("6") && w.st.page === "speed" && w.keyFn("2") && w.st.page === "run", "the run starts");
  let guard = 0, resumed = false;
  while (w.st.page === "run" && guard++ < 5000) {
    const k = NS.robotStep(w.st); if (k) check(w.onKeyName({ left: "Left", middle: "Up", right: "Right" }[k]), "arrow key");
    w.tickRun(0.1);
    if (!resumed && w.st.run && w.st.run.time > 20) {
      resumed = true;
      w.onKeyName("Escape"); check(w.st.page === "runmenu" && w.st.run.paused, "Escape opens the run menu");
      w.storyPage(); check(w.keyFn("1") && w.st.page === "runmenu", "continue comes back to the run menu");
      check(w.keyFn("1") && w.st.page === "run", "keep going");
    }
  }
  check(GLib.file_test(w.audio.path("heart_l"), GLib.FileTest.EXISTS) && /sfx/.test(w.audio.path("heart_l")), "the real recordings are there");
  check(w.picture("cupid", 480, 270).get_pixbuf().get_width() === 480, "the pictures load"); check(w.keyFn("v") && /The picture: /.test(w.lastText), "V says what the picture shows");
  check(w.st.page === "result" && w.st.stats.perfect === 1, "a perfect run");
  const caught = w.st.stats.caught;
  check(JSON.parse(readText(PROFILES)).users.Sam.game.stats.runs === 1, "the run is saved to disk");
  check(w.keyFn("2") && w.st.page === "paint" && w.keyFn("1") && w.st.stats.bands === 1, "paint a stripe");
  w.onKeyName("Escape"); check(w.st.page === "hub", "Escape goes home");
  check(w.keyFn("4") && w.keyFn("1") && w.st.stats.deliveries === 2 && /Your animals delivered/.test(w.lastText), "the animals make a delivery"); w.onKeyName("Escape");
  w.st.page = "sell"; w.st.eggs = 1000; w.showScreen(NS.view(w.st));
  check(w.keyFn("4") && w.st.eggs === 0 && w.st.stats.surprises >= 1 && /Surprise! You reached/.test(w.lastText), "eggs bring a surprise: " + w.lastText);
  w.st.page = "sell"; w.st.hearts = 1e6; w.st.sparkle = 0; w.showScreen(NS.view(w.st)); check(w.keyFn("5") && w.st.sparkle > Date.now() && /fairy dust/.test(w.lastText), "the fairies sprinkle fairy dust");
  w.st.hearts = 1e6; w.showScreen(NS.view(w.st)); const bn = w.st.stats.bands; check(w.keyFn("6") && w.st.stats.bands === bn + 1, "the unicorns paint"); w.st.hearts = 1e6; w.showScreen(NS.view(w.st)); check(w.keyFn("7") && w.st.hugs === 1, "a bear hug");
  w.keyFn("9"); check(w.st.sent === "babies" || w.st.page === "nursery", "9 is for the babies"); w.st.page = "friends"; w.showScreen(NS.view(w.st)); for (const g of ["1", "2", "3"]) { w.keyFn(g); check(w.st.play, "a game begins"); while (w.st.play) { const r = w.st.play.round; w.keyFn("1"); check(!w.st.play || w.st.play.round === r + 1, "next round"); } } check(w.st.stats.plays === 3 && w.st.page === "friends", "three games with the magic friends"); check(w.keyFn("a") && w.shown.title === "Adventure Club" && w.shown.pic === "racecar", "A opens the Adventure Club"); for (const g of ["1", "3", "5"]) { w.finishVoice(); w.keyFn(g); check(w.st.play, "an adventure begins"); while (w.st.play) { const r = w.st.play.round; w.keyFn("1"); check(!w.st.play || w.st.play.round === r + 1, "next round"); } } check(w.st.stats.club === 3 && w.st.page === "club" && /^lucky_/.test(w.shown.voice), "three adventures, and the knight speaks"); w.finishVoice(); w.keyFn("4"); w.keyFn("1"); w.keyFn("3"); check(/Your program: forward, turn right/.test(w.lastText), "the program is read"); w.st.page = "hub"; w.showScreen(NS.view(w.st)); check(w.keyFn("d") && w.shown.title === "Daily Goals", "D opens the daily goals"); w.openTab("cottage"); check(/daily goal/.test(w.lastText) && w.keyFn("3") && w.st.page === "daily", "daily goals in the cottage"); w.st.page = "hub"; w.showScreen(NS.view(w.st)); w.openTab("daily"); check(w.st.page === "daily", "the daily goals tab"); w.st.page = "hub"; w.showScreen(NS.view(w.st)); w.keyFn("w"); w.keyFn("1"); { const x = NS.WORDS[w.st.words.list[0]]; check(w.shown.voice === "w_" + x.id + "_1", "a character gives a clue"); w.finishVoice(); const e = w.win.get_focus(); check(e instanceof Gtk.Entry, "then you can type"); e.set_text(x.id); e.activate(); check(w.st.stats.words === 1 && /Yes! The word is/.test(w.lastText), "a word is found"); w.keyFn("1"); w.finishVoice(); check(w.st.words.n === 1 && w.win.get_focus() instanceof Gtk.Entry, "the next word"); } w.st.page = "friends"; w.showScreen(NS.view(w.st));
  { const real = w.audio.voice; let done = null, id = ""; w.audio.voice = (v, d) => { id = v; done = d; return true; }; w.lastText = "waiting"; w.keyFn("4"); w.keyFn("7"); check(/^bunny_/.test(id) && w.lastText !== w.shown.text && w.voiceRest && !(w.win.get_focus() instanceof Gtk.Button), "the bunny speaks first, and the reading waits");
    const box = w.shown; done(); check(!w.voiceRest && w.lastText === box.text && /^That was the Easter Bunny/.test(w.status.get_text()) && w.win.get_focus() instanceof Gtk.Button, "then the screen is read and a button has the focus"); w.keyFn("6"); w.keyFn("1"); check(/^honeypatch_/.test(id) && w.voiceRest, "a bear speaks"); w.finishVoice(); check(!w.voiceRest, "any key goes on"); w.audio.voice = real;
    for (const c of ["rabbit_1", "maple_3"]) check(GLib.file_test(GLib.build_filenamev([WWW, "voices", c + ".wav"]), GLib.FileTest.EXISTS), "the recordings are installed"); w.st.page = "hub"; w.showScreen(NS.view(w.st)); }
  { const was = NS.CLOCK.now; w.st.page = "hub"; w.st.shift = null; w.showScreen(NS.view(w.st)); check(w.keyFn("1") && w.keyFn("2") && w.st.shift, "a second shift"); const m = w.st.money, g = w.st.gold, closed = NS.fixState(JSON.parse(JSON.stringify(w.st))); NS.CLOCK.now = () => was() + 3600e3; w.play(closed);
    check(w.st.money > m && w.st.gold >= g + 119 && /While you were away, your shift earned/.test(w.lastText), "coins and gold while closed: " + w.lastText); NS.CLOCK.now = was; w.st.shift = null; w.st.last = was(); w.st.page = "hub"; w.showScreen(NS.view(w.st)); }
  check(w.keyFn("7") && w.keyFn("1") && w.keyFn("1") && w.st.skills.basket === 1, "buy an upgrade");
  w.journalPage(); w.progressPage(); w.accountPage(); w.settingsPage(); w.helpPage(() => {});
  // A developer gets the bigger start.
  w.useProfile(null); w.win.get_focus().set_text("Carol"); w.keyFn("x"); w.win.get_focus().activate();
  check(w.st.money === 800000000 && w.st.gold === 200000000, "a developer starts with 800,000,000 and 200,000,000");
  w.signInPage(); w.newProfilePage();
  print("SELFTEST OK player start, helper, shift, golden shamrock, questionnaire, puzzle, hint, riddle trail, puzzle tab, story, cottage, profile, progress, magic workshop, treasures, the nursery, achievements and goals, perfect run with the arrow keys (" + caught + " caught), run menu, save and continue, painted a stripe, delivery by the animals, eggs and a surprise, fairies, unicorns and bears, three games, character voices, coins and gold while closed, bought an upgrade, developer start");
  w.quit();
}
const app = new Gtk.Application({ application_id: APP_ID, flags: Gio.ApplicationFlags.FLAGS_NONE });
let main = null;
app.connect("activate", () => {
  if (main) { main.win.present(); return; }
  main = new Win(app);
  if (GLib.getenv("RAINBOW_HERO_SELFTEST")) GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { try { selfTest(main); } catch (e) { print("SELFTEST FAILED " + e.message + "\n" + e.stack); main.quit(); } return false; });
});
app.run([System.programInvocationName].concat(ARGV));
