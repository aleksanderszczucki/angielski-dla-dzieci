/* English Fox – silnik aplikacji (bez bibliotek, działa offline). */
const KEY = "efox-v1";
const VERSION = "1.0";
const $app = document.getElementById("app");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = d => d.toLocaleDateString("sv-SE");
const todayKey = () => fmt(new Date());

/* ---------- dane ---------- */
const UNIT = {};
UNITS.forEach(u => {
  u.words = u.w.map(([en, pl, e, p]) => ({ en, pl, e, p, u: u.id }));
  u.phr = u.f.map(([en, pl]) => ({ en, pl }));
  u.dia = u.d.map(([q, pl, ok, w1, w2]) => ({ q, pl, ok, bad: [w1, w2] }));
  UNIT[u.id] = u;
});
const SEC = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
const ALLW = UNITS.flatMap(u => u.words);
const colorOf = u => SEC[u.sec].c;

/* ---------- zapis ---------- */
function fresh() { return { name: "", stars: {}, words: {}, days: {}, seen: {}, slow: false, sound: true }; }
let S = (() => { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return fresh(); } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const bump = () => { const k = todayKey(); S.days[k] = (S.days[k] || 0) + 1; save(); };
function streak() {
  let n = 0; const d = new Date();
  if (!S.days[fmt(d)]) d.setDate(d.getDate() - 1);
  while (S.days[fmt(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
const totalStars = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
const wkey = w => w.u + "|" + w.en;
const RANKS = [[0, "Nowy Lisek"], [8, "Mały Odkrywca"], [20, "Podróżnik"], [35, "Znawca Słówek"], [50, "Mistrz Angielskiego"], [60, "Super Fox"]];
const rank = () => { const t = totalStars(); let r = RANKS[0][1]; RANKS.forEach(([n, name]) => { if (t >= n) r = name; }); return r; };

/* ---------- głos i dźwięki ---------- */
const canSpeak = "speechSynthesis" in window;
let voice = null;
function pickVoice() {
  if (!canSpeak) return;
  const v = speechSynthesis.getVoices().filter(x => /^en[-_]/i.test(x.lang));
  voice = v.find(x => /en[-_]US/i.test(x.lang) && /female|zira|samantha|aria|jenny|google/i.test(x.name)) || v.find(x => /en[-_]US/i.test(x.lang)) || v.find(x => /en[-_]GB/i.test(x.lang)) || v[0] || null;
}
if (canSpeak) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, slow) {
  if (!canSpeak) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US"; if (voice) u.voice = voice;
    u.rate = slow ? 0.5 : (S.slow ? 0.68 : 0.88); u.pitch = 1.05;
    setTimeout(() => speechSynthesis.speak(u), 30);
  } catch (e) {}
}
let actx = null;
function beep(ok) {
  if (!S.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime;
    const notes = ok ? [[660, 0], [880, 0.1], [1100, 0.2]] : [[220, 0], [165, 0.12]];
    notes.forEach(([f, d]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = ok ? "triangle" : "sawtooth"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.18, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
      o.connect(g).connect(actx.destination); o.start(t + d); o.stop(t + d + 0.2);
    });
  } catch (e) {}
}
function confetti() {
  const set = ["🎉", "⭐", "🎊", "✨", "🌟", "🦊"];
  for (let i = 0; i < 28; i++) {
    const c = document.createElement("div");
    c.className = "confetti"; c.textContent = set[i % set.length];
    c.style.left = Math.random() * 100 + "vw"; c.style.animationDuration = 1.8 + Math.random() * 1.6 + "s"; c.style.animationDelay = Math.random() * 0.5 + "s";
    document.body.appendChild(c); setTimeout(() => c.remove(), 4200);
  }
}

/* ---------- nawigacja ---------- */
let V = { n: S.name ? "home" : "welcome" };
function go(v) { V = v; if (canSpeak) speechSynthesis.cancel(); render(); window.scrollTo(0, 0); }
function render() {
  const f = { welcome: vWelcome, home: vHome, unit: vUnit, quiz: vQuiz, win: vWin, mem: vMem, memwin: vMemWin, parent: vParent }[V.n];
  document.documentElement.style.setProperty("--c", V.u ? colorOf(UNIT[V.u] || UNITS[0]) : "#ff8a3d");
  $app.innerHTML = f();
  if (V.n === "quiz") quizAfterRender();
}

/* ---------- ekran powitalny ---------- */
function vWelcome() {
  return `<div class="welcome"><div class="fox">🦊</div><h1>Hello! I'm Fox!</h1>
  <p style="font-weight:800;color:var(--ink2)">Będę twoim lisem-nauczycielem.<br>Jak masz na imię?</p>
  <input type="text" id="nm" maxlength="14" placeholder="Wpisz imię" autocomplete="off" style="text-align:center;font-size:24px;margin:10px 0 18px">
  <button class="btn" onclick="startApp()">Zaczynamy! 🚀</button></div>`;
}
function startApp() {
  const v = document.getElementById("nm").value.trim();
  S.name = v || "Przyjacielu"; save(); go({ n: "home" });
  say("Hello " + (v || "my friend") + "! Let's learn English!");
}

/* ---------- ekran główny ---------- */
function reviewable() { return ALLW.filter(w => S.words[wkey(w)]); }
function foxMsg(next) {
  const st = streak();
  if (!totalStars()) return `Zacznij od jedzenia 🍎 – kliknij tę kafelkę z kropkowaną ramką!`;
  if (st >= 3) return `🔥 ${st} dni z rzędu! Tak trzymaj!`;
  if (!S.days[todayKey()]) return next ? `Dziś jeszcze nie ćwiczyliśmy. Polecam: ${next.e} ${next.t}` : "Dziś jeszcze nie ćwiczyliśmy. Zagrajmy!";
  return "Dobra robota dziś! Chcesz jeszcze jedną lekcję?";
}
function vHome() {
  const next = UNITS.find(u => !S.stars[u.id]);
  const rv = reviewable().length >= 6;
  let h = `<div class="top"><div class="fox">🦊</div><div class="hi"><b>Cześć, ${esc(S.name)}!</b><span>${rank()}</span></div>
    <button class="ico" onclick="go({n:'parent'})" aria-label="Ustawienia">⚙️</button></div>
    <div class="stats"><div class="pill">⭐ ${totalStars()} / ${UNITS.length * 3}</div><div class="pill">🔥 ${streak()} ${streak() === 1 ? "dzień" : "dni"} z rzędu</div></div>
    <div class="bubble">${foxMsg(next)}</div>`;
  if (rv) h += `<button class="btn" style="--c:#6c5ce7;margin-bottom:6px" onclick="startReview()">🔁 Szybka powtórka (10 słówek)</button>`;
  SECTIONS.forEach(s => {
    h += `<div class="sec" style="--c:${s.c}"><i>${s.e}</i>${s.t}</div><div class="grid">`;
    UNITS.filter(u => u.sec === s.id).forEach(u => {
      const n = S.stars[u.id] || 0;
      h += `<button class="tile ${next && next.id === u.id ? "next" : ""}" style="--c:${s.c}" onclick="go({n:'unit',u:'${u.id}',tab:'w'})">
        ${next && next.id === u.id ? '<span class="tag">Polecane</span>' : ""}
        <span class="em">${u.e}</span><b>${u.t}</b><small>${u.te}</small>
        <span class="st">${"★".repeat(n)}<s>${"★".repeat(3 - n)}</s></span></button>`;
    });
    h += `</div>`;
  });
  return h + `<p style="text-align:center;color:var(--ink2);font-size:14px;font-weight:700;margin-top:26px">English Fox ${VERSION}</p>`;
}

/* ---------- ekran lekcji ---------- */
function vUnit() {
  const u = UNIT[V.u];
  let h = `<button class="back" onclick="go({n:'home'})">‹ Wróć</button>
  <div class="uhead"><span class="em">${u.e}</span><div><h1>${u.t}</h1><small>${u.te} · ${u.words.length} słówek · ${u.phr.length} zwrotów</small></div></div>
  <div class="tabs"><button class="${V.tab === "w" ? "on" : ""}" onclick="V.tab='w';render()">🔤 Słówka</button><button class="${V.tab === "f" ? "on" : ""}" onclick="V.tab='f';render()">💬 Zwroty</button></div>`;
  if (V.tab === "w") {
    h += `<p class="sub">Dotknij karty, żeby usłyszeć słowo 🔊</p><div class="wgrid">`;
    u.words.forEach((w, i) => {
      h += `<button class="wcard ${V.on === i ? "on" : ""}" onclick="tapWord(${i})"><div class="em">${w.e}</div><b>${esc(w.en)}</b><div class="ph">${esc(w.p)}</div><div class="pl">${esc(w.pl)}</div></button>`;
    });
    h += `</div>`;
  } else {
    h += `<p class="sub">🔊 normalnie · 🐢 powoli</p>`;
    u.phr.forEach((p, i) => {
      h += `<div class="prow"><button class="sp" onclick="sayP(${i},0)">🔊</button><button class="sp slow" onclick="sayP(${i},1)">🐢</button><div class="t"><b>${esc(p.en)}</b><span>${esc(p.pl)}</span></div></div>`;
    });
  }
  h += `<div class="bar"><div class="in"><button class="btn" onclick="startQuiz('${u.id}')">🎯 Ćwicz</button><button class="btn alt" onclick="startMem('${u.id}')">🃏 Memory</button></div></div>`;
  return h;
}
function tapWord(i) { const w = UNIT[V.u].words[i]; V.on = i; say(w.en); S.seen[V.u] = 1; save(); render(); }
function sayP(i, slow) { say(UNIT[V.u].phr[i].en, !!slow); }

/* ---------- quiz ---------- */
let Q = null;
const TYPES = ["see", "hear", "pl", "en"];
function wordQ(w, type) {
  const pool = UNIT[w.u].words.filter(x => x.en !== w.en);
  const opts = shuffle([w, ...shuffle(pool).slice(0, 3)]);
  return { k: "word", t: type, w, opts };
}
function buildQ(p) { return { k: "build", en: p.en, pl: p.pl, toks: shuffle(p.en.split(" ")), placed: [] }; }
function diaQ(d) { return { k: "dia", q: d.q, pl: d.pl, opts: shuffle([{ t: d.ok, ok: true }, { t: d.bad[0], ok: false }, { t: d.bad[1], ok: false }]) }; }

function startQuiz(uid) {
  const u = UNIT[uid], off = Math.floor(Math.random() * 4);
  const wq = shuffle(u.words).map((w, i) => wordQ(w, TYPES[(i + off) % 4]));
  const pq = shuffle(u.phr.filter(p => p.en.split(" ").length <= 8)).slice(0, 2).map(buildQ);
  const dq = shuffle(u.dia).slice(0, 2).map(diaQ);
  Q = { uid, list: shuffle([...wq, ...pq, ...dq]), i: 0, mist: 0, lock: false };
  go({ n: "quiz", u: uid });
}
function startReview() {
  const seen = reviewable();
  const score = w => { const s = S.words[wkey(w)]; return (s.bad + 1) / (s.ok + s.bad + 2) + Math.random() * 0.25; };
  const pick = seen.sort((a, b) => score(b) - score(a)).slice(0, 10);
  const off = Math.floor(Math.random() * 4);
  Q = { uid: "*", list: shuffle(pick).map((w, i) => wordQ(w, TYPES[(i + off) % 4])), i: 0, mist: 0, lock: false };
  go({ n: "quiz", u: null });
}
const cur = () => Q.list[Q.i];
const ttl = () => Q.uid === "*" ? "Szybka powtórka" : UNIT[Q.uid].t;
function vQuiz() {
  const q = cur(), pct = Math.round(Q.i / Q.list.length * 100);
  let h = `<div class="qtop"><button class="x" onclick="quitQuiz()" aria-label="Zamknij">✕</button><div class="pbar"><i style="width:${pct}%"></i></div></div>`;
  if (q.k === "word") {
    if (q.t === "see") h += `<div class="prompt">Co to jest po angielsku?</div><div class="big">${q.w.e}</div><div class="opts two">${q.opts.map((o, i) => `<button class="opt" onclick="pick(${i})">${esc(o.en)}</button>`).join("")}</div>`;
    if (q.t === "hear") h += `<div class="prompt">Posłuchaj i wybierz obrazek</div><button class="spk" onclick="say(cur().w.en)">🔊</button><div class="opts two">${q.opts.map((o, i) => `<button class="opt emo" onclick="pick(${i})">${o.e}</button>`).join("")}</div>`;
    if (q.t === "pl") h += `<div class="prompt">Co to znaczy?</div><div class="bigw">${esc(q.w.en)}</div><div class="sub">${esc(q.w.p)}</div><button class="spk" onclick="say(cur().w.en)">🔊</button><div class="opts">${q.opts.map((o, i) => `<button class="opt" onclick="pick(${i})">${esc(o.pl)}</button>`).join("")}</div>`;
    if (q.t === "en") h += `<div class="prompt">Jak to powiedzieć po angielsku?</div><div class="big" style="font-size:72px">${q.w.e}</div><div class="bigw" style="font-size:30px">${esc(q.w.pl)}</div><div class="opts two">${q.opts.map((o, i) => `<button class="opt" onclick="pick(${i})">${esc(o.en)}</button>`).join("")}</div>`;
  } else if (q.k === "dia") {
    h += `<div class="prompt">Co odpowiesz?</div><div class="say"><div class="fx">🦊</div><div><b>${esc(q.q)}</b><span>${esc(q.pl)}</span></div><button class="sp" onclick="say(cur().q)">🔊</button></div>
      <div class="opts">${q.opts.map((o, i) => `<button class="opt" onclick="pick(${i})">${esc(o.t)}</button>`).join("")}</div>`;
  } else {
    h += `<div class="prompt">Ułóż zdanie po angielsku</div><div class="say"><div class="fx">💬</div><div><b>${esc(q.pl)}</b></div></div><div class="line" id="line"></div><div class="bank" id="bank"></div>
      <button class="btn alt sm" style="margin:16px auto 0;display:block" onclick="clearBuild()">↺ Od nowa</button>`;
  }
  return h + `<div class="qfoot" id="foot" style="display:none"></div>`;
}
function quizAfterRender() {
  const q = cur(); Q.lock = false;
  if (q.k === "build") drawBuild();
  if (q.k === "word" && (q.t === "hear" || q.t === "pl")) say(q.w.en);
  if (q.k === "dia") say(q.q);
}
function pick(i) {
  if (Q.lock) return; Q.lock = true;
  const q = cur(), o = q.opts[i];
  const ok = q.k === "dia" ? o.ok : o.en === q.w.en;
  const btns = document.querySelectorAll(".opts .opt");
  btns.forEach((b, j) => {
    const good = q.k === "dia" ? q.opts[j].ok : q.opts[j].en === q.w.en;
    if (good) b.classList.add("good"); else if (j === i) b.classList.add("wrong"); else b.classList.add("dim");
  });
  answered(ok, q.k === "dia" ? q.opts.find(x => x.ok).t : q.w.en);
}
function answered(ok, correctText) {
  const q = cur();
  beep(ok);
  if (!q.retry) {
    if (q.k === "word") { const k = wkey(q.w), s = S.words[k] || (S.words[k] = { ok: 0, bad: 0 }); ok ? s.ok++ : s.bad++; }
    if (!ok) Q.mist++;
  }
  if (!ok && !q.retry) Q.list.push(Object.assign({}, q, { retry: true, placed: [], opts: q.opts && shuffle(q.opts) }));
  const good = ["Świetnie! 🎉", "Super! ⭐", "Brawo! 👏", "Tak jest! 🦊", "Doskonale! 🌟"];
  const foot = document.getElementById("foot");
  foot.className = "qfoot " + (ok ? "good" : "bad"); foot.style.display = "block";
  foot.innerHTML = `<div class="in"><h3>${ok ? good[Math.floor(Math.random() * good.length)] : "Prawie! Poprawnie: " + esc(correctText)}</h3><button class="btn" onclick="nextQ()">Dalej ›</button></div>`;
  if (q.k === "word" && ok && q.t !== "hear" && q.t !== "pl") say(q.w.en);
  if (q.k === "dia" && ok) say(correctText);
  if (q.k === "build") say(q.en);
  save();
}
function nextQ() {
  Q.i++;
  if (Q.i >= Q.list.length) return finishQuiz();
  render();
}
function quitQuiz() { go(Q.uid === "*" ? { n: "home" } : { n: "unit", u: Q.uid, tab: "w" }); }
function finishQuiz() {
  const stars = Q.mist === 0 ? 3 : Q.mist <= 2 ? 2 : 1;
  if (Q.uid !== "*") S.stars[Q.uid] = Math.max(S.stars[Q.uid] || 0, stars);
  bump(); beep(true);
  go({ n: "win", u: Q.uid === "*" ? null : Q.uid, stars, mist: Q.mist, rev: Q.uid === "*" });
  setTimeout(confetti, 150);
}
function vWin() {
  const m = V.stars === 3 ? "Perfekcyjnie! Bez błędu!" : V.stars === 2 ? "Bardzo dobrze!" : "Dobra robota! Spróbuj jeszcze raz po trzy gwiazdki.";
  const next = UNITS.find(u => !S.stars[u.id]);
  return `<div class="win"><div class="big">${V.stars === 3 ? "🏆" : "🎉"}</div><h1>${m}</h1><p style="color:var(--ink2);font-weight:800">${V.rev ? "Szybka powtórka" : UNIT[V.u].t} · błędy: ${V.mist}</p>
  <div class="stars">${"⭐".repeat(V.stars)}<s>${"⭐".repeat(3 - V.stars)}</s></div>
  ${V.rev ? "" : `<button class="btn" onclick="startQuiz('${V.u}')">🎯 Jeszcze raz</button>`}
  ${!V.rev && next ? `<button class="btn" style="--c:#2fb26b" onclick="go({n:'unit',u:'${next.id}',tab:'w'})">Następna: ${next.e} ${next.t} ›</button>` : ""}
  <button class="btn alt" onclick="go({n:'home'})">🏠 Menu główne</button></div>`;
}

/* ---------- układanie zdania ---------- */
function drawBuild() {
  const q = cur(); if (!q || q.k !== "build") return;
  const line = document.getElementById("line"), bank = document.getElementById("bank");
  line.innerHTML = q.placed.map((ti, pi) => `<button class="tok" onclick="unplace(${pi})">${esc(q.toks[ti])}</button>`).join("");
  bank.innerHTML = q.toks.map((t, i) => `<button class="tok ${q.placed.includes(i) ? "used" : ""}" onclick="place(${i})">${esc(t)}</button>`).join("");
}
function place(i) {
  const q = cur(); if (Q.lock || q.placed.includes(i)) return;
  q.placed.push(i); say(q.toks[i]); drawBuild();
  if (q.placed.length === q.toks.length) {
    Q.lock = true;
    const ok = q.placed.map(x => q.toks[x]).join(" ") === q.en;
    document.querySelectorAll("#line .tok").forEach(b => b.classList.add(ok ? "good" : "wrong"));
    document.querySelectorAll(".bank .tok").forEach(b => b.disabled = true);
    answered(ok, q.en);
  }
}
function unplace(pi) { const q = cur(); if (Q.lock) return; q.placed.splice(pi, 1); drawBuild(); }
function clearBuild() { const q = cur(); if (Q.lock) return; q.placed = []; drawBuild(); }

/* ---------- memory ---------- */
let M = null;
function startMem(uid) {
  const ws = shuffle(UNIT[uid].words).slice(0, 6);
  const cards = shuffle(ws.flatMap(w => [{ w, t: "e" }, { w, t: "t" }])).map((c, i) => Object.assign(c, { id: i, open: false, done: false }));
  M = { uid, cards, sel: [], moves: 0, lock: false };
  go({ n: "mem", u: uid });
}
function vMem() {
  return `<div class="qtop"><button class="x" onclick="go({n:'unit',u:'${M.uid}',tab:'w'})" aria-label="Zamknij">✕</button><div class="pbar"><i style="width:${M.cards.filter(c => c.done).length / M.cards.length * 100}%"></i></div></div>
  <div class="prompt">Znajdź pary: obrazek + słowo</div><div class="sub">Ruchy: ${M.moves}</div>
  <div class="mem">${M.cards.map(c => `<button class="mc ${c.t === "t" ? "t" : ""} ${c.open ? "open" : ""} ${c.done ? "done" : ""}" onclick="flip(${c.id})">${c.open || c.done ? (c.t === "e" ? c.w.e : esc(c.w.en)) : "❓"}</button>`).join("")}</div>`;
}
function flip(id) {
  const c = M.cards[id];
  if (M.lock || c.open || c.done) return;
  c.open = true; M.sel.push(c); if (c.t === "t") say(c.w.en); else beep(true);
  if (M.sel.length === 2) {
    M.moves++; M.lock = true;
    const [a, b] = M.sel;
    if (a.w.en === b.w.en) {
      a.done = b.done = true; a.open = b.open = false; M.sel = []; M.lock = false;
      if (M.cards.every(x => x.done)) { render(); return setTimeout(() => { bump(); go({ n: "memwin", u: M.uid }); confetti(); }, 700); }
    } else setTimeout(() => { a.open = b.open = false; M.sel = []; M.lock = false; render(); }, 900);
  }
  render();
}
function vMemWin() {
  return `<div class="win"><div class="big">🃏</div><h1>Wszystkie pary!</h1><p style="color:var(--ink2);font-weight:800">Ruchy: ${M.moves}</p>
  <button class="btn" onclick="startMem('${V.u}')">🃏 Jeszcze raz</button><button class="btn alt" onclick="go({n:'unit',u:'${V.u}',tab:'w'})">‹ Wróć do lekcji</button></div>`;
}

/* ---------- dla rodzica ---------- */
function vParent() {
  const vs = canSpeak ? (voice ? `Głos: ${esc(voice.name)} (${esc(voice.lang)})` : "⚠️ Nie znaleziono angielskiego głosu. W telefonie: Ustawienia → System → Języki → Zamiana tekstu na mowę → zainstaluj angielski (USA).") : "⚠️ Ta przeglądarka nie czyta na głos.";
  return `<button class="back" onclick="go({n:'home'})">‹ Wróć</button><h1 style="font-weight:900;margin:4px 0 12px">⚙️ Dla rodzica</h1>
  <div class="box"><h3>Imię dziecka</h3><input type="text" id="nm2" maxlength="14" value="${esc(S.name)}" onchange="S.name=this.value.trim()||S.name;save()"></div>
  <div class="box"><h3>Dźwięk</h3>
    <div class="row"><span>Wolniejsze czytanie słów</span><button class="sw ${S.slow ? "on" : ""}" onclick="S.slow=!S.slow;save();render();say('Hello, how are you?')" aria-label="Wolniejsze czytanie"></button></div>
    <div class="row"><span>Efekty dźwiękowe</span><button class="sw ${S.sound ? "on" : ""}" onclick="S.sound=!S.sound;save();render();beep(true)" aria-label="Efekty dźwiękowe"></button></div>
    <p>${vs}</p><button class="btn alt sm" onclick="say('Hello! I like pizza and ice cream.')">🔊 Sprawdź głos</button></div>
  <div class="box"><h3>Postępy</h3><p>Gwiazdki: ${totalStars()} / ${UNITS.length * 3} · dni nauki: ${Object.keys(S.days).length} · poznane słówka: ${reviewable().length} / ${ALLW.length}</p>
    <p>Postępy są zapisane tylko w tym telefonie. Zrób kopię, jeśli zmieniasz telefon.</p>
    <button class="btn sm" style="margin:4px 6px 4px 0" onclick="backup()">💾 Zapisz kopię</button>
    <label class="btn alt sm" style="margin:4px 0">📂 Wczytaj kopię<input type="file" accept=".json" style="display:none" onchange="restore(this)"></label>
    <div style="margin-top:10px"><button class="link" id="rs" onclick="resetAsk()">Wyzeruj wszystkie postępy…</button></div></div>
  <div class="box"><h3>O aplikacji</h3><p>English Fox ${VERSION}: ${UNITS.length} tematów, ${ALLW.length} słówek, ${UNITS.reduce((a, u) => a + u.phr.length, 0)} zwrotów. Działa bez internetu. Zapis wymowy polskimi literami jest przybliżony (WIELKIE litery = akcent) – najważniejszy jest głos lektora.</p></div>`;
}
function backup() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" }));
  a.download = "english-fox-kopia-" + todayKey() + ".json"; a.click();
}
function restore(inp) {
  const f = inp.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { S = Object.assign(fresh(), JSON.parse(r.result)); save(); go({ n: "home" }); } catch (e) { alert("To nie jest plik kopii English Fox."); } };
  r.readAsText(f);
}
function resetAsk() {
  const b = document.getElementById("rs");
  if (b.dataset.sure) { S = fresh(); save(); go({ n: "welcome" }); return; }
  b.dataset.sure = 1; b.textContent = "Na pewno? Kliknij jeszcze raz – to usunie wszystko."; b.style.color = "#c62828";
}

/* ---------- start ---------- */
render();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
