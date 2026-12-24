const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const MAX_SECONDS = 300;
let me = null, surahs = [], current = null, selected = null;

async function api(path, opts = {}) {
  let r;
  try { r = await fetch(path, { credentials: "same-origin", ...opts }); }
  catch { throw new Error("No connection. Check your internet and try again."); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "/api/login") { me = null; show("login"); }
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { status: r.status });
  return data;
}
const post = (path, body) => api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
const say = (id, msg) => { $(id).textContent = msg || ""; $(id).hidden = !msg; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const arNum = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const passageName = (r) => { const s = surahs[r.surah - 1]; return `${s?.en ?? "Surah " + r.surah} ${r.fromAyah === r.toAyah ? r.fromAyah : r.fromAyah + "–" + r.toAyah}`; };
const when = (iso) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// ---- Views ----------------------------------------------------------------------------------------------------------
function show(view) {
  for (const v of document.querySelectorAll(".view")) v.hidden = v.id !== "v-" + view;
  $("nav").hidden = !me;
  $("nav-admin").hidden = !me?.admin;
  closeSheet();
  if (view !== "result") { $("result-audio").pause(); }
  window.scrollTo(0, 0);
  if (view === "home") { loadHistory(); pollEngine(true); }
  if (view === "admin") loadAdmin();
}
document.addEventListener("click", (e) => { const go = e.target.closest("[data-go]")?.dataset.go; if (go) show(go); });
$("home-link").onclick = () => me && recState() !== "recording" && show("home");

// ---- Passcode -------------------------------------------------------------------------------------------------------
$("login-form").onsubmit = async (e) => {
  e.preventDefault();
  say("login-error");
  try { me = await post("/api/login", { passcode: $("passcode").value }); $("passcode").value = ""; show("home"); }
  catch (err) { say("login-error", err.message); }
};
$("logout").onclick = async () => { await post("/api/logout").catch(() => {}); me = null; show("login"); };

// ---- Passage picker -------------------------------------------------------------------------------------------------
function fillPicker() {
  const sel = $("surah");
  sel.replaceChildren(...surahs.map((s) => el("option", { value: s.n, textContent: `${s.n}. ${s.en}  ${s.ar}` })));
  const saved = JSON.parse(localStorage.getItem("passage") || "null");
  if (saved) { sel.value = saved.surah; $("from").value = saved.from; $("to").value = saved.to; }
  else { sel.value = 67; $("from").value = 1; $("to").value = 2; }
  fixPicker();
}
function passage() { return { surah: +$("surah").value, from: +$("from").value, to: +$("to").value }; }
function fixPicker(changed) {
  const s = surahs[+$("surah").value - 1], f = $("from"), t = $("to");
  if (changed === "surah") { f.value = 1; t.value = Math.min(s.ayahs, 5); }
  f.max = t.max = s.ayahs;
  const clamp = (x) => Math.max(1, Math.min(s.ayahs, Math.round(+x.value) || 1));
  f.value = clamp(f); t.value = clamp(t);
  if (+t.value < +f.value) (changed === "from" ? t : f).value = changed === "from" ? f.value : t.value;
  $("picker-hint").textContent = `${s.en} has ${s.ayahs} ayahs. Recordings can be up to ${MAX_SECONDS / 60} minutes.`;
  localStorage.setItem("passage", JSON.stringify(passage()));
}
$("surah").onchange = () => fixPicker("surah");
$("from").onchange = () => fixPicker("from");
$("to").onchange = () => fixPicker("to");

// ---- Engine status --------------------------------------------------------------------------------------------------
let engineTimer = null;
async function pollEngine(wake) {
  clearTimeout(engineTimer);
  if ($("v-home").hidden || !me) return;
  let s; try { s = await api("/api/engine", { method: wake ? "POST" : "GET" }); } catch { s = { state: "offline" }; }
  const text = { ready: "Checker is ready", waking: "Checker is waking up, about 10 seconds", asleep: "Checker is asleep, waking it up", offline: "Checker is offline right now. You can try again later." }[s.state];
  $("engine-status").textContent = s.state === "ready" && s.waiting ? "Checker is busy with another recording" : text;
  $("engine-status").dataset.state = s.state;
  engineTimer = setTimeout(() => pollEngine(s.state === "asleep"), s.state === "ready" ? 60_000 : s.state === "offline" ? 15_000 : 3000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) pollEngine(true); });

