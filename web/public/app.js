const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const MAX_SECONDS = 300;
let me = null, surahs = [], current = null, selected = null;

// ---- Language -------------------------------------------------------------------------------------------------------
const STR = {
  en: {
    switchTo: "العربية", results: "Results", about: "About", back: "‹ Back",
    loginTitle: "Recite from memory, then see which words to look at again.", passcode: "Your passcode",
    notice1: "<strong>Before you start.</strong> The results come from AI models and can be wrong in both directions. This is a practice aid, not a replacement for a teacher.",
    notice2: "Your recordings are saved for this test so the checker can be measured, and all of them are deleted when the test ends. You can delete any of yours at any time.",
    understand: "I understand, continue", surah: "Surah", from: "From ayah", to: "To ayah", starts: "Starts", ends: "Ends",
    pickerHint: (s) => `${s.en} has ${s.ayahs} ayahs. Recordings can be up to ${MAX_SECONDS / 60} minutes.`,
    start: "Start reciting", stop: "Stop", again: "Record again", check: "Check it", checking: "Checking…",
    slow: "Still checking. The checker was asleep, or the recording is long.", yours: "Your recordings",
    reciting: (p) => `Reciting ${p} from memory`,
    ready: "Checker is ready", waking: "Checker is waking up, about 10 seconds", asleep: "Checker is asleep, waking it up",
    offline: "Checker is offline right now. You can try again later.", busy: "Checker is busy with another recording",
    noRecorder: "This browser cannot record audio. Try Safari or Chrome.",
    micBlocked: "The microphone is blocked. Allow microphone access for this site in your browser settings, then try again.",
    noConnection: "No connection. Check your internet and try again.", wrong: "Something went wrong.",
    marked: (n) => (n ? `${n} marked` : "nothing marked"), scoredTag: "Scored", needsScoring: "Needs scoring",
    recorded: (t) => `${t} recorded`, wordsMarked: (n) => `${n} word${n > 1 ? "s" : ""} marked`, clean: "No mistakes found",
    stoppedEarly: "You stopped before the end, so the grey words were not checked.",
    hintScored: "Scored. You can still change your answers.",
    hintMarks: "Tap each marked word and say whether the checker was right. If it missed a mistake, tap that word too.",
    hintClean: "If you did make a mistake, tap that word to report it. Then press Done scoring.",
    done: "Done scoring", scoredDone: "Scored ✓", scoreMore: (n) => `Score ${n} more word${n > 1 ? "s" : ""}`,
    del: "Delete recording", delAgain: "Tap again to delete", close: "Close",
    later: "Finish later", backHome: "Back to recordings", scoreNext: (n) => `Score next word (${n} left)`,
    timeLeft: (t) => `${t} left, then it stops by itself`,
    kMissed: "Missed word", kAdded: "Extra word said here", kWord: "Wrong word", kTashkil: "Wrong tashkil", kSound: "Wrong letter or sound",
    youReported: "You reported a mistake here", notMarked: "Not marked", expected: "Should sound like", heard: "Sounded like", notHeard: "This word was not heard.",
    right: "Right", rightSub: "I made this mistake", falseAlarm: "False alarm", falseSub: "I said it correctly",
    iMissed: "I made a mistake here", iMissedSub: "The checker missed it", reported: "Reported as missed", undo: "Tap to undo",
    adminTitle: "Results by tester",
    adminHint: "Only recordings marked “Done scoring” count. Caught is mistakes the checker marked and the tester confirmed, out of all confirmed and reported-missed mistakes.",
    cols: ["Tester", "Recordings", "Scored", "Minutes", "Caught", "Missed", "False alarms", "Caught %", "False alarms per 5 min", "Avg wait"],
    testers: "Testers", allRecordings: "All recordings", newTester: "New tester's name", makePasscode: "Make passcode", owner: "Owner",
    added: (d) => `Added ${d}`, revoke: "Revoke passcode", revokeAgain: "Tap again to revoke",
    passcodeFor: (n) => `Passcode for ${n}: `, shownOnce: "It is shown only this once, so send it to them now.",
    aboutTitle: "About this test", signOut: "Sign out", credits: "Credits",
    aboutBody: [
      "You recite a passage from memory. Two AI models listen to the recording, and words that sounded wrong, missing or added are marked. It checks words, letters and tashkil. It does not check tajweed.",
      "<strong>The results come from AI and can be wrong.</strong> A marked word may have been right, and a real mistake may be missed. This is a practice aid, not a replacement for a teacher.",
      "Recordings are saved for this test so the checker can be measured, and all of them are deleted when it ends. You can delete any of yours from its result page.",
      "After each check, please tap each marked word to say whether it was right, tap any word the checker missed, and press Done scoring. That feedback is the whole point of the test.",
    ],
    creditsText: 'Recitation models: <a href="https://github.com/yazinsai/tilawa" rel="noopener">Tilawa</a> (MIT license) and <a href="https://pypi.org/project/quran-muaalem/" rel="noopener">Quran Muaalem</a> by Abdullah Aml (QML 1.0 license). Quran text: <a href="https://tanzil.net" rel="noopener">Tanzil</a>. Typeface: Amiri Quran (SIL Open Font License).',
    server: {},
  },
  ar: {
    switchTo: "English", results: "النتائج", about: "حول", back: "› رجوع",
    loginTitle: "اقرأ من حفظك، ثم انظر أيّ الكلمات تحتاج إلى مراجعة.", passcode: "رمز الدخول",
    notice1: "<strong>قبل أن تبدأ.</strong> النتائج تصدر عن نماذج ذكاء اصطناعي وقد تخطئ في الاتجاهين. هذه وسيلة للتدرّب وليست بديلاً عن المعلّم.",
    notice2: "تُحفظ تسجيلاتك خلال هذه التجربة لقياس دقة المدقّق، وتُحذف كلها عند انتهائها. ويمكنك حذف أيّ تسجيل لك في أيّ وقت.",
    understand: "فهمت، تابع", surah: "السورة", from: "من الآية", to: "إلى الآية", starts: "البداية", ends: "النهاية",
    pickerHint: (s) => `سورة ${s.ar} ${s.ayahs} آية. مدة التسجيل حتى ${MAX_SECONDS / 60} دقائق.`,
    start: "ابدأ التلاوة", stop: "إيقاف", again: "أعد التسجيل", check: "دقّق التلاوة", checking: "جارٍ التدقيق…",
    slow: "ما زال التدقيق جارياً. كان المدقّق نائماً أو أن التسجيل طويل.", yours: "تسجيلاتك",
    reciting: (p) => `تلاوة ${p} من الحفظ`,
    ready: "المدقّق جاهز", waking: "المدقّق يستيقظ، نحو ١٠ ثوانٍ", asleep: "المدقّق نائم، جارٍ إيقاظه",
    offline: "المدقّق غير متصل الآن. حاول لاحقاً.", busy: "المدقّق مشغول بتسجيل آخر",
    noRecorder: "هذا المتصفح لا يستطيع تسجيل الصوت. جرّب Safari أو Chrome.",
    micBlocked: "الميكروفون محجوب. اسمح لهذا الموقع باستخدام الميكروفون من إعدادات المتصفح ثم حاول مرة أخرى.",
    noConnection: "لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.", wrong: "حدث خطأ ما.",
    marked: (n) => (n ? `${n} معلَّمة` : "لا شيء معلَّم"), scoredTag: "تم التقييم", needsScoring: "بحاجة إلى تقييم",
    recorded: (t) => `مدة التسجيل ${t}`, wordsMarked: (n) => (n === 1 ? "كلمة واحدة معلَّمة" : n === 2 ? "كلمتان معلَّمتان" : n <= 10 ? `${n} كلمات معلَّمة` : `${n} كلمة معلَّمة`), clean: "لم يُعثر على أخطاء",
    stoppedEarly: "توقفتَ قبل النهاية، فالكلمات الرمادية لم تُدقَّق.",
    hintScored: "تم التقييم. يمكنك تغيير إجاباتك متى شئت.",
    hintMarks: "اضغط على كل كلمة معلَّمة وبيّن هل أصاب المدقّق. وإن فاته خطأ فاضغط على تلك الكلمة أيضاً.",
    hintClean: "إن كنت أخطأت في كلمة فاضغط عليها للإبلاغ عنها، ثم اضغط «انتهيت من التقييم».",
    done: "انتهيت من التقييم", scoredDone: "تم التقييم ✓", scoreMore: (n) => (n === 1 ? "بقيت كلمة واحدة للتقييم" : n === 2 ? "بقيت كلمتان للتقييم" : `بقيت ${n} كلمات للتقييم`),
    del: "حذف التسجيل", delAgain: "اضغط مرة أخرى للحذف", close: "إغلاق",
    later: "أكمل لاحقاً", backHome: "العودة إلى التسجيلات", scoreNext: (n) => `قيّم الكلمة التالية (بقي ${n})`,
    timeLeft: (t) => `بقي ${t} ثم يتوقف التسجيل تلقائياً`,
    kMissed: "كلمة ساقطة", kAdded: "كلمة زائدة هنا", kWord: "كلمة خاطئة", kTashkil: "خطأ في التشكيل", kSound: "خطأ في حرف أو صوت",
    youReported: "أبلغتَ عن خطأ هنا", notMarked: "غير معلَّمة", expected: "الصواب", heard: "المسموع", notHeard: "لم تُسمع هذه الكلمة.",
    right: "صحيح", rightSub: "أخطأتُ فعلاً", falseAlarm: "تنبيه خاطئ", falseSub: "قرأتها صحيحة",
    iMissed: "أخطأتُ هنا", iMissedSub: "فات المدقّقَ هذا الخطأ", reported: "أُبلغ عنها", undo: "اضغط للتراجع",
    adminTitle: "النتائج حسب المختبِر",
    adminHint: "تُحتسب فقط التسجيلات التي انتهى تقييمها. «المكتشَف» هو الأخطاء التي علّمها المدقّق وأكّدها المختبِر، من مجموع الأخطاء المؤكَّدة والفائتة.",
    cols: ["المختبِر", "التسجيلات", "المقيَّمة", "الدقائق", "المكتشَف", "الفائت", "تنبيهات خاطئة", "نسبة الاكتشاف", "تنبيهات خاطئة لكل ٥ دقائق", "متوسط الانتظار"],
    testers: "المختبِرون", allRecordings: "كل التسجيلات", newTester: "اسم المختبِر الجديد", makePasscode: "أنشئ رمزاً", owner: "المالك",
    added: (d) => `أُضيف ${d}`, revoke: "إلغاء الرمز", revokeAgain: "اضغط مرة أخرى للإلغاء",
    passcodeFor: (n) => `رمز ${n}: `, shownOnce: "يظهر هذه المرة فقط، فأرسله إليه الآن.",
    aboutTitle: "عن هذه التجربة", signOut: "تسجيل الخروج", credits: "شكر وتقدير",
    aboutBody: [
      "تقرأ مقطعاً من حفظك، فيستمع نموذجان من الذكاء الاصطناعي إلى التسجيل وتُعلَّم الكلمات التي بدت خاطئة أو ساقطة أو زائدة. يدقّق الكلمات والحروف والتشكيل، ولا يدقّق أحكام التجويد.",
      "<strong>النتائج تصدر عن الذكاء الاصطناعي وقد تخطئ.</strong> قد تكون الكلمة المعلَّمة صحيحة، وقد يفوته خطأ حقيقي. هذه وسيلة للتدرّب وليست بديلاً عن المعلّم.",
      "تُحفظ التسجيلات خلال هذه التجربة لقياس دقة المدقّق، وتُحذف كلها عند انتهائها. ويمكنك حذف أيّ تسجيل لك من صفحة نتيجته.",
      "بعد كل تدقيق، اضغط على كل كلمة معلَّمة لتبيّن هل كان التعليم صحيحاً، واضغط على أيّ كلمة فاتت المدقّق، ثم اضغط «انتهيت من التقييم». هذا التقييم هو الغاية من التجربة.",
    ],
    creditsText: 'نماذج التلاوة: <a href="https://github.com/yazinsai/tilawa" rel="noopener">Tilawa</a> (رخصة MIT) و<a href="https://pypi.org/project/quran-muaalem/" rel="noopener">Quran Muaalem</a> لعبد الله أمل (رخصة QML 1.0). نص القرآن: <a href="https://tanzil.net" rel="noopener">Tanzil</a>. الخط: Amiri Quran (رخصة SIL المفتوحة).',
    server: {
      "That passcode is not right.": "رمز الدخول غير صحيح.", "Too many tries. Wait a few minutes.": "محاولات كثيرة. انتظر بضع دقائق.",
      "Enter your passcode first.": "أدخل رمز الدخول أولاً.", "That recording is too large.": "التسجيل كبير جداً.",
      "Pick a passage first.": "اختر مقطعاً أولاً.", "The checker is busy. Try again in a minute.": "المدقّق مشغول. حاول بعد دقيقة.",
      "Nothing was recorded.": "لم يُسجَّل شيء.", "The check failed. Try recording again.": "فشل التدقيق. أعد التسجيل.",
      "That recording is gone.": "هذا التسجيل لم يعد موجوداً.", "Could not delete it right now. Try again later.": "تعذّر الحذف الآن. حاول لاحقاً.",
      "The audio is not available.": "الصوت غير متاح.", "Give the tester a name.": "أدخل اسم المختبِر.",
      "The checker is offline right now. Your recording was not sent. Try again later.": "المدقّق غير متصل الآن ولم يُرسَل تسجيلك. حاول لاحقاً.",
      "Something went wrong.": "حدث خطأ ما.",
    },
  },
};
let lang = localStorage.getItem("lang") === "ar" ? "ar" : "en";
const T = () => STR[lang];
const STATIC = { "#lang": "switchTo", "#nav-admin": "results", "#nav-about": "about", "#v-login h1": "loginTitle", "label[for=passcode]": "passcode",
  "#login-form button": "understand", "label[for=surah]": "surah", "label[for=from]": "from", "label[for=to]": "to", "#redo": "again", "#check": "check",
  "#history-wrap h2": "yours", "#sheet-close": "close", "#later": "later", "#v-admin h1": "adminTitle", "#admin-hint": "adminHint", "#h-testers": "testers",
  "#h-recent": "allRecordings", "#tester-form button": "makePasscode", "#v-about h1": "aboutTitle", "#h-credits": "credits", "#logout": "signOut",
  "#preview-start dt": "starts", "#preview-end dt": "ends" };
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const t = T();
  for (const [sel, k] of Object.entries(STATIC)) for (const e of document.querySelectorAll(sel)) e.textContent = t[k];
  for (const e of document.querySelectorAll(".back")) e.textContent = t.back;
  $("notice1").innerHTML = t.notice1; $("notice2").textContent = t.notice2;
  $("about-body").innerHTML = t.aboutBody.map((p) => `<p>${p}</p>`).join(""); $("credits-text").innerHTML = t.creditsText;
  $("tester-name").placeholder = t.newTester; $("delete").textContent = t.del;
  if (surahs.length) { fillPicker(); setRec(recState()); }
  if (current && !$("v-result").hidden) { openResult(current); } else if (me && !$("v-home").hidden) { loadHistory(); pollEngine(false); } else if (!$("v-admin").hidden) loadAdmin();
}
$("lang").onclick = () => { lang = lang === "ar" ? "en" : "ar"; localStorage.setItem("lang", lang); applyLang(); };
const tr = (msg) => T().server[msg] ?? msg;

