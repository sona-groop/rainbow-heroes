// SPDX-License-Identifier: AGPL-3.0-or-later
// Rainbow Heroes: the game engine. The whole game is one small "state" object that can be saved and
// loaded. view(state) returns a screen:
//   { title, text, choices: [{ label, go }], input: { label, go(text) }, sound, back, run }
// go() changes the state and returns the next screen. A screen with run: true is a Rainbow Run: the
// app calls runTick(state, seconds) ten times a second and runKey(state, key) for the keys.
// Both return { msgs: [{ text, urgent, sound }], finished, status }.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
"use strict";

var CLOCK = { now: function () { return Date.now(); } };   // tests put their own clock here
function makeRng(seed) {
  var s = seed >>> 0;
  return function () { s = (s + 0x6d2b79f5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rand(st) { st.seed = (st.seed + 0x9e3779b9) >>> 0; return makeRng(st.seed)(); }
function choice(label, go) { return { label: label, go: go }; }
function dayOf(ms) { var d = new Date(ms), p = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
function today() { return dayOf(CLOCK.now()); }
function yesterday() { var d = new Date(CLOCK.now()); d.setHours(12); d.setDate(d.getDate() - 1); return dayOf(d.getTime()); }
// 1234567 is "1,234,567", and very big numbers are "1.23 billion".
function num(n) {
  n = Math.floor(n + 1e-6);
  var big = [[1e18, "quintillion"], [1e15, "quadrillion"], [1e12, "trillion"], [1e9, "billion"]];
  for (var i = 0; i < big.length; i++) if (n >= big[i][0]) return (Math.floor(n / big[i][0] * 100) / 100).toLocaleString("en-US") + " " + big[i][1];
  return n.toLocaleString("en-US");
}
function money(n) { return "$" + num(n); }
function many(n, one) { return num(n) + " " + one + (Math.floor(n + 1e-6) === 1 ? "" : "s"); }
function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }

// ---- The state ------------------------------------------------------------------------------------
function newState(seed, player) {
  return { v: 2, seed: seed >>> 0, player: player || "", name: "", kind: "", dev: false, page: "name", money: 0, gold: 0, hearts: 0, shamrocks: 0, eggs: 0, toward: 0, treasures: [], dig: 0, digSeed: seed >>> 0, told: 0, findPart: 0, findsFrom: "hub", rares: [0, 0, 0, 0], hunt: null, newHome: false, withStory: null, babies: {}, tale: { ch: 0, part: 0, base: 0, told: false, picks: [0, 0, 0], reply: "", read: null }, book: [], bookPart: 0, baby: "peanut", babyGroup: "bear", songDay: "", hugs: 0, play: null, played: {}, dinos: [], words: null, wordBook: [], wordDay: "", wordsToday: 0, group: "animal", heard: "", speaker: "", lines: {}, turn: 0, survey: null, liked: {}, puzzle: null, puzzleTime: PUZZLE_FIRST, puzzleFrom: "hub", hint: "", hintTurn: 0, quiz: null, trail: null, trailFrom: "hub", trailsToday: 0, quizWait: 0, quizPaid: 0, round: null, lastRound: "mix", roundsToday: 0, bestRounds: {}, dailyFrom: "extras", brainFrom: "extras", track: null, lastAway: null, asked: (seed >>> 0) % TRIVIA.length, levels: {},
    helpers: HELPERS.map(function (_h, i) { return i ? 0 : 5; }), golden: [], lands: 1, skills: {}, talents: {}, wear: {}, owned: [], band: 0, level: 0, stars: 0, earned: 0, xp: 0, last: CLOCK.now(),
    shift: null, auto: false, sparkle: 0, clovers: 0, cloverTime: 0, jump: 0, crew: [null, null, null], places: 2, asking: { week: -1, list: [] }, errand: null,
    speed: "easy", run: null, result: "", notes: [], badges: [], day: "", goals: {}, goalsDone: [], gift: "", giftRow: 0,
    stats: { runs: 0, caught: 0, bestStreak: 0, perfect: 0, hearts: 0, shamrocks: 0, rainbows: 0, bands: 0, grands: 0, bestGift: 0, money: 0, gold: 0, shifts: 0, goldens: 0, errands: 0, deliveries: 0, eggs: 0, surprises: 0, dust: 0, freeBands: 0, parties: 0, plays: 0, club: 0, words: 0, puzzles: 0, trivia: 0, surveys: 0, goalDays: 0, trails: 0, finds: 0, hunts: 0, care: 0, rounds: 0, perfectRounds: 0, awayMoney: 0, awayGold: 0, awayTime: 0 } };
}
function fixState(s) {
  if (!s || typeof s !== "object" || (s.v !== 1 && s.v !== 2)) return null;
  var d = newState(1), MAY_BE_EMPTY = ["run", "shift", "errand", "play", "survey", "puzzle", "quiz", "trail", "round", "track", "lastAway", "hunt", "withStory", "words"];
  if (s.v === 1) { s.v = 2; s.lands = 1; s.run = null; s.stars = Math.floor(s.stars || 0); if (s.page !== "name" && s.page !== "kind") s.page = "hub"; }   // a 1.0.0 game keeps its money, gold, upgrades and looks
  if (s.digSeed === undefined) s.digSeed = s.seed;
  for (var k in d) if (s[k] === undefined || s[k] === null && MAY_BE_EMPTY.indexOf(k) < 0) s[k] = d[k];
  for (var j in d.stats) if (typeof s.stats[j] !== "number") s.stats[j] = 0;
  while (s.helpers.length < HELPERS.length) s.helpers.push(0);
  return s;
}
function isDeveloper(name) { return DEVELOPERS.indexOf(String(name || "").trim().split(/\s+/)[0].toLowerCase()) >= 0; }
function rankOf(st) { var r = RANKS[0][1]; RANKS.forEach(function (x) { if (st.stats.rainbows >= x[0]) r = x[1]; }); return r; }
function kindOf(st) { return find(KINDS, st.kind) || KINDS[0]; }
function skill(st, id) { return st.skills[id] || 0; }

// ---- Numbers --------------------------------------------------------------------------------------
function talent(st, id) { return st.talents[id] || 0; }
function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
function crewLevel(c) { var n = 1; CREW_HOURS.forEach(function (h) { if (c.hours >= h) n++; }); return n; }
function crewSum(st, trait) { return sum(st.crew.map(function (c) { return c && c.trait === trait ? crewLevel(c) * find(TRAITS, trait).step / 100 : 0; })); }
function heroLevel(st) { return Math.floor(Math.sqrt(st.xp / 50)) + 1; }
function xpTo(st) { return Math.ceil(50 * Math.pow(heroLevel(st), 2) - st.xp); }
function power(st) { return (1 + 0.25 * skill(st, "wings")) * (1 + 0.1 * talent(st, "swift")) * (1 + 0.02 * (heroLevel(st) - 1)); }
function helperEach(st, i) { return HELPER_RATE * Math.pow(HELPER_SPEED, i) * (st.golden.indexOf(i) >= 0 ? 3 : 1) * Math.pow(2, st.lands - 1) * (1 + BABY_HELP * babiesAt(st, 3)) * (1 + 0.1 * skill(st, "boots")) * (1 + crewSum(st, "fast")) * power(st); }
function rateAll(st) { return sum(st.helpers.map(function (n, i) { return n ? n * helperEach(st, i) : 0; })); }
function rates(st) {
  var r = { hearts: 0, shamrocks: 0, eggs: rateAll(st) * EGG_SHARE };
  st.helpers.forEach(function (n, i) { if (!n) return; var all = n * helperEach(st, i), part = TEAMS[HELPER_LIST[i][1]].hearts; r.hearts += all * part; r.shamrocks += all * (1 - part); });
  if (st.kind === "heart") r.hearts *= 1.1; if (st.kind === "clover") r.shamrocks *= 1.1;
  return r;
}
function helperCost(st, i, own) { return Math.ceil(HELPER_COST * Math.pow(HELPER_STEP, i) * Math.pow(HELPER_GROWTH, own === undefined ? st.helpers[i] : own) * (1 - 0.03 * skill(st, "bargain")) * (1 - 0.02 * talent(st, "thrift")) * (1 - Math.min(0.5, crewSum(st, "cheap")))); }
function goldenCost(i) { return 2000 * (i + 1); }
function skillCost(st, k) { return Math.round(k.cost * Math.pow(k.grow, skill(st, k.id))); }
function price(st) { return PRICE * (st.kind === "knight" ? 1.1 : 1) * (1 + 0.1 * skill(st, "smile")) * (1 + crewSum(st, "price")); }
function bandNeed(st) { return Math.ceil(40 * Math.pow(1.5, st.level) * (st.kind === "painter" ? 0.9 : 1)); }
function potGold(st) { return Math.round(500 * Math.min(40, st.level + 1) * (1 + 0.2 * skill(st, "goldheart")) * (1 + crewSum(st, "gold"))); }
function starsReady(st) { return Math.floor((Math.cbrt(st.earned / 1000000) + 1e-9) * (1 + 0.05 * talent(st, "glow"))); }
function starGoal(st, n) { return 1000000 * Math.pow(n / (1 + 0.05 * talent(st, "glow")), 3); }
function cloverEvery(st) { return 600 * (1 - 0.05 * talent(st, "fields")); }
function cloverRoom(st) { return 5 + talent(st, "pockets"); }
function span(ms) { var m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); m %= 60; return (h ? h + (h === 1 ? " hour" : " hours") : "") + (h && m ? " and " : "") + (m || !h ? m + (m === 1 ? " minute" : " minutes") : ""); }
function catchSize(st) { var r = rates(st); return Math.max(10, 3 * (r.hearts + r.shamrocks)) * (1 + 0.2 * skill(st, "basket")) * (st.kind === "racer" ? 1.15 : 1) * power(st); }
function goldSize(st) { return Math.round(50 * (1 + 0.1 * skill(st, "crown")) * find(SPEEDS, st.speed).mult); }

function earn(st, m, g) { st.money += m; st.earned += m; st.stats.money += m; if (g) { st.gold += g; st.stats.gold += g; } }
function addItems(st, h, s, e) { e = e || 0; st.eggs += e; st.stats.eggs += e; st.hearts += h; st.shamrocks += s; st.stats.hearts += h; st.stats.shamrocks += s; }
function gainXp(st, n) { var was = heroLevel(st); st.xp += n; if (heroLevel(st) > was) st.notes.push("Level up! " + st.name + " is now level " + heroLevel(st) + "."); }
// The helpers work by the clock while a shift is on, also while the game is closed.
function settle(st) {
  trackDay(st); var now = CLOCK.now(), from = st.last, before = [st.stats.money, st.stats.gold]; st.last = now; work_(st, now, from);
  if (st.kind && now - from >= AWAY_MINUTES * 60000) {   // for the progress tracker: what came in while the game was closed
    var m = st.stats.money - before[0], g = st.stats.gold - before[1]; st.lastAway = { time: now - from, money: m, gold: g }; st.stats.awayMoney += m; st.stats.awayGold += g; st.stats.awayTime += now - from;
  }
}
function work_(st, now, from) {
  if (st.kind && now - from >= AWAY_MINUTES * 60000 && st.quizWait < TRIVIA_WAIT) {   // trivia gathers while the game is closed
    st.quizWait = Math.min(TRIVIA_WAIT, st.quizWait + 1 + Math.floor((now - from) / 3600000)); st.notes.push((st.quizWait === 1 ? "1 trivia question is" : st.quizWait + " trivia questions are") + " waiting for you under Puzzles and trivia.");
  }
  var sh = st.shift; if (!sh || !st.name) return;
  if (now < from) { sh.end = Math.min(sh.end, now + sh.minutes * 60000); return; }   // the clock was set back
  var to = Math.min(now, sh.end), sec = Math.max(0, (to - from) / 1000);
  if (sec > 0) {
    var bright = Math.min(sec, Math.max(0, (Math.min(to, st.sparkle) - from) / 1000)), work = sec + 2 * bright, r = rates(st);
    addItems(st, r.hearts * work, r.shamrocks * work, r.eggs * work); sh.eggs = (sh.eggs || 0) + r.eggs * work;
    if (st.auto) { var all = (r.hearts + r.shamrocks + r.eggs) * work, paid = all * price(st); st.hearts -= r.hearts * work; st.shamrocks -= r.shamrocks * work; st.eggs -= r.eggs * work; sh.sent = (sh.sent || 0) + all; earn(st, paid, 0); sh.money = (sh.money || 0) + paid; }
    var coins = rateAll(st) * work * price(st) * SHIFT_COINS, part = (sh.goldPart || 0) + sec / 60 * SHIFT_GOLD, gold = Math.floor(part + 1e-6);
    sh.goldPart = Math.max(0, part - gold); sh.coins = (sh.coins || 0) + coins; sh.gold = (sh.gold || 0) + gold; earn(st, coins, gold);
    if (sec >= AWAY_MINUTES * 60 && now < sh.end) st.notes.push("While you were away, your shift earned " + money(coins + (paid || 0)) + " in coins and " + num(gold) + " gold.");
    sh.hearts += r.hearts * work; sh.shamrocks += r.shamrocks * work;
    st.cloverTime += sec; var n = Math.floor(st.cloverTime / cloverEvery(st)); st.cloverTime -= n * cloverEvery(st);
    if (n && st.clovers < cloverRoom(st)) { st.clovers = Math.min(cloverRoom(st), st.clovers + n); st.notes.push((st.clovers === 1 ? "A golden shamrock is" : st.clovers + " golden shamrocks are") + " waiting. Press G to collect."); }
    st.crew.forEach(function (c) { if (!c) return; var was = crewLevel(c); c.hours += sec / 3600; if (crewLevel(c) > was) st.notes.push(c.name + " from your crew is now level " + crewLevel(c) + "."); });
    errandWork(st, from, sec); gainXp(st, sec / 60); luck(st, sec / 60 * FIND_LUCK.minute);
  }
  if (now >= sh.end) {
    st.shift = null; st.stats.shifts++; newSurvey(st);
    st.notes.push("Your shift is finished! Your helpers gathered " + three(sh) + "." + shiftPay(sh) + (sh.money ? " Their own deliveries earned " + money(sh.money) + "." : ""));
    if (sh.sent) { st.stats.deliveries++; goal(st, "deliver", 1); surprise(st, sh.sent); luck(st, FIND_LUCK.delivery); }
    goal(st, "shift", 1);
  }
}
function shiftPay(sh) { return sh.coins ? " The shift also earned " + money(sh.coins) + " in coins and " + num(sh.gold || 0) + " gold." : ""; }
function three(o) { return many(o.hearts || 0, "heart") + ", " + many(o.shamrocks || 0, "shamrock") + " and " + many(o.eggs || 0, "egg"); }
// Only what is really there: "10 hearts and 2 eggs".
function cargo(h, s, e) {
  var a = [[h, "heart"], [s, "shamrock"], [e, "egg"]].filter(function (x) { return x[0]; }).map(function (x) { return many(x[0], x[1]); });
  return a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0];
}
function toSurprise(st) { return Math.max(1, Math.ceil(SURPRISE_EVERY - st.toward)); }
// Count what was caught or delivered. Every 1,000 is a surprise. Up to three at a time are opened one by one.
function surprise(st, count) {
  st.toward += count || 0; var n = Math.floor(st.toward / SURPRISE_EVERY + 1e-9); if (n < 1) return;
  st.toward = Math.max(0, st.toward - n * SURPRISE_EVERY); st.stats.surprises += n;
  var m = Math.round(n * SURPRISE_EVERY / 10 * price(st)), t = (n === 1 ? "Surprise! You reached 1,000. Inside is " : "Surprise! You reached 1,000 " + num(n) + " times. Inside is ") + money(m), found = []; earn(st, m, 0);
  for (var i = 0; i < Math.min(3, n); i++) {
    var x = rand(st), left = TREASURES.filter(function (q) { return st.treasures.indexOf(q[0]) < 0; });
    if (x < 0.45 && left.length) { var q = left[Math.floor(rand(st) * left.length)]; st.treasures.push(q[0]); found.push("a keepsake for your box: " + q[1]); }
    else if (x < 0.65 && st.clovers < cloverRoom(st)) { st.clovers++; found.push("a golden shamrock, waiting for you to press G"); }
    else if (x < 0.8) { st.sparkle = Math.max(st.sparkle, CLOCK.now()) + 10 * 60000; found.push("10 minutes of rainbow sparkle"); }
    else { var g = 100 + 50 * Math.floor(rand(st) * 5); earn(st, 0, g); found.push(g + " gold"); }
  }
  st.notes.push(t + ", and " + found.join(". Also ") + ".");
}
function errandWork(st, from, sec) {
  var e = st.errand; if (!e) return;
  var info = find(ERRANDS, e.id), need = info.need * 3600;
  e.done += e.until ? Math.max(0, Math.min(sec, (e.until - from) / 1000)) : sec;
  [0.25, 0.5, 1].forEach(function (part, i) {
    if (e.step > i || e.done < need * part) return;
    e.step = i + 1; var two = e.until ? 2 : 1, g = Math.round(150 * info.need * two), t = info.name + " is " + part * 100 + " percent done. ";
    if (i === 0) { earn(st, 0, g); t += "You earned " + num(g) + " gold."; }
    if (i === 1) { st.sparkle = Math.max(st.sparkle, CLOCK.now()) + 15 * 60000 * two; t += "You got " + 15 * two + " minutes of rainbow sparkle."; }
    if (i === 2) { var s = (1 + Math.floor(sum(Object.keys(st.talents).map(function (k) { return st.talents[k]; })) / 10)) * two; st.stars += s; earn(st, 0, 2 * g); st.stats.errands++; st.errand = null; t += "You earned " + many(s, "star") + " and " + num(2 * g) + " gold. Thank you, hero!"; }
    st.notes.push(t);
  });
  if (st.errand && e.until && CLOCK.now() >= e.until) { st.errand = null; st.notes.push("Time ran out for the express errand, " + info.name + ". You keep what it already paid."); }
}
// The app calls this every few seconds while a game screen is open. It returns news to say, or "".
// popups: false when the player turned the puzzles that pop up off.
function idleNews(st, popups) {
  if (!st.kind || st.page === "run") return ""; var open = Math.min(10, Math.max(0, (CLOCK.now() - st.last) / 1000)), had = !!st.survey; settle(st); checkBadges(st);
  if (st.survey && !had) st.notes.push("A short questionnaire waits for you at home.");
  if (popups !== false && !st.puzzle && BUSY.indexOf(st.page) < 0 && (st.puzzleTime -= open) <= 0) { st.puzzle = makePuzzle(st); st.puzzle.paid = true; st.puzzleTime = PUZZLE_LEAST + Math.floor(rand(st) * PUZZLE_MORE); st.notes.push("A puzzle popped up! Press P to open it, or find it under Puzzles and trivia."); }
  tellFinds(st); tellQuest(st); writeBook(st, st.notes); var t = st.notes.join(" "); st.notes = []; return t; }
function statusLine(st) {
  settle(st); var r = rates(st);
  return (st.shift ? "Shift: " + span(st.shift.end - CLOCK.now()) + " left. " : "No shift is running. ") + (st.sparkle > CLOCK.now() ? "Rainbow sparkle for " + span(st.sparkle - CLOCK.now()) + ". " : "") + purse(st) + " You have " + pockets(st) + ". Helpers gather " + three({ hearts: r.hearts * 60, shamrocks: r.shamrocks * 60, eggs: r.eggs * 60 }) + " a minute in a shift. " + (st.clovers ? many(st.clovers, "golden shamrock") + " waiting." : "");
}
function hourMoney(st) { return rateAll(st) * 3600 * price(st); }
function collectClovers(st) {
  settle(st); var n = st.clovers; if (!st.kind || st.page === "run") return view(st);
  if (!n) return goTo(st, st.page, "No golden shamrock is waiting. They appear during a shift.", "wrong");
  var m = 0, g = 0, lucky = 0, bright = 0;
  for (var i = 0; i < n; i++) {
    var x = rand(st) < 0.1 + 0.03 * talent(st, "lucky") ? 5 : 1; if (x > 1) lucky++;
    m += Math.max(500, hourMoney(st) / 20) * x; g += 60 * (1 + 0.1 * skill(st, "crown")) * (1 + crewSum(st, "gold")) * x;
    if (rand(st) < 0.2) bright += 5;
  }
  m = Math.round(m); g = Math.round(g); st.clovers = 0; st.stats.goldens += n; goal(st, "clover", n); earn(st, m, g);
  if (bright) st.sparkle = Math.max(st.sparkle, CLOCK.now()) + bright * 60000;
  return goTo(st, st.page, "You collected " + many(n, "golden shamrock") + ": " + money(m) + " and " + num(g) + " gold." + (lucky ? " " + (lucky === 1 ? "One was lucky and held" : lucky + " were lucky and held") + " five times as much!" : "") + (bright ? " You also got " + bright + " minutes of rainbow sparkle!" : ""), lucky ? "streak" : bright ? "sparkle" : "coins");
}
function newDay(st) { if (st.day !== today()) { st.day = today(); st.goals = {}; st.goalsDone = []; st.quizPaid = 0; st.trailsToday = 0; st.roundsToday = 0; } }
// Six goals a day: the first three always, and the others take turns by the date.
function todaysGoals() {
  var d = new Date(CLOCK.now()), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000), rest = GOALS.slice(GOALS_FIXED), out = GOALS.slice(0, GOALS_FIXED);
  for (var i = 0; i < GOALS_TURN; i++) out.push(rest[(n * GOALS_TURN + i) % rest.length]);
  return out;
}
function goal(st, id, n) {
  newDay(st); st.goals[id] = (st.goals[id] || 0) + n; if (id === "bought") gainXp(st, 2 * Math.min(n, 25));
  var all = todaysGoals();
  all.forEach(function (g) {
    if (g.id !== id || st.goals[id] < g.n || st.goalsDone.indexOf(id) >= 0) return;
    st.goalsDone.push(id); earn(st, GOAL_MONEY, GOAL_GOLD);
    st.notes.push("Daily goal done: " + g.text + ". You earned " + money(GOAL_MONEY) + " and " + num(GOAL_GOLD) + " gold.");
    if (all.every(function (x) { return st.goalsDone.indexOf(x.id) >= 0; })) { st.stats.goalDays++; earn(st, 0, ALL_GOALS_GOLD); st.notes.push("All goals done for today! You earned " + num(ALL_GOALS_GOLD) + " more gold."); }
  });
}
function checkBadges(st) {
  BADGES.forEach(function (b) {
    if (st.badges.indexOf(b[0]) >= 0 || !b[3](st)) return;
    st.badges.push(b[0]); earn(st, 0, 500); st.notes.push("You earned the badge " + b[1] + ", and 500 gold.");
  });
  var fresh = [], gold = 0;
  ACHIEVEMENTS.forEach(function (a) { var lv = st.levels[a.stat] || 0; while (lv < a.steps.length && st.stats[a.stat] >= a.steps[lv]) { gold += LEVEL_GOLD[lv]; fresh.push(LEVEL_NAMES[lv] + " " + a.name); lv++; } st.levels[a.stat] = lv; });
  if (!fresh.length) return; earn(st, 0, gold);
  st.notes.push((fresh.length === 1 ? "New achievement: " + fresh[0] : fresh.length < 4 ? "New achievements: " + fresh.join(", ") : fresh.length + " new achievements") + ". You earned " + num(gold) + " gold.");
}
function pay(st, kind, cost) { settle(st); if (st[kind] < cost) return false; st[kind] -= cost; return true; }
function purse(st) { return "You have " + money(st.money) + " and " + num(st.gold) + " gold."; }
function pockets(st) { return three(st); }