// ---- Recording ------------------------------------------------------------------------------------------------------
let rec = null, chunks = [], stream = null, startedAt = 0, tick = null, blob = null, wake = null;
const recState = () => $("recorder").dataset.state;
function setRec(state) {
  $("recorder").dataset.state = state;
  $("picker").hidden = state !== "idle";
  $("history-wrap").hidden = state !== "idle" || !$("history").children.length;
  $("engine-status").hidden = state === "recording";
  $("timer").hidden = $("reciting-label").hidden = state !== "recording";
  $("record").hidden = state === "review" || state === "checking";
  $("record-label").textContent = state === "recording" ? "Stop" : "Start reciting";
  $("review").hidden = state !== "review";
  $("checking").hidden = state !== "checking";
  $("nav").hidden = state === "recording";
}
let starting = false;
$("record").onclick = async () => {
  if (recState() === "recording") return stopRecording();
  if (starting) return;                                // the microphone prompt is still open
  starting = true;
  try { await startRecording(); } finally { starting = false; }
};
async function startRecording() {
  say("home-error");
  fixPicker();
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return say("home-error", "This browser cannot record audio. Try Safari or Chrome.");
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
  catch { return say("home-error", "The microphone is blocked. Allow microphone access for this site in your browser settings, then try again."); }
  const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
  rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 96000 } : {});
  chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    blob = new Blob(chunks, { type: (rec.mimeType || type || "audio/mp4").split(";")[0] });
    $("playback").src = URL.createObjectURL(blob);
    setRec("review");
  };
  rec.start(1000);
  startedAt = Date.now();
  const p = passage();
  $("reciting-label").textContent = `Reciting ${passageName({ surah: p.surah, fromAyah: p.from, toAyah: p.to })} from memory`;
  $("timer").textContent = "0:00";
  tick = setInterval(() => {
    const s = (Date.now() - startedAt) / 1000;
    $("timer").textContent = clock(s);
    if (s >= MAX_SECONDS) stopRecording();
  }, 250);
  setRec("recording");
  navigator.wakeLock?.request("screen").then((w) => { if (recState() === "recording") wake = w; else w.release(); }).catch(() => {});   // keep the screen on if the browser allows
  api("/api/engine", { method: "POST" }).catch(() => {});      // have the checker warm by the time they finish
}
function stopRecording() {
  clearInterval(tick);
  wake?.release().catch(() => {}); wake = null;
  if (rec?.state === "recording") rec.stop();
}
$("redo").onclick = () => { $("playback").pause(); URL.revokeObjectURL($("playback").src); $("playback").removeAttribute("src"); blob = null; say("home-error"); setRec("idle"); };
$("check").onclick = async () => {
  const p = passage();
  $("playback").pause();
  say("home-error");
  setRec("checking");
  const slow = setTimeout(() => { $("checking-label").textContent = "Still checking. The checker was asleep, or the recording is long."; }, 9000);
  $("checking-label").textContent = "Checking…";
  try {
    const r = await api(`/api/check?surah=${p.surah}&from=${p.from}&to=${p.to}`, { method: "POST", headers: { "content-type": blob.type || "audio/mp4" }, body: blob });
    r.mine = true; r.localAudio = $("playback").src;
    blob = null; setRec("idle");
    openResult(r);
  } catch (err) { setRec("review"); say("home-error", err.message); }
  finally { clearTimeout(slow); }
};

// ---- History --------------------------------------------------------------------------------------------------------
const rowFor = (r, showTester) => el("li", {}, el("button", { className: "item", type: "button", onclick: () => loadResult(r.id) },
  el("span", {}, passageName(r), el("span", { className: "sub", textContent: `${showTester ? r.tester + " · " : ""}${when(r.createdAt)} · ${r.marked ? r.marked + " marked" : "nothing marked"}` })),
  el("span", { className: "tag" + (r.scoredAt ? "" : " todo"), textContent: r.scoredAt ? "Scored" : "Needs scoring" })));
async function loadHistory() {
  try {
    const rows = await api("/api/recordings");
    $("history").replaceChildren(...rows.map((r) => rowFor(r)));
    $("history-wrap").hidden = !rows.length || recState() !== "idle";
  } catch { /* the list is a convenience */ }
}
async function loadResult(id) {
  try { openResult(await api(`/api/recordings/${id}`)); } catch (err) { say(me?.admin && !$("v-admin").hidden ? "result-error" : "home-error", err.message); }
}