async function api(path, opts = {}) {
  let r;
  try { r = await fetch(path, { credentials: "same-origin", ...opts }); }
  catch { throw new Error(T().noConnection); }
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "/api/login") { me = null; show("login"); }
  if (!r.ok) throw Object.assign(new Error(data.error ? tr(data.error) : T().wrong), { status: r.status });
  return data;
}
const post = (path, body) => api(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
const say = (id, msg) => { $(id).textContent = msg || ""; $(id).hidden = !msg; };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const arNum = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const passageName = (r) => { const s = surahs[r.surah - 1], n = lang === "ar" ? `سورة ${s?.ar ?? r.surah}` : (s?.en ?? "Surah " + r.surah); return `${n} ${r.fromAyah === r.toAyah ? r.fromAyah : r.fromAyah + "–" + r.toAyah}`; };
const when = (iso) => new Date(iso).toLocaleString(lang === "ar" ? "ar-u-nu-latn" : [], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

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
  const keep = sel.value;
  sel.replaceChildren(...surahs.map((s) => el("option", { value: s.n, textContent: lang === "ar" ? `${s.n}. ${s.ar}` : `${s.n}. ${s.en}  ${s.ar}` })));
  const saved = keep ? passage(keep) : JSON.parse(localStorage.getItem("passage") || "null");
  if (saved) { sel.value = saved.surah; $("from").value = saved.from; $("to").value = saved.to; }
  else { sel.value = 67; $("from").value = 1; $("to").value = 2; }
  fixPicker();
}
function passage(surah) { return { surah: +(surah ?? $("surah").value), from: +$("from").value, to: +$("to").value }; }
function fixPicker(changed) {
  const s = surahs[+$("surah").value - 1], f = $("from"), t = $("to");
  if (changed === "surah") { f.value = 1; t.value = Math.min(s.ayahs, 5); }
  f.max = t.max = s.ayahs;
  const clamp = (x) => Math.max(1, Math.min(s.ayahs, Math.round(+x.value) || 1));
  f.value = clamp(f); t.value = clamp(t);
  if (+t.value < +f.value) (changed === "from" ? t : f).value = changed === "from" ? f.value : t.value;
  $("picker-hint").textContent = T().pickerHint(s);
  localStorage.setItem("passage", JSON.stringify(passage()));
  preview();
}
// The opening of the first ayah and the close of the last, so the reciter knows where to start and stop.
const texts = new Map();
const EDGE = 7;
async function preview() {
  const p = passage();
  if (!texts.has(p.surah)) texts.set(p.surah, fetch(`/q-${p.surah}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const ayahs = await texts.get(p.surah), now = passage();
  if (!ayahs) { texts.delete(p.surah); $("preview").hidden = true; return; }
  if (now.surah !== p.surah || now.from !== p.from || now.to !== p.to) return;      // the choice moved on while loading
  const first = ayahs[p.from - 1].split(" "), last = ayahs[p.to - 1].split(" ");
  const mark = (n) => ` \u06DD${arNum(n)}`;
  const whole = p.from === p.to && first.length <= EDGE * 2;
  $("preview-start").querySelector("dd").textContent = whole ? first.join(" ") + mark(p.from) : first.length > EDGE ? first.slice(0, EDGE).join(" ") + " …" : first.join(" ") + mark(p.from);
  $("preview-end").hidden = whole;
  $("preview-end").querySelector("dd").textContent = (last.length > EDGE ? "… " + last.slice(-EDGE).join(" ") : last.join(" ")) + mark(p.to);
  $("preview").hidden = false;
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
  $("engine-status").textContent = s.state === "ready" && s.waiting ? T().busy : T()[s.state];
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
  if (state !== "recording") { $("time-left").hidden = true; $("timer").classList.remove("low"); }
  $("record").hidden = state === "review" || state === "checking";
  $("record-label").textContent = state === "recording" ? T().stop : T().start;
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
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return say("home-error", T().noRecorder);
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); }
  catch { return say("home-error", T().micBlocked); }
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
  $("reciting-label").textContent = T().reciting(passageName({ surah: p.surah, fromAyah: p.from, toAyah: p.to }));
  $("timer").textContent = "0:00";
  tick = setInterval(() => {
    const s = (Date.now() - startedAt) / 1000;
    $("timer").textContent = clock(s);
    const left = MAX_SECONDS - s;
    $("timer").classList.toggle("low", left <= 30);
    $("time-left").hidden = left > 60;
    if (left <= 60) $("time-left").textContent = T().timeLeft(clock(Math.max(0, left)));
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
  const slow = setTimeout(() => { $("checking-label").textContent = T().slow; }, 9000);
  $("checking-label").textContent = T().checking;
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
  el("span", {}, passageName(r), el("span", { className: "sub", textContent: `${showTester ? r.tester + " · " : ""}${when(r.createdAt)} · ${T().marked(r.marked)}` })),
  el("span", { className: "tag" + (r.scoredAt ? "" : " todo"), textContent: r.scoredAt ? T().scoredTag : T().needsScoring })));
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
  if (m.kind === "missed") return T().kMissed;
  if (m.kind === "added") return T().kAdded;
  if (m.kind === "wrong word") return T().kWord;
  if (m.kind === "tashkil" || (m.expectedSounds && m.heardSounds && m.expectedSounds.replace(HARAKAT, "") === m.heardSounds.replace(HARAKAT, ""))) return T().kTashkil;
  return T().kSound;
}
// The models write sounds in their own alphabet. Turn that into ordinary spelling a reader recognises.
const readable = (s) => (s ?? "").replace(/[A-Za-z]/g, "").replace(/\u06E6/g, "ي").replace(/\u06E5/g, "و").replace(/\u06BA/g, "ن").replace(/[\u0687\u06C7]/g, "").replace(/(.)\1+/g, "$1");
const key = (a, w) => `${a}:${w}`;
function openResult(r) {
  current = r;
  current.marks = new Map(r.result.mistakes.map((m) => [key(m.ayah, m.word), m]));
  current.fb = new Map((r.feedback ?? []).map((f) => [key(f.ayah, f.word), f.verdict]));
  show("result");
  $("result-title").textContent = passageName(r);
  $("result-meta").textContent = `${r.tester && !r.mine ? r.tester + " · " : ""}${when(r.createdAt)} · ${T().recorded(clock(r.result.timing?.audioSeconds ?? 0))}`;
  const audio = $("result-audio");
  audio.hidden = false; audio.src = r.localAudio ?? `/api/recordings/${r.id}/audio`;
  $("delete").parentElement.hidden = !r.mine;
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
  v.textContent = n ? T().wordsMarked(n) : T().clean;
  const bits = [];
  if (stop) bits.push(T().stoppedEarly);
  if (r.mine) bits.push(r.scoredAt ? T().hintScored : n ? T().hintMarks : T().hintClean);
  $("result-hint").textContent = bits.join(" ");
  // The bar at the bottom always offers a way out: score the next word, finish, or leave it for later.
  const open = r.mine && !r.scoredAt;
  $("later").hidden = !open;
  $("scored").textContent = !open ? T().backHome : left ? T().scoreNext(left) : T().done;
}
function openSheet(ayah, word, text) {
  const r = current, k = key(ayah, word), mark = r.marks.get(k), v = r.fb.get(k);
  selected = k;
  $("sheet-word").textContent = text;
  $("sheet-kind").textContent = mark ? kindLabel(mark) : v === "missed" ? T().youReported : T().notMarked;
  const d = $("sheet-detail"); d.replaceChildren();
  if (mark) {
    if (mark.kind === "missed") d.append(el("dt", { textContent: T().heard }), el("dd", { className: "plain", textContent: T().notHeard }));
    else if (mark.heardSounds) d.append(el("dt", { textContent: T().expected }), el("dd", { lang: "ar", dir: "rtl", textContent: readable(mark.expectedSounds) }),
      el("dt", { textContent: T().heard }), el("dd", { lang: "ar", dir: "rtl", textContent: readable(mark.heardSounds) }));
  }
  const b = $("sheet-buttons"); b.replaceChildren();
  const pick = (verdict, cls, label, sub) => el("button", { type: "button", className: `pick ${cls}${v === verdict ? " on" : ""}`, onclick: () => setVerdict(ayah, word, text, v === verdict ? null : verdict) }, label, el("small", { textContent: sub }));
  if (r.mine && mark) b.append(pick("right", "right", T().right, T().rightSub), pick("false_alarm", "false", T().falseAlarm, T().falseSub));
  else if (r.mine) b.append(pick("missed", "missed", v === "missed" ? T().reported : T().iMissed, v === "missed" ? T().undo : T().iMissedSub));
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
$("later").onclick = () => show(me?.admin && !current.mine ? "admin" : "home");
$("scored").onclick = async () => {
  if (!current.mine || current.scoredAt) return show(current.mine ? "home" : "admin");
  const next = [...current.marks.values()].find((m) => !current.fb.has(key(m.ayah, m.word)));
  if (next) return openSheet(next.ayah, next.word, next.text);
  try { await post(`/api/recordings/${current.id}/scored`, { done: true }); current.scoredAt = new Date().toISOString(); show("home"); }
  catch (err) { say("result-error", err.message); }
};
let armed = 0;
$("delete").onclick = async () => {
  if (Date.now() - armed > 4000) { armed = Date.now(); $("delete").textContent = T().delAgain; setTimeout(() => { $("delete").textContent = T().del; }, 4000); return; }
  try { await api(`/api/recordings/${current.id}`, { method: "DELETE" }); armed = 0; $("delete").textContent = T().del; show("home"); }
  catch (err) { say("result-error", err.message); }
};

// ---- Owner's results ------------------------------------------------------------------------------------------------
async function loadAdmin() {
  const { testers, recent } = await api("/api/admin/summary");
  const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
  const head = T().cols;
  $("summary").replaceChildren(el("tr", {}, ...head.map((h) => el("th", { textContent: h }))),
    ...testers.filter((t) => !t.revokedAt || t.recordings).map((t) => el("tr", {}, ...[
      t.name, t.recordings, t.scored, (t.scoredSeconds / 60).toFixed(1), t.caught, t.missed, t.falseAlarms, pct(t.caught, t.caught + t.missed),
      t.scoredSeconds ? (t.falseAlarms / (t.scoredSeconds / 300)).toFixed(1) : "–", t.recordings ? t.avgWait.toFixed(1) + " s" : "–",
    ].map((c) => el("td", { textContent: c })))));
  $("testers").replaceChildren(...testers.filter((t) => !t.revokedAt).map((t) => el("li", {}, el("div", { className: "item" },
    el("span", {}, t.name, el("span", { className: "sub", textContent: t.admin ? T().owner : T().added(when(t.createdAt)) })),
    t.admin ? "" : el("button", { className: "tag plain", type: "button", textContent: T().revoke, onclick: async (e) => {
      if (e.target.dataset.armed) { await post(`/api/admin/testers/${t.id}/revoke`); loadAdmin(); } else { e.target.dataset.armed = 1; e.target.textContent = T().revokeAgain; }
    } })))));
  $("recent").replaceChildren(...recent.map((r) => rowFor(r, true)));
}
$("tester-form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    const t = await post("/api/admin/testers", { name: $("tester-name").value });
    $("tester-out").replaceChildren(T().passcodeFor(t.name), el("code", { textContent: t.passcode, dir: "ltr" }), el("br"), T().shownOnce);
    $("tester-out").hidden = false; $("tester-name").value = ""; loadAdmin();
  } catch (err) { $("tester-out").textContent = err.message; $("tester-out").hidden = false; }
};

// ---- Start ----------------------------------------------------------------------------------------------------------
surahs = await (await fetch("/surahs.json")).json();
$("recorder").dataset.state = "idle";
try { const m = await api("/api/me"); me = m.name ? m : null; } catch { me = null; }
applyLang();
show(me ? "home" : "login");
