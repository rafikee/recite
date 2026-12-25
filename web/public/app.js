const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const MAX_SECONDS = 300;
let me = null, surahs = [], current = null, selected = null;

// ---- Language -------------------------------------------------------------------------------------------------------
// Arabic counts: one, two, 3 to 10 with the plural, 11 and up with the singular.
const arCount = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${arNum(n)} ${few}` : `${arNum(n)} ${many}`);
const LETTERS = { ء: "همزة", أ: "همزة", إ: "همزة", ؤ: "همزة", ئ: "همزة", آ: "همزة", ب: "باء", ة: "تاء", ت: "تاء", ث: "ثاء", ج: "جيم", ح: "حاء", خ: "خاء", د: "دال", ذ: "ذال",
  ر: "راء", ز: "زاي", س: "سين", ش: "شين", ص: "صاد", ض: "ضاد", ط: "طاء", ظ: "ظاء", ع: "عين", غ: "غين", ف: "فاء", ق: "قاف", ك: "كاف", ل: "لام", م: "ميم", ن: "نون", ه: "هاء", و: "واو", ى: "ألف", ي: "ياء" };
const STR = {
  en: {
    brand: "Recite", switchTo: "العربية", results: "Results", about: "About", back: "‹ Back",
    loginTitle: "Recite from memory, then see which words to look at again.", passcode: "Your passcode",
    notice1: "<strong>Before you start.</strong> The results come from AI models and can be wrong: a correct word may be flagged, and a real mistake may be missed. This is a practice aid, not a replacement for a teacher.",
    notice2: "Your recordings are saved for this test so the checker can be measured, and all of them are deleted when the test ends. You can delete any of yours at any time.",
    understand: "I understand, continue", surah: "Surah", from: "From", to: "To", starts: "Start", ends: "End",
    start: "Start reciting", stop: "Stop", again: "Record again", check: "Check it", checking: "Checking…",
    slow: "Still checking. A long recording takes longer.", yours: "Your recordings",
    reciting: (p) => `Reciting ${p}`, recHint: "Press Stop when you finish.", reviewHint: "Listen if you like, then send it to be checked.",
    ready: "Checker is ready", waking: "Checker is getting ready, about 10 seconds", asleep: "Starting the checker…",
    offline: "The checker is stopped right now. Try again later.", busy: "Checker is busy with another recording",
    noRecorder: "This browser cannot record audio. Try Safari or Chrome.",
    micBlocked: "The microphone is blocked. Allow microphone access for this site in your browser settings, then try again.",
    noConnection: "No connection. Check your internet and try again.", wrong: "Something went wrong.",
    marked: (n) => (n ? `${n} flagged` : "nothing flagged"), needsScoring: "To confirm",
    dur: (s) => { s = Math.max(1, Math.floor(s)); const m = Math.floor(s / 60), r = s % 60; return [m ? `${m} min` : "", r ? `${r} sec` : ""].filter(Boolean).join(" "); },
    wordsMarked: (n) => `${n} word${n > 1 ? "s" : ""} to look at again`, clean: "No mistakes found",
    outcome: (m, f) => `Confirmed mistakes: ${m} · False alarms: ${f}`,
    stoppedEarly: "You stopped before the end of the passage, so the grey words were not checked.",
    hintScored: "Confirmed. You can still change your answers.",
    hintMarks: "Tap each coloured word and confirm whether you made a mistake on it. If you made a mistake on a word that is not coloured, tap it too.",
    hintClean: "If you did make a mistake on a word, tap it. Then press Done.",
    unclear: "Most of this recording was flagged, so it was probably unclear or too fast.", redoThis: "Record it again",
    done: "Done", scoreNext: (n) => `Next word (${n} left)`,
    del: "Delete recording", delAgain: "Tap again to confirm", close: "Close",
    later: "Finish later", backHome: "Back to recordings",
    timeLeft: (t) => `${t} left, then it stops by itself`,
    kMissed: "Word not heard", kAdded: "Extra word", kWord: "Wrong word", kTashkil: "Wrong vowel", kSound: "Wrong letter", kUnclear: "Unclear pronunciation",
    youReported: "You reported a mistake here", notMarked: "Nothing flagged on this word", notHeard: "This word was not heard.",
    q: "Did you make a mistake on this word?", right: "Yes, I did", falseAlarm: "No, I said it correctly",
    listen: "Listen", pause: "Pause", letter: (c) => c,
    har: { fatha: "fatha", damma: "damma", kasra: "kasra" }, long: { alif: "long a (ا)", ya: "long ee (ي)", waw: "long oo (و)" },
    hint: {
      swap: (h, e) => `Heard ${h} in place of ${e}.`, swapHar: (h, e, c) => `Heard a ${h} in place of the ${e} on\u00A0${c}.`,
      swapLong: (h, e, c) => `Heard a ${h} in place of the ${e} after\u00A0${c}.`, drop: (e) => `Did not hear ${e}.`,
      dropHar: (e, c) => `Did not hear the ${e} on\u00A0${c}.`, dropLong: (e, c) => `Did not hear the ${e} after\u00A0${c}.`,
      extra: (h) => `Heard an extra ${h}.`, generic: "This word was not heard clearly.", other: "A different word was heard in its place.",
    },
    iMissed: "I made a mistake on this word", iMissedSub: "The checker did not flag it", reported: "Reported", undo: "Tap to undo",
    adminTitle: "Results by participant",
    adminHint: "Only confirmed recordings count. Caught is mistakes the checker flagged and the participant confirmed.",
    cols: ["Participant", "Recordings", "Confirmed", "Minutes", "Caught", "Missed", "False alarms", "Caught %", "False alarms per 5 min", "Avg wait"],
    testers: "Participants", allRecordings: "All recordings", newTester: "New participant's name", makePasscode: "Make passcode", owner: "Owner",
    added: (d) => `Added ${d}`, revoke: "Revoke passcode", revokeAgain: "Tap again to revoke",
    passcodeFor: (n) => `Passcode for ${n}: `, shownOnce: "It is shown only this once, so send it to them now.",
    aboutTitle: "About this test", signOut: "Sign out", credits: "Sources and licenses",
    aboutBody: [
      "You recite a passage from memory. Two AI models listen to the recording, and words that sounded wrong, missing or added are coloured. It checks words, letters and vowels. It does not check tajweed.",
      "<strong>The results come from AI and can be wrong.</strong> A flagged word may have been right, and a real mistake may be missed. This is a practice aid, not a replacement for a teacher.",
      "Recordings are saved for this test so the checker can be measured, and all of them are deleted when it ends. You can delete any of yours from its result page.",
      "After each check, please tap each coloured word to confirm whether you made a mistake, tap any word you got wrong that was not coloured, and press Done. That confirmation is the whole point of the test.",
    ],
    creditsText: 'Recitation models: <a href="https://github.com/yazinsai/tilawa" rel="noopener">Tilawa</a> (MIT license) and <a href="https://pypi.org/project/quran-muaalem/" rel="noopener">Quran Muaalem</a> by Abdullah Aml (QML 1.0 license).<br>Quran text: <a href="https://tanzil.net" rel="noopener">Tanzil</a>.<br>Typefaces: Amiri Quran and IBM Plex Sans Arabic (SIL Open Font License).',
    server: {},
  },
  ar: {
    brand: "تلاوة", switchTo: "English", results: "النتائج", about: "عن التجربة", back: "› رجوع",
    loginTitle: "سمِّع من حفظك، واعرف الكلمات التي تحتاج إلى مراجعة.", passcode: "رمز الدخول",
    notice1: "<strong>قبل أن تبدأ.</strong> النتائج من نماذج ذكاء اصطناعي وقد تخطئ: قد تنبّه على كلمة صحيحة، وقد يفوتها خطأ. هذه وسيلة للتدرّب وليست بديلاً عن المعلّم.",
    notice2: "تُحفظ تسجيلاتك خلال هذه التجربة لقياس دقة المصحّح، وتُحذف كلها عند انتهائها. ويمكنك حذف أيّ تسجيل لك في أيّ وقت.",
    understand: "فهمت، ادخل", surah: "السورة", from: "من الآية", to: "إلى الآية", starts: "البداية", ends: "النهاية",
    start: "ابدأ التسميع", stop: "إيقاف", again: "أعد التسجيل", check: "صحِّح تلاوتي", checking: "جارٍ التصحيح…",
    slow: "ما زال التصحيح جارياً، قد يستغرق التسجيل الطويل وقتاً أكثر.", yours: "تسجيلاتك",
    reciting: (p) => `تسميع ${p}`, recHint: "اضغط «إيقاف» عند الانتهاء.", reviewHint: "استمع إن شئت، ثم أرسل التسجيل للتصحيح.",
    ready: "المصحّح جاهز", waking: "المصحّح يستعدّ، نحو ١٠ ثوانٍ", asleep: "جارٍ تشغيل المصحّح…",
    offline: "المصحّح متوقف الآن. حاول لاحقاً.", busy: "المصحّح مشغول بتسجيل آخر",
    noRecorder: "هذا المتصفح لا يستطيع تسجيل الصوت. جرّب Safari أو Chrome.",
    micBlocked: "الميكروفون محجوب. اسمح لهذا الموقع باستخدام الميكروفون من إعدادات المتصفح ثم حاول مرة أخرى.",
    noConnection: "لا يوجد اتصال. تحقق من الإنترنت وحاول مرة أخرى.", wrong: "حدث خطأ ما.",
    marked: (n) => (n ? arCount(n, "ملاحظة واحدة", "ملاحظتان", "ملاحظات", "ملاحظة") : "بلا ملاحظات"), needsScoring: "بانتظار تأكيدك",
    dur: (s) => { s = Math.max(1, Math.floor(s)); const m = Math.floor(s / 60), r = s % 60, M = m ? arCount(m, "دقيقة", "دقيقتان", "دقائق", "دقيقة") : "", S = r ? arCount(r, "ثانية واحدة", "ثانيتان", "ثوانٍ", "ثانية") : ""; return M && S ? `${M} و${S}` : M || S; },
    wordsMarked: (n) => arCount(n, "كلمة واحدة تحتاج", "كلمتان تحتاجان", "كلمات تحتاج", "كلمة تحتاج") + " إلى مراجعة", clean: "لم نجد أخطاء",
    outcome: (m, f) => `الأخطاء المؤكَّدة: ${num(m)} · التنبيهات الخاطئة: ${num(f)}`,
    stoppedEarly: "توقفتَ قبل نهاية المقطع، والكلمات الرمادية لم تُصحَّح.",
    hintScored: "تم التأكيد. يمكنك تغيير إجاباتك متى شئت.",
    hintMarks: "اضغط على كل كلمة ملوّنة وأكّد: هل أخطأتَ فيها؟ وإن أخطأتَ في كلمة لم تُلوَّن فاضغط عليها.",
    hintClean: "إن أخطأتَ في كلمة فاضغط عليها، ثم اضغط «انتهيت».",
    unclear: "معظم كلمات هذا التسجيل عليها ملاحظات، فلعلّه غير واضح أو سريع جداً.", redoThis: "أعد التسجيل",
    done: "انتهيت", scoreNext: (n) => `الكلمة التالية (بقي ${num(n)})`,
    del: "حذف التسجيل", delAgain: "اضغط ثانيةً لتأكيد الحذف", close: "إغلاق",
    later: "أكمل لاحقاً", backHome: "العودة إلى التسجيلات",
    timeLeft: (t) => `بقي ${t} ثم يتوقف التسجيل تلقائياً`,
    kMissed: "كلمة لم تُسمع", kAdded: "كلمة زائدة", kWord: "كلمة خاطئة", kTashkil: "خطأ في الحركة", kSound: "خطأ في حرف", kUnclear: "نطق غير واضح",
    youReported: "أبلغتَ عن خطأ هنا", notMarked: "لا ملاحظة على هذه الكلمة", notHeard: "لم تُسمع هذه الكلمة.",
    q: "هل أخطأتَ في هذه الكلمة؟", right: "نعم، أخطأتُ", falseAlarm: "لا، قرأتُها صحيحة",
    listen: "استمع", pause: "إيقاف مؤقت", letter: (c) => LETTERS[c] ?? c,
    har: { fatha: "فتحة", damma: "ضمة", kasra: "كسرة" }, long: { alif: "الألف", ya: "الياء", waw: "الواو" },
    hint: {
      swap: (h, e) => `سُمعت ${h} بدل ال${e}.`, swapHar: (h, e, c) => `سُمعت ${h} بدل ال${e} على ال${c}.`,
      swapLong: (h, e, c) => `سُمع مدّ ب${h} بدل المدّ ب${e} بعد ال${c}.`, drop: (e) => `لم تُسمع ال${e}.`,
      dropHar: (e, c) => `لم تُسمع ${e} ال${c}.`, dropLong: (e, c) => `لم يُسمع مدّ ${e} بعد ال${c}.`,
      extra: (h) => `سُمعت ${h} زائدة.`, generic: "لم تُسمع هذه الكلمة بوضوح.", other: "سُمعت كلمة أخرى مكانها.",
    },
    iMissed: "أخطأتُ في هذه الكلمة", iMissedSub: "ولم ينبّه عليها المصحّح", reported: "تم الإبلاغ", undo: "اضغط للتراجع",
    adminTitle: "النتائج حسب المشارك",
    adminHint: "تُحتسب فقط التسجيلات التي تم تأكيدها. «المكتشَف» هو الأخطاء التي نبّه عليها المصحّح وأكّدها المشارك.",
    cols: ["المشارك", "التسجيلات", "المؤكَّدة", "الدقائق", "المكتشَف", "الفائت", "تنبيهات خاطئة", "نسبة الاكتشاف", "تنبيهات خاطئة لكل ٥ دقائق", "متوسط الانتظار"],
    testers: "المشاركون", allRecordings: "كل التسجيلات", newTester: "اسم المشارك الجديد", makePasscode: "أنشئ رمزاً", owner: "المالك",
    added: (d) => `أُضيف ${d}`, revoke: "إلغاء الرمز", revokeAgain: "اضغط مرة أخرى للإلغاء",
    passcodeFor: (n) => `رمز ${n}: `, shownOnce: "يظهر هذه المرة فقط، فأرسله إليه الآن.",
    aboutTitle: "عن هذه التجربة", signOut: "تسجيل الخروج", credits: "المصادر والتراخيص",
    aboutBody: [
      "تسمِّع مقطعاً من حفظك، فيستمع نموذجان من الذكاء الاصطناعي إلى التسجيل، وتُلوَّن الكلمات التي سُمعت خطأً أو سقطت أو زِيدت. يُصحَّح نطق الكلمات والحروف والحركات، ولا تُصحَّح أحكام التجويد.",
      "<strong>النتائج من الذكاء الاصطناعي وقد تخطئ.</strong> قد يُنبَّه على كلمة صحيحة، وقد يفوته خطأ حقيقي. هذه وسيلة للتدرّب وليست بديلاً عن المعلّم.",
      "تُحفظ التسجيلات خلال هذه التجربة لقياس دقة المصحّح، وتُحذف كلها عند انتهائها. ويمكنك حذف أيّ تسجيل لك من صفحة نتيجته.",
      "بعد كل تصحيح، اضغط على كل كلمة ملوّنة وأكّد هل أخطأتَ فيها، واضغط على أيّ كلمة أخطأتَ فيها ولم تُلوَّن، ثم اضغط «انتهيت». هذا التأكيد هو الغاية من التجربة.",
    ],
    creditsText: 'نموذجا التلاوة:<br><a href="https://github.com/yazinsai/tilawa" rel="noopener"><bdi>Tilawa</bdi></a> برخصة <bdi>MIT</bdi><br><a href="https://pypi.org/project/quran-muaalem/" rel="noopener"><bdi>Quran Muaalem</bdi></a> لعبد الله أمل، برخصة <bdi>QML 1.0</bdi><br>نص القرآن: <a href="https://tanzil.net" rel="noopener"><bdi>Tanzil</bdi></a><br>الخطّان، وكلاهما برخصة <bdi>SIL</bdi> المفتوحة:<br><bdi>Amiri Quran</bdi><br><bdi>IBM Plex Sans Arabic</bdi>',
    server: {
      "That passcode is not right.": "رمز الدخول غير صحيح.", "Too many tries. Wait a few minutes.": "محاولات كثيرة. انتظر بضع دقائق.",
      "Enter your passcode first.": "أدخل رمز الدخول أولاً.", "That recording is too large.": "التسجيل كبير جداً.",
      "Pick a passage first.": "اختر مقطعاً أولاً.", "The checker is busy. Try again in a minute.": "المصحّح مشغول. حاول بعد دقيقة.",
      "Nothing was recorded.": "لم يُسجَّل شيء.", "The check failed. Try recording again.": "تعذّر التصحيح. أعد التسجيل.",
      "That recording is gone.": "هذا التسجيل لم يعد موجوداً.", "Could not delete it right now. Try again later.": "تعذّر الحذف الآن. حاول لاحقاً.",
      "The audio is not available.": "الصوت غير متاح.", "Give the tester a name.": "أدخل اسم المشارك.",
      "The checker is offline right now. Your recording was not sent. Try again later.": "المصحّح متوقف الآن ولم يُرسَل تسجيلك. حاول لاحقاً.",
      "Something went wrong.": "حدث خطأ ما.",
    },
  },
};
let lang = localStorage.getItem("lang") === "en" ? "en" : "ar";      // Arabic unless the reader chose English
const T = () => STR[lang];
const STATIC = { "#lang": "switchTo", "#nav-admin": "results", "#nav-about": "about", "#v-login h1": "loginTitle", "label[for=passcode]": "passcode",
  "#login-form button": "understand", "label[for=surah]": "surah", "label[for=from]": "from", "label[for=to]": "to", "#redo": "again", "#check": "check",
  "#history-wrap h2": "yours", "#sheet-close": "close", "#later": "later", "#v-admin h1": "adminTitle", "#rec-hint": "recHint", "#review-hint": "reviewHint",
  "#unclear-text": "unclear", "#unclear-redo": "redoThis", "#sheet-q": "q", "#admin-hint": "adminHint", "#h-testers": "testers",
  "#h-recent": "allRecordings", "#tester-form button": "makePasscode", "#v-about h1": "aboutTitle", "#h-credits": "credits", "#logout": "signOut",
  "#preview-start dt": "starts", "#preview-end dt": "ends" };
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
// Clock times keep 0:02 digits in both languages: the Arabic zero is a dot, so ٠:٠٢ reads as dots and a colon.
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
// In Arabic a range is written with a word, because "1–2" flips to "2–1" inside right-to-left text.
const passageName = (r, long) => { const s = surahs[r.surah - 1];
  return lang === "ar" ? `سورة ${s?.ar ?? num(r.surah)}${r.fromAyah === r.toAyah ? `، الآية ${num(r.fromAyah)}` : long ? `، من الآية ${num(r.fromAyah)} إلى ${num(r.toAyah)}` : ` ${num(r.fromAyah)} إلى ${num(r.toAyah)}`}`
    : `${s?.en ?? "Surah " + r.surah} ${r.fromAyah === r.toAyah ? r.fromAyah : r.fromAyah + "–" + r.toAyah}`; };
const when = (iso) => new Date(iso).toLocaleString(lang === "ar" ? "ar-u-nu-arab" : "en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

// ---- Views ----------------------------------------------------------------------------------------------------------
function show(view) {
  for (const v of document.querySelectorAll(".view")) v.hidden = v.id !== "v-" + view;
  $("nav").hidden = !me;
  $("nav-admin").hidden = !me?.admin;
  closeSheet();
  if (view !== "result") { $("result-audio").pause(); }
  armed = 0; $("delete").textContent = T().del;            // a half-confirmed delete never carries over to another recording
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
let rec = null, chunks = [], stream = null, startedAt = 0, tick = null, blob = null, wake = null, recordedSeconds = 0;
const recState = () => $("recorder").dataset.state;
function setRec(state) {
  $("recorder").dataset.state = state;
  $("picker").hidden = state !== "idle";
  $("history-wrap").hidden = state !== "idle" || !$("history").children.length;
  $("engine-status").hidden = state !== "idle";
  $("timer").hidden = $("reciting-label").hidden = $("rec-hint").hidden = state !== "recording";
  if (state !== "recording") { $("time-left").hidden = true; $("timer").classList.remove("low"); }
  $("record").hidden = state === "review" || state === "checking";
  $("record-label").textContent = state === "recording" ? T().stop : T().start;
  $("review").hidden = state !== "review";
  if (state === "review") paintReviewPlayer();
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
  // The phone's own voice clean-up stays off so the checker hears the raw microphone: recordings made with it on got
  // more false marks. On an iPhone that also makes the recording very quiet, which loudPreview() makes up for.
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
    loudPreview(blob);
    recordedSeconds = (Date.now() - startedAt) / 1000;
    const p = passage();
    $("review-title").textContent = passageName({ surah: p.surah, fromAyah: p.from, toAyah: p.to });
    $("review-meta").textContent = T().dur(recordedSeconds);
    setRec("review");
  };
  rec.start(1000);
  startedAt = Date.now();
  const p = passage();
  $("reciting-label").textContent = T().reciting(passageName({ surah: p.surah, fromAyah: p.from, toAyah: p.to }, true));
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
// What the microphone gave can be 30 dB under a normal recording, so the listen-before-sending player gets a copy
// brought up to a speaking level. The recording that is sent stays untouched. If any step fails the quiet one plays.
async function loudPreview(of) {
  try {
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext, RATE = 44100;
    const data = await new Promise(async (ok, fail) => {       // the promise form is missing in older Safari
      const p = new Off(1, 1, RATE).decodeAudioData(await of.arrayBuffer(), ok, fail); p?.then?.(ok, fail);
    });
    const x = data.getChannelData(0), n = Math.floor(data.sampleRate / 20), levels = [];
    for (let i = 0; i + n <= x.length; i += n) { let e = 0; for (let j = i; j < i + n; j++) e += x[j] * x[j]; levels.push(Math.sqrt(e / n)); }
    levels.sort((a, b) => a - b);
    const voice = levels[Math.floor(levels.length * 0.9)] || 0;          // the level of the louder moments, which are the voice
    const gain = Math.min(100, 0.1 / Math.max(voice, 1e-5));             // aim near -20 dB, and never more than 40 dB up
    if (gain < 1.5) return;
    const ctx = new Off(1, Math.ceil(data.duration * RATE), RATE), src = ctx.createBufferSource();
    const hp = ctx.createBiquadFilter(), g = ctx.createGain(), lim = ctx.createDynamicsCompressor();
    src.buffer = data; hp.type = "highpass"; hp.frequency.value = 80; g.gain.value = gain;
    lim.threshold.value = -8; lim.knee.value = 4; lim.ratio.value = 20; lim.attack.value = 0.003; lim.release.value = 0.15;
    src.connect(hp); hp.connect(g); g.connect(lim); lim.connect(ctx.destination); src.start();
    const y = (await ctx.startRendering()).getChannelData(0), wav = new DataView(new ArrayBuffer(44 + y.length * 2));
    const put = (at, text) => [...text].forEach((c, i) => wav.setUint8(at + i, c.charCodeAt(0)));
    put(0, "RIFF"); wav.setUint32(4, 36 + y.length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true); wav.setUint32(24, RATE, true); wav.setUint32(28, RATE * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
    put(36, "data"); wav.setUint32(40, y.length * 2, true);
    for (let i = 0; i < y.length; i++) wav.setInt16(44 + i * 2, Math.max(-1, Math.min(1, y[i])) * 32767, true);
    const a = $("playback");
    if (blob !== of || !a.paused || a.currentTime > 0) return;           // they recorded again, or are already listening
    const quiet = a.src; a.src = URL.createObjectURL(new Blob([wav], { type: "audio/wav" })); URL.revokeObjectURL(quiet);
  } catch {}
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
    r.mine = true;
    URL.revokeObjectURL($("playback").src); $("playback").removeAttribute("src");
    blob = null; setRec("idle");
    openResult(r);
  } catch (err) { setRec("review"); say("home-error", err.message); }
  finally { clearTimeout(slow); }
};

// ---- History --------------------------------------------------------------------------------------------------------
const rowFor = (r, showTester) => el("li", {}, el("button", { className: "item", type: "button", onclick: () => loadResult(r.id) },
  el("span", {}, passageName(r), el("span", { className: "sub", textContent: `${showTester ? r.tester + " · " : ""}${when(r.createdAt)} · ${T().marked(r.marked).replaceAll(" ", "\u00A0")}` })),
  r.scoredAt ? el("span", { className: "go", textContent: lang === "ar" ? "‹" : "›", ariaHidden: "true" }) : el("span", { className: "tag", textContent: T().needsScoring })));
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
  const hs = hintsFor(m); if (!hs.length || hs[0] === T().hint.generic) return T().kUnclear;      // no detail to give, so no claim about what kind it was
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
    const L = T().letter, ke = o.e && kindOf(o.e), kh = o.h && kindOf(o.h), b = before(o.at), c = b && L(b);
    if (ke === "letter" && kh === "letter") out.push(h.swap(L(o.h), L(o.e)));
    else if (ke === "short" && kh === "short" && c) out.push(h.swapHar(T().har[SHORT[o.h]], T().har[SHORT[o.e]], c));
    else if (ke === "long" && kh === "long" && c) out.push(h.swapLong(T().long[LONG[o.h]], T().long[LONG[o.e]], c));
    else if (ke === "letter" && !o.h) out.push(h.drop(L(o.e)));
    else if (ke === "short" && !o.h && c) out.push(h.dropHar(T().har[SHORT[o.e]], c));
    else if (ke === "long" && !o.h && c) out.push(h.dropLong(T().long[LONG[o.e]], c));
    else if (kh === "letter" && !o.e) out.push(h.extra(L(o.h)));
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
  $("result-audio").src = `/api/recordings/${r.id}/audio`;       // the checker's copy, which is at a normal loudness
  say("result-error");
  headResult();
}
function headResult() {                                  // everything on the result screen that is worded, so a language switch can redo it
  const r = current;
  $("result-title").textContent = passageName(r);
  $("result-meta").textContent = `${r.tester && !r.mine ? r.tester + " · " : ""}${when(r.createdAt)} · ${T().dur(r.result.timing?.audioSeconds ?? 0)}`;
  paintResultPlayer();
  $("delete").parentElement.hidden = !r.mine;
  draw();
}
function draw() {
  const r = current, stop = r.result.stoppedEarlyAt;
  let unsaid = false, said = 0;
  const kids = [];
  for (const a of r.result.ayahs) {
    a.words.forEach((text, i) => {
      const w = i + 1, k = key(a.ayah, w), mark = r.marks.get(k), v = r.fb.get(k);
      if (stop && a.ayah === stop.ayah && w === stop.word) unsaid = true;
      if (!unsaid) said++;
      const cls = ["w", mark ? (v === "right" ? "right" : v === "false_alarm" ? "false" : "flag") : v === "missed" ? "missed" : unsaid ? "unsaid" : "", selected === k ? "sel" : ""].join(" ");
      kids.push(el("span", { className: cls, textContent: text, role: "button", tabIndex: 0, onclick: () => openSheet(a.ayah, w, text) }), " ");
    });
    kids.push(el("span", { className: "end", textContent: `\u06DD${arNum(a.ayah)}` }), " ");
  }
  $("mushaf").replaceChildren(...kids);
  const n = r.marks.size, left = [...r.marks.keys()].filter((k) => !r.fb.has(k)).length;
  const v = $("result-verdict"), verdicts = [...r.fb.values()], mistakes = verdicts.filter((x) => x === "right" || x === "missed").length;
  // Before confirming: how many words to look at. After: how it came out.
  v.className = "verdict" + (r.scoredAt ? (mistakes ? " done" : " clean") : n ? "" : " clean");
  v.textContent = r.scoredAt ? (mistakes || n ? T().outcome(mistakes, verdicts.filter((x) => x === "false_alarm").length) : T().clean) : n ? T().wordsMarked(n) : T().clean;
  $("result-unclear").hidden = !(r.mine && !r.scoredAt && n >= 5 && n > said / 2);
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
  $("sheet-kind").classList.toggle("plain", !mark);
  $("sheet-kind").textContent = mark ? kindLabel(mark) : v === "missed" ? T().youReported : T().notMarked;
  const d = $("sheet-detail"); d.replaceChildren();
  if (mark) d.append(...(mark.kind === "missed" ? [T().notHeard] : mark.kind === "added" ? [] : hintsFor(mark).length ? hintsFor(mark) : [T().hint.generic]).map((t) => el("li", { textContent: t })));
  d.hidden = !d.children.length;
  playLabel();
  const b = $("sheet-buttons"); b.replaceChildren();
  const pick = (verdict, cls, label, sub) => el("button", { type: "button", className: `pick ${cls}${v === verdict ? " on" : ""}`, onclick: () => setVerdict(ayah, word, text, v === verdict ? null : verdict) }, label, ...(sub ? [el("small", { textContent: sub })] : []));
  $("sheet-q").hidden = !(r.mine && mark);
  if (r.mine && mark) b.append(pick("right", "right", T().right), pick("false_alarm", "false", T().falseAlarm));
  else if (r.mine) b.append(pick("missed", "missed", v === "missed" ? T().reported : T().iMissed, v === "missed" ? T().undo : T().iMissedSub));
  $("sheet").hidden = false;
  document.body.classList.add("sheet-open");
  draw();
  document.querySelector(".w.sel")?.scrollIntoView({ block: "start", behavior: "smooth" });   // keep the word clear of the sheet
}
function closeSheet() { selected = null; $("sheet").hidden = true; document.body.classList.remove("sheet-open"); if (current && !$("v-result").hidden) draw(); }
$("sheet-close").onclick = closeSheet;
// The card covers the player, so it has its own button for the same recording.
function playLabel() { $("sheet-play").textContent = $("result-audio").paused ? T().listen : T().pause; }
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
// One player for both screens: a button, a bar and the time. Some browsers report no length for a fresh recording,
// so each player is given the length the page already knows.
function wirePlayer(box, audio, known) {
  const btn = box.querySelector(".play"), bar = box.querySelector("input"), time = box.querySelector(".ptime");
  const dur = () => (isFinite(audio.duration) && audio.duration > 0 ? audio.duration : known() || 0);
  const paint = () => {
    btn.dataset.state = audio.paused ? "play" : "pause"; btn.setAttribute("aria-label", audio.paused ? T().listen : T().pause);
    const d = dur(), at = Math.min(audio.currentTime || 0, d || Infinity);
    bar.value = d ? Math.round((1000 * at) / d) : 0; time.textContent = `${clock(at)} / ${clock(d)}`;
  };
  btn.onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
  bar.oninput = () => { const d = dur(); if (d) audio.currentTime = (d * bar.value) / 1000; };
  for (const ev of ["play", "pause", "ended", "timeupdate", "loadedmetadata", "durationchange", "emptied"]) audio.addEventListener(ev, paint);
  return paint;
}
const paintResultPlayer = wirePlayer($("result-player"), $("result-audio"), () => current?.result.timing?.audioSeconds);
const paintReviewPlayer = wirePlayer($("review-player"), $("playback"), () => recordedSeconds);
$("unclear-redo").onclick = () => {            // back to the picker with the same passage chosen
  $("surah").value = current.surah; $("from").value = current.fromAyah; $("to").value = current.toAyah; fixPicker(); show("home");
};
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
  $("summary").replaceChildren(...testers.filter((t) => !t.revokedAt || t.recordings).map((t) => {
    const cells = [t.recordings, t.scored, (t.scoredSeconds / 60).toFixed(1), t.caught, t.missed, t.falseAlarms, pct(t.caught, t.caught + t.missed),
      t.scoredSeconds ? (t.falseAlarms / (t.scoredSeconds / 300)).toFixed(1) : "–", t.recordings ? t.avgWait.toFixed(1) + " s" : "–"];
    return el("div", {}, el("h3", { textContent: t.name }), el("dl", {}, ...cells.flatMap((c, i) => [el("dt", { textContent: head[i + 1] }), el("dd", { textContent: num(c), dir: "ltr" })])));
  }));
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