// ---- Result ---------------------------------------------------------------------------------------------------------
const HARAKAT = /[\u064B-\u0652\u0670]/g;
function kindLabel(m) {
  if (m.kind === "missed") return "Missed word";
  if (m.kind === "added") return "Extra word said here";
  if (m.kind === "wrong word") return "Wrong word";
  if (m.kind === "tashkil" || (m.expectedSounds && m.heardSounds && m.expectedSounds.replace(HARAKAT, "") === m.heardSounds.replace(HARAKAT, ""))) return "Wrong tashkil";
  return "Wrong letter or sound";
}
const key = (a, w) => `${a}:${w}`;
function openResult(r) {
  current = r;
  current.marks = new Map(r.result.mistakes.map((m) => [key(m.ayah, m.word), m]));
  current.fb = new Map((r.feedback ?? []).map((f) => [key(f.ayah, f.word), f.verdict]));
  show("result");
  $("result-title").textContent = passageName(r);
  $("result-meta").textContent = `${r.tester && !r.mine ? r.tester + " · " : ""}${when(r.createdAt)} · ${clock(r.result.timing?.audioSeconds ?? 0)} recorded`;
  const audio = $("result-audio");
  audio.hidden = false; audio.src = r.localAudio ?? `/api/recordings/${r.id}/audio`;
  $("delete").hidden = $("scored").hidden = !r.mine;
  say("result-error");
  draw();
}
function draw() {
  const r = current, stop = r.result.stoppedEarlyAt;
  let unsaid = false;
  const kids = [];
  for (const a of r.result.ayahs) {
    a.words.forEach((text, i) => {
      const w = i + 1, k = key(a.ayah, w), mark = r.marks.get(k), v = r.fb.get(k);
      if (stop && a.ayah === stop.ayah && w === stop.word) unsaid = true;
      const cls = ["w", mark ? (v === "right" ? "right" : v === "false_alarm" ? "false" : "flag") : v === "missed" ? "missed" : unsaid ? "unsaid" : "", selected === k ? "sel" : ""].join(" ");
      kids.push(el("span", { className: cls, textContent: text, role: "button", tabIndex: 0, onclick: () => openSheet(a.ayah, w, text) }), " ");
    });
    kids.push(el("span", { className: "end", textContent: `\u06DD${arNum(a.ayah)}` }), " ");
  }
  $("mushaf").replaceChildren(...kids);
  const n = r.marks.size, left = [...r.marks.keys()].filter((k) => !r.fb.has(k)).length;
  const v = $("result-verdict");
  v.className = "verdict" + (n ? "" : " clean");
  v.textContent = n ? `${n} word${n > 1 ? "s" : ""} marked` : "No mistakes found";
  const bits = [];
  if (stop) bits.push("You stopped before the end, so the grey words were not checked.");
  if (r.mine) bits.push(r.scoredAt ? "Scored. You can still change your answers." : n ? "Tap each marked word and say whether the checker was right. If it missed a mistake, tap that word too." : "If you did make a mistake, tap that word to report it. Then press Done scoring.");
  $("result-hint").textContent = bits.join(" ");
  $("scored").disabled = left > 0;
  $("scored").textContent = r.scoredAt ? "Scored ✓" : left ? `Score ${left} more word${left > 1 ? "s" : ""}` : "Done scoring";
}
function openSheet(ayah, word, text) {
  const r = current, k = key(ayah, word), mark = r.marks.get(k), v = r.fb.get(k);
  selected = k;
  $("sheet-word").textContent = text;
  $("sheet-kind").textContent = mark ? kindLabel(mark) : v === "missed" ? "You reported a mistake here" : "Not marked";
  const d = $("sheet-detail"); d.replaceChildren();
  if (mark) {
    if (mark.expectedSounds) d.append(el("dt", { textContent: "Expected sounds" }), el("dd", { lang: "ar", dir: "rtl", textContent: mark.expectedSounds }));
    if (mark.kind === "missed") d.append(el("dt", { textContent: "Heard" }), el("dd", { className: "plain", textContent: "This word was not heard." }));
    else if (mark.heardSounds) d.append(el("dt", { textContent: "Heard sounds" }), el("dd", { lang: "ar", dir: "rtl", textContent: mark.heardSounds }));
  }
  const b = $("sheet-buttons"); b.replaceChildren();
  const pick = (verdict, cls, label, sub) => el("button", { type: "button", className: `pick ${cls}${v === verdict ? " on" : ""}`, onclick: () => setVerdict(ayah, word, text, v === verdict ? null : verdict) }, label, el("small", { textContent: sub }));
  if (r.mine && mark) b.append(pick("right", "right", "Right", "I made this mistake"), pick("false_alarm", "false", "False alarm", "I said it correctly"));
  else if (r.mine) b.append(pick("missed", "missed", v === "missed" ? "Reported as missed" : "I made a mistake here", v === "missed" ? "Tap to undo" : "The checker missed it"));
  $("sheet").hidden = false;
  document.body.classList.add("sheet-open");
  draw();
  document.querySelector(".w.sel")?.scrollIntoView({ block: "start", behavior: "smooth" });   // keep the word clear of the sheet
}
function closeSheet() { selected = null; $("sheet").hidden = true; document.body.classList.remove("sheet-open"); if (current && !$("v-result").hidden) draw(); }
$("sheet-close").onclick = closeSheet;
async function setVerdict(ayah, word, text, verdict) {
  const k = key(ayah, word), before = current.fb.get(k);
  verdict ? current.fb.set(k, verdict) : current.fb.delete(k);
  say("result-error");
  try { await post(`/api/recordings/${current.id}/feedback`, { ayah, word, verdict }); }
  catch (err) { before ? current.fb.set(k, before) : current.fb.delete(k); say("result-error", err.message); }
  if (verdict && current.marks.has(k)) {             // move on to the next marked word that still needs an answer
    const next = [...current.marks.values()].find((m) => !current.fb.has(key(m.ayah, m.word)));
    if (next) return openSheet(next.ayah, next.word, next.text);
    return closeSheet();
  }
  openSheet(ayah, word, text);
}
$("scored").onclick = async () => {
  try { await post(`/api/recordings/${current.id}/scored`, { done: true }); current.scoredAt = new Date().toISOString(); show("home"); }
  catch (err) { say("result-error", err.message); }
};
let armed = 0;
$("delete").onclick = async () => {
  if (Date.now() - armed > 4000) { armed = Date.now(); $("delete").textContent = "Tap again to delete"; setTimeout(() => { $("delete").textContent = "Delete recording"; }, 4000); return; }
  try { await api(`/api/recordings/${current.id}`, { method: "DELETE" }); armed = 0; $("delete").textContent = "Delete recording"; show("home"); }
  catch (err) { say("result-error", err.message); }
};

