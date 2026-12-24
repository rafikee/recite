const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const MAX_SECONDS = 300;
let me = null, surahs = [], current = null, selected = null;

// ---- Language -------------------------------------------------------------------------------------------------------
const STR = {
  en: {
    brand: "Recite", switchTo: "العربية", results: "Results", about: "About", back: "‹ Back",
    loginTitle: "Recite from memory, then see which words to look at again.", passcode: "Your passcode",
    notice1: "<strong>Before you start.</strong> The results come from AI models and can be wrong in both directions. This is a practice aid, not a replacement for a teacher.",
    notice2: "Your recordings are saved for this test so the checker can be measured, and all of them are deleted when the test ends. You can delete any of yours at any time.",
    understand: "I understand, continue", surah: "Surah", from: "From ayah", to: "To ayah", starts: "Starts with", ends: "Ends with",
    pickerHint: (s) => `${s.ayahs} ayahs · up to ${MAX_SECONDS / 60} minutes of recording`, homeTitle: "What will you recite?",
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
    kMissed: "Word not said", kAdded: "Extra word said here", kWord: "Wrong word", kTashkil: "Wrong tashkil", kSound: "Wrong letter or sound",
    youReported: "You reported a mistake here", notMarked: "Not marked", notHeard: "This word was not heard.",
    right: "My mistake", rightSub: "The checker was right", falseAlarm: "Not a mistake", falseSub: "I said it correctly",
    listen: "Play the recording", pause: "Pause",
    har: { fatha: "fatha", damma: "damma", kasra: "kasra" }, long: { alif: "long a (ا)", ya: "long ee (ي)", waw: "long oo (و)" },
    hint: {
      swap: (h, e) => `Heard ${h} in place of ${e}.`, swapHar: (h, e, c) => `Heard a ${h} in place of the ${e} on\u00A0${c}.`,
      swapLong: (h, e, c) => `Heard a ${h} in place of the ${e} after\u00A0${c}.`, drop: (e) => `Did not hear ${e}.`,
      dropHar: (e, c) => `Did not hear the ${e} on\u00A0${c}.`, dropLong: (e, c) => `Did not hear the ${e} after\u00A0${c}.`,
      extra: (h) => `Heard an extra ${h}.`, generic: "This word did not sound right.", other: "It sounded like a different word.",
    },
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
    creditsText: 'Recitation models: <a href="https://github.com/yazinsai/tilawa" rel="noopener">Tilawa</a> (MIT license) and <a href="https://pypi.org/project/quran-muaalem/" rel="noopener">Quran Muaalem</a> by Abdullah Aml (QML 1.0 license).<br>Quran text: <a href="https://tanzil.net" rel="noopener">Tanzil</a>.<br>Typefaces: Amiri Quran and IBM Plex Sans Arabic (SIL Open Font License).',
    server: {},
  },
  ar: {
    brand: "تلاوة", switchTo: "English", results: "النتائج", about: "حول", back: "› رجوع",
    loginTitle: "اقرأ من حفظك، ثم انظر أيّ الكلمات تحتاج إلى مراجعة.", passcode: "رمز الدخول",
    notice1: "<strong>قبل أن تبدأ.</strong> النتائج تصدر عن نماذج ذكاء اصطناعي وقد تخطئ في الاتجاهين. هذه وسيلة للتدرّب وليست بديلاً عن المعلّم.",
    notice2: "تُحفظ تسجيلاتك خلال هذه التجربة لقياس دقة المدقّق، وتُحذف كلها عند انتهائها. ويمكنك حذف أيّ تسجيل لك في أيّ وقت.",
    understand: "فهمت، تابع", surah: "السورة", from: "من الآية", to: "إلى الآية", starts: "تبدأ بـ", ends: "تنتهي بـ",
    pickerHint: (s) => `عدد آياتها ${num(s.ayahs)} · التسجيل حتى ${num(MAX_SECONDS / 60)} دقائق`, homeTitle: "ماذا ستقرأ؟",
    start: "ابدأ التلاوة", stop: "إيقاف", again: "أعد التسجيل", check: "دقّق التلاوة", checking: "جارٍ التدقيق…",
    slow: "ما زال التدقيق جارياً. كان المدقّق نائماً أو أن التسجيل طويل.", yours: "تسجيلاتك",
    reciting: (p) => `تلاوة ${p} من الحفظ`,
    ready: "المدقّق جاهز", waking: "المدقّق يستيقظ، نحو ١٠ ثوانٍ", asleep: "المدقّق نائم، جارٍ إيقاظه",
    offline: "المدقّق غير متصل الآن. حاول لاحقاً.", busy: "المدقّق مشغول بتسجيل آخر",
    noRecorder: "هذا المتصفح لا يستطيع تسجيل الصوت. جرّب Safari أو Chrome.",
    micBlocked: "الميكروفون محجوب. اسمح لهذا الموقع باستخدام الميكروفون من إعدادات المتصفح ثم حاول مرة أخرى.",
    noConnection: "لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.", wrong: "حدث خطأ ما.",
    marked: (n) => (n ? `${num(n)} معلَّمة` : "لا شيء معلَّم"), scoredTag: "تم التقييم", needsScoring: "بحاجة إلى تقييم",
    recorded: (t) => `مدة التسجيل ${t}`, wordsMarked: (n) => (n === 1 ? "كلمة واحدة معلَّمة" : n === 2 ? "كلمتان معلَّمتان" : n <= 10 ? `${num(n)} كلمات معلَّمة` : `${num(n)} كلمة معلَّمة`), clean: "لم يُعثر على أخطاء",
    stoppedEarly: "توقفتَ قبل النهاية، فالكلمات الرمادية لم تُدقَّق.",
    hintScored: "تم التقييم. يمكنك تغيير إجاباتك متى شئت.",
    hintMarks: "اضغط على كل كلمة معلَّمة وبيّن هل أخطأتَ فيها حقاً. وإن فاته خطأ فاضغط على تلك الكلمة أيضاً.",
    hintClean: "إن كنت أخطأت في كلمة فاضغط عليها للإبلاغ عنها، ثم اضغط «انتهيت من التقييم».",
    done: "انتهيت من التقييم", scoredDone: "تم التقييم ✓", scoreMore: (n) => (n === 1 ? "بقيت كلمة واحدة للتقييم" : n === 2 ? "بقيت كلمتان للتقييم" : `بقيت ${num(n)} كلمات للتقييم`),
    del: "حذف التسجيل", delAgain: "اضغط مرة أخرى للحذف", close: "إغلاق",
    later: "أكمل لاحقاً", backHome: "العودة إلى التسجيلات", scoreNext: (n) => `قيّم الكلمة التالية (بقي ${num(n)})`,
    timeLeft: (t) => `بقي ${t} ثم يتوقف التسجيل تلقائياً`,
    kMissed: "كلمة لم تُقرأ", kAdded: "كلمة زائدة هنا", kWord: "كلمة خاطئة", kTashkil: "خطأ في التشكيل", kSound: "خطأ في حرف أو صوت",
    youReported: "أبلغتَ عن خطأ هنا", notMarked: "غير معلَّمة", notHeard: "لم تُسمع هذه الكلمة.",
    right: "أخطأتُ", rightSub: "أصاب المدقّق", falseAlarm: "لم أخطئ", falseSub: "قرأتها صحيحة",
    listen: "استمع إلى التسجيل", pause: "إيقاف مؤقت",
    har: { fatha: "فتحة", damma: "ضمة", kasra: "كسرة" }, long: { alif: "ألف المد", ya: "ياء المد", waw: "واو المد" },
    hint: {
      swap: (h, e) => `سمعنا «${h}» مكان «${e}».`, swapHar: (h, e, c) => `سمعنا ${h} مكان ال${e} على «${c}».`,
      swapLong: (h, e, c) => `سمعنا ${h} مكان ${e} بعد «${c}».`, drop: (e) => `لم نسمع «${e}».`,
      dropHar: (e, c) => `لم نسمع ال${e} على «${c}».`, dropLong: (e, c) => `لم نسمع ${e} بعد «${c}».`,
      extra: (h) => `سمعنا «${h}» زائدة.`, generic: "لم تُسمع هذه الكلمة كما ينبغي.", other: "سمعنا كلمة أخرى مكانها.",
    },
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
    creditsText: 'نموذجا التلاوة:<br><a href="https://github.com/yazinsai/tilawa" rel="noopener"><bdi>Tilawa</bdi></a> برخصة <bdi>MIT</bdi><br><a href="https://pypi.org/project/quran-muaalem/" rel="noopener"><bdi>Quran Muaalem</bdi></a> لعبد الله أمل، برخصة <bdi>QML 1.0</bdi><br>نص القرآن: <a href="https://tanzil.net" rel="noopener"><bdi>Tanzil</bdi></a><br>الخطان: <bdi>Amiri Quran</bdi> و<bdi>IBM Plex Sans Arabic</bdi>، برخصة <bdi>SIL</bdi> المفتوحة',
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
let lang = localStorage.getItem("lang") === "en" ? "en" : "ar";      // Arabic unless the reader chose English
const T = () => STR[lang];
const STATIC = { "#lang": "switchTo", "#nav-admin": "results", "#nav-about": "about", "#v-login h1": "loginTitle", "label[for=passcode]": "passcode",
  "#login-form button": "understand", "label[for=surah]": "surah", "label[for=from]": "from", "label[for=to]": "to", "#redo": "again", "#check": "check",
  "#history-wrap h2": "yours", "#sheet-close": "close", "#later": "later", "#v-admin h1": "adminTitle", "#admin-hint": "adminHint", "#h-testers": "testers",
  "#h-recent": "allRecordings", "#tester-form button": "makePasscode", "#v-about h1": "aboutTitle", "#h-credits": "credits", "#logout": "signOut",
  "#home-title": "homeTitle", "#preview-start dt": "starts", "#preview-end dt": "ends" };
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  const t = T();
  document.title = t.brand; $("home-link").textContent = t.brand;
  for (const [sel, k] of Object.entries(STATIC)) for (const e of document.querySelectorAll(sel)) e.textContent = t[k];
  for (const e of document.querySelectorAll(".back")) e.textContent = t.back;
  $("notice1").innerHTML = t.notice1; $("notice2").textContent = t.notice2;
  $("about-body").innerHTML = t.aboutBody.map((p) => `<p>${p}</p>`).join(""); $("credits-text").innerHTML = t.creditsText;
  $("tester-name").placeholder = t.newTester; $("delete").textContent = t.del;
  if (surahs.length) { fillPicker(true); setRec(recState()); }
  if (current && !$("v-result").hidden) { closeSheet(); headResult(); } else if (me && !$("v-home").hidden) { loadHistory(); pollEngine(false); } else if (!$("v-admin").hidden) loadAdmin();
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
// Arabic shows ١٢٣ and English shows 123. Typed numbers are accepted in either, so nobody has to switch keyboards.
const arNum = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
function num(n) { return lang === "ar" ? arNum(n) : String(n); }
const typed = (v) => parseInt(String(v).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6F0).replace(/\D/g, ""), 10) || 0;
const clock = (s) => num(`${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`);
// In Arabic a range is written with a word, because "1–2" flips to "2–1" inside right-to-left text.
const passageName = (r) => { const s = surahs[r.surah - 1];
  return lang === "ar" ? `سورة ${s?.ar ?? num(r.surah)} ${r.fromAyah === r.toAyah ? num(r.fromAyah) : `${num(r.fromAyah)} إلى ${num(r.toAyah)}`}`
    : `${s?.en ?? "Surah " + r.surah} ${r.fromAyah === r.toAyah ? r.fromAyah : r.fromAyah + "–" + r.toAyah}`; };
const when = (iso) => new Date(iso).toLocaleString(lang === "ar" ? "ar-u-nu-arab" : "en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// ---- Views ----------------------------------------------------------------------------------------------------------
function show(view) {
  for (const v of document.querySelectorAll(".view")) v.hidden = v.id !== "v-" + view;
  $("nav").hidden = !me;
  $("nav-admin").hidden = !me?.admin;
  closeSheet();
  if (view !== "result") { $("result-audio").pause(); }
  window.scrollTo(0, 0);
  if (view === "home") { loadHistory(); pollEngine(true); if (surahs.length && recState() === "idle") preview(); }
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
function fillPicker(keepChoice) {
  const sel = $("surah");
  const keep = keepChoice && sel.value ? passage() : null;
  sel.replaceChildren(...surahs.map((s) => el("option", { value: s.n, textContent: lang === "ar" ? s.ar : s.en })));
  let saved = keep; if (!saved) { try { saved = JSON.parse(localStorage.getItem("passage") || "null"); } catch { saved = null; } }
  if (saved && surahs[saved.surah - 1]) { sel.value = saved.surah; $("from").value = saved.from; $("to").value = saved.to; }
  else { sel.value = 67; $("from").value = 1; $("to").value = 2; }
  fixPicker();
}
function passage() { return { surah: +$("surah").value, from: typed($("from").value), to: typed($("to").value) }; }
function fixPicker(changed) {
  const s = surahs[+$("surah").value - 1], f = $("from"), t = $("to");
  if (changed === "surah") { f.value = 1; t.value = Math.min(s.ayahs, 5); }
  const clamp = (x) => Math.max(1, Math.min(s.ayahs, typed(x.value) || 1));
  let a = clamp(f), b = clamp(t);
  if (b < a) { if (changed === "from") b = a; else a = b; }
  f.value = num(a); t.value = num(b);
  $("picker-hint").textContent = T().pickerHint(s);
  localStorage.setItem("passage", JSON.stringify({ surah: s.n, from: a, to: b }));
  preview();
}
// The opening of the first ayah and the close of the last, so the reciter knows where to start and stop.
// Each is one line: as many words as fit the width, counted from the start or from the end.
const texts = new Map();
const fits = (dd) => dd.scrollWidth <= dd.clientWidth + 1;
function fitStart(dd, words, mark) {
  let n = words.length;
  const put = () => { dd.textContent = words.slice(0, n).join(" ") + (n < words.length ? " …" : mark); };
  for (put(); n > 1 && !fits(dd); put()) n--;
  return n;
}
function fitEnd(dd, words, mark, more) {
  let n = words.length;
  const put = () => { dd.textContent = (more || n < words.length ? "… " : "") + words.slice(-n).join(" ") + mark; };
  for (put(); n > 1 && !fits(dd); put()) n--;
}
async function preview() {
  const p = passage();
  if (!texts.has(p.surah)) texts.set(p.surah, fetch(`/q-${p.surah}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const ayahs = await texts.get(p.surah), now = passage();
  if (!ayahs) { texts.delete(p.surah); $("preview").hidden = true; return; }
  if (now.surah !== p.surah || now.from !== p.from || now.to !== p.to) return;      // the choice moved on while loading
  if (!ayahs[p.from - 1] || !ayahs[p.to - 1]) return;                               // still typing a number out of range
  await document.fonts?.ready;
  const first = ayahs[p.from - 1].split(" "), last = ayahs[p.to - 1].split(" ");
  const mark = (n) => ` \u06DD${arNum(n)}`, start = $("preview-start").querySelector("dd"), end = $("preview-end").querySelector("dd");
  $("preview").hidden = false; $("preview-end").hidden = false;
  const n = fitStart(start, first, mark(p.from));
  if (p.from !== p.to) fitEnd(end, last, mark(p.to), false);
  else if (n < first.length) fitEnd(end, first.slice(n), mark(p.to), true);
  else $("preview-end").hidden = true;
}
$("surah").onchange = () => fixPicker("surah");
for (const id of ["from", "to"]) {
  $(id).onchange = () => fixPicker(id);
  $(id).oninput = () => { $(id).value = $(id).value.replace(/[^0-9٠-٩۰-۹]/g, ""); if (typed($(id).value)) preview(); };
  $(id).onfocus = () => $(id).select();
  $(id).onkeydown = (e) => { if (e.key === "Enter") $(id).blur(); };
}
let resizing; addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(() => { if (me && !$("v-home").hidden && recState() === "idle") preview(); }, 150); });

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
  $("nav").hidden = !me || state === "recording";
  if (state === "idle" && surahs.length && !$("v-home").hidden) preview();        // the preview is sized when it is visible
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
  // The phone's own voice clean-up is off by default so the checker hears the raw microphone. On an iPhone that also
  // makes the recording very quiet. Opening the page with ?mic=voice turns the clean-up on, to compare the two.
  const voice = new URLSearchParams(location.search).get("mic") === "voice";
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: voice, noiseSuppression: voice, autoGainControl: true } }); }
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
// The models write sounds in their own alphabet. Compare what was expected with what was heard, symbol by symbol, and
// say each difference in plain words. When there are many differences the detail is noise, so the card says less.
const SHORT = { "\u064E": "fatha", "\u064F": "damma", "\u0650": "kasra" }, LONG = { "\u0627": "alif", "\u06E6": "ya", "\u06E5": "waw" };
const kindOf = (c) => (SHORT[c] ? "short" : LONG[c] ? "long" : /[\u0621-\u0626\u0628-\u063A\u0641-\u064A]/.test(c) ? "letter" : "other");
const sounds = (x) => [...(x ?? "").replace(/(.)\1+/g, "$1")].filter((c) => kindOf(c) !== "other");      // tajweed signs are not checked
function differences(expected, heard) {
  const a = sounds(expected), b = sounds(heard), d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const ops = [];
  for (let i = a.length, j = b.length; i || j;) {
    if (i && j && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j--; }
    else if (i && j && d[i][j] === d[i - 1][j - 1] + 1) { ops.unshift({ at: i - 1, e: a[i - 1], h: b[j - 1] }); i--; j--; }
    else if (i && d[i][j] === d[i - 1][j] + 1) { ops.unshift({ at: i - 1, e: a[i - 1] }); i--; }
    else { ops.unshift({ at: i, h: b[j - 1] }); j--; }
  }
  const before = (at) => { for (let i = at - 1; i >= 0; i--) if (kindOf(a[i]) === "letter") return a[i]; return null; };
  return { ops, before };
}
function hintsFor(m) {
  const h = T().hint;
  if (m.kind === "wrong word") return [h.other];
  if (!m.expectedSounds || !m.heardSounds) return [];
  let { ops, before } = differences(m.expectedSounds, m.heardSounds);
  // A long vowel is written as a short vowel plus a length sign, so a change of both is one change to the ear.
  // A letter dropped together with its own vowel is one dropped letter.
  const gone = (o) => o && o.e && !o.h, pair = (x, y) => gone(x) && gone(y) && y.at === x.at + 1 && [kindOf(x.e), kindOf(y.e)].sort().join() === "letter,short";
  ops = ops.filter((o, i) => !(SHORT[o.e] && (pair(o, ops[i + 1]) || pair(ops[i - 1], o))));
  ops = ops.filter((o, i) => { const n = ops[i + 1]; return !(o.e && SHORT[o.e] && n && n.at === o.at + 1 && n.e && LONG[n.e] && !!o.h === !!n.h); });
  if (!ops.length || ops.length > 2) return [h.generic];
  const out = [];
  for (const o of ops) {
    const ke = o.e && kindOf(o.e), kh = o.h && kindOf(o.h), c = before(o.at);
    if (ke === "letter" && kh === "letter") out.push(h.swap(o.h, o.e));
    else if (ke === "short" && kh === "short" && c) out.push(h.swapHar(T().har[SHORT[o.h]], T().har[SHORT[o.e]], c));
    else if (ke === "long" && kh === "long" && c) out.push(h.swapLong(T().long[LONG[o.h]], T().long[LONG[o.e]], c));
    else if (ke === "letter" && !o.h) out.push(h.drop(o.e));
    else if (ke === "short" && !o.h && c) out.push(h.dropHar(T().har[SHORT[o.e]], c));
    else if (ke === "long" && !o.h && c) out.push(h.dropLong(T().long[LONG[o.e]], c));
    else if (kh === "letter" && !o.e) out.push(h.extra(o.h));
    else return [h.generic];
  }
  return out;
}
const key = (a, w) => `${a}:${w}`;
function openResult(r) {
  current = r;
  current.marks = new Map(r.result.mistakes.map((m) => [key(m.ayah, m.word), m]));
  current.fb = new Map((r.feedback ?? []).map((f) => [key(f.ayah, f.word), f.verdict]));
  show("result");
  const audio = $("result-audio");
  audio.hidden = false; audio.src = r.localAudio ?? `/api/recordings/${r.id}/audio`;
  say("result-error");
  headResult();
}
function headResult() {                                  // everything on the result screen that is worded, so a language switch can redo it
  const r = current;
  $("result-title").textContent = passageName(r);
  $("result-meta").textContent = `${r.tester && !r.mine ? r.tester + " · " : ""}${when(r.createdAt)} · ${T().recorded(clock(r.result.timing?.audioSeconds ?? 0))}`;
  $("delete").parentElement.hidden = !r.mine;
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
  if (mark) d.append(...(mark.kind === "missed" ? [T().notHeard] : mark.kind === "added" ? [] : hintsFor(mark)).map((t) => el("li", { textContent: t })));
  d.hidden = !d.children.length;
  playLabel();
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
// The card covers the player, so it has its own button for the same recording.
function playLabel() { $("sheet-play").textContent = $("result-audio").paused ? "▶  " + T().listen : "❚❚  " + T().pause; }
$("sheet-play").onclick = () => { const a = $("result-audio"); a.paused ? a.play().catch(() => {}) : a.pause(); };
for (const ev of ["play", "pause", "ended"]) $("result-audio").addEventListener(ev, playLabel);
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
    ].map((c, i) => el("td", { textContent: i ? num(c) : c })))));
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