// ---- Screens ---------------------------------------------------------------------------------------
var PAGES = {};
// say: something to say first on the next screen. sound: the sound for it.
var justSaid = "";   // an answer to a choice, not news for the magic book
function goTo(st, page, say, sound) { st.page = page; if (say) { st.notes.unshift(say); justSaid = say; } var s = view(st); if (sound) s.sound = sound; return s; }
function view(st) {
  settle(st); newDay(st); if (st.name && st.kind) checkBadges(st);
  if (!PAGES[st.page]) st.page = "hub";
  if (st.page === "hub" && st.survey) st.page = "survey";   // the questionnaire comes first after a shift
  if (st.page === "run" && (!st.run || st.run.paused)) st.page = st.run ? "runmenu" : "hub";
  var s = PAGES[st.page](st); s.pic = pictureOf(st);
  if (st.page === "run") return s;   // the news waits until the run is over
  tellFinds(st); tellQuest(st);
  var n = st.notes; st.notes = []; writeBook(st, n);
  if (n.length) s.text = n.join(" ") + "\n\n" + s.text;
  if (st.speaker) letSpeak(st, s);
  s.choices = s.choices || [];
  return s;
}
// The next screen begins with a phrase from this character. The app plays the recording first and then says
// s.plain. If the voices are off, it says s.text, which has the phrase in it.
function speakAs(st, id) { st.speaker = id; }
function letSpeak(st, s) {
  var clue = /^w_(\w+)_(\d)$/.exec(st.speaker); if (clue) {   // a clue of the Word Hunt
    var w = find(WORDS, clue[1]), k = clue[2] - 1, by = find(CHARACTERS, w.who[k]).name; s.voice = st.speaker; st.speaker = "";
    s.plain = "That was " + by.replace(/^The/, "the") + ". " + s.text; s.text = by + " says: \"" + w.lines[k] + "\"\n\n" + s.text; return;
  }
  var c = find(CHARACTERS, st.speaker); st.speaker = ""; if (!c) return;
  var n = (st.lines[c.id] || 0) % c.lines.length; st.lines[c.id] = n + 1;
  s.voice = c.id + "_" + (n + 1); s.plain = "That was " + c.name.replace(/^The/, "the") + ". " + s.text; s.text = c.name + " says: \"" + c.lines[n] + "\"\n\n" + s.text;
}
// One of the hero's own helpers speaks. They take turns.
function helperSpeaks(st, team) {
  var own = HELPER_LIST.map(function (_h, i) { return i; }).filter(function (i) { return st.helpers[i] && (!team || HELPER_LIST[i][1] === team); });
  if (own.length) speakAs(st, CHARACTERS[own[st.turn++ % own.length]].id);
}
function pictureOf(st) {
  if (st.page === "wordhunt" && st.words && st.words.done) return wordNow(st).pic;
  if (st.page === "helper") return HELPER_PICTURES[st.helper || 0];
  if (st.page === "lands") return COLORS[st.lands - 1];
  if (st.page === "talkgroup" && st.group === "adventure") return (CLUB.filter(function (g) { return g.who === st.heard; })[0] || CLUB[0]).pic;
  if (st.page === "talkgroup") { var k = CHARACTERS.map(function (c) { return c.id; }).indexOf(st.heard), c = CHARACTERS[k]; return c && c.group === st.group && k < HELPER_PICTURES.length ? HELPER_PICTURES[k] : { animal: "rabbit" }[st.group] || st.group; }
  if (st.page === "tale") return talePicture(st);
  if (st.page === "baby") return babyPicture(find(BABIES, st.baby)); if (st.page === "babygroup") return babyPicture(BABIES.filter(function (b) { return inGroup(b, st.babyGroup); })[0]);
  if (st.page === "trail" && st.trail) return HIDING[st.trail.place][1];
  if (st.page === "sell") return { animal: "rabbit", leprechaun: "leprechaun", cupid: "cupid", bunny: "egg", fairy: "fairy", unicorn: "unicorn", bear: "bear", babies: "lamb" }[st.sent] || "rabbit";
  return PAGE_PICTURES[st.page] || "rainbow";
}
function toHub(st) { return function () { return goTo(st, "hub"); }; }