// ---- Owner's results ------------------------------------------------------------------------------------------------
async function loadAdmin() {
  const { testers, recent } = await api("/api/admin/summary");
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
  const head = ["Tester", "Recordings", "Scored", "Minutes", "Caught", "Missed", "False alarms", "Caught %", "False alarms per 5 min", "Avg wait"];
  $("summary").replaceChildren(el("tr", {}, ...head.map((h) => el("th", { textContent: h }))),
    ...testers.filter((t) => !t.revokedAt || t.recordings).map((t) => el("tr", {}, ...[
      t.name, t.recordings, t.scored, (t.scoredSeconds / 60).toFixed(1), t.caught, t.missed, t.falseAlarms, pct(t.caught, t.caught + t.missed),
      t.scoredSeconds ? (t.falseAlarms / (t.scoredSeconds / 300)).toFixed(1) : "–", t.recordings ? t.avgWait.toFixed(1) + " s" : "–",
    ].map((c) => el("td", { textContent: c })))));
  $("testers").replaceChildren(...testers.filter((t) => !t.revokedAt).map((t) => el("li", {}, el("div", { className: "item" },
    el("span", {}, t.name, el("span", { className: "sub", textContent: t.admin ? "Owner" : `Added ${when(t.createdAt)}` })),
    t.admin ? "" : el("button", { className: "tag plain", type: "button", textContent: "Revoke passcode", onclick: async (e) => {
      if (e.target.dataset.armed) { await post(`/api/admin/testers/${t.id}/revoke`); loadAdmin(); } else { e.target.dataset.armed = 1; e.target.textContent = "Tap again to revoke"; }
    } })))));
  $("recent").replaceChildren(...recent.map((r) => rowFor(r, true)));
}
$("tester-form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const t = await post("/api/admin/testers", { name: $("tester-name").value });
    $("tester-out").replaceChildren(`Passcode for ${t.name}: `, el("code", { textContent: t.passcode }), el("br"), "It is shown only this once, so send it to them now.");
    $("tester-out").hidden = false; $("tester-name").value = ""; loadAdmin();
  } catch (err) { $("tester-out").textContent = err.message; $("tester-out").hidden = false; }
};

// ---- Start ----------------------------------------------------------------------------------------------------------
surahs = await (await fetch("/surahs.json")).json();
fillPicker();
setRec("idle");
try { const m = await api("/api/me"); me = m.name ? m : null; } catch { me = null; }
show(me ? "home" : "login");