function startOf(st) { return st.dev ? DEVELOPER_START : PLAYER_START; }
function cleanName(t) { return String(t).replace(/[\x00-\x1f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 30); }
PAGES.name = function (st) {
  return { title: "Name your hero", sound: "cottage", text: "A door creaks, and a fire crackles. You wake up in a little cottage at the foot of a rainbow. Outside the heart shaped window, shamrocks hum in the wind. Welcome to Everbow, the magical land under the rainbow! This cottage is yours, and this is where the magic begins. From here you will send animals, leprechauns and cupids to gather hearts and shamrocks, bring them to people who need them, paint rainbows, and find the pots of gold. A mirror on the wall lights up and asks, Who are you? Type your hero's name.",
    input: { label: "Your hero's name", go: function (t) {
      t = cleanName(t);
      if (!t) return goTo(st, "name", "Please type a name.", "wrong");
      st.name = t; st.dev = isDeveloper(t) || isDeveloper(st.player);
      var start = startOf(st); st.money = start.money; st.gold = start.gold; st.last = CLOCK.now();
      return goTo(st, "kind", (st.dev ? "Hello, " + t + "! You are a developer of this game, so you start with " : "Hello, " + t + "! You start with ") + money(st.money) + " and " + num(st.gold) + " gold.", "cash");
    } } };
};
PAGES.kind = function (st) {
  return { title: "Choose your hero", text: "What kind of hero is " + st.name + "?", choices: KINDS.map(function (k) { return choice(k.name + ": " + k.text, function () { st.kind = k.id; st.newHome = true; return goTo(st, "withstory", st.name + " the " + k.name + " is ready! Five Rabbit Runners hop in at the door.", "hello"); }); }) };
};
// With the story or without it: st.withStory is null until the player has chosen. The place in the story is always kept.
function storyOn(st) { return st.withStory !== false; }
function chooseStory(st, yes) { st.withStory = yes; return yes ? "You play with the story." : "You play without the story."; }
PAGES.withstory = function (st) {
  var first = st.withStory === null, back = function () { if (first) st.withStory = true; return goTo(st, "cottage"); };
  return { title: "With the story?", text: (first ? "" : "You play " + (storyOn(st) ? "with" : "without") + " the story now. ") + "Would you like to play with the story? It is called " + STORY_NAME + ". You read short chapters, choose what to say, and do little quests while you play. The first story has " + STORY.length + " chapters, and after it new ones follow without end. Without the story, you just play, and everything else is the same. You can change this at any time in Settings.", choices: [
    choice("Yes, play with the story", function () { var t = chooseStory(st, true); return first ? goTo(st, "cottage", t + " It begins right here by the fire.", "sparkle") : goTo(st, "tale", t, "sparkle"); }),
    choice("No, just play", function () { return goTo(st, "cottage", chooseStory(st, false) + " Have fun!", "page"); })], back: back };
};
PAGES.hub = function (st) {
  var need = bandNeed(st), can = st.hearts >= need && st.shamrocks >= need, sr = starsReady(st), go = function (p) { return function () { return goTo(st, p); }; };
  return { title: "Rainbow Home", text: statusLine(st),
    choices: [
      choice(st.shift ? "Shift, " + span(st.shift.end - CLOCK.now()) + " left" : "Start a shift", go("shift")),
      choice("Helpers: animals, leprechauns and cupids", go("helpers")),
      choice("Rainbow lands, " + st.lands + " of 7 open", go("lands")),
      choice("Make deliveries", go("sell")),
      choice("Paint the rainbow. Next color: " + COLORS[st.band] + (can ? ", ready to paint" : ""), go("paint")),
      choice("Rainbow Run", go("speed")),
      choice("Upgrade my hero", go("upgrade")),
      choice("Play, gifts, goals, puzzles and more" + (st.gift < today() ? ". A gift is waiting" : "") + (st.puzzle ? ". A puzzle is waiting" : ""), go("extras")),
      choice("Grand Rainbow and talents" + (sr ? ". " + many(sr, "star") + " ready" : ""), go("grand")),
      choice(st.clovers ? "Collect " + many(st.clovers, "golden shamrock") : "Golden shamrocks, none waiting", function () { return collectClovers(st); })
    ] };
};
PAGES.shift = function (st) {
  var r = rates(st), back = toHub(st), now = CLOCK.now();
  if (st.shift) return { title: "Shift", text: "Your helpers are working. " + span(st.shift.end - now) + " left. So far they gathered " + three(st.shift) + "." + shiftPay(st.shift) + (st.shift.money ? " Their own deliveries earned " + money(st.shift.money) + "." : ""),
    choices: [choice("Back home", back), choice("End the shift now and keep what they gathered", function () { settle(st); if (st.shift) { var sent = st.shift.sent; if (CLOCK.now() - (st.shift.end - st.shift.minutes * 60000) >= AWAY_MINUTES * 60000) newSurvey(st); st.shift = null; surprise(st, sent); } return goTo(st, "shift", "Your helpers are home.", "shiftend"); })], back: back };
  return { title: "Start a shift", text: "How long should your helpers work? They gather " + three({ hearts: r.hearts * 60, shamrocks: r.shamrocks * 60, eggs: r.eggs * 60 }) + " a minute. You also earn " + money(rateAll(st) * 60 * price(st) * SHIFT_COINS) + " in coins and " + SHIFT_GOLD + " gold a minute. All of this goes on while the game is closed.",
    choices: SHIFTS.slice(0, 3 + skill(st, "lantern")).map(function (m) { return choice(span(m * 60000) + ", brings about " + num((r.hearts + r.shamrocks + r.eggs) * m * 60) + " in all", function () {
      settle(st); var t = CLOCK.now(); st.shift = { minutes: m, end: t + m * 60000, hearts: 0, shamrocks: 0 }; st.last = t; helperSpeaks(st);
      return goTo(st, "hub", "Off they go! The shift lasts " + span(m * 60000) + ".", "shiftstart"); }); }).concat([choice("Back home", back)]), back: back };
};
PAGES.helpers = function (st) {
  var part = st.part || 0, most = Math.min(2, Math.floor(Math.max(0, st.helpers.reduce(function (a, n, i) { return n ? i : a; }, 0) + 1) / 7)); if (part > most) part = st.part = 0;
  var c = HELPERS.map(function (h, i) { return choice(helperName(st, i) + ", " + (st.helpers[i] ? "you have " + st.helpers[i] : "none yet") + ". Next costs " + money(helperCost(st, i)), function () { st.helper = i; return goTo(st, "helper"); }); }).slice(part * 7, part * 7 + 7);
  if (most > 0) c.push(choice(part < most ? "Faster helpers" : "Back to the first helpers", function () { st.part = part < most ? part + 1 : 0; return goTo(st, "helpers"); }));
  return { title: "Helpers", text: "You have " + ["animal", "leprechaun", "cupid"].map(function (t) { return many(teamSize(st, t), t); }).join(", ") + ". " + purse(st) + " Choose a kind.", choices: c.concat([choice("Back home", toHub(st))]), back: toHub(st) };
};
function helperName(st, i) { return (st.golden.indexOf(i) >= 0 ? "Golden " : "") + HELPERS[i]; }
PAGES.helper = function (st) {
  var i = st.helper || 0, own = st.helpers[i], name = helperName(st, i), back = function () { return goTo(st, "helpers"); }, each = helperEach(st, i);
  var buy = function (most) { return function () {
    settle(st); var n = 0, spent = 0, c;
    while (n < most && st.money >= (c = helperCost(st, i))) { st.money -= c; spent += c; st.helpers[i]++; n++; }
    if (!n) return goTo(st, "helper", "You need " + money(Math.ceil(c - st.money)) + " more for that.", "wrong");
    goal(st, "bought", n); speakAs(st, CHARACTERS[i].id);
    return goTo(st, "helper", "Welcome! You bought " + n + " for " + money(spent) + ".", TEAMS[HELPER_LIST[i][1]].sound);
  }; };
  var c = [choice("Buy 1 for " + money(helperCost(st, i)), buy(1)), choice("Buy up to 10", buy(10)), choice("Buy as many as I can", buy(500))];
  if (own >= GOLDEN_AT && st.golden.indexOf(i) < 0) c.push(choice("Turn this kind golden for " + num(goldenCost(i)) + " gold. It gathers 3 times as much forever", function () {
    if (!pay(st, "gold", goldenCost(i))) return goTo(st, "helper", "You need " + num(Math.ceil(goldenCost(i) - st.gold)) + " more gold for that.", "wrong");
    st.golden.push(i); gainXp(st, 20); speakAs(st, CHARACTERS[i].id); return goTo(st, "helper", "Your " + HELPERS[i] + " team shines! They are golden now.", "upgrade"); }));
  return { title: name, text: "You have " + own + ". This kind " + TEAMS[HELPER_LIST[i][1]].text + ". Each one gathers " + num(each * 60) + " a minute in a shift. " + (st.golden.indexOf(i) >= 0 ? "They are golden. " : own < GOLDEN_AT ? "At 25 you can turn them golden. " : "") + purse(st), choices: c.concat([choice("Back to the helpers", back)]), back: back };
};
PAGES.lands = function (st) {
  var next = LANDS[st.lands], c = [choice("Back home", toHub(st))];
  if (next) c.unshift(choice("Open " + next[0] + " for " + money(next[1]), function () {
    if (!pay(st, "money", next[1])) return goTo(st, "lands", "You need " + money(Math.ceil(next[1] - st.money)) + " more to open " + next[0] + ".", "wrong");
    st.lands++; goal(st, "bought", 1); gainXp(st, 30);
    return goTo(st, "lands", "Welcome to " + next[0] + "! All your helpers are twice as fast now.", "ride"); }));
  return { title: "Rainbow lands", text: "Open lands: " + LANDS.slice(0, st.lands).map(function (l) { return l[0]; }).join(", ") + ". " + (next ? "Each new land makes all your helpers twice as fast. " : "All seven lands are open! ") + purse(st), choices: c, back: toHub(st) };
};
PAGES.extras = function (st) {
  var go = function (p) { return function () { return goTo(st, p); }; };
  return { title: "Play, gifts, goals and more", text: "What would you like?", choices: [choice("Play with the fairies, unicorns and Kindness Bears", go("friends")), choice("Rainbow Nursery: care for the babies", go("nursery")), choice("Daily goals and gift" + (st.gift < today() ? ". A gift is waiting" : ""), function () { st.dailyFrom = "extras"; return goTo(st, "daily"); }), choice("Hints: where to go and what to do", go("hints")), choice("Puzzles and trivia" + (st.puzzle ? ". A puzzle is waiting" : st.quizWait ? ". Trivia is waiting" : ""), function () { st.brainFrom = "extras"; return goTo(st, "brain"); }), choice("Achievements and badges", go("achievements")), choice("Special errands" + (st.errand ? ". One is under way" : ""), go("errands")), choice("Treasures: hunt for them, and hear the " + num(st.stats.finds) + " you found", function () { st.findPart = 0; st.findsFrom = "extras"; return goTo(st, "finds"); }), choice("Learn the sounds", function () { st.part = 0; return goTo(st, "sounds"); }), choice("Back home", toHub(st))], back: toHub(st) };
};
// ---- Hints: good things to do now. when: only then is it a good idea.
var HINTS = [
  { page: "shift", go: "Start a shift", text: "No shift is running. Start one, and your helpers work while you play or rest.", when: function (st) { return !st.shift; } },
  { page: "daily", go: "Open the daily gift", text: "Your daily gift is waiting.", when: function (st) { return st.gift < today(); } },
  { page: "paint", go: "Paint the rainbow", text: "You have enough hearts and shamrocks to paint the next color.", when: function (st) { var n = bandNeed(st); return st.hearts >= n && st.shamrocks >= n; } },
  { page: "lands", go: "Open a new land", text: "You have enough money to open a new rainbow land. It makes all your helpers twice as fast.", when: function (st) { return LANDS[st.lands] && st.money >= LANDS[st.lands][1]; } },
  { page: "helpers", go: "Buy helpers", text: "You have enough money for another helper. More helpers bring more of everything.", when: function (st) { return st.money >= helperCost(st, 0); } },
  { page: "sell", go: "Make a delivery", text: "Your pockets are filling up. Somebody would love a delivery.", when: function (st) { return st.hearts + st.shamrocks + st.eggs >= 100; } },
  { page: "friends", go: "Play with the magic friends", text: "The fairies, unicorns and Kindness Bears still have a prize for you today.", when: function (st) { return ["fairy", "unicorn", "bear"].some(function (g) { return st.played[g] !== today(); }); } },
  { page: "club", go: "Go to the Adventure Club", text: "The Adventure Club still has prizes for you today: car races, pirates, dinosaurs, robots and dragon training.", when: function (st) { return CLUB.some(function (g) { return st.played[g.id] !== today(); }); } },
  { page: "wordstart", go: "Go on a Word Hunt", text: "Hidden words are waiting for you, and the characters have clues. Press W for the Word Hunt.", when: function (st) { return !!st.words || wordsLeft(st) > 0; } },
  { page: "brain", go: "Puzzles and trivia", text: "There is a puzzle or a trivia question waiting for you.", when: function (st) { return !!st.puzzle || st.quizWait > 0; } },
  { page: "trailstart", go: "Follow a riddle trail", text: "Something is hiding in the rainbow lands, and somebody needs it. Follow a riddle trail.", when: function (st) { return !!st.trail || st.trailsToday < TRAILS_PAID; } },
  { page: "upgrade", go: "Upgrade your hero", text: "Your hero can learn something new. Shamrock Boots make every helper faster.", when: function (st) { return st.money >= skillCost(st, find(SKILLS, "boots")) && skill(st, "boots") < 25; } },
  { page: "grand", go: "Look at the Grand Rainbow", text: "Stars are ready for you. A Grand Rainbow gives talents that last forever.", when: function (st) { return starsReady(st) >= 5; } },
  { page: "talk", go: "Talk with the characters", text: "Someone would love to tell you something nice.", when: function () { return true; } },
  { page: "speed", go: "Try a Rainbow Run", text: "A Rainbow Run brings hearts, shamrocks, eggs and gold in one minute.", when: function () { return true; } },
  { page: "nursery", go: "Visit the babies", text: "The babies in the Rainbow Nursery would love to see you.", when: function (st) { return BABIES.some(function (b) { return babyWish(st, b); }); } },
  { page: "tale", go: "Read your story", text: "Your story goes on. Press O to read it.", when: function (st) { return storyOn(st) && (!taleQuest(st) || questDone(st)); } },
  { page: "hunt", go: "Go on a treasure hunt", text: "A treasure is buried under one of the seven colors. Go on a treasure hunt.", when: function () { return true; } }
];
function goodHints(st) { return HINTS.filter(function (h) { return h.when(st); }); }
function nextHint(st) { var a = goodHints(st); return a[st.hintTurn++ % a.length]; }
function hintLine(st) { settle(st); return "Hint: " + nextHint(st).text; }
function hintChoice(st, page) { var h = HINTS.filter(function (x) { return x.page === page; })[0]; return choice((h ? h.go : "Go there"), function () { return goTo(st, page); }); }
PAGES.hints = function (st) {
  var back = function () { return goTo(st, "extras"); }, a = goodHints(st).slice(0, 5);
  return { title: "Hints", text: "Good things to do now:\n" + a.map(function (h, i) { return (i + 1) + ". " + h.text; }).join("\n"), choices: a.map(function (h) { return choice(h.go, function () { return goTo(st, h.page); }); }).concat([choice("Back", back)]), back: back };
};
// ---- Puzzles. st.puzzle: { text, list, right, tries, page, why, paid }. It waits until it is solved.
var BUSY = ["puzzle", "puzzledone", "quiz", "survey", "surveydone", "playfairy", "playunicorn", "playbear", "playrace", "playpirate", "playdino", "playrobot", "playknight", "trail", "roundplay", "rounddone", "hunt", "huntdone", "name", "kind", "withstory", "wordhunt", "worddone"];
function spread(st, list) { return mixed(st, list.length).map(function (i) { return list[i]; }); }
function makePuzzle(st, kind) {
  var x = kind ? { riddle: 0, odd: 0.6, count: 0.8, color: 0.9 }[kind] : rand(st), t, right, wrong, page = "", why = "", a, b, i;
  if (x < 0.55) { var r = RIDDLES[Math.floor(rand(st) * RIDDLES.length)]; t = "A riddle! " + r[0]; right = r[1]; wrong = [r[2], r[3]]; page = r[4]; }
  else if (x < 0.7) { var o = ODD_ONES[Math.floor(rand(st) * ODD_ONES.length)]; t = "Which one does not belong?"; right = o[0]; wrong = o[1]; why = o[2]; }
  else if (x < 0.85) { a = 1 + Math.floor(rand(st) * 9); b = 2 + Math.floor(rand(st) * 5); i = COUNTING[Math.floor(rand(st) * COUNTING.length)]; t = i[0].replace("#", [a, a + b, a + 2 * b, a + 3 * b].join(", ")); right = (a + 4 * b) + " " + i[1]; wrong = [(a + 4 * b + 1) + " " + i[1], (a + 5 * b) + " " + i[1]]; why = "There are " + b + " more each time."; }
  else {
    i = 1 + Math.floor(rand(st) * 5); a = Math.floor(rand(st) * 3); right = COLORS[i]; wrong = [COLORS[a === 1 ? i - 1 : i + 1], COLORS[(i + 3) % 7]];
    t = a === 0 ? "In the rainbow, which color comes right after " + COLORS[i - 1] + "?" : a === 1 ? "In the rainbow, which color comes right before " + COLORS[i + 1] + "?" : "Red is stripe number 1. Which color is stripe number " + (i + 1) + "?"; why = "The order is " + COLORS.join(", ") + "."; }
  var cap = function (q) { return q.charAt(0).toUpperCase() + q.slice(1); };
  return { text: t, list: spread(st, [right].concat(wrong)).map(cap), right: cap(right), tries: 0, page: page, why: why, paid: false };
}
// Key P.
function openPuzzle(st) {
  if (!st.kind || st.page === "run") return view(st);
  if (!st.puzzle) return goTo(st, st.page, "No puzzle is waiting. You can play one under Puzzles and trivia.", "wrong");
  if (st.page !== "puzzle") st.puzzleFrom = BUSY.indexOf(st.page) < 0 || /^play|^survey$|^quiz$|^trail$/.test(st.page) ? st.page : "hub"; return goTo(st, "puzzle", "", "puzzle");
}
PAGES.puzzle = function (st) {
  var p = st.puzzle, back = function () { return goTo(st, st.puzzleFrom || "hub"); }; if (!p) { st.page = "brain"; return PAGES.brain(st); }
  return { title: "Puzzle", text: p.text, choices: p.list.map(function (a, i) { return choice(a, function () {
    if (a !== p.right) { p.tries++; p.list.splice(i, 1); return goTo(st, "puzzle", "Not that one, dear heart. Try again, you are close!", "page"); }
    var m = Math.round(PUZZLE_MONEY / (p.tries + 1)), g = Math.round(PUZZLE_GOLD / (p.tries + 1)), t = "You solved it! The answer is: " + p.right + "." + (p.why ? " " + p.why : ""), h = p.page ? null : nextHint(st);
    if (p.paid) { earn(st, m, g); t += " You earned " + money(m) + " and " + num(g) + " gold."; }
    st.hint = p.page || h.page; t += p.page ? " And that is your hint: it is a good place to go now." : " Here is your hint. " + h.text;
    st.puzzle = null; st.stats.puzzles++; luck(st, FIND_LUCK.puzzle); goal(st, "puzzle", 1); helperSpeaks(st); return goTo(st, "puzzledone", t, "right"); }); }).concat([choice("Later", back)]), back: back };
};
PAGES.puzzledone = function (st) {
  var back = function () { return goTo(st, st.puzzleFrom || "hub"); };
  return { title: "Puzzle solved", text: "What would you like to do?", choices: [hintChoice(st, st.hint || "hub"), choice("Another puzzle, just for fun", function () { st.puzzle = makePuzzle(st); return goTo(st, "puzzle"); }), choice("Go on with what I was doing", back)], back: back };
};
PAGES.brain = function (st) {
  var back = function () { return goTo(st, st.brainFrom === "hub" ? "hub" : "extras"); };
  return { title: "Puzzles and trivia", text: "You solved " + many(st.stats.puzzles, "puzzle") + " and answered " + many(st.stats.trivia, "trivia question") + " right. " + (st.puzzle ? "A puzzle is waiting. " : "") + (st.quizWait ? many(st.quizWait, "trivia question") + " gathered while the game was closed. They pay double. " : "") + "The first " + TRIVIA_PAID + " right answers each day pay money and gold.", choices: [
    choice("Surprise game: " + ROUND_LENGTH + " random puzzles and questions", function () { return startRound(st, "mix"); }), choice("Choose a puzzle or trivia game", function () { return goTo(st, "games"); }), choice(st.words ? "Go on with your Word Hunt" : "Word Hunt: the characters give you clues", function () { return openWords(st); }),
    choice(st.puzzle ? "Open the puzzle that is waiting" : "Play a puzzle, just for fun", function () { if (!st.puzzle) st.puzzle = makePuzzle(st); st.puzzleFrom = "brain"; return goTo(st, "puzzle", "", "puzzle"); }),
    choice("Answer a trivia question about the game", function () { askTrivia(st, "brain"); return goTo(st, "quiz"); }), choice(st.trail ? "Go on with your riddle trail" : "Riddle trail: find something and deliver it", function () { return followTrail(st); }), choice("Hints: where to go and what to do", function () { return goTo(st, "hints"); }), choice("Back", back)], back: back };
};
// The Puzzles and Trivia tab. A game that was begun goes on.
function openBrain(st) {
  if (!st.kind) return view(st);
  if (st.run) return goTo(st, "runmenu", "You are in the middle of a Rainbow Run. Finish it or end it first, and then open Puzzles and Trivia.");
  st.brainFrom = "hub"; return goTo(st, st.round ? "roundplay" : "brain", "", "puzzle");
}
var BRAIN_PAGES = ["wordstart", "wordhunt", "worddone", "wordbook", "brain", "games", "roundplay", "rounddone", "quiz"];
// ---- Puzzle and trivia games. st.round: { kind, n, right, used, item: { kind, text, list, right, why, show } }.
// Word Hunt. st.words: { list, n, found, clue, letters, pick, done, paid }. clue: how many clues you heard. pick: the four words to choose from.
// done: what became of this word, until you go on. A character speaks each clue (see letSpeak).
function openWords(st) {
  if (!st.kind || st.page === "run") return view(st); if (st.run) return goTo(st, "runmenu", "You are in the middle of a Rainbow Run. Finish it or end it first.");
  if (st.words) { if (!st.words.done) tellClue(st); return goTo(st, "wordhunt"); } return goTo(st, "wordstart");
}
function wordNow(st) { return WORDS[st.words.list[st.words.n]]; }
function tellClue(st) { st.speaker = "w_" + wordNow(st).id + "_" + st.words.clue; }
function spelled(w) { return w.toUpperCase().split("").join(" "); }
function wordsLeft(st) { return st.wordDay === today() ? Math.max(0, WORDS_PAID - st.wordsToday) : WORDS_PAID; }
// New words come first.
function startWords(st) {
  var o = mixed(st, WORDS.length), known = function (i) { return st.wordBook.indexOf(WORDS[i].id) >= 0; }, list = o.filter(function (i) { return !known(i); }).concat(o.filter(known)).slice(0, WORD_COUNT), paid = wordsLeft(st) > 0;
  if (st.wordDay !== today()) { st.wordDay = today(); st.wordsToday = 0; } st.wordsToday++;
  st.words = { list: list, n: 0, found: 0, clue: 1, letters: 0, pick: null, done: "", paid: paid }; tellClue(st); return goTo(st, "wordhunt");
}
// Is this the word? "A horse", "HORSE!" and "horses" are fine, and so is one small mistake in a long word that begins with the right letter.
function oneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false; var i = 0, x = a.length, y = b.length; while (i < x && i < y && a[i] === b[i]) i++; while (x > i && y > i && a[x - 1] === b[y - 1]) { x--; y--; }
  return x - i <= 1 && y - i <= 1 || x - i === 2 && y - i === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
}
function sameWord(t, w) {
  t = String(t).toLowerCase().trim().replace(/^(a|an|the|my)\s+/, "").replace(/[^a-z]/g, ""); if (t === w || t === w + "s" || t + "s" === w || t === w.replace(/y$/, "ies")) return 2;
  return w.length > 5 && t[0] === w[0] && oneOff(t, w) ? 1 : 0;
}
function guessWord(st, t) {
  var g = st.words, w = wordNow(st), ok = sameWord(t, w.id); if (!ok) {
    var shown = String(t).replace(/[^A-Za-z ]/g, "").trim().toLowerCase().slice(0, 20); return goTo(st, "wordhunt", "Good try, but it is not " + (shown || "that") + ". " + (g.clue < 3 ? "Another clue may help." : "Would you like a letter?"), "miss"); }
  var points = g.pick || g.letters > 1 ? 1 : 4 - g.clue, first = st.wordBook.indexOf(w.id) < 0; g.found++; st.stats.words++; if (first) st.wordBook.push(w.id);
  g.done = "Yes! The word is " + w.id + (ok === 1 ? ". You were very close. It is spelled " : ", spelled ") + spelled(w.id) + "."; if (g.paid) { earn(st, WORD_MONEY * points, WORD_GOLD * points); g.done += " You earned " + money(WORD_MONEY * points) + " and " + WORD_GOLD * points + " gold."; }
  if (first) g.done += " It is new in your word book."; luck(st, FIND_LUCK.puzzle); goal(st, "word", 1); return goTo(st, "wordhunt", "", "right");
}
function nextWord(st) {
  var g = st.words, n; g.clue = 1; g.letters = 0; g.pick = null; g.done = ""; if (++g.n < g.list.length) { tellClue(st); return goTo(st, "wordhunt"); }
  n = g.found; st.words = null; return goTo(st, "worddone", "You found " + n + " of " + g.list.length + " words. " + (n === g.list.length ? "Every single one! The characters jump and cheer for you." : "The characters clap for you. The others will hide again, and wait for you."), "cheer");
}
PAGES.wordstart = function (st) {
  var back = function () { return goTo(st, "brain"); }, left = wordsLeft(st); if (st.words) { st.page = "wordhunt"; return PAGES.wordhunt(st); }
  return { title: "Word Hunt", text: WORDS.length + " words are hidden in the rainbow lands. The characters know them, but they may not say them. They give you clues, and you type the word. Each hunt has " + WORD_COUNT + " words. " + (left ? many(left, "more hunt") + " can pay today. The fewer clues you need, the more you earn." : "Today's paid hunts are done. You can play more for fun.") + " Your word book has " + st.wordBook.length + " of " + WORDS.length + " words.", choices: [
    choice("Start a Word Hunt", function () { return startWords(st); }), choice("Open my word book", function () { return goTo(st, "wordbook"); }), choice("Back to Puzzles and trivia", back), choice("Back home", toHub(st))], back: back };
};
PAGES.wordhunt = function (st) {
  var g = st.words; if (!g) { st.page = "wordstart"; return PAGES.wordstart(st); }
  var w = wordNow(st), stop = function () { st.words = null; return goTo(st, "wordstart", "You stopped the hunt. You keep what you found."); }, last = g.n + 1 === g.list.length, s = { title: "Word Hunt", text: "Word " + (g.n + 1) + " of " + g.list.length + ". ", back: stop };
  if (g.done) { s.text += g.done; s.choices = [choice(last ? "Finish the hunt" : "Next word", function () { return nextWord(st); }), choice("Stop the hunt", stop)]; return s; }
  // The clue that is spoken right now is not repeated in the text.
  var old = w.lines.slice(0, g.clue - (st.speaker ? 1 : 0)).map(function (l, i) { return find(CHARACTERS, w.who[i]).name + " said: " + l; }), more = g.clue < w.lines.length;
  s.text += "The word has " + w.id.length + " letters. " + (g.letters ? "It begins with " + spelled(w.id.slice(0, g.letters)) + ". " : "") + (g.pick ? "Which word is it?" : "Type the word.") + (old.length ? "\n" + (st.speaker ? "The clues before:\n" : "The clues so far:\n") + old.join("\n") : "");
  if (!g.pick) s.input = { label: "The hidden word", go: function (t) { return guessWord(st, t); } };
  s.choices = (g.pick || []).map(function (i) { return choice(WORDS[i].id.charAt(0).toUpperCase() + WORDS[i].id.slice(1), function () {
    if (WORDS[i] === w) return guessWord(st, w.id); g.pick = g.pick.filter(function (x) { return x !== i; }); return goTo(st, "wordhunt", "Good try, but it is not " + WORDS[i].id + ".", "miss"); }); });
  if (more) s.choices.push(choice("Another clue", function () { g.clue++; tellClue(st); return goTo(st, "wordhunt"); }));
  s.choices.push(choice("Hear the clue again", function () { tellClue(st); return goTo(st, "wordhunt"); }));
  if (g.letters < w.id.length - 1) s.choices.push(choice("Give me a letter", function () { g.letters++; return goTo(st, "wordhunt", g.letters === 1 ? "The first letter is " + w.id[0].toUpperCase() + "." : "The next letter is " + w.id[g.letters - 1].toUpperCase() + ".", "sparkle"); }));
  if (!g.pick) s.choices.push(choice("Show me four words to choose from", function () {
    var me = WORDS.indexOf(w), o = mixed(st, WORDS.length).filter(function (i) { return i !== me; }).slice(0, 3); o.splice(Math.floor(rand(st) * 4), 0, me); g.pick = o; return goTo(st, "wordhunt"); }));
  s.choices.push(choice("Tell me this word, and go on", function () { g.done = "The word was " + w.id + ", spelled " + spelled(w.id) + ". It will hide again."; return goTo(st, "wordhunt", "", "page"); }), choice("Stop the hunt", stop)); return s;
};
PAGES.worddone = function (st) {
  var back = function () { return goTo(st, "brain"); };
  return { title: "Word Hunt finished", text: "Your word book has " + st.wordBook.length + " of " + WORDS.length + " words. What would you like to do?", choices: [choice("Start another Word Hunt", function () { return startWords(st); }), choice("Open my word book", function () { return goTo(st, "wordbook"); }), choice("Back to Puzzles and trivia", back), choice("Back home", toHub(st))], back: back };
};
PAGES.wordbook = function (st) {
  var back = function () { return goTo(st, "wordstart"); };
  return { title: "My word book", text: "You found " + st.wordBook.length + " of " + WORDS.length + " words." + (st.wordBook.length ? "\n" + st.wordBook.map(function (id) { return id.charAt(0).toUpperCase() + id.slice(1) + ": " + spelled(id) + "."; }).join("\n") : " Go on a Word Hunt to fill the pages.") + (st.wordBook.length === WORDS.length ? "\nThe book is full. You are a word wizard!" : ""), choices: [choice("Back to the Word Hunt", back), choice("Back home", toHub(st))], back: back };
};
PAGES.games = function (st) {
  var back = function () { return goTo(st, "brain"); }, left = ROUNDS_PAID - st.roundsToday;
  return { title: "Choose a game", text: "Every game has " + ROUND_LENGTH + " questions. " + (left > 0 ? many(left, "more game") + " can pay today: " + money(ROUND_MONEY) + " and " + ROUND_GOLD + " gold for every right answer." : "Today's paid games are done. You can play more for fun."), choices: ROUND_GAMES.map(function (g) {
    return choice(g.name + ": " + g.text + (st.bestRounds[g.id] === undefined ? "" : ". Your best: " + st.bestRounds[g.id] + " of " + ROUND_LENGTH), function () { return startRound(st, g.id); }); }).concat([choice("Back", back)]), back: back };
};
function startRound(st, kind) { st.round = { kind: kind, n: 0, right: 0, used: [], item: null }; roundItem(st); return goTo(st, "roundplay", "", "puzzle"); }
function roundItem(st) {
  var r = st.round, k, it, tries = 0, kinds = ROUND_GAMES.slice(1).map(function (g) { return g.id; });
  do { k = r.kind === "mix" ? kinds[Math.floor(rand(st) * kinds.length)] : r.kind; it = k === "memory" ? basketItem(st) : k === "trivia" || k === "truth" ? triviaItem(st, k) : makePuzzle(st, k); } while (r.used.indexOf(it.text + it.right) >= 0 && tries++ < 60);
  r.used.push(it.text + it.right); r.item = { kind: k, text: it.text, list: it.list, right: it.right, why: it.why || "", show: it.show || "" };
}
function triviaItem(st, kind) {
  var q = TRIVIA[Math.floor(rand(st) * TRIVIA.length)]; if (kind === "trivia") return { text: q[0], list: spread(st, q.slice(1, 4)), right: q[1], why: q[4] };
  var yes = rand(st) < 0.5, said = yes ? q[1] : q[2 + Math.floor(rand(st) * 2)];
  return { text: "True or false? " + q[0] + " The answer is: " + said + ".", list: ["True", "False"], right: yes ? "True" : "False", why: (yes ? "" : "The right answer is: " + q[1] + ". ") + q[4] };
}
function basketItem(st) {
  var all = spread(st, BASKET), n = 4 + Math.min(2, Math.floor(st.round.n / 2)), have = all.slice(0, n), i = Math.floor(rand(st) * (n + 1)), pick, wrong, t;
  if (i === n) { pick = all[n]; wrong = spread(st, have).slice(0, 2); t = "Which one was not in the basket?"; }
  else { pick = have[i]; wrong = spread(st, have.filter(function (x) { return x !== pick; })).slice(0, 2); t = "What did the Easter Bunny put in " + (i === 0 ? "first" : i === n - 1 ? "last" : ["", "second", "third", "fourth", "fifth"][i]) + "?"; }
  return { show: "The Easter Bunny fills a basket. Remember it, in this order: " + have.join(", ") + ".", text: t, list: spread(st, [pick].concat(wrong)).map(upper), right: upper(pick), why: "In the basket were " + have.join(", ") + "." };
}
PAGES.roundplay = function (st) {
  var r = st.round, stop = function () { st.round = null; return goTo(st, "games", "You stopped the game."); }; if (!r) { st.page = "games"; return PAGES.games(st); }
  var it = r.item, s = { title: find(ROUND_GAMES, r.kind).name, text: "Question " + (r.n + 1) + " of " + ROUND_LENGTH + ". ", back: stop };
  if (it.show) { s.text += it.show; s.choices = [choice("I am ready for the question", function () { it.show = ""; return goTo(st, "roundplay"); }), choice("Stop this game", stop)]; return s; }
  s.text += it.text; s.choices = it.list.map(function (a) { return choice(a, function () {
    var ok = a === it.right, t = (ok ? "Right! " : "Good try! The answer is: " + it.right + ". ") + it.why, quiz = it.kind === "trivia" || it.kind === "truth";
    if (ok) { r.right++; st.stats[quiz ? "trivia" : "puzzles"]++; goal(st, quiz ? "trivia" : "puzzle", 1); luck(st, FIND_LUCK.puzzle); }
    if (++r.n < ROUND_LENGTH) { roundItem(st); return goTo(st, "roundplay", t, ok ? "right" : "page"); }
    return roundDone(st, t); }); }).concat([choice("Stop this game", stop)]); return s;
};
function roundDone(st, say) {
  var r = st.round, was = st.bestRounds[r.kind], all = r.right === ROUND_LENGTH; st.round = null; st.lastRound = r.kind; st.stats.rounds++; if (all) st.stats.perfectRounds++;
  say += " The game is over. You got " + r.right + " of " + ROUND_LENGTH + " right." + (all ? " Everything is right, wonderful!" : "") + (was !== undefined && r.right > was ? " That is your new best score!" : ""); st.bestRounds[r.kind] = Math.max(was || 0, r.right);
  if (st.roundsToday < ROUNDS_PAID) { st.roundsToday++; if (r.right) { var m = r.right * ROUND_MONEY, g = r.right * ROUND_GOLD + (all ? ROUND_PERFECT : 0); earn(st, m, g); say += " You earned " + money(m) + " and " + g + " gold."; } }
  helperSpeaks(st); return goTo(st, "rounddone", say, all ? "cheer" : "coins");
}
PAGES.rounddone = function (st) {
  var g = find(ROUND_GAMES, st.lastRound || "mix"), back = function () { return goTo(st, "brain"); };
  return { title: "Game finished", text: "What would you like to do?", choices: [choice("Play " + g.name + " again", function () { return startRound(st, g.id); }), choice("Choose another game", function () { return goTo(st, "games"); }), choice("Back to Puzzles and trivia", back), choice("Back home", toHub(st))], back: back };
};
// ---- Treasures. st.stats.finds is how many were found. Treasure number k is always the same for a player, so only the count is saved.
// Each number from 0 up to FIND_COUNT gives another treasure: a mixed order of 22-bit numbers, going on until it is in range.
function findNumber(st, k) {
  var all = (1 << 22) - 1, x = k; do { x = (x ^ st.digSeed) & all; for (var i = 0; i < 3; i++) { x = Math.imul(x, 0x2545f5) & all; x ^= x >>> 11; } } while (x >= FIND_COUNT); return x;
}
function treasureAt(st, k) {
  var id = findNumber(st, k), x = id, pick = function (list) { var v = list[x % list.length]; x = Math.floor(x / list.length); return v; };
  var story = pick(FIND_STORIES), thing = pick(FIND_THINGS), mark = pick(FIND_MARKS), stuff = pick(FIND_STUFF), look = pick(FIND_LOOKS), n = (Math.imul(id + 1, 2654435761) >>> 0) % 1000, r = 0; while (n >= FIND_RARE[r].share) { n -= FIND_RARE[r].share; r++; }
  return { id: id, name: "a " + look + " " + stuff + " " + thing + " " + mark, story: story, rare: r, gold: FIND_RARE[r].gold };
}
function luck(st, n) {
  st.dig += n * (st.kind === "captain" ? 1.2 : 1); var found = 0; while (st.dig >= 70 + findNumber(st, st.stats.finds % FIND_COUNT) % 61) { st.dig -= 70 + findNumber(st, st.stats.finds % FIND_COUNT) % 61; if (++found > FIND_MOST) { st.dig = 0; break; } addFind(st); }
}
function addFind(st) {
  if (st.stats.finds >= FIND_COUNT) return null;
  var t = treasureAt(st, st.stats.finds++); st.rares[t.rare]++; earn(st, 0, t.gold); goal(st, "find", 1); return t;
}
function treasureWords(st, k) { var t = treasureAt(st, k); return t.name + ". " + t.story + " It is " + FIND_RARE[t.rare].name + ", worth " + num(t.gold) + " gold."; }
// Say what was found since the last time: up to three one by one, or the three rarest of many.
function tellFinds(st) {
  var from = st.told, n = st.stats.finds - from, list = []; if (n < 1 || !st.kind) return; st.told = st.stats.finds;
  for (var k = from; k < st.stats.finds; k++) list.push(k);
  if (n <= 3) list.forEach(function (k) { st.notes.push("Treasure! You found " + treasureWords(st, k) + " That is treasure number " + num(k + 1) + "."); });
  else { list = list.map(function (k) { return [treasureAt(st, k).rare, k]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }).slice(0, 3); st.notes.push("Treasure! You found " + num(n) + " treasures. The best three: " + list.map(function (x) { return upper(treasureWords(st, x[1])); }).join(" ") + " Press X to hear every one."); }
  if (st.stats.finds === FIND_COUNT) st.notes.push("You found every treasure there is!");
}
// Key X.
function openFinds(st) {
  if (!st.kind || st.page === "run") return view(st); if (st.page !== "finds" && st.page !== "surprises") { st.findsFrom = BUSY.indexOf(st.page) < 0 || /^play|^survey$|^quiz$|^trail$|^puzzle$|^roundplay$/.test(st.page) ? st.page : "hub"; }
  st.findPart = 0; return goTo(st, "finds", "", "page");
}
var FINDS_SHOWN = 5;
PAGES.finds = function (st) {
  var n = st.stats.finds, last = Math.max(0, Math.ceil(n / FINDS_SHOWN) - 1), part = st.findPart = Math.min(st.findPart, last), back = function () { return goTo(st, st.findsFrom || "hub"); }, list = [], c = [choice("Go on a treasure hunt", function () { st.hunt = null; return goTo(st, "hunt"); })];
  for (var k = n - 1 - part * FINDS_SHOWN; k >= 0 && list.length < FINDS_SHOWN; k--) list.push("Number " + num(k + 1) + ": " + treasureWords(st, k));
  if (part < last) c.push(choice("Older treasures", function () { st.findPart = part + 1; return goTo(st, "finds", "", "page"); })); if (part) c.push(choice("Newer treasures", function () { st.findPart = part - 1; return goTo(st, "finds", "", "page"); }));
  c.push(choice("My surprises and keepsakes, " + st.treasures.length + " of " + TREASURES.length, function () { return goTo(st, "surprises"); }), choice("Back", back));
  return { title: "My treasures", text: (part ? "" : "You found " + num(n) + " of " + num(FIND_COUNT) + " treasures. " + (n ? "Of these, " + FIND_RARE.map(function (r, i) { return num(st.rares[i]) + " " + r.many; }).join(", ") + ". " : "Your helpers find them during shifts, and you find them when you play. You can also go on a treasure hunt now.")) + (list.length ? (part ? "Older treasures.\n" : "The newest first.\n") + list.join("\n") : ""), choices: c, back: back };
};
// The treasure hunt. st.hunt: { spot, digs, tried }. Three clever digs are always enough for seven colors.
PAGES.hunt = function (st) {
  if (!st.hunt) st.hunt = { spot: Math.floor(rand(st) * 7), digs: HUNT_DIGS, tried: [] };
  var h = st.hunt, stop = function () { st.hunt = null; return goTo(st, "finds"); };
  return { title: "Treasure hunt", text: "A treasure is buried under one of the seven colors of the rainbow. You have " + many(h.digs, h.digs === HUNT_DIGS ? "dig" : "more dig") + ". Under which color do you dig?", choices: COLORS.map(function (c, i) { return choice(upper(c) + (h.tried.indexOf(i) >= 0 ? ", empty" : ""), function () {
    if (h.tried.indexOf(i) >= 0) return goTo(st, "hunt", "You dug under " + c + " already. Choose another color.", "wrong");
    if (i === h.spot) { st.hunt = null; st.stats.hunts++; addFind(st); return goTo(st, "huntdone", "Your spade hits something under " + c + "!", "treasure"); }
    h.digs--; h.tried.push(i); if (!h.digs) { st.hunt = null; return goTo(st, "huntdone", "Not under " + c + ". It was under " + COLORS[h.spot] + ". The treasure sinks deeper into the ground, and waits for another day.", "miss"); }
    return goTo(st, "hunt", "Nothing under " + c + ". The treasure is closer to " + (h.spot < i ? "red" : "violet") + ".", "page"); }); }).concat([choice("Stop the hunt", stop)]), back: stop };
};
PAGES.huntdone = function (st) {
  var back = function () { return goTo(st, "finds"); };
  return { title: "Hunt finished", text: "What would you like to do?", choices: [choice("Hunt again", function () { st.hunt = null; return goTo(st, "hunt"); }), choice("Hear all my treasures", back), choice("Back home", toHub(st))], back: back };
};
// ---- Riddle trails. st.trail: { step 0 find or 1 deliver, place, who, n, list, tries, paid }. It waits until it is done.
// Key F.
function followTrail(st) {
  if (!st.kind || st.page === "run") return view(st);
  if (st.page !== "trail") st.trailFrom = BUSY.indexOf(st.page) < 0 || /^play|^survey$|^quiz$/.test(st.page) ? st.page : "hub";
  if (st.trailFrom === "trailstart" || st.trailFrom === "traildone") st.trailFrom = "hub";
  if (st.trail) return goTo(st, "trail", "", "clover");
  var k = st.stats.trails + st.asked, place = k * 5 % HIDING.length, who = k * 7 % PEOPLE.length, paid = st.trailsToday < TRAILS_PAID;
  st.trail = { step: 0, place: place, who: who, n: paid ? Math.max(50, Math.round(rateAll(st) * TRAIL_SECONDS)) : 10, list: threeOf(st, HIDING.length, place), tries: 0, paid: paid };
  return goTo(st, "trail", paid ? "A new riddle trail!" : "You finished today's paid trails. This one is just for fun.", "clover");
}
// The right number and two others, in a mixed order.
function threeOf(st, n, right) { return spread(st, [right].concat(mixed(st, n).filter(function (i) { return i !== right; }).slice(0, 2))); }
function upper(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
PAGES.trailstart = function (st) { return st.trail ? (st.page = "trail", PAGES.trail(st)) : { title: "Riddle trail", text: "Something is hiding in the rainbow lands. One riddle tells you where, and a second riddle tells you who needs it. " + (st.trailsToday < TRAILS_PAID ? many(TRAILS_PAID - st.trailsToday, "trail") + " still pay today." : "Today's paid trails are done. You can play more for fun."), choices: [choice("Start the trail", function () { return followTrail(st); }), choice("Back home", toHub(st))], back: toHub(st) }; };
PAGES.trail = function (st) {
  var t = st.trail, back = function () { return goTo(st, st.trailFrom || "hub"); }; if (!t) { st.page = "trailstart"; return PAGES.trailstart(st); }
  var h = HIDING[t.place], item = h[1], find = t.step === 0, r = find ? [h[2], h[3]] : WHO_NEEDS[t.who], right = find ? t.place : t.who;
  return { title: find ? "Riddle trail: find it" : "Riddle trail: deliver it", text: find ? "Some " + item + "s are hiding. Where are they? " + r[0] : "You carry " + many(t.n, item) + ". Who needs " + (t.n === 1 ? "it" : "them") + "? " + r[0], choices: t.list.map(function (a, i) { return choice(upper(find ? HIDING[a][0] : PEOPLE[a]), function () {
    if (a !== right) { t.tries++; t.list.splice(i, 1); return goTo(st, "trail", (find ? "Nothing is hiding there." : "They have all they need today, but they send you a smile.") + " A clue: " + r[1], "page"); }
    if (find) { t.step = 1; t.list = threeOf(st, PEOPLE.length, t.who); if (t.paid) { addItems(st, item === "heart" ? t.n : 0, item === "shamrock" ? t.n : 0, item === "egg" ? t.n : 0); surprise(st, t.n); } return goTo(st, "trail", "You found " + many(t.n, item) + "! They were here: " + h[0] + ".", "right"); }
    return trailDone(st, item);
  }); }).concat([choice("Give me a clue", function () { return goTo(st, "trail", "A clue: " + r[1]); }), choice("Later", back)]), back: back };
};
function trailDone(st, item) {
  var t = st.trail, key = item + "s", n = t.paid ? Math.min(t.n, Math.floor(st[key] + 1e-6)) : 0, say = "Yes! You delivered " + many(t.n, item) + " to " + PEOPLE[t.who] + ".";
  st.trail = null; st.stats.trails++; if (t.paid) luck(st, FIND_LUCK.trail);
  if (t.paid) {   // what was found is delivered from the pockets; whatever was used up meanwhile is not paid
    var m = Math.round(2 * n * price(st)), g = t.tries ? Math.round(TRAIL_GOLD / 2) : TRAIL_GOLD; st[key] -= n; earn(st, m, g); st.trailsToday++; st.stats.deliveries++;
    say = "Yes! You delivered " + (n ? many(n, item) : "a smile") + " to " + PEOPLE[t.who] + ". You earned " + money(m) + ", double pay, and " + g + " gold."; goal(st, "deliver", 1); surprise(st, n);
  }
  goal(st, "trail", 1); helperSpeaks(st); return goTo(st, "traildone", say, "cash");
}
PAGES.traildone = function (st) {
  var back = function () { return goTo(st, st.trailFrom || "hub"); };
  return { title: "Trail finished", text: "What would you like to do?", choices: [choice(st.trailsToday < TRAILS_PAID ? "Follow another trail. " + (TRAILS_PAID - st.trailsToday) + " more pay today" : "Follow another trail, just for fun", function () { return followTrail(st); }), choice("Make deliveries", function () { return goTo(st, "sell"); }), choice("Go on with what I was doing", back)], back: back };
};
// ---- Trivia. st.quiz: { k, order, from }.
function askTrivia(st, from) { st.asked++; st.quiz = { k: st.asked * 7 % TRIVIA.length, order: mixed(st, 3), from: from }; }
function answerTrivia(st, a) {
  var q = TRIVIA[st.quiz.k], twice = st.quiz.from === "brain" && st.quizWait > 0, t; if (twice) st.quizWait--;
  if (a !== 0) t = "Good try! The answer is: " + q[1] + ". " + q[4];
  else {
    t = "Right! " + q[1] + ". " + q[4]; st.stats.trivia++; luck(st, FIND_LUCK.puzzle);
    if (twice || st.quizPaid < TRIVIA_PAID) { var m = TRIVIA_MONEY * (twice ? 2 : 1), g = TRIVIA_GOLD * (twice ? 2 : 1); if (!twice) st.quizPaid++; earn(st, m, g); t += " You earned " + money(m) + " and " + g + " gold."; }
    goal(st, "trivia", 1);
  }
  st.quiz = null; return t;
}
PAGES.quiz = function (st) {
  var stop = function () { st.quiz = null; return goTo(st, "brain"); }, z = st.quiz; if (!z) { st.page = "brain"; return PAGES.brain(st); }
  return { title: "Trivia", text: TRIVIA[z.k][0], choices: z.order.map(function (a) { return choice(TRIVIA[z.k][a + 1], function () { var t = answerTrivia(st, a); askTrivia(st, "brain"); return goTo(st, "quiz", t + " Here is the next question.", a === 0 ? "right" : "page"); }); }).concat([choice("Stop", stop)]), back: stop };
};
// ---- The questionnaire after a shift. st.survey: { step, ask }.
function newSurvey(st) { st.survey = { step: 0, ask: st.stats.surveys % SURVEY.length }; }
PAGES.survey = function (st) {
  var v = st.survey, skip = function () { st.survey = null; if (st.quiz && st.quiz.from === "survey") st.quiz = null; return goTo(st, "hub"); }; if (!v) { st.page = "hub"; return PAGES.hub(st); }
  var s, next = function (say, sound) { v.step++; return goTo(st, "survey", say, sound); };
  if (v.step === 0) s = { text: "Your shift is over. How was it?", choices: MOODS.map(function (m, i) { return choice(m[0], function () { st.liked[m[0]] = (st.liked[m[0]] || 0) + 1; speakAs(st, ["bunny", "honeypatch", "maple", "mittens"][i]); return next(m[1], "page"); }); }) };
  else if (v.step === 1) s = { text: SURVEY[v.ask][0], choices: SURVEY[v.ask][1].map(function (a) { return choice(a, function () { st.liked[a] = (st.liked[a] || 0) + 1; return next("Good choice! It is tucked into your heart book.", "page"); }); }) };
  else {
    if (!st.quiz || st.quiz.from !== "survey") askTrivia(st, "survey"); var z = st.quiz;
    s = { text: "One trivia question about the game. " + TRIVIA[z.k][0], choices: z.order.map(function (a) { return choice(TRIVIA[z.k][a + 1], function () {
      var t = answerTrivia(st, a), h = nextHint(st); st.survey = null; st.stats.surveys++; earn(st, SURVEY_MONEY, SURVEY_GOLD); goal(st, "survey", 1); st.hint = h.page;
      return goTo(st, "surveydone", t + " Thank you for your answers! You get " + money(SURVEY_MONEY) + " and " + SURVEY_GOLD + " gold. A hint for you: " + h.text, "gift"); }); }) };
  }
  s.title = "After your shift"; s.text = "Question " + (v.step + 1) + " of 3. " + s.text; s.choices.push(choice("Skip the questions", skip)); s.back = skip; return s;
};
PAGES.surveydone = function (st) {
  var c = [hintChoice(st, st.hint || "shift")]; if (st.hint !== "shift") c.push(choice("Start another shift", function () { return goTo(st, "shift"); }));
  return { title: "Thank you", text: "What would you like to do now?", choices: c.concat([choice("Back home", toHub(st))]), back: toHub(st) };
};
// ---- Achievements
PAGES.achievements = function (st) {
  var back = function () { return goTo(st, "extras"); }, got = sum(ACHIEVEMENTS.map(function (a) { return st.levels[a.stat] || 0; }));
  return { title: "Achievements", text: "You have " + got + " of " + ACHIEVEMENTS.length * 5 + " achievement levels, and " + st.badges.length + " of " + BADGES.length + " badges.\n" + ACHIEVEMENTS.map(function (a) {
    var lv = st.levels[a.stat] || 0, now = st.stats[a.stat]; return a.name + ": " + (lv ? LEVEL_NAMES[lv - 1] : "not started") + ". " + (lv < 5 ? num(now) + " of " + num(a.steps[lv]) + " " + a.text + " for " + LEVEL_NAMES[lv] + "." : "Every level done! " + num(now) + " " + a.text + "."); }).join("\n"),
    choices: [choice("Hear my badges", function () { return goTo(st, "badges"); }), choice("Daily goals", function () { st.dailyFrom = "extras"; return goTo(st, "daily"); }), choice("Back", back)], back: back };
};
PAGES.badges = function (st) {
  var back = function () { return goTo(st, "achievements"); }, has = function (b) { return st.badges.indexOf(b[0]) >= 0; }, own = BADGES.filter(has), left = BADGES.filter(function (b) { return !has(b); });
  return { title: "Badges", text: "You have " + own.length + " of " + BADGES.length + " badges. " + (own.length ? own.map(function (b) { return b[1]; }).join(", ") + "." : "") + (left.length ? "\n\nStill to earn:\n" + left.map(function (b) { return b[1] + ": " + b[2] + "."; }).join("\n") : " That is all of them!"), choices: [choice("Back", back)], back: back };
};
PAGES.surprises = function (st) {
  var back = function () { return goTo(st, "finds"); }, mine = TREASURES.filter(function (q) { return st.treasures.indexOf(q[0]) >= 0; });
  return { title: "My surprises", text: "Every 1,000 hearts, shamrocks and eggs you catch or deliver bring a surprise. You have had " + many(st.stats.surprises, "surprise") + ". The next one comes after " + num(toSurprise(st)) + " more.\n\n" + (mine.length ? "Your keepsakes, " + mine.length + " of " + TREASURES.length + ":\n" + mine.map(function (q) { return q[1].charAt(0).toUpperCase() + q[1].slice(1) + "."; }).join("\n") : "You have no keepsakes yet."), choices: [choice("Make deliveries", function () { return goTo(st, "sell"); }), choice("Back", back)], back: back };
};
PAGES.sounds = function (st) {
  var all = Object.keys(SK.SOUND_GUIDE).filter(function (k) { return k !== "meadow"; }), part = st.part || 0, back = function () { st.part = 0; return goTo(st, "extras"); }, most = Math.ceil(all.length / 8) - 1; if (part > most) part = 0;
  return { title: "Learn the sounds", text: "Choose a sound to hear it. Part " + (part + 1) + " of " + (most + 1) + ".", choices: all.slice(part * 8, part * 8 + 8).map(function (k) { var t = SK.SOUND_GUIDE[k]; return choice(t.charAt(0).toUpperCase() + t.slice(1), function () { return goTo(st, "sounds", "", k); }); })
    .concat([choice(part < most ? "More sounds" : "First sounds", function () { st.part = part < most ? part + 1 : 0; return goTo(st, "sounds"); }), choice("Back", back)]), back: back };
};
PAGES.errands = function (st) {
  var back = function () { return goTo(st, "extras"); }, e = st.errand, now = CLOCK.now();
  if (!st.stats.grands) return { title: "Special errands", text: "Special errands open after your first Grand Rainbow.", choices: [choice("Back", back)], back: back };
  if (e) { var info = find(ERRANDS, e.id); return { title: "Special errands", text: info.name + ". " + Math.floor(e.done / info.need / 36) + " percent done. It needs " + span((info.need * 3600 - e.done) * 1000) + " more of shift time." + (e.until ? " Express: " + span(e.until - now) + " left." : ""), choices: [choice("Back", back), choice("Give up this errand", function () { st.errand = null; return goTo(st, "errands", "The errand is put away.", "page"); })], back: back }; }
  var d = Math.floor(now / 86400000), c = [];
  [0, 1, 2].forEach(function (k) { var x = ERRANDS[(d + k * 2) % ERRANDS.length]; [0, 1].forEach(function (ex) { c.push(choice(x.name + ", " + x.need + " hours of shifts" + (ex ? ", express, double pay" : ""), function () { settle(st); st.errand = { id: x.id, done: 0, step: 0, until: ex ? CLOCK.now() + 86400000 : 0 }; return goTo(st, "errands", "Your errand begins!", "shiftstart"); })); }); });
  return { title: "Special errands", text: "An errand moves along while your shifts run. It pays gold at 25 percent, rainbow sparkle at 50 percent, and stars and gold at the end. An express errand pays double, but must be done in 24 hours. Choose one.", choices: c.concat([choice("Back", back)]), back: back };
};
PAGES.shop = function (st) {
  var back = function () { return goTo(st, "upgrade"); }, now = CLOCK.now(), wait = st.jump - now;
  return { title: "Gold shop", text: "Everything here costs game gold, never real money. " + purse(st), choices: [
    choice("Rainbow sparkle, " + SPARKLE_MINUTES + " minutes of helpers 3 times as fast, " + num(SPARKLE_GOLD) + " gold", function () { if (!pay(st, "gold", SPARKLE_GOLD)) return goTo(st, "shop", "You need more gold for that.", "wrong"); st.sparkle = Math.max(st.sparkle, CLOCK.now()) + SPARKLE_MINUTES * 60000; return goTo(st, "shop", "Everything sparkles! Rainbow sparkle lasts " + span(st.sparkle - CLOCK.now()) + ". It only helps during a shift.", "sparkle"); }),
    choice("Time jump, " + JUMP_HOURS + " hours of gathering at once, " + num(JUMP_GOLD) + " gold" + (wait > 0 ? ". Ready again in " + span(wait) : ""), function () {
      if (st.jump > CLOCK.now()) return goTo(st, "shop", "The time jump is still resting.", "wrong"); if (!pay(st, "gold", JUMP_GOLD)) return goTo(st, "shop", "You need more gold for that.", "wrong");
      var r = rates(st), s = JUMP_HOURS * 3600; addItems(st, r.hearts * s, r.shamrocks * s, r.eggs * s); st.jump = CLOCK.now() + JUMP_WAIT * 3600000; return goTo(st, "shop", "Whoosh! " + three({ hearts: r.hearts * s, shamrocks: r.shamrocks * s, eggs: r.eggs * s }) + " arrived.", "ride"); }),
    choice("Back", back)], back: back };
};
function crewText(c) { var t = find(TRAITS, c.trait), l = crewLevel(c); return c.name + ", " + RARITY[c.rare] + ", level " + l + ", " + t.text + " " + t.step * l + " " + t.end; }
function askers(st) { var w = Math.floor((CLOCK.now() / 86400000 + 3) / 7); if (st.asking.week !== w) st.asking = { week: w, list: [newAsker(st), newAsker(st), newAsker(st)] }; return st.asking.list; }
function newAsker(st) { var x = rand(st), rare = x < 0.5 ? 0 : x < 0.8 ? 1 : x < 0.95 ? 2 : 3; return { name: CREW_NAMES[Math.floor(rand(st) * CREW_NAMES.length)], trait: TRAITS[Math.floor(rand(st) * TRAITS.length)].id, rare: rare, hours: rare ? CREW_HOURS[rare - 1] : 0 }; }
PAGES.crew = function (st) {
  var back = function () { return goTo(st, "upgrade"); };
  if (st.stats.grands < CREW_AFTER) return { title: "Crew", text: "You can hire a crew after two Grand Rainbows. You have made " + st.stats.grands + ".", choices: [choice("Back", back)], back: back };
  var list = askers(st), cost = Math.round(hourMoney(st)), free = st.crew.slice(0, st.places).indexOf(null);
  var c = list.map(function (a, k) { return choice("Hire " + crewText(a) + ", for " + money(cost), function () {
    if (free < 0) return goTo(st, "crew", "Your crew is full. Say goodbye to someone first.", "wrong"); if (!pay(st, "money", cost)) return goTo(st, "crew", "You need more money for that.", "wrong");
    st.crew[free] = a; list.splice(k, 1); return goTo(st, "crew", a.name + " joined your crew!", "badge"); }); });
  st.crew.forEach(function (m, k) { if (m) c.push(choice("Say goodbye to " + m.name, function () { st.leaving = k; return goTo(st, "goodbye"); })); });
  if (st.places < 3) c.push(choice("Make a third place for " + num(THIRD_PLACE) + " gold", function () { if (!pay(st, "gold", THIRD_PLACE)) return goTo(st, "crew", "You need more gold for that.", "wrong"); st.places = 3; return goTo(st, "crew", "Your crew has three places now.", "upgrade"); }));
  var now = st.crew.filter(function (m) { return m; });
  return { title: "Crew", text: "Your crew has " + now.length + " of " + st.places + " places filled. " + now.map(crewText).join(". ") + (now.length ? ". " : "") + (list.length ? "These people ask for work this week." : "New people come next week.") + " " + purse(st), choices: c.concat([choice("Back", back)]), back: back };
};
PAGES.goodbye = function (st) {
  var m = st.crew[st.leaving || 0], no = function () { return goTo(st, "crew"); }; if (!m) { st.page = "crew"; return PAGES.crew(st); }
  return { title: "Say goodbye?", text: crewText(m) + ". Say goodbye for good?", choices: [choice("No, keep " + m.name, no), choice("Yes, say goodbye", function () { st.crew[st.leaving] = null; return goTo(st, "crew", m.name + " waves goodbye.", "page"); })], back: no };
};
// Deliveries: who goes, and what they take.
function teamSize(st, team) { return sum(st.helpers.map(function (n, i) { return HELPER_LIST[i][1] === team ? n : 0; })); }
function deliver(st, team) {
  settle(st);
  if (team === "bunny") return bunny(st);
  if (FRIENDS[team]) return magic(st, team);
  if (!teamSize(st, team)) return goTo(st, "sell", "You have no " + TEAMS[team].many + " yet. You can find some in Helpers.", "wrong");
  var h = team === "leprechaun" ? 0 : Math.floor(st.hearts), s = team === "cupid" ? 0 : Math.floor(st.shamrocks), e = team === "animal" ? Math.floor(st.eggs) : 0, what = team === "animal" ? cargo(h, s, e) : team === "cupid" ? many(h, "heart") : many(s, "shamrock");
  if (!h && !s && !e) return goTo(st, "sell", "There is nothing for the " + TEAMS[team].many + " to deliver yet. Start a shift first.", "wrong");
  var m = (h + s + e) * price(st), g = 0, extra = "";
  if (team === "cupid") { m *= 1 + LOVE_NOTES; extra = " They came back with love notes worth 10 percent more."; }
  if (team === "leprechaun") { g = Math.floor(LUCKY_GOLD * Math.min(1, s / Math.max(1, rateAll(st) * 600))); if (g) extra = " They also brought back " + num(g) + " gold."; }
  if (team === "animal" && rand(st) < 0.25) { m *= 1.25; extra = " The customer was so happy that they paid a quarter more!"; }
  m = Math.round(m); st.hearts -= h; st.shamrocks -= s; st.eggs -= e; earn(st, m, g); st.stats.deliveries++; luck(st, FIND_LUCK.delivery); st.sent = team; goal(st, "deliver", 1); surprise(st, h + s + e); helperSpeaks(st, team);
  return goTo(st, "sell", "Your " + TEAMS[team].many + " delivered " + what + " to " + PEOPLE[Math.floor(rand(st) * PEOPLE.length)] + ". You earned " + money(m) + "." + extra, TEAMS[team].sound);
}
// The Easter Bunny takes just the eggs, and they count twice toward a surprise.
function bunny(st) {
  var e = Math.floor(st.eggs); if (!e) return goTo(st, "sell", "There are no Easter eggs to deliver yet. Start a shift or try a Rainbow Run.", "wrong");
  var m = Math.round(e * price(st)); st.eggs -= e; earn(st, m, 0); st.stats.deliveries++; luck(st, FIND_LUCK.delivery); st.sent = "bunny"; goal(st, "deliver", 1); surprise(st, 2 * e); speakAs(st, "bunny");
  return goTo(st, "sell", "The Easter Bunny hid " + many(e, "egg") + " for " + PEOPLE[Math.floor(rand(st) * PEOPLE.length)] + ". You earned " + money(m) + ". The eggs counted twice toward your next surprise.", "hop");
}
// Fairies, unicorns and Kindness Bears take everything. Each group has one special job on a big delivery.
function idOf(name) { return CHARACTERS.filter(function (c) { return c.name === name; })[0].id; }
function bigLoad(st, team) { return Math.max(1, team === "unicorn" ? 2 * bandNeed(st) : Math.ceil(rateAll(st) * BIG_LOAD)); }
function magic(st, team) {
  var f = FRIENDS[team], h = Math.floor(st.hearts), s = Math.floor(st.shamrocks), e = Math.floor(st.eggs), n = h + s + e, need = bigLoad(st, team), snd = f.sound, who = f.names[Math.floor(rand(st) * f.names.length)];
  if (!n) return goTo(st, "sell", "There is nothing for the " + f.many + " to deliver yet. Start a shift first.", "wrong");
  var m = Math.round(n * price(st)), t = who + " and the " + f.many + " delivered " + cargo(h, s, e) + " to " + PEOPLE[Math.floor(rand(st) * PEOPLE.length)] + ". You earned " + money(m) + ".";
  st.hearts -= h; st.shamrocks -= s; st.eggs -= e; earn(st, m, 0); st.stats.deliveries++; luck(st, FIND_LUCK.delivery); st.sent = team;
  if (n < need) t += " For their special job they need a delivery of at least " + num(need) + ".";
  else if (team === "fairy") { st.sparkle = Math.max(st.sparkle, CLOCK.now()) + DUST_MINUTES * 60000; st.stats.dust++; t += " On the way home they sprinkled fairy dust: " + DUST_MINUTES + " minutes of rainbow sparkle!"; }
  else if (team === "unicorn") { t += " " + paintOne(st, true); st.stats.freeBands++; }
  else {
    st.hugs++; t += " Everyone got a big bear hug.";
    if (st.hugs >= HUGS_FOR_PARTY) { var room = st.clovers < cloverRoom(st); st.hugs = 0; st.stats.parties++; earn(st, 0, PARTY_GOLD); if (room) st.clovers++; t += " That was hug number " + HUGS_FOR_PARTY + ", so there is a thank you party! You got " + PARTY_GOLD + " gold" + (room ? " and a golden shamrock, waiting for you to press G." : "."); snd = "cheer"; }
    else t += " " + many(HUGS_FOR_PARTY - st.hugs, "more hug") + " until the thank you party.";
  }
  goal(st, "deliver", 1); surprise(st, n); speakAs(st, idOf(who)); return goTo(st, "sell", t, snd);
}
// Games with the magic friends. st.play: { game, round, won, order }. order holds what each round asks.
var PLAY_ROUNDS = { fairy: 3, unicorn: 5, bear: 3, race: 5, pirate: 3, dino: 4, robot: 3, knight: 5 };
function clubGame(id) { return find(CLUB, id); }
function mixed(st, n) { var a = [], i, j, x; for (i = 0; i < n; i++) a.push(i); for (i = n - 1; i > 0; i--) { j = Math.floor(rand(st) * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function startPlay(st, game) {
  var any = function (n) { var o = []; while (o.length < PLAY_ROUNDS[game]) o.push(Math.floor(rand(st) * n)); return o; }, o = { fairy: 3, race: 3, pirate: CANNON_FAR, knight: 4 }[game];
  if (o) o = any(o); else o = mixed(st, { unicorn: RACE_THINGS, bear: CHEER, dino: DINOS }[game] ? { unicorn: RACE_THINGS, bear: CHEER, dino: DINOS }[game].length : 12);
  if (game === "dino") o.sort(function (a, b) { return st.dinos.indexOf(a) - st.dinos.indexOf(b) > 0 ? 1 : st.dinos.indexOf(a) === st.dinos.indexOf(b) ? 0 : -1; });   // the ones you have not found come first
  st.play = { game: game, round: 0, won: 0, order: o.slice(0, PLAY_ROUNDS[game]), turn: Math.floor(rand(st) * 3), tries: 0, low: 1, high: CANNON_FAR, steps: "" }; return goTo(st, "play" + game);
}
function playEnd(p) {
  var all = PLAY_ROUNDS[p.game], every = p.won === all, some = p.won + " of " + all;
  if (p.game === "fairy") return "The fairies clap their tiny hands. You found the fairy " + some + " times.";
  if (p.game === "unicorn") return every ? "You fly over the finish line first! The unicorns stamp their hooves for you." : "What a race! You cleared " + some + " and trotted happily over the finish line.";
  if (p.game === "race") return every ? "You cross the finish line first! You win the Rainbow Grand Prix, and get a golden cup full of shamrocks." : "You cross the finish line in place " + (all + 1 - p.won) + " of " + (all + 1) + ". The crowd waves rainbow flags for you.";
  if (p.game === "pirate") return "You painted " + some + " gray ships. " + (every ? "The whole sea shines like a rainbow, and the pirates dance on the deck!" : "The pirates cheer, and share their chocolate hearts with you.");
  if (p.game === "dino") return "You named " + some + " dinosaurs. The museum at the foot of the rainbow gets better every day.";
  if (p.game === "robot") return "You took Bolt to the heart " + some + " times. " + (every ? "You are a real programmer!" : "Every programmer has to try again sometimes.");
  if (p.game === "knight") return every ? "Nothing got past you! The dragon bows, and gives you a shamrock medal." : "You stopped " + some + ". The dragon gives you a warm, rainbow colored hug.";
  return "The Kindness Bears give you a big hug. You chose the kindest thing " + some + " times.";
}
function playNext(st, right, say, sound) {
  var p = st.play, club = clubGame(p.game); if (right) p.won++; p.round++; p.turn = Math.floor(rand(st) * 3); p.tries = 0; p.low = 1; p.high = CANNON_FAR; p.steps = "";
  if (p.round < PLAY_ROUNDS[p.game]) return goTo(st, "play" + p.game, say, sound);
  var t = playEnd(p); if (st.played[p.game] !== today()) { st.played[p.game] = today(); earn(st, PLAY_MONEY, PLAY_GOLD); t += " Today's prize is " + money(PLAY_MONEY) + " and " + PLAY_GOLD + " gold."; }
  if (club) { speakAs(st, club.who); st.stats.club++; } else { speakAs(st, idOf(FRIENDS[p.game].names[st.stats.plays % 4])); st.stats.plays++; }
  luck(st, FIND_LUCK.play); goal(st, club ? "club" : "play", 1); st.play = null; return goTo(st, club ? "club" : "friends", say + " " + t, "cheer");
}
PAGES.friends = function (st) {
  var c = [["fairy", "Fairy hide and seek. Find the giggle by ear"], ["unicorn", "Unicorn race over the rainbow"], ["bear", "Cheer someone up with the Kindness Bears"]].map(function (g) { return choice(g[1] + (st.played[g[0]] === today() ? "" : ". A prize is waiting"), function () { return startPlay(st, g[0]); }); });
  st.play = null;
  return { title: "Play with the magic friends", text: "What would you like to play? The first game of each kind today pays " + money(PLAY_MONEY) + " and " + PLAY_GOLD + " gold. The rest are just for fun.", choices: c.concat([choice("Talk with the characters", function () { return goTo(st, "talk"); }), choice("Make deliveries", function () { return goTo(st, "sell"); }), choice("Adventure Club: cars, pirates, dinosaurs, robots and dragons", function () { return goTo(st, "club"); }), choice("Back home", toHub(st))]), back: toHub(st) };
};
// Hear anyone you like. st.group: which group is open.
var GROUPS = [["animal", "Animals"], ["leprechaun", "Leprechauns"], ["cupid", "Cupids"], ["fairy", "Fairies"], ["unicorn", "Unicorns"], ["bear", "Kindness Bears"]];
PAGES.talk = function (st) {
  var back = function () { return goTo(st, "extras"); };
  return { title: "Talk with the characters", text: "Who would you like to hear? Everyone has something sweet, funny or encouraging to say. Choose the same one again to hear something new. To hear the Adventure Club, press A.", choices: GROUPS.map(function (g) { return choice(g[1], function () { st.group = g[0]; return goTo(st, "talkgroup"); }); }).concat([choice("The Easter Bunny", function () { speakAs(st, "bunny"); goal(st, "talk", 1); return goTo(st, "talk"); }), choice("The babies in the Rainbow Nursery", function () { return goTo(st, "nursery"); })]).concat(st.tale.ch >= STORY.length ? [choice("Little Gray, the small cloud", function () { speakAs(st, "gray"); goal(st, "talk", 1); return goTo(st, "talk"); })] : []).concat([choice("Back", back)]), back: back };
};
PAGES.talkgroup = function (st) {
  var club = st.group === "adventure", back = function () { return goTo(st, club ? "club" : "talk"); }, g = club ? ["adventure", "The Adventure Club"] : GROUPS.filter(function (x) { return x[0] === st.group; })[0] || GROUPS[0];
  return { title: g[1], text: "Who should talk?", choices: CHARACTERS.filter(function (c) { return c.group === g[0]; }).map(function (c) { return choice(c.name, function () { speakAs(st, c.id); goal(st, "talk", 1); st.heard = c.id; return goTo(st, "talkgroup"); }); }).concat([choice("Back", back)]), back: back };
};
// ---- The cottage: the profile, the stats and the magic workshop. A choice may return { app: room }: then the app opens that room.
function openCottage(st) {
  if (!st.kind) return view(st); if (st.run) return goTo(st, "runmenu", "You are in the middle of a Rainbow Run. Finish it or end it first, and then go to your cottage.");
  return goTo(st, st.withStory === null ? "withstory" : "cottage", "", "cottage");
}
var COTTAGE_PAGES = ["cottage", "withstory", "workshop", "nownow", "speeds", "chances", "magicbook", "rename", "newkind"];
// Continue on the Play tab goes to the game, not back into another tab.
function comeBack(st) { if (st.page === "daily" || st.page === "brain" || st.page === "games" || TALE_PAGES.indexOf(st.page) >= 0 || COTTAGE_PAGES.indexOf(st.page) >= 0) st.page = "hub"; }
function room(id) { return function () { return { app: id }; }; }
PAGES.cottage = function (st) {
  var n = st.stats.rainbows, have = COTTAGE.filter(function (c) { return n >= c[0]; }).map(function (c) { return c[1]; }), next = COTTAGE[have.length], up = babiesAt(st, 2);
  return { title: "My cottage", text: (st.newHome ? "This is where the magic begins, " + st.name + ". " : "Welcome home, " + st.name + "! ") + "Your cottage stands in Everbow, at the foot of the Great Rainbow. It has " + (have.length > 1 ? have.slice(0, -1).join(", ") + " and " : "") + have[have.length - 1] + ". A fire crackles, and it smells of warm bread. " + (up ? (up === 1 ? "A baby toddles" : num(up) + " babies toddle") + " over the rug to hug you. " : "") + (next ? "After " + many(next[0] - n, "more rainbow") + " you get " + next[1] + "." : "It is the prettiest cottage in all seven lands.") + "\n" + (goalsLeft(st) ? "You have " + many(goalsLeft(st), "daily goal") + " left today." : "All your daily goals are done for today!") + (st.gift < today() ? " Your daily gift is waiting, too." : ""), choices: [
    choice("Go outside to the rainbow lands and play", function () { st.newHome = false; return goTo(st, "hub"); }), choice(!storyOn(st) ? "The story is off. Turn it on" : "The story: " + bookTitle(st) + ", chapter " + (st.tale.ch + 1), function () { st.newHome = false; return openTale(st); }), choice("Daily goals and gift", function () { st.newHome = false; return openDaily(st); }), choice("Rainbow Nursery: visit the babies", function () { return openNursery(st); }), choice("Adventure Club: cars, pirates, dinosaurs, robots and dragons", function () { st.newHome = false; return openClub(st); }),
    choice("Magic Workshop: what goes on behind the scenes", function () { return goTo(st, "workshop"); }), choice("My profile: name, password and signing out", room("account")), choice("My stats and progress", room("progress")),
    choice("My treasure shelf, " + many(st.stats.finds, "treasure"), function () { st.findPart = 0; st.findsFrom = "cottage"; return goTo(st, "finds"); }), choice("Change my hero's name or kind", function () { return goTo(st, "rename"); })], back: toHub(st) };
};
PAGES.rename = function (st) {
  var back = function () { return goTo(st, "cottage"); };
  return { title: "Change my hero's name or kind", text: "Your hero is called " + st.name + " now, and is a " + kindOf(st).name + ". Type a new name, or choose a button. Everything else stays the same.", input: { label: "New name", go: function (t) {
    t = cleanName(t); if (!t) return goTo(st, "rename", "Please type a name.", "wrong"); st.name = t; return goTo(st, "cottage", "Your hero is called " + t + " now.", "right"); } }, choices: [choice("Change what kind of hero I am", function () { return goTo(st, "newkind"); }), choice("Back", back)], back: back };
};
PAGES.newkind = function (st) {
  var back = function () { return goTo(st, "cottage"); };
  return { title: "Change my kind of hero", text: st.name + " is a " + kindOf(st).name + " now, who " + kindOf(st).text + ". What would you like to be? It is free, and you keep everything.", choices: KINDS.map(function (k) { return choice(k.name + ": " + k.text, function () { st.kind = k.id; return goTo(st, "cottage", st.name + " is a " + k.name + " now.", "page"); }); }).concat([choice("Back", back)]), back: back };
};
// What the hero looks like and likes, for the profile page.
function profileText(st) {
  var likes = Object.keys(st.liked).sort(function (a, b) { return st.liked[b] - st.liked[a]; }).slice(0, 3);
  return "Your hero: " + st.name + " the " + kindOf(st).name + ", who " + kindOf(st).text + ". Level " + heroLevel(st) + ". Rank: " + rankOf(st) + "." + (st.dev ? " Developer of the game." : "") + "\n" + (heroWears(st) || "No special clothes yet.") + "\n" + (st.track ? "Playing since " + dayName(st.track.since).replace(/^(Today|Yesterday)$/, lowerCase_) + ", on " + many(st.track.count, "day") + ".\n" : "") + (likes.length ? "Your heart book, from the questions after your shifts: " + likes.join(", ") + "." : "Your heart book is empty. It fills with what you like when you answer the questions after a shift.");
}
PAGES.workshop = function (st) {
  var back = function () { return goTo(st, "cottage"); }, go = function (p) { return function () { st.bookPart = 0; return goTo(st, p); }; };
  return { title: "Magic Workshop", text: "Behind a curtain of rainbow silk, little gears turn and gold dust floats in the air. This is where the magic of the game is made. What would you like to see?", choices: [choice("What is happening right now", go("nownow")), choice("How fast my helpers are, and why", go("speeds")), choice("How the chances work", go("chances")), choice("The magic book: what happened lately", go("magicbook")), choice("Back to the cottage", back)], back: back };
};
function shopPage(title, text) {
  return function (st) { var back = function () { return goTo(st, "workshop"); }; settle(st); return { title: title, text: text(st), choices: [choice("Look again", function () { return goTo(st, st.page); }), choice("Back to the workshop", back), choice("Back home", toHub(st))], back: back }; };
}
PAGES.nownow = shopPage("Right now", function (st) {
  var now = CLOCK.now(), r = rates(st), need = 70 + findNumber(st, st.stats.finds % FIND_COUNT) % 61, night = new Date(now); night.setHours(24, 0, 0, 0);
  return [st.shift ? "A shift is running, with " + span(st.shift.end - now) + " left. This minute your helpers gather " + three({ hearts: r.hearts * 60, shamrocks: r.shamrocks * 60, eggs: r.eggs * 60 }) + "." : "No shift is running, so your helpers are resting. The clock for golden shamrocks waits too.",
    st.clovers >= cloverRoom(st) ? "Your pockets are full of golden shamrocks. Press G to collect them." : "The next golden shamrock grows after " + span(1000 * Math.max(0, cloverEvery(st) - st.cloverTime)) + " of shift time.",
    st.sparkle > now ? "Rainbow sparkle is on for " + span(st.sparkle - now) + ". Helpers are three times as fast." : "There is no rainbow sparkle in the air.",
    "Treasure luck: " + Math.floor(100 * Math.max(0, Math.min(1, st.dig / need))) + " percent of the way to the next treasure.",
    "Next surprise: after " + num(toSurprise(st)) + " more hearts, shamrocks or eggs.",
    st.puzzle ? "A puzzle is waiting. Press P." : "The next puzzle pops up after about " + span(1000 * Math.max(0, st.puzzleTime)) + " with the game open, if puzzles are on in Settings.",
    st.trail ? "A riddle trail is waiting. Press F." : "No riddle trail is under way.", many(st.quizWait, "trivia question") + (st.quizWait === 1 ? " has" : " have") + " gathered.",
    "Your helpers " + (st.auto ? "deliver by themselves." : "bring everything home to you."), "A new day begins in " + span(night.getTime() - now) + ", with a new gift, new goals and new needs in the nursery."].join("\n");
});
PAGES.speeds = shopPage("How fast my helpers are", function (st) {
  var pct = function (x) { return Math.round((x - 1) * 100) + " percent"; }, base = sum(st.helpers.map(function (n, i) { return n * HELPER_RATE * Math.pow(HELPER_SPEED, i) * (st.golden.indexOf(i) >= 0 ? 3 : 1); })), list = [];
  if (st.lands > 1) list.push("Your " + st.lands + " open lands make that " + num(Math.pow(2, st.lands - 1)) + " times as much.");
  [["Shamrock Boots", 1 + 0.1 * skill(st, "boots")], ["Your babies who help", 1 + BABY_HELP * babiesAt(st, 3)], ["Your crew", 1 + crewSum(st, "fast")], ["Your hero's own power, from wings, talents and level", power(st)]].forEach(function (x) { if (x[1] > 1.0001) list.push(x[0] + ": " + pct(x[1]) + " more."); });
  var best = st.helpers.map(function (n, i) { return [n * helperEach(st, i), i]; }).sort(function (a, b) { return b[0] - a[0]; })[0];
  return "Your " + many(sum(st.helpers), "helper") + " would gather " + many(base * 60, "thing") + " a minute all by themselves" + (st.golden.length ? ", with the golden ones counting three times" : "") + ".\n" + (list.length ? list.join("\n") : "Nothing makes them faster yet. Open lands, buy Shamrock Boots and care for the babies.") + "\nAll together: " + many(rateAll(st) * 60, "thing") + " a minute, and one egg on top for every ten.\n" + (best && best[0] ? "The busiest are your " + helperName(st, best[1]) + " helpers, with " + Math.round(100 * best[0] / rateAll(st)) + " percent of the work.\n" : "") + "Each thing you deliver is worth $" + price(st).toFixed(2) + ". That makes about " + money(hourMoney(st)) + " for one hour of work.";
});
PAGES.chances = shopPage("How the chances work", function (st) {
  var gold = 8 + skill(st, "crown"), lucky = Math.round(100 * (0.1 + 0.03 * talent(st, "lucky")));
  return "In a Rainbow Run, of 100 falling things about " + gold + " are gold, 5 are rainbows and 14 are storms. The rest are hearts, shamrocks and eggs. Hearts and shamrocks each fall twice as often as eggs.\nTreasures, of 1,000: " + FIND_RARE.map(function (r) { return r.share + " are " + r.many; }).join(", ") + ".\nGolden shamrocks: " + lucky + " of 100 are lucky and hold five times as much. 20 of 100 bring 5 minutes of sparkle.\nWhen the animals deliver, 25 of 100 customers are so happy that they pay a quarter more.\nSurprises, of 100: 45 hold a keepsake, 20 a golden shamrock, 15 rainbow sparkle and 20 gold. All of them hold money. When you have every keepsake, or your pockets are full, you get something else instead.\nAll the chances are fair. The game never changes them to make you play longer or to sell you anything.";
});
// The magic book. st.book: [{ t, x }], the newest first.
function writeBook(st, notes) {
  notes.forEach(function (x) { if (x !== justSaid && st.kind && x) st.book.unshift({ t: CLOCK.now(), x: x }); }); justSaid = ""; if (st.book.length > BOOK_PAGES) st.book.length = BOOK_PAGES;
}
function bookTime(t) { var d = new Date(t), h = d.getHours(), m = d.getMinutes(); return dayName(dayOf(t)) + " at " + (h % 12 || 12) + ":" + (m < 10 ? "0" : "") + m + (h < 12 ? " AM" : " PM"); }
PAGES.magicbook = function (st) {
  var back = function () { return goTo(st, "workshop"); }, last = Math.max(0, Math.ceil(st.book.length / BOOK_SHOWN) - 1), part = st.bookPart = Math.min(st.bookPart, last), c = [];
  if (part < last) c.push(choice("Older pages", function () { st.bookPart = part + 1; return goTo(st, "magicbook", "", "page"); })); if (part) c.push(choice("Newer pages", function () { st.bookPart = part - 1; return goTo(st, "magicbook", "", "page"); }));
  return { title: "The magic book", text: st.book.length ? "A feather writes down the news by itself. The newest comes first.\n" + st.book.slice(part * BOOK_SHOWN, (part + 1) * BOOK_SHOWN).map(function (b) { return bookTime(b.t) + ": " + b.x; }).join("\n") : "The pages are still empty. The feather writes down shifts, treasures, badges and other news as they happen.", choices: c.concat([choice("Back to the workshop", back), choice("Back home", toHub(st))]), back: back };
};
// ---- The story. st.tale: where the reader is; see STORY in world.js. part counts the scenes, then the quest, then the ending.
var TALE_PAGES = ["tale", "chapters"];
function openTale(st) {
  if (!st.kind) return view(st); if (st.run) return goTo(st, "runmenu", "You are in the middle of a Rainbow Run. Finish it or end it first, and then open the story.");
  st.tale.read = null; return goTo(st, storyOn(st) ? "tale" : "withstory");
}
// Any chapter, the first one is 0. The ten of STORY come first. The later ones are put together, always in the same way for the same number,
// so an old chapter reads the same when it is opened again. See TALE_GUESTS in world.js.
var madeChapters = {};
function chapterAt(i) {
  if (i < STORY.length) return STORY[i]; if (madeChapters[i]) return madeChapters[i];
  var b = Math.floor((i - STORY.length) / BOOK_LENGTH), j = (i - STORY.length) % BOOK_LENGTH, turn = Math.floor(b / 3), of = function (list, n) { return list[n % list.length]; };
  var guest = of(TALE_GUESTS, b), trouble = of(TALE_TROUBLES, b), before = b ? of(TALE_GUESTS, b - 1).name : "Little Gray", k = 3 * b + j - 1, place = function (n) { return of(TALE_PLACES, 5 * n); };
  var fill = function (text, bit, next, n) {
    var by = { g: guest.name, bit: bit, Bit: bit && bit.charAt(0).toUpperCase() + bit.slice(1), next: next, Next: next && next.charAt(0).toUpperCase() + next.slice(1), prev: before, stays: guest.stays, hint: of(TALE_GUESTS, b + 1).hint, bit1: trouble.bits[0], bit2: trouble.bits[1], bit3: trouble.bits[2], n: n, games: n && many(n, "game") };
    return text.replace(/\{(\w+)\}/g, function (all, w) { return by[w] === undefined ? all : by[w]; });   // {name} and {remember} are left for taleText
  }, asks = function (list, bit) { return list.map(function (a) { return [fill(a[0], bit), fill(a[1], bit)]; }); }, c;
  if (j === 0) c = { title: guest.title, pic: "cottage", scenes: [{ text: guest.came, snd: "cottage" }, { text: fill(trouble.tell), ask: asks(of(TALE_ASKS, b)) }], end: fill(of(TALE_SENDOFFS, b), "", place(k + 1).go) };
  else if (j === BOOK_LENGTH - 1) c = { title: trouble.last, pic: "rainbow", scenes: [{ text: trouble.fix, snd: "rainbow" }, { text: fill(of(TALE_FEASTS, 2 * b)), snd: "cheer" }, { text: fill(of(TALE_NIGHTS, 3 * b)), snd: "lullaby" }], end: "" };
  else {
    var p = place(k), m = of(TALE_MEETINGS, 4 * k), q = of(TALE_QUESTS, 3 * k), bit = trouble.bits[j - 1], n = Math.min(q.most, q.n + q.more * Math.floor(b / 5));
    c = { title: p.title, pic: p.pic, scenes: [{ text: p.text }, { say: m.say, text: fill(m.text, bit), ask: asks(m.ask, bit) }], quest: { stat: q.stat, n: n, text: fill(q.text, bit, "", n), go: q.go, page: q.page }, end: fill(of(TALE_FOUND, k + b), bit) + " " + fill(of(TALE_ONWARD, b + turn)[j - 1], bit, place(k + 1).go) };
  }
  c.book = { n: b + 2, title: trouble.title, part: j + 1 }; return madeChapters[i] = c;
}
function bookTitle(st) { var c = chapterAt(st.tale.ch); return c.book ? c.book.title : STORY_NAME; }
function taleQuest(st) { var t = st.tale, c = chapterAt(t.ch); return c.quest && t.part === c.scenes.length ? c.quest : null; }
function questCount(st) { var q = taleQuest(st); return Math.min(q.n, Math.max(0, Math.floor(st.stats[q.stat] - st.tale.base + 1e-6))); }
function questDone(st) { var q = taleQuest(st); return !!q && questCount(st) >= q.n; }
function tellQuest(st) { if (st.kind && storyOn(st) && !st.tale.told && questDone(st)) { st.tale.told = true; if (st.page !== "tale") st.notes.push("Your story quest is done! Press O to read on."); } }
function talePicture(st) { var t = st.tale, c = chapterAt(t.read ? t.read.ch : t.ch); return c.pic; }
function taleText(st, x) { var p = st.tale.picks, best = p.indexOf(Math.max.apply(null, p)); return x.replace("{remember}", STORY_REMEMBER[best]).replace(/\{name\}/g, function () { return st.name; }); }
function chapterName(i) { return "Chapter " + (i + 1) + ": " + chapterAt(i).title; }
// One step further. At the end of a chapter there is a reward, and the next one begins.
function taleOn(st, reply) {
  var t = st.tale, c = chapterAt(t.ch), last = c.scenes.length + (c.quest ? 1 : 0); t.reply = reply || ""; t.part++;
  if (c.quest && t.part === c.scenes.length) { t.base = st.stats[c.quest.stat]; t.told = false; }
  if (t.part < last || t.part === last && c.end) return goTo(st, "tale");
  var end = t.ch === STORY.length - 1, book = c.book && c.book.part === BOOK_LENGTH, g = end ? STORY_END_GOLD : book ? BOOK_GOLD : STORY_GOLD; t.ch++; t.part = 0; t.reply = ""; earn(st, STORY_MONEY, g);
  return goTo(st, "tale", (end ? "The end! You finished the story of the Heart of the Rainbow. But Everbow never runs out of stories, and somebody new is on the way to you." : "You finished chapter " + t.ch + (book ? ", and the whole book: " + c.book.title : "") + ".") + " You earned " + money(STORY_MONEY) + " and " + num(g) + " gold.", end || book ? "cheer" : "sparkle");
}
PAGES.tale = function (st) {
  var t = st.tale, r = t.read, close = function () { t.read = null; return goTo(st, "hub"); }, old = choice("Read an earlier chapter", function () { return goTo(st, "chapters"); }), shut = choice("Close the book", close);
  if (r) return taleAgain(st, r, shut, close);
  var c = chapterAt(t.ch), head = t.part ? "" : c.book ? "Book " + c.book.n + ": " + c.book.title + ". Chapter " + c.book.part + " of " + BOOK_LENGTH + ".\n" : "Chapter " + (t.ch + 1) + " of " + STORY.length + ". ", s = { title: chapterName(t.ch), sound: "page", back: close }, say = t.reply ? taleText(st, t.reply) + "\n\n" : "";
  if (t.part < c.scenes.length) {
    var x = c.scenes[t.part]; s.text = head + say + taleText(st, x.text); if (x.snd) s.sound = x.snd; if (x.say) sceneSpeaker(st, t.ch, t.part);
    s.choices = x.ask ? x.ask.map(function (a, i) { return choice(a[0], function () { t.picks[i]++; return taleOn(st, a[1]); }); }) : [choice("Turn the page", function () { return taleOn(st); })];
  } else if (taleQuest(st)) {
    var q = c.quest, n = questCount(st), ok = n >= q.n; s.text = say + "Your quest: " + q.text + (ok ? " It is done!" : " So far: " + n + " of " + q.n + "."); if (ok) s.sound = "right";
    s.choices = [ok ? choice("Go on with the story", function () { return taleOn(st); }) : choice(q.go, function () { return goTo(st, q.page); })];
  } else { s.text = say + taleText(st, c.end); s.sound = c.quest ? "rainbow" : "sparkle"; s.choices = [choice("Go on to the next chapter", function () { return taleOn(st); })]; }
  if (t.ch) s.choices.push(old); s.choices.push(shut); return s;
};
// Little Gray says his three phrases in the order of the story.
function sceneSpeaker(st, ch, part) { var x = chapterAt(ch).scenes[part]; if (x.say === "gray") st.lines.gray = STORY[ch].scenes.slice(0, part).filter(function (y) { return y.say === "gray"; }).length; speakAs(st, x.say); }
// Reading an old chapter again: the scenes and the ending, one after the other.
function taleAgain(st, r, shut, close) {
  var c = chapterAt(r.ch), x = c.scenes[r.part], next = r.part + 1 < c.scenes.length + (c.end ? 1 : 0), list = function () { st.tale.read = null; return goTo(st, "chapters"); };
  if (x && x.say) sceneSpeaker(st, r.ch, r.part);
  return { title: chapterName(r.ch), sound: x && x.snd || "page", text: taleText(st, x ? x.text : c.end), choices: [next ? choice("Turn the page", function () { r.part++; return goTo(st, "tale"); }) : choice("Back to the chapters", list), next ? choice("Back to the chapters", list) : null, shut].filter(Boolean), back: list };
}
PAGES.chapters = function (st) {
  var t = st.tale, back = function () { t.read = null; return goTo(st, "tale"); }, last = Math.max(0, Math.ceil(t.ch / 5) - 1), part = Math.min(last, Number(t.more) || 0), c = [], to = function (label, n) { return choice(label, function () { t.more = n; return goTo(st, "chapters"); }); };
  for (var i = part * 5; i < Math.min(t.ch, part * 5 + 5); i++) (function (i) { c.push(choice(chapterName(i), function () { t.read = { ch: i, part: 0 }; return goTo(st, "tale"); })); })(i);
  if (part < last) c.push(to("Later chapters", part + 1)); if (part > 1) c.push(to("Earlier chapters", part - 1)); if (part) c.push(to("The first chapters", 0)); if (part < last - 1) c.push(to("The latest chapters", last));
  var b = part > 1 ? chapterAt(part * 5).book : null; return { title: "Chapters you have read", text: "Which chapter would you like to read again? " + (b ? "This is book " + b.n + ": " + b.title + "." : "This is book 1: " + STORY_NAME + "."), choices: c.concat([choice("Back", back)]), back: back };
};
// ---- The Rainbow Nursery. st.babies[id]: { love, day, done }. done holds what was done for the baby on that day.
var CARE = ["food", "game", "song"], BABY_LEARNED = ["", "giggles", "walks", "helps the helpers"];
function babyOf(st, id) { var b = st.babies[id]; if (!b) b = st.babies[id] = { love: 0, day: today(), done: [] }; if (b.day !== today()) { b.day = today(); b.done = []; } return b; }
function babyLevel(love) { return BABY_STEPS.filter(function (n) { return love >= n; }).length; }
function babiesAt(st, level) { return BABIES.filter(function (b) { return st.babies[b.id] && babyLevel(st.babies[b.id].love) >= level; }).length; }
function inGroup(b, group) { return b.kind === group || group === "animal" && ["lamb", "duckling", "kitten", "puppy"].indexOf(b.kind) >= 0; }
function babyPicture(b) { return { bunny: "babybunny", unicorn: "babyunicorn" }[b.kind] || b.kind; }
// What the baby wants most now, or "" when everything is done for today.
function babyWish(st, b) { var o = babyOf(st, b.id), left = CARE.filter(function (c) { return o.done.indexOf(c) < 0; }); return left.length ? left[(BABIES.indexOf(b) + o.love) % left.length] : ""; }
function wishWords(b, w) { return w === "food" ? b.name + "'s little tummy rumbles." : w === "game" ? b.name + " wiggles all over and looks at you with bright eyes." : w === "song" ? b.name + " yawns a tiny yawn and rubs both eyes." : b.name + " is happy and has everything for today."; }
function babyLearns(st, b, was) {
  var o = babyOf(st, b.id), now = babyLevel(o.love), t = ""; for (var i = was; i < now; i++) {
    earn(st, 0, BABY_STEP_GOLD[i]);
    t += i === 0 ? " " + b.name + " giggled for the very first time!" : i === 1 ? " Look! " + b.name + " takes the first wobbly steps! Now " + b.name + " can come along on deliveries." : " " + b.name + " is a little helper now! All your helpers are " + Math.round(BABY_HELP * 100) + " percent faster, forever.";
    t += " You get " + BABY_STEP_GOLD[i] + " gold.";
  }
  return t;
}
function careFor(st, b, c) {
  settle(st); var o = babyOf(st, b.id), wish = babyWish(st, b), was = babyLevel(o.love), again = o.done.indexOf(c) >= 0;
  var t = c === "food" ? "You give " + b.name + " " + b.food + ". Yum!" : c === "game" ? "You and " + b.name + " " + b.game + ". What fun!" : "You sing a lullaby about hearts and rainbows, and " + b.name + " snuggles up to you.";
  if (again) t += " You did this today already, so it is just for love.";
  else {
    o.done.push(c); o.love += c === wish ? 2 : 1; st.stats.care++; earn(st, BABY_MONEY, BABY_GOLD); luck(st, FIND_LUCK.puzzle); goal(st, "care", 1);
    t += (c === wish ? " That was just what " + b.name + " wanted! Two hearts of love." : " One heart of love.") + " You earned " + money(BABY_MONEY) + " and " + BABY_GOLD + " gold." + babyLearns(st, b, was);
  }
  speakAs(st, b.id); return goTo(st, "baby", t, c === "song" ? "lullaby" : "baby");
}
function babyState(st, b) { var o = babyOf(st, b.id), l = babyLevel(o.love); return (l ? BABY_LEARNED[l] : "brand new") + (babyWish(st, b) ? "" : ", happy for today"); }
// Key B.
function openNursery(st) { return !st.kind || st.page === "run" ? view(st) : goTo(st, "nursery", "", "baby"); }
PAGES.nursery = function (st) {
  var w = BABIES.filter(function (b) { return babyWish(st, b); }), sung = st.songDay === today();
  return { title: "Rainbow Nursery", text: "Sixteen babies live here in soft beds under a rainbow. " + (w.length ? many(w.length, "baby").replace("babys", "babies") + (w.length === 1 ? " needs" : " need") + " you today." : "Every baby is happy for today.") + " " + num(babiesAt(st, 1)) + " can giggle, " + num(babiesAt(st, 2)) + " can walk, and " + num(babiesAt(st, 3)) + " help your helpers.", choices: BABY_GROUPS.map(function (g) {
    return choice(g[1] + ": " + BABIES.filter(function (b) { return inGroup(b, g[0]); }).map(function (b) { return b.name + (g[0] === "animal" ? " the " + b.kind : ""); }).join(", "), function () { st.babyGroup = g[0]; return goTo(st, "babygroup"); }); }).concat([
    choice(sung ? "Sing to all the babies again, just for love" : "Sing one lullaby for all the babies. Everyone gets a heart of love", function () {
      settle(st); var t = "You sing, and one by one, sixteen little heads sink into their pillows."; if (!sung) { st.songDay = today(); st.stats.care++; goal(st, "care", 1); BABIES.forEach(function (b) { var o = babyOf(st, b.id), was = babyLevel(o.love); o.love++; t += babyLearns(st, b, was); }); }
      speakAs(st, BABIES[st.turn++ % BABIES.length].id); return goTo(st, "nursery", t, "lullaby"); }),
    choice("Take the babies along on a delivery", function () { return babiesAt(st, 2) ? babyDelivery(st) : goTo(st, "nursery", "The babies cannot walk yet. Give them more love first.", "wrong"); }), choice("Back home", toHub(st))]), back: toHub(st) };
};
PAGES.babygroup = function (st) {
  var back = function () { return goTo(st, "nursery"); }, g = BABY_GROUPS.filter(function (x) { return x[0] === st.babyGroup; })[0] || BABY_GROUPS[0];
  return { title: g[1], text: "Who do you want to pick up?", choices: BABIES.filter(function (b) { return inGroup(b, g[0]); }).map(function (b) { return choice(b.name + ", " + b.what + ", " + babyState(st, b), function () { st.baby = b.id; speakAs(st, b.id); goal(st, "talk", 1); return goTo(st, "baby", "", "baby"); }); }).concat([choice("Back", back)]), back: back };
};
PAGES.baby = function (st) {
  var b = find(BABIES, st.baby) || BABIES[0], o = babyOf(st, b.id), l = babyLevel(o.love), back = function () { return goTo(st, "babygroup"); }, done = function (c) { return o.done.indexOf(c) >= 0 ? ", done for today" : ""; };
  return { title: b.name, text: b.name + " is a " + b.what + ". " + wishWords(b, babyWish(st, b)) + " Love so far: " + many(o.love, "heart") + ". " + (l < 3 ? many(BABY_STEPS[l] - o.love, "more heart") + " until " + b.name + " " + ["learns to giggle", "learns to walk", "becomes a little helper"][l] + "." : b.name + " giggles, walks and helps your helpers."), choices: [
    choice("Feed " + b.name + ": " + b.food + done("food"), function () { return careFor(st, b, "food"); }), choice("Play: " + b.game + done("game"), function () { return careFor(st, b, "game"); }), choice("Sing a lullaby" + done("song"), function () { return careFor(st, b, "song"); }),
    choice("Cuddle " + b.name, function () { speakAs(st, b.id); return goTo(st, "baby", b.name + " cuddles up to your heart.", "baby"); }), choice("Back", back)], back: back };
};
// The babies carry everything. People pay a little more for every baby that can walk.
function babyDelivery(st) {
  settle(st); var h = Math.floor(st.hearts), s = Math.floor(st.shamrocks), e = Math.floor(st.eggs), n = h + s + e, k = babiesAt(st, 2), list = BABIES.filter(function (b) { return babyLevel(babyOf(st, b.id).love) >= 2; });
  if (!n) return goTo(st, "sell", "There is nothing for the babies to deliver yet. Start a shift first.", "wrong");
  var m = Math.round(n * price(st) * (1 + BABY_TIP * k)); st.hearts -= h; st.shamrocks -= s; st.eggs -= e; earn(st, m, 0); st.stats.deliveries++; luck(st, FIND_LUCK.delivery); st.sent = "babies"; goal(st, "deliver", 1); surprise(st, n); speakAs(st, list[st.turn++ % list.length].id);
  return goTo(st, "sell", (k === 1 ? list[0].name + " toddles along all alone" : list.slice(0, 3).map(function (b) { return b.name; }).join(", ") + (k > 3 ? " and " + many(k - 3, "more baby").replace("babys", "babies") : "") + " toddle along hand in hand") + " and deliver".replace("deliver", k === 1 ? "delivers " : "deliver ") + cargo(h, s, e) + " to " + PEOPLE[Math.floor(rand(st) * PEOPLE.length)] + ". Everyone says, Aww! You earned " + money(m) + ", with " + Math.round(100 * BABY_TIP * k) + " percent extra for sweetness.", "baby");
}
function playPage(game, title, make) {
  return function (st) {
    var p = st.play, home = clubGame(game) ? "club" : "friends", stop = function () { return goTo(st, home); }; if (!p || p.game !== game) { st.page = home; return PAGES[home](st); }
    var s = make(st, p, p.order[p.round]); s.title = title; s.text = "Round " + (p.round + 1) + " of " + PLAY_ROUNDS[game] + ". " + s.text; s.choices.push(choice("Stop playing", stop)); s.back = stop; return s;
  };
}
PAGES.playfairy = playPage("fairy", "Fairy hide and seek", function (st, p, spot) {
  var c = LANES.map(function (l, i) { return choice("Look " + where(i), function () { return playNext(st, i === spot, i === spot ? "You found her! It was " + FRIENDS.fairy.names[p.round] + "." : "Not there. " + FRIENDS.fairy.names[p.round] + " was " + where(spot) + ".", ""); }); });
  return { text: "Listen! A fairy giggles. Is she on the left, in the middle or on the right?", sound: pan("giggle", spot), choices: c.concat([choice("Listen again", function () { return goTo(st, "playfairy"); }), choice("Give me a hint", function () { return goTo(st, "playfairy", "You see a tiny golden light " + where(spot) + "."); })]) };
});
// The Adventure Club.
function openClub(st) { return !st.kind || st.page === "run" ? view(st) : goTo(st, "club", "", "engine"); }
PAGES.club = function (st) {
  st.play = null;
  return { title: "Adventure Club", text: "Start your engines, raise the sails, and hold on to your shield! The first game of each kind today pays " + money(PLAY_MONEY) + " and " + PLAY_GOLD + " gold.", choices: CLUB.map(function (g) { return choice(g.name + (st.played[g.id] === today() ? "" : ". A prize is waiting"), function () { return startPlay(st, g.id); }); }).concat([
    choice("Dinosaur museum: " + st.dinos.length + " of " + DINOS.length + " found", function () { return goTo(st, "museum"); }), choice("Talk with the Adventure Club", function () { st.group = "adventure"; st.heard = ""; return goTo(st, "talkgroup"); }), choice("Back home", toHub(st))]), back: toHub(st) };
};
PAGES.museum = function (st) {
  var back = function () { return goTo(st, "club"); };
  return { title: "Dinosaur museum", text: (st.dinos.length ? "You found " + st.dinos.length + " of " + DINOS.length + " dinosaurs.\n" + st.dinos.map(function (d) { return DINOS[d][0] + ": it had " + DINOS[d][1] + ". " + DINOS[d][2]; }).join("\n") : "The halls are still empty. Go on a dig, and name the dinosaurs you find.") + (st.dinos.length === DINOS.length ? "\nThe museum is full. You are a dinosaur expert!" : ""), choices: [choice("Go on a dinosaur dig", function () { return startPlay(st, "dino"); }), choice("Back to the Adventure Club", back)], back: back };
};
PAGES.playrace = playPage("race", "Rainbow Grand Prix", function (st, p, way) {
  var c = ["Steer left", "Turbo, straight ahead", "Steer right"].map(function (l, i) { return choice(l, function () { var at = PLAY_ROUNDS.race - p.won + (i === way ? 0 : 1); return playNext(st, i === way, i === way ? "Perfect! You pass a car. You are in place " + at + "." : "Whoa, into the hay! The road went " + (way === 1 ? "straight ahead" : LANES[way]) + ". You are still in place " + at + ".", ""); }); });
  return { text: RACE_ROADS[p.round] + ". Listen to the car ahead of you. Does it go left, straight ahead or right?", sound: pan("engine", way), choices: c.concat([choice("Listen again", function () { return goTo(st, "playrace"); }), choice("Give me a hint", function () { return goTo(st, "playrace", "The rainbow road shines " + (way === 1 ? "straight ahead" : "to the " + LANES[way]) + "."); })]) };
});
// The gray ship is 1 to 7 waves away. Halving what is left always finds it in three shots.
PAGES.playpirate = playPage("pirate", "Pirate ship", function (st, p, far) {
  var ship = far + 1, left = CANNON_SHOTS - p.tries, c = []; for (var i = 1; i <= CANNON_FAR; i++) c.push(i);
  return { text: "A gray ship hides in the mist. It is " + (p.low === p.high ? "exactly " + p.low : p.low + " to " + p.high) + (p.high === 1 ? " wave" : " waves") + " away. You have " + many(left, "shot") + " of rainbow paint. How far do you shoot?", choices: c.map(function (n) { return choice(many(n, "wave"), function () {
    if (n === ship) return playNext(st, true, "Boom, splat! A hit! The gray ship shines in all seven colors, and its sailors cheer.", "cannonhit");
    var t = "Boom, splash! Too " + (n < ship ? "short. The ship is farther away than " : "far. The ship is closer than ") + many(n, "wave") + "."; if (n < ship) p.low = Math.max(p.low, n + 1); else p.high = Math.min(p.high, n - 1);
    return ++p.tries >= CANNON_SHOTS ? playNext(st, false, t + " It slips away. It was " + many(ship, "wave") + " away.", "cannonsplash") : goTo(st, "playpirate", t, "cannonsplash"); }); }) };
});
PAGES.playdino = playPage("dino", "Dinosaur dig", function (st, p, k) {
  var n = DINOS.length, all = [k, (k + 1 + 2 * p.turn) % n, (k + 6 + 2 * p.turn) % n], c = [0, 1, 2].map(function (i) { var d = all[(i + p.turn) % 3]; return choice(DINOS[d][0], function () {
    if (d === k && st.dinos.indexOf(k) < 0) st.dinos.push(k); return playNext(st, d === k, (d === k ? "Yes! It is " : "Good guess, but it is ") + DINOS[k][0] + ". " + DINOS[k][2], d === k ? "right" : "dig"); }); });
  return { text: "You dig at the foot of the rainbow and brush the sand away. Bones! You see " + DINOS[k][1] + ". Which dinosaur is it?", sound: "dig", choices: c };
});
// Bolt starts at 0, 0 and looks ahead. The heart is k: 1 or 2 steps to a side, and 1 to 3 ahead. In the last round a puddle is right in front of him.
function heartSpot(k) { return [[-2, -1, 1, 2][k % 4], 1 + Math.floor(k / 4) % 3]; }
function robotWalk(steps, puddle) {
  var x = 0, y = 0, d = 0, wet = false; steps.split("").forEach(function (s) { if (wet) return; if (s === "L") d = (d + 3) % 4; else if (s === "R") d = (d + 1) % 4; else { x += [0, 1, 0, -1][d]; y += [1, 0, -1, 0][d]; if (puddle && x === 0 && y === 1) wet = true; } }); return [x, y, wet];
}
function spotText(x, y) {
  var t = []; if (y) t.push(many(Math.abs(y), "step") + (y > 0 ? " ahead" : " behind")); if (x) t.push(many(Math.abs(x), "step") + " to the " + (x > 0 ? "right" : "left")); return t.join(" and ");
}
function stepsText(s) { return s.split("").map(function (c) { return { F: "forward", L: "turn left", R: "turn right" }[c]; }).join(", "); }
PAGES.playrobot = playPage("robot", "Robot lab", function (st, p, k) {
  var h = heartSpot(k), puddle = p.round === PLAY_ROUNDS.robot - 1, side = h[0] > 0 ? "R" : "L", answer = side + "FF".slice(0, Math.abs(h[0])) + (side === "R" ? "L" : "R") + "FFF".slice(0, h[1]);
  var add = function (s) { return function () { if (p.steps.length >= ROBOT_STEPS) return goTo(st, "playrobot", "The program is full. " + ROBOT_STEPS + " steps are enough.", "wrong"); p.steps += s; return goTo(st, "playrobot"); }; };
  return { text: (p.steps ? "Your program: " + stepsText(p.steps) + ". " : "Give Bolt a list of steps, and then run the program. ") + "From the start, the heart is " + spotText(h[0], h[1]) + "." + (puddle ? " Careful: there is a puddle right in front of Bolt!" : ""), sound: p.steps ? "" : "robot", choices: [
    choice("Add: one step forward", add("F")), choice("Add: turn left", add("L")), choice("Add: turn right", add("R")), choice("Run the program", function () {
      if (!p.steps) return goTo(st, "playrobot", "The program is still empty.", "wrong");
      var e = robotWalk(p.steps, puddle); if (!e[2] && e[0] === h[0] && e[1] === h[1]) return playNext(st, true, "Bolt rolls along, and stops right at the heart. It works!", "robot");
      var t = e[2] ? "Splash! Bolt rolled into the puddle. " : "Bolt stopped " + (spotText(e[0], e[1]) ? spotText(e[0], e[1]) + " from the start" : "where he started") + ". That is not the heart. ";
      return ++p.tries >= ROBOT_TRIES ? playNext(st, false, t + "This would work: " + stepsText(answer) + ".", "robot") : goTo(st, "playrobot", t + "Change the program and try again.", "robot"); }),
    choice("Take back the last step", function () { if (!p.steps) return goTo(st, "playrobot", "The program is empty.", "wrong"); p.steps = p.steps.slice(0, -1); return goTo(st, "playrobot"); }), choice("Clear the program", function () { p.steps = ""; return goTo(st, "playrobot"); })] };
});
PAGES.playknight = playPage("knight", "Dragon training", function (st, p, way) {
  var did = way === 3 ? "his tail came sweeping by. Jump next time" : "the rainbow fire came from " + (way === 1 ? "the middle" : "the " + LANES[way]);
  var c = ["Shield to the left", "Shield in the middle", "Shield to the right", "Jump"].map(function (l, i) { return choice(l, function () { return playNext(st, i === way, i === way ? (way === 3 ? "What a jump! The tail swishes by under your boots." : "Clang! The rainbow fire splashes off your shield.") : "Oh, that tickles! This time " + did + ".", ""); }); });
  return { text: p.round ? "Listen! A roar, or a swish?" : "The Friendly Dragon trains with you. His rainbow fire is warm, not hot. If he roars, hold your shield where you hear him. If his tail swishes, jump!", sound: way === 3 ? "tail" : pan("roar", way), choices: c.concat([choice("Listen again", function () { return goTo(st, "playknight"); }), choice("Give me a hint", function () { return goTo(st, "playknight", way === 3 ? "His tail is moving!" : "You see a rainbow glow " + where(way) + "."); })]) };
});
PAGES.playunicorn = playPage("unicorn", "Unicorn race", function (st, p, k) {
  var x = RACE_THINGS[k]; return { text: "You ride " + FRIENDS.unicorn.names[p.order[0] % 4] + " along the rainbow. Ahead is " + x[0] + ". What do you do?", choices: RACE_MOVES.map(function (m, i) { return choice(m, function () { return i === x[1] ? playNext(st, true, "Perfect!", "hooves") : playNext(st, false, "Bump! That was soft. " + RACE_MOVES[x[1]].replace("it", "that") + " next time.", "miss"); }); }) };
});
PAGES.playbear = playPage("bear", "Cheer someone up", function (st, p, k) {
  var x = CHEER[k], c = [0, 1, 2].map(function (i) { var a = (i + p.turn) % 3; return choice(x[a + 1], function () { return a === 0 ? playNext(st, true, "Yes! That brought a smile.", "right") : playNext(st, false, "The bears shake their heads kindly. This would help more: " + x[1].toLowerCase() + ".", "page"); }); });
  return { text: x[0] + " What is the kindest thing to do?", choices: c };
});
PAGES.sell = function (st) {
  var p = price(st), h = Math.floor(st.hearts), s = Math.floor(st.shamrocks), e = Math.floor(st.eggs), go = function (t) { return function () { return deliver(st, t); }; };
  return { title: "Deliveries", text: "Who should make the delivery? " + (st.trailsToday < TRAILS_PAID ? "Or press F for a riddle trail that pays double. " : "") + "You have " + pockets(st) + ". Each one delivered pays $" + p.toFixed(2) + ". Painting the rainbow pays about twice as much. The next surprise comes after " + num(toSurprise(st)) + " more. " + purse(st),
    choices: [choice("Send the animals with everything, for " + money((h + s + e) * p), go("animal")), choice("Send the leprechauns with the shamrocks, for " + money(s * p) + " and some gold", go("leprechaun")), choice("Send the cupids with the hearts, for " + money(h * p * (1 + LOVE_NOTES)), go("cupid")), choice("Send the Easter Bunny with the eggs, for " + money(e * p) + ". They count twice toward a surprise", go("bunny")),
      choice("Send the fairies with everything. Special job: fairy dust that speeds up your helpers", go("fairy")), choice("Send the unicorns with everything. Special job: they paint the next stripe for free", go("unicorn")), choice("Send the Kindness Bears with everything. Special job: hugs, " + st.hugs + " of " + HUGS_FOR_PARTY + " for a party", go("bear")),
      choice("Helpers deliver by themselves during a shift: " + (st.auto ? "on" : "off"), function () { settle(st); st.auto = !st.auto; return goTo(st, "sell", st.auto ? "On. Your helpers now deliver as they go, and you get the money." : "Off. Your helpers now bring everything home to you.", "page"); }), choice(babiesAt(st, 2) ? "Send the babies with everything. " + many(babiesAt(st, 2), "baby").replace("babys", "babies") + " can walk, for " + Math.round(100 * BABY_TIP * babiesAt(st, 2)) + " percent more money" : "Visit the babies. When they can walk, they deliver too", function () { return babiesAt(st, 2) ? babyDelivery(st) : goTo(st, "nursery"); }), choice("Back home", toHub(st))], back: toHub(st) };
};
// Paint one color. Returns what happened, or "" when there is not enough.
function paintOne(st, free) {
  var need = bandNeed(st); if (!free && (st.hearts < need || st.shamrocks < need)) return "";
  if (!free) { st.hearts -= need; st.shamrocks -= need; }
  var m = Math.round(need * 4 * price(st)), c = COLORS[st.band], t = (free ? "Then the unicorns painted the " + c + " stripe for free, and you earned " : "You painted the " + c + " stripe and earned ") + money(m) + ".";
  earn(st, m, 0); st.band++; st.stats.bands++;
  if (st.band >= COLORS.length) {
    var g = potGold(st), bonus = m * 3; earn(st, bonus, g); st.band = 0; st.level++; st.stats.rainbows++;
    t += " The rainbow is finished! At its end is a pot of gold: " + num(g) + " gold and " + money(bonus) + ". That is rainbow number " + num(st.stats.rainbows) + ".";
  }
  gainXp(st, 5); goal(st, "bands", 1); luck(st, FIND_LUCK.stripe);
  return t;
}
PAGES.paint = function (st) {
  var need = bandNeed(st);
  var short = function () { return goTo(st, "paint", "You need " + many(Math.max(0, Math.ceil(need - st.hearts)), "more heart") + " and " + many(Math.max(0, Math.ceil(need - st.shamrocks)), "more shamrock") + ". Try a Rainbow Run, or start a shift.", "wrong"); };
  return { title: "Paint the rainbow", text: (st.band ? "Painted so far: " + COLORS.slice(0, st.band).join(", ") + ". " : "This rainbow is new. ") + "Next color: " + COLORS[st.band] + ". It needs " + many(need, "heart") + " and " + many(need, "shamrock") + ". You have " + pockets(st) + ". The pot at the end holds " + num(potGold(st)) + " gold.",
    choices: [
      choice("Paint the " + COLORS[st.band] + " stripe", function () { settle(st); var b = st.band, t = paintOne(st); return t ? goTo(st, "paint", t, b === 6 ? "pot" : "paint" + (b + 1)) : short(); }),
      choice("Paint as many as I can", function () {
        settle(st); var n = 0, before = st.stats.rainbows, m0 = st.money, g0 = st.gold, t = "", x;
        while (n < 700 && (x = paintOne(st))) { n++; t = x; }
        if (!n) return short();
        var done = st.stats.rainbows - before;
        if (n > 1) t = "You painted " + many(n, "stripe") + (done ? " and finished " + many(done, "rainbow") : "") + ". You earned " + money(st.money - m0) + (st.gold > g0 ? " and " + num(st.gold - g0) + " gold" : "") + ".";
        return goTo(st, "paint", t, done ? "pot" : "paint" + st.band);
      }),
      choice("Back home", toHub(st))], back: toHub(st) };
};
PAGES.upgrade = function (st) {
  return { title: "Upgrade my hero", text: purse(st) + " What would you like?", choices: [
    choice("Hero upgrades for money", function () { return goTo(st, "skillsMoney"); }), choice("Hero upgrades for gold", function () { return goTo(st, "skillsGold"); }),
    choice("Gold shop: rainbow sparkle and time jump", function () { return goTo(st, "shop"); }), choice("Crew", function () { return goTo(st, "crew"); }), choice("Describe my hero", function () { return goTo(st, "hero"); }), choice("Outfits, hats, sparkle trails and friends", function () { return goTo(st, "looks"); }), choice("Back home", toHub(st))], back: toHub(st) };
};
function skillsPage(kind, title) {
  return function (st) {
    var back = function () { return goTo(st, "upgrade"); }, page = st.page, cost = function (n) { return kind === "money" ? money(n) : num(n) + " gold"; };
    return { title: title, text: purse(st) + " Choose an upgrade to buy its next level.", choices: SKILLS.filter(function (k) { return k.pay === kind; }).map(function (k) {
      var lv = skill(st, k.id), c = skillCost(st, k);
      return choice(k.name + ", level " + lv + " of " + k.max + ". " + (lv >= k.max ? "Top level" : k.text + ". Costs " + cost(c)), function () {
        if (skill(st, k.id) >= k.max) return goTo(st, page, k.name + " is already at its top level.", "wrong");
        if (!pay(st, kind, c)) return goTo(st, page, "You need " + cost(Math.ceil(c - st[kind])) + " more for that.", "wrong");
        st.skills[k.id] = lv + 1; goal(st, "bought", 1);
        return goTo(st, page, k.name + " is now level " + (lv + 1) + "!", "upgrade");
      });
    }).concat([choice("Back", back)]), back: back };
  };
}
PAGES.skillsMoney = skillsPage("money", "Hero upgrades for money");
PAGES.skillsGold = skillsPage("gold", "Hero upgrades for gold");
PAGES.looks = function (st) {
  var back = function () { return goTo(st, "upgrade"); };
  return { title: "Looks", text: "Looks are just for fun, and cost gold. " + purse(st), choices: LOOKS.map(function (l) { return choice(l.title + (st.wear[l.slot] ? ". Now: " + st.wear[l.slot] : ""), function () { st.slot = l.slot; return goTo(st, "slot"); }); }).concat([choice("Back", back)]), back: back };
};
PAGES.slot = function (st) {
  var l = LOOKS.filter(function (x) { return x.slot === st.slot; })[0] || LOOKS[0], back = function () { return goTo(st, "looks"); };
  return { title: l.title, text: purse(st) + " Choose one.", choices: l.items.map(function (it) {
    var own = st.owned.indexOf(it[0]) >= 0, on = st.wear[l.slot] === it[0];
    return choice(it[0].charAt(0).toUpperCase() + it[0].slice(1) + ": " + it[1] + ". " + (on ? "You have it on" : own ? "Yours" : num(it[2]) + " gold"), function () {
      if (!own) { if (!pay(st, "gold", it[2])) return goTo(st, "slot", "You need " + num(Math.ceil(it[2] - st.gold)) + " more gold for that.", "wrong"); st.owned.push(it[0]); goal(st, "bought", 1); }
      st.wear[l.slot] = it[0];
      return goTo(st, "slot", "Lovely! Now " + it[1] + ".", own ? "page" : "upgrade");
    });
  }).concat([choice(l.slot === "friend" ? "Go without a friend" : "Take it off", function () { delete st.wear[l.slot]; return goTo(st, "slot", "Done.", "page"); }), choice("Back", back)]), back: back };
};
function heroWears(st) {
  var w = [];
  LOOKS.forEach(function (l) { l.items.forEach(function (it) { if (st.wear[l.slot] === it[0]) w.push((l.slot === "outfit" || l.slot === "hat" ? st.name + " wears " : "") + it[1]); }); });
  w = w.map(function (t) { return t.charAt(0).toUpperCase() + t.slice(1).replace(/ (behind|beside) you/, " $1 " + st.name).replace("your shoulder", st.name + "'s shoulder").replace("follows you", "follows " + st.name) + "."; });
  return w.join(" ");
}
PAGES.hero = function (st) {
  var w = heroWears(st);
  return { title: "My hero", text: st.name + " is a " + kindOf(st).name + ". Rank: " + rankOf(st) + ". " + (w || "No special clothes yet. You can buy some with gold.") + " Level " + heroLevel(st) + ". The next level is " + num(xpTo(st)) + " points away.\n\nUpgrades: " + SKILLS.map(function (k) { return k.name + " " + skill(st, k.id); }).join(", ") + ".",
    choices: [choice("Upgrade my hero", function () { return goTo(st, "upgrade"); }), choice("Back home", toHub(st))], back: toHub(st) };
};
// Daily Goals, from its tab, the cottage or the D key. st.dailyFrom: where Back goes.
function goalsLeft(st) { return st.day === today() ? todaysGoals().filter(function (g) { return st.goalsDone.indexOf(g.id) < 0; }).length : todaysGoals().length; }
function openDaily(st) {
  if (!st.kind) return view(st); if (st.run) return goTo(st, "runmenu", "You are in the middle of a Rainbow Run. Finish it or end it first, and then open your daily goals.");
  if (st.page !== "daily") st.dailyFrom = COTTAGE_PAGES.indexOf(st.page) >= 0 ? "cottage" : "hub"; return goTo(st, "daily", "", "gift");
}
PAGES.daily = function (st) {
  var ready = st.gift < today(), next = st.gift === yesterday() ? st.giftRow + 1 : 1, size = Math.min(7, next);
  var goals = todaysGoals().map(function (g) { return g.text + ": " + (st.goalsDone.indexOf(g.id) >= 0 ? "done" : num(Math.min(g.n, st.goals[g.id] || 0)) + " of " + g.n); }).join(". ");
  var c = [choice("Back home", toHub(st))];
  if (ready) c.unshift(choice("Open today's gift", function () {
    if (!(st.gift < today())) return goTo(st, "daily");
    var m = GIFT_MONEY * size, g = GIFT_GOLD * size; earn(st, m, g); st.gift = today(); st.giftRow = next; goal(st, "gift", 1); st.stats.bestGift = Math.max(st.stats.bestGift, next);
    return goTo(st, "daily", "Your gift is " + money(m) + " and " + num(g) + " gold! That is day " + next + " in a row.", "gift");
  }));
  var from = PAGES[st.dailyFrom] ? st.dailyFrom : "hub", out = function () { return goTo(st, from); }; c.pop(); todaysGoals().forEach(function (g) { if (st.goalsDone.indexOf(g.id) < 0 && g.page !== "daily") c.push(choice("Go and do it: " + g.text, function () { return goTo(st, g.page); })); }); c.push(choice(from === "cottage" ? "Back to my cottage" : from === "hub" ? "Back home" : "Back", out));
  return { title: "Daily Goals", text: (ready ? "A gift is waiting for you! " : "You opened today's gift. Come back tomorrow for the next one. ") + "It gets bigger each day in a row, up to 7 days.\n\n" + (goalsLeft(st) ? many(goalsLeft(st), "goal") + (goalsLeft(st) === 1 ? " is" : " are") + " left today. " : "All your goals for today are done! ") + goals + ". Each goal pays " + money(GOAL_MONEY) + " and " + num(GOAL_GOLD) + " gold. All of them together pay " + num(ALL_GOALS_GOLD) + " more gold.", choices: c, back: out };
};
PAGES.grand = function (st) {
  var n = starsReady(st), c = [choice("Talents", function () { return goTo(st, "talents"); }), choice("Back home", toHub(st))];
  if (n) c.push(choice("Make a Grand Rainbow for " + many(n, "star"), function () { return goTo(st, "grandsure"); }));
  return { title: "Grand Rainbow and talents", text: "A Grand Rainbow starts you again with a small team, and gives you rainbow stars. Stars buy talents that last forever. You have " + many(st.stars, "star") + " to spend. " + (n ? "You can get " + many(n, "star") + " now. " : "") + "The next star comes when you have earned " + money(Math.max(1, starGoal(st, n + 1) - st.earned)) + " more.", choices: c, back: toHub(st) };
};
PAGES.talents = function (st) {
  var back = function () { return goTo(st, "grand"); };
  return { title: "Talents", text: "You have " + many(st.stars, "star") + " to spend.", choices: TALENTS.map(function (t) { var lv = talent(st, t.id), cost = t.cost * (lv + 1); return choice(t.branch + ". " + t.name + ", level " + lv + " of " + t.max + ": " + t.text + ". " + (lv >= t.max ? "Top level" : "Costs " + many(cost, "star")), function () {
    if (talent(st, t.id) >= t.max) return goTo(st, "talents", t.name + " is already at its top level.", "wrong");
    if (!pay(st, "stars", cost)) return goTo(st, "talents", "You need " + many(cost - st.stars, "more star") + " for that.", "wrong");
    st.talents[t.id] = lv + 1; return goTo(st, "talents", t.name + " is now level " + (lv + 1) + "!", "upgrade"); }); }).concat([choice("Back", back)]), back: back };
};
PAGES.grandsure = function (st) {
  var no = function () { return goTo(st, "grand"); }, n = starsReady(st), start = startOf(st);
  if (st.shift) return { title: "Grand Rainbow", text: "Your helpers are still working. End the shift first.", choices: [choice("Go to the shift", function () { return goTo(st, "shift"); }), choice("Back", no)], back: no };
  return { title: "Are you sure?", text: "Your money goes back to " + money(start.money) + ". Your helpers, lands, hearts, shamrocks, eggs and unfinished rainbow start again too. You keep your gold, hero upgrades, golden helpers, looks, crew, level and badges, and you get " + many(n, "star") + ".",
    choices: [choice("No, not yet", no), choice("Yes, make the Grand Rainbow", function () {
      settle(st); n = starsReady(st); if (!n || st.shift) return no();
      var e = talent(st, "early"); st.stars += n; st.earned = 0; st.money = start.money; st.lands = 1; st.helpers = HELPERS.map(function (_h, i) { return i === 0 ? 5 + 5 * e : i === 1 ? 2 * e : 0; });
      st.hearts = st.shamrocks = st.eggs = st.band = st.level = st.clovers = 0; st.stats.grands++; gainXp(st, 200);
      return goTo(st, "hub", "A Grand Rainbow fills the whole sky! You have " + many(st.stars, "star") + " to spend on talents." + (st.stats.grands === 1 ? " Special errands are open now." : st.stats.grands === CREW_AFTER ? " You can hire a crew now." : ""), "grand");
    })], back: no };
};

// ---- The Rainbow Run ---------------------------------------------------------------------------------
PAGES.speed = function (st) {
  return { title: "Rainbow Run", text: "Things fall on the left, in the middle or on the right. Go there to catch them. Stay away from storms. Left arrow is left, Up arrow is the middle, Right arrow is right. How fast?",
    choices: SPEEDS.map(function (s) { return choice(s.name + ", " + s.text + (s.mult > 1 ? ", pays " + s.mult + " times as much" : ""), function () { return startRun(st, s.id); }); }).concat([choice("Back home", toHub(st))]), back: toHub(st) };
};
function startRun(st, id) {
  st.speed = id;
  st.run = { time: 0, len: RUN_SECONDS + 5 * skill(st, "hourglass"), lane: 1, item: null, wait: 2.5, streak: 0, best: 0, hearts: 0, shamrocks: 0, eggs: 0, gold: 0, money: 0, caught: 0, missed: 0, hits: 0, shields: skill(st, "umbrella"), triple: 0, paused: false, lastLane: 1, size: catchSize(st) * find(SPEEDS, id).mult };
  return goTo(st, "run");
}
PAGES.run = function (st) { return { title: "Rainbow Run", text: "Get ready! You are in the middle.", choices: [], run: true, sound: "go", back: function () { st.run.paused = true; return goTo(st, "runmenu", "", "pause"); } }; };
PAGES.runmenu = function (st) {
  if (!st.run) { st.page = "hub"; return PAGES.hub(st); }
  st.run.paused = true;
  var on = function () { st.run.paused = false; st.run.item = null; st.run.wait = 1.5; return goTo(st, "run"); };
  return { title: "Run menu", text: "The run is paused. " + runTally(st.run) + " " + timeLeft(st.run), choices: [choice("Keep going", on), choice("End the run now and keep what I caught", function () { return endRun(st); })], back: on };
};
function timeLeft(r) { return many(Math.max(0, Math.ceil(r.len - r.time)), "second") + " left."; }
function runTally(r) { return "You caught " + many(r.hearts, "heart") + ", " + many(r.shamrocks, "shamrock") + ", " + many(r.eggs || 0, "egg") + " and " + num(r.gold) + " gold."; }
function bonusOf(streak) { return Math.min(3, 1 + 0.5 * Math.floor(streak / 10)); }
function runStatus(r) { return "You are " + where(r.lane) + ". " + (r.item ? FALLING[r.item.type].name + " " + where(r.item.lane) + ". " : "") + r.streak + " in a row. " + timeLeft(r); }
function where(l) { return l === 1 ? "in the middle" : "on the " + LANES[l]; }
function pan(name, lane) { return name + ["_l", "", "_r"][lane]; }

function runKey(st, k) {
  var r = st.run, out = { msgs: [], finished: false, status: "" }; if (!r || st.page !== "run") return out;
  var lane = { left: 0, middle: 1, right: 2 }[k];
  if (lane !== undefined && !r.paused) { if (lane !== r.lane) { r.lane = lane; out.msgs.push({ sound: pan("move", lane) }); } }
  else if (k === "time") out.msgs.push({ text: timeLeft(r), urgent: true });
  else if (k === "count") out.msgs.push({ text: runTally(r) + " " + r.streak + " in a row.", urgent: true });
  else if (k === "where") out.msgs.push({ text: runStatus(r), urgent: true });
  else if (k === "pause") { r.paused = !r.paused; if (!r.paused) { r.item = null; r.wait = 1; } out.msgs.push({ text: r.paused ? "Paused. Press P to go on." : "Go!", urgent: true, sound: "pause" }); }
  out.status = runStatus(r);
  return out;
}
function dropOne(st, r) {
  var x = rand(st), gold = 0.08 + 0.01 * skill(st, "crown"), type = x < gold ? "gold" : x < gold + 0.05 ? "rainbow" : x < gold + 0.19 ? "storm" : ["heart", "shamrock", "heart", "shamrock", "egg"][Math.floor(rand(st) * 5)];
  // Storms fall where the hero is, so there is a reason to move. Other things mostly fall somewhere new.
  var lane = type === "storm" ? r.lane : Math.floor(rand(st) * 3); if (type !== "storm" && lane === r.lastLane) lane = Math.floor(rand(st) * 3);
  r.lastLane = lane; r.item = { type: type, lane: lane, left: find(SPEEDS, st.speed).fall };
}
function land(st, r, msgs) {
  var it = r.item, here = it.lane === r.lane, snd = function (n) { msgs.push({ sound: pan(n, it.lane) }); }; r.item = null; r.wait = 0.6;
  if (it.type === "storm") {
    if (!here) { snd("dodge"); return; }
    if (r.shields > 0) { r.shields--; msgs.push({ text: "Your umbrella blocked it.", sound: "umbrella" }); r.wait = 1.6; return; }
    r.hits++; r.streak = 0; r.triple = 0; msgs.push({ text: "The storm got you wet!", sound: "thunder" }); r.wait = 1.8; return;
  }
  var saved = false;
  if (!here && rand(st) < 0.06 * skill(st, "gloves")) here = saved = true;
  if (!here) { r.missed++; r.streak = 0; snd("miss"); return; }
  r.caught++; r.streak++; r.best = Math.max(r.best, r.streak);
  var mult = bonusOf(r.streak) * (r.triple > 0 ? 3 : 1); if (r.triple > 0) r.triple--;
  if (it.type === "heart") r.hearts += Math.round(r.size * mult);
  else if (it.type === "shamrock") r.shamrocks += Math.round(r.size * mult);
  else if (it.type === "egg") r.eggs = (r.eggs || 0) + Math.round(r.size * mult);
  else if (it.type === "gold") r.gold += Math.round(goldSize(st) * mult);
  else r.triple = 5;
  r.money += Math.round(100 * mult * find(SPEEDS, st.speed).mult);
  snd(it.type === "gold" ? "coins" : "catch");
  if (saved) { msgs.push({ text: "Your gloves saved it!" }); r.wait = 1.4; }
  else if (it.type === "rainbow") { msgs.push({ text: "Next five are triple!", sound: "right" }); r.wait = 1.8; }
  else if (r.streak % 10 === 0) { msgs.push({ text: r.streak + " in a row!", sound: "streak" }); r.wait = 1.6; }
}
function runTick(st, dt) {
  var r = st.run, out = { msgs: [], finished: false, status: "" }; if (!r || r.paused || st.page !== "run") return out;
  r.time += dt;
  if (r.item) { r.item.left -= dt; if (r.item.left <= 0) land(st, r, out.msgs); }
  else if (r.time >= r.len) { endRun(st, true); out.finished = true; return out; }
  else { r.wait -= dt; if (r.wait <= 0) { dropOne(st, r); out.msgs.push({ text: FALLING[r.item.type].name + ", " + LANES[r.item.lane] + (r.item.type === "storm" ? "!" : "."), urgent: true, sound: pan(FALLING[r.item.type].sound, r.item.lane) }); } }
  out.status = runStatus(r);
  return out;
}
function itemPicture(st) { var i = st.run && st.run.item; return i ? { lane: i.lane, pic: i.type === "gold" ? "pot" : i.type } : null; }
function endRun(st, whole) {
  var r = st.run; st.run = null; if (!r) return goTo(st, "hub");
  addItems(st, r.hearts, r.shamrocks, r.eggs); surprise(st, r.hearts + r.shamrocks + (r.eggs || 0)); earn(st, r.money, r.gold);
  var t = runTally(r) + " You also earned " + money(r.money) + ". Your best streak was " + r.best + " in a row. " + (r.missed ? "You missed " + r.missed + ". " : "You missed nothing! ") + (r.hits ? "Storms got you " + (r.hits === 1 ? "once" : r.hits + " times") + "." : "No storm got you.");
  st.stats.caught += r.caught; st.stats.bestStreak = Math.max(st.stats.bestStreak, r.best);
  if (whole) { st.stats.runs++; if (!r.missed && !r.hits && r.caught >= 5) st.stats.perfect++; }
  gainXp(st, r.caught); goal(st, "caught", r.caught); luck(st, r.caught * FIND_LUCK.caught); helperSpeaks(st); st.result = (whole ? "The run is over! " : "You ended the run. ") + t; st.page = "result";
  return whole ? null : view(st);
}
PAGES.result = function (st) {
  return { title: "Run finished", text: st.result, sound: "cheer", choices: [choice("Run again", function () { return startRun(st, st.speed); }), choice("Paint the rainbow", function () { return goTo(st, "paint"); }), choice("Change the speed", function () { return goTo(st, "speed"); }), choice("Back home", toHub(st))], back: toHub(st) };
};
// For tests: the key a perfect player would press now, or "".
function robotStep(st) { var r = st.run; if (!r || !r.item) return ""; var to = r.item.type === "storm" ? (r.item.lane === r.lane ? (r.lane + 1) % 3 : r.lane) : r.item.lane; return to === r.lane ? "" : LANES[to]; }

// ---- The progress tracker. st.track: { since, day, base (st.stats when the day began), days (earlier days, newest first), count, row, bestRow, best }.
function statSnap(st) { var o = {}; TRACKED.forEach(function (t) { o[t[0]] = st.stats[t[0]]; }); return o; }
function dayGain(st) { var o = { day: st.track.day }; TRACKED.forEach(function (t) { o[t[0]] = Math.max(0, st.stats[t[0]] - (st.track.base[t[0]] || 0)); }); return o; }
// What comes in after midnight belongs to the new day, also when the shift began the day before.
function trackDay(st) {
  var t = st.track, d = today(); if (!t) { st.track = { since: d, day: d, base: statSnap(st), days: [], count: 1, row: 1, bestRow: 1, best: null }; return; }
  if (t.day === d) return;
  var g = dayGain(st); t.days = [g].concat(t.days).slice(0, TRACK_DAYS); if (!t.best || g.money > t.best.money) t.best = { day: g.day, money: g.money };
  t.row = t.day === yesterday() ? t.row + 1 : 1; t.bestRow = Math.max(t.bestRow, t.row); t.count++; t.day = d; t.base = statSnap(st);
}
function dayName(day) {
  if (day === today()) return "Today"; if (day === yesterday()) return "Yesterday"; var p = day.split("-"), d = new Date(+p[0], p[1] - 1, +p[2], 12);
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getDay()] + ", " + ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()] + " " + d.getDate();
}
function lowerCase_(t) { return t.toLowerCase(); }
function dayWords(g) {
  var a = []; if (g.money >= 1 || g.gold >= 1) a.push("earned " + money(g.money) + " and " + num(g.gold) + " gold"); var c = cargo(Math.floor(g.hearts), Math.floor(g.shamrocks), Math.floor(g.eggs)); if (c) a.push("gathered " + c);
  TRACKED.slice(5).forEach(function (t) { var n = g[t[0]]; if (n) a.push(t[0] === "trivia" ? "answered " + many(n, t[1]) + " right" : t[2] + " " + (t[0] === "deliveries" ? num(n) + (n === 1 ? " delivery" : " deliveries") : many(n, t[1]))); });
  return a.length ? "you " + a.join(", ") + "." : "nothing yet.";
}
// Key T.
function todayLine(st) { settle(st); newDay(st); return "Today " + dayWords(dayGain(st)) + " Daily goals done: " + goalsMade(st) + " of " + todaysGoals().length + "."; }
function goalsMade(st) { return todaysGoals().filter(function (g) { return st.goalsDone.indexOf(g.id) >= 0; }).length; }
function part_(n, of) { return num(n) + " of " + num(of) + ", " + Math.floor(100 * Math.min(1, n / of) + 1e-9) + " percent"; }
// The achievement that is nearest to its next level.
function nearest(st) {
  var best = null; ACHIEVEMENTS.forEach(function (a) { var lv = st.levels[a.stat] || 0; if (lv >= a.steps.length) return; var p = st.stats[a.stat] / a.steps[lv]; if (!best || p > best.p) best = { p: p, a: a, lv: lv }; });
  return best;
}
function progressText(st) {
  settle(st); newDay(st); checkBadges(st); var t = st.track, s = st.stats, now = dayGain(st), n = nearest(st), levels = sum(ACHIEVEMENTS.map(function (a) { return st.levels[a.stat] || 0; })), got = levels + st.badges.length + st.treasures.length, all = ACHIEVEMENTS.length * 5 + BADGES.length + TREASURES.length;
  var best = t.best && t.best.money >= now.money ? t.best : { day: t.day, money: now.money }, need = bandNeed(st), w = st.lastAway;
  return st.name + " the " + kindOf(st).name + ", level " + heroLevel(st) + ". " + purse(st) + "\n\n" +
    "Today: " + dayWords(now) + " Daily goals done: " + goalsMade(st) + " of " + todaysGoals().length + ".\n\n" +
    "While the game was closed\n" + (w ? "Last time, for " + span(w.time) + ": " + (w.money >= 1 || w.gold >= 1 ? money(w.money) + " and " + num(w.gold) + " gold came in." : "no shift was running, so nothing came in.") + " In all: " + money(s.awayMoney) + " and " + num(s.awayGold) + " gold." : "Nothing yet. Start a shift, close the game, and see here what came in.") + (st.shift ? " A shift is running now, with " + span(st.shift.end - CLOCK.now()) + " left." : " No shift is running now.") + "\n\n" +
    "How close you are\nNext hero level: " + many(xpTo(st), "more point") + " to level " + (heroLevel(st) + 1) + ".\nThis rainbow: " + part_(st.band, 7) + ". The next color is " + COLORS[st.band] + ". It needs " + num(need) + " hearts and " + num(need) + " shamrocks. You have " + num(st.hearts) + " and " + num(st.shamrocks) + ".\nRainbow lands: " + part_(st.lands, 7) + ".\nNext surprise: after " + num(toSurprise(st)) + " more.\n" +
    (n ? "Nearest achievement: " + n.a.name + ", " + LEVEL_NAMES[n.lv] + ". " + part_(Math.floor(s[n.a.stat] + 1e-6), n.a.steps[n.lv]) + ", " + n.a.text + ".\n" : "") + "Treasures found: " + num(s.finds) + " of " + num(FIND_COUNT) + ".\nStory: " + (!storyOn(st) ? "off" : bookTitle(st) + ", chapter " + (st.tale.ch + 1)) + ".\nBabies: " + num(babiesAt(st, 1)) + " can giggle, " + num(babiesAt(st, 2)) + " can walk, " + num(babiesAt(st, 3)) + " are little helpers, of " + BABIES.length + ".\nBadges, achievement levels and keepsakes: " + part_(got, all) + ".\n\n" +
    "Days\nDays you played: " + num(t.count) + ", since " + dayName(t.since).replace(/^(Today|Yesterday)$/, lowerCase_) + ". In a row now: " + num(t.row) + ". Longest: " + num(t.bestRow) + ".\nYour best day: " + dayName(best.day).replace(/^(Today|Yesterday)$/, lowerCase_) + ", with " + money(best.money) + ".\n" +
    (t.days.length ? t.days.slice(0, TRACK_SHOWN).map(function (g) { return dayName(g.day) + ": " + dayWords(g).replace("nothing yet.", "a quiet day."); }).join("\n") : "Earlier days will be listed here from tomorrow on.");
}

// ---- Records ---------------------------------------------------------------------------------------------
function journal(st) {
  var s = st.stats;
  return st.name + " the " + kindOf(st).name + ". Level " + heroLevel(st) + ". Rank: " + rankOf(st) + (st.dev ? ". Developer of the game" : "") + ".\n" + purse(st) + "\nHelpers: " + num(sum(st.helpers)) + ". Lands open: " + st.lands + " of 7. Shifts finished: " + num(s.shifts) + ". Deliveries: " + num(s.deliveries) + ".\nGolden shamrocks collected: " + num(s.goldens) + ". Special errands: " + num(s.errands) + ".\nRainbow stars to spend: " + num(st.stars) + ".\nRainbows finished: " + num(s.rainbows) + ". Stripes painted: " + num(s.bands) + ".\nRainbow Runs: " + num(s.runs) + ". Things caught: " + num(s.caught) + ". Best streak: " + num(s.bestStreak) + ".\nHearts gathered: " + num(s.hearts) + ". Shamrocks gathered: " + num(s.shamrocks) + ". Easter eggs gathered: " + num(s.eggs) + ".\nSurprises: " + num(s.surprises) + ". Treasures found: " + num(s.finds) + " of " + num(FIND_COUNT) + ". Keepsakes: " + st.treasures.length + " of " + TREASURES.length + ".\nFairy dust: " + num(s.dust) + ". Stripes painted by unicorns: " + num(s.freeBands) + ". Bear hug parties: " + num(s.parties) + ". Games with the magic friends: " + num(s.plays) + ".\nPuzzles solved: " + num(s.puzzles) + ". Riddle trails finished: " + num(s.trails) + ". Puzzle and trivia games finished: " + num(s.rounds) + ", with everything right: " + num(s.perfectRounds) + ". Trivia answered right: " + num(s.trivia) + ". Questionnaires: " + num(s.surveys) + ". Days with every goal done: " + num(s.goalDays) + ".\nAchievement levels: " + sum(ACHIEVEMENTS.map(function (a) { return st.levels[a.stat] || 0; })) + " of " + ACHIEVEMENTS.length * 5 + ".\nMoney earned: " + money(s.money) + ". Gold earned: " + num(s.gold) + ".\nGrand Rainbows: " + num(s.grands) + ".\n\nBadges: " + st.badges.length + " of " + BADGES.length + ".\n" +
    BADGES.map(function (b) { return b[1] + ": " + b[2] + ". " + (st.badges.indexOf(b[0]) >= 0 ? "Earned." : "Not yet."); }).join("\n");
}
