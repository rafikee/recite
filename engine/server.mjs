// Recitation check engine. Runs on the Mac mini and is reached only over Tailscale, by the web app on the Pi.
// Tilawa (ONNX) runs in this process. Muaalem (PyTorch) runs in a child process that is started on demand and
// killed after it has been idle, so its memory goes back to the machine. One check runs at a time.
import { createTilawa, readWav } from "@tilawa/core/node";
import { execFile, spawn } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile, readdir, rename } from "node:fs/promises";
import { createInterface } from "node:readline";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const env = (k, d) => process.env[k] ?? d;
const HOST = env("RECITE_HOST", "127.0.0.1");
const PORT = Number(env("RECITE_PORT", 8787));
const MODELS = env("RECITE_MODELS", path.join(homedir(), "recite-checker"));
const DATA = env("RECITE_DATA", path.join(homedir(), "recite-data"));
const MARGIN = Number(env("RECITE_MARGIN", 8));
const IDLE_MS = Number(env("MUAALEM_IDLE_MIN", 15)) * 60_000;
const MAX_SECONDS = Number(env("RECITE_MAX_SECONDS", 300));
const MAX_BYTES = 40 * 1024 * 1024;
const MAX_WAITING = 4;
const FFMPEG = env("FFMPEG", "/opt/homebrew/bin/ffmpeg");
const TOKEN = (await readFile(env("RECITE_TOKEN_FILE", path.join(DATA, "engine-token")), "utf8")).trim();
if (TOKEN.length < 24) throw new Error("engine token is missing or too short");
const REC = path.join(DATA, "recordings");
await mkdir(REC, { recursive: true });

const log = (...a) => console.log(new Date().toISOString(), ...a);
const TILAWA_REPORTED = new Set(["wrong_word", "omitted_word", "added_word", "skipped_passage", "short_vowel"]);
const EXT = { "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/webm": "webm", "audio/ogg": "ogg",
  "audio/wav": "wav", "audio/x-wav": "wav", "audio/mpeg": "mp3", "video/mp4": "m4a", "video/webm": "webm" };
const MIME = { m4a: "audio/mp4", aac: "audio/aac", webm: "audio/webm", ogg: "audio/ogg", wav: "audio/wav", mp3: "audio/mpeg" };

// ---- Tilawa -------------------------------------------------------------------------------------------------------
const tilawa = await createTilawa({ tier: "full", telemetry: false, cacheDir: path.join(MODELS, "cache") });
log("tilawa loaded", tilawa.model.id);

async function runTilawa(wav, passage) {
  const t = performance.now();
  const { samples, sampleRate } = await readWav(wav);
  const s = tilawa.startMemorization(passage, { pronunciation: true, minConfidence: 0.6 });
  const last = new Map();
  let place = null;
  s.subscribe((e) => {
    if (e.type === "checker") last.set(e.id, e);
    if (e.type === "position" && e.state === "locked") place = e.observed[0]?.word ?? place;
  });
  try {
    for (let k = 0; k < samples.length; k += 4800) await s.pushAudio(samples.subarray(k, k + 4800), sampleRate);
    await s.end();
  } finally { s.dispose(); }
  const events = [...last.values()].map(({ errorClass, location, state, expected, observed, confidence }) =>
    ({ errorClass, location, state, expected, observed, confidence }));
  return { events, lastPlace: place, seconds: (performance.now() - t) / 1000, audioSeconds: samples.length / sampleRate };
}

// ---- Muaalem child ------------------------------------------------------------------------------------------------
let child = null, idleTimer = null, seq = 0;
const waiting = new Map();

function startMuaalem() {
  if (child) return child.ready;
  const proc = spawn(path.join(MODELS, "venv/bin/python"), ["-u", path.join(here, "muaalem_worker.py")], {
    stdio: ["pipe", "pipe", "inherit"],
    env: { ...process.env, MUAALEM_MODEL: env("MUAALEM_MODEL", path.join(MODELS, "muaalem-float16")), PYTHONWARNINGS: "ignore", RECITE_MARGIN: String(MARGIN) },
  });
  const me = { proc, state: "loading", ready: null, since: Date.now() };
  me.ready = new Promise((ok, fail) => { me.ok = ok; me.fail = fail; });
  me.ready.catch(() => {});
  createInterface({ input: proc.stdout }).on("line", (line) => {
    let m; try { m = JSON.parse(line); } catch { return; }
    if (m.ready) { me.state = "loaded"; log(`muaalem loaded in ${m.loadSeconds}s on ${m.device} ${m.dtype}`); me.ok(); return; }
    const w = waiting.get(m.id);
    if (w) { waiting.delete(m.id); m.ok ? w.ok(m) : w.fail(new Error(m.error)); }
  });
  proc.on("exit", (code, sig) => {
    log(`muaalem exited code=${code} signal=${sig}`);
    if (child === me) child = null;
    me.fail(new Error("muaalem worker exited while loading"));
    for (const [id, w] of waiting) { waiting.delete(id); w.fail(new Error("muaalem worker exited")); }
  });
  child = me;
  touch();
  return me.ready;
}

function touch() {
  clearTimeout(idleTimer);
  if (IDLE_MS > 0) idleTimer = setTimeout(() => {
    if (child && !busy) { log("muaalem idle, unloading"); child.proc.kill("SIGTERM"); } else touch();
  }, IDLE_MS);
}

async function runMuaalem(wav, passage) {
  for (let attempt = 0; ; attempt++) {
    try {
      await startMuaalem();
      const id = ++seq;
      const reply = new Promise((ok, fail) => waiting.set(id, { ok, fail }));
      child.proc.stdin.write(JSON.stringify({ id, wav, ...passage }) + "\n");
      return await reply;
    } catch (e) {
      if (attempt || !/exited/.test(e.message)) throw e;
      log("muaalem failed, starting it again:", e.message);
    }
  }
}

// ---- The combined check ---------------------------------------------------------------------------------------------
const LATIN = { a: "َ", i: "ِ", u: "ُ", A: "ا", I: "ي", U: "و" };
const arabic = (s) => (s ?? "").replace(/[A-Za-z]/g, (c) => LATIN[c] ?? "");

function combine(passage, t, m) {
  const marks = new Map(), ignored = [];
  const inPassage = (l) => l && l.surah === passage.surah && l.ayah >= passage.fromAyah && l.ayah <= passage.toAyah;
  const mark = (ayah, word, note) => {
    const k = `${ayah}:${word}`;
    if (!marks.has(k)) marks.set(k, { ayah, word, sources: [], notes: [] });
    const x = marks.get(k);
    if (!x.sources.includes(note.source)) x.sources.push(note.source);
    x.notes.push(note);
  };
  for (const e of t.events) {
    const note = { source: "tilawa", kind: e.errorClass, expected: arabic(e.expected), heard: arabic(e.observed),
      confidence: +e.confidence.toFixed(3), state: e.state, ayah: e.location?.ayah, word: e.location?.word };
    if (e.state === "confirmed" && TILAWA_REPORTED.has(e.errorClass) && inPassage(e.location)) mark(e.location.ayah, e.location.word, note);
    else ignored.push({ ...note, why: e.state !== "confirmed" ? `not confirmed (${e.state})` : !inPassage(e.location) ? "outside the passage" : "tajweed, not checked" });
  }
  for (const f of m.findings) {
    const note = { source: "muaalem", kind: "sound", expected: f.expected, heard: f.heard, margin: f.margin, context: f.context };
    if (f.margin >= MARGIN && f.words.length && !f.weak) for (const w of f.words) mark(w.ayah, w.word, { ...note, expectedWord: w.expectedWord, heardWord: w.heardWord });
    else ignored.push({ ...note, words: f.words.map(({ ayah, word }) => ({ ayah, word })),
      why: f.inOpening ? "in the opening, not the passage" : f.margin < MARGIN ? `margin under ${MARGIN}` : "a sound the model often misses" });
  }
  const order = new Map(m.ayahs.flatMap((a) => a.words.map((_, i) => `${a.ayah}:${i + 1}`)).map((k, i) => [k, i]));
  const end = m.stoppedEarly ? order.get(`${m.stoppedEarly.ayah}:${m.stoppedEarly.word}`) : Infinity;
  for (const [k, x] of marks) if (order.get(k) >= end) {      // nothing after the place they stopped is a mistake
    marks.delete(k);
    for (const n of x.notes) ignored.push({ ...n, ayah: x.ayah, word: x.word, why: "after the reciter stopped" });
  }
  const text = new Map(m.ayahs.flatMap((a) => a.words.map((w, i) => [`${a.ayah}:${i + 1}`, w])));
  const mistakes = [...marks.values()].sort((a, b) => a.ayah - b.ayah || a.word - b.word).map((x) => {
    const mu = x.notes.find((n) => n.source === "muaalem"), ti = x.notes.find((n) => n.source === "tilawa");
    const kind = ti?.kind === "omitted_word" || ti?.kind === "skipped_passage" ? "missed" : ti?.kind === "added_word" ? "added"
      : ti?.kind === "wrong_word" ? "wrong word" : ti?.kind === "short_vowel" ? "tashkil" : "sound";
    return { ayah: x.ayah, word: x.word, text: text.get(`${x.ayah}:${x.word}`) ?? null, kind,
      expectedSounds: mu?.expectedWord ?? ti?.expected ?? "", heardSounds: kind === "missed" ? "" : (mu?.heardWord ?? ti?.heard ?? ""),
      sources: x.sources, notes: x.notes };
  });
  return { mistakes, ignored };
}

let busy = false, queued = 0, tail = Promise.resolve();
function inTurn(fn) {
  queued++;
  const p = tail.then(async () => { busy = true; try { return await fn(); } finally { busy = false; queued--; touch(); } });
  tail = p.catch(() => {});
  return p;
}

async function check({ file, id, passage, save }) {
  const started = performance.now();
  const tmp = await mkdtemp(path.join(tmpdir(), "recite-"));
  try {
    const wav = path.join(tmp, "a.wav");
    try { await run(FFMPEG, ["-y", "-v", "error", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-t", String(MAX_SECONDS + 5), wav]); }
    catch (e) { throw Object.assign(new Error("could not read that recording"), { status: 422, detail: String(e.stderr ?? e).slice(0, 300) }); }
    const seconds = ((await stat(wav)).size - 44) / 32000;
    if (seconds < 1) throw Object.assign(new Error("the recording is empty or too short"), { status: 422 });
    if (seconds > MAX_SECONDS) throw Object.assign(new Error(`recordings are limited to ${MAX_SECONDS / 60} minutes for now`), { status: 413 });
    const [t, m] = await Promise.all([runTilawa(wav, passage), runMuaalem(wav, passage)]);
    const { mistakes, ignored } = combine(passage, t, m);
    const result = {
      id, ...passage, checkedAt: new Date().toISOString(), ayahs: m.ayahs, mistakes, ignored,
      opening: m.opening, stops: m.stops, repeats: m.repeats ?? [], stoppedEarlyAt: m.stoppedEarly, lastPlace: t.lastPlace, heard: m.heard,
      timing: { audioSeconds: m.audioSeconds, tilawaSeconds: +t.seconds.toFixed(2), muaalemSeconds: m.seconds,
        totalSeconds: +((performance.now() - started) / 1000).toFixed(2) },
      engine: { margin: MARGIN, tilawa: tilawa.model.id, muaalem: "muaalem-model-v3_2 float16" },
    };
    if (save) await writeFile(path.join(REC, `${id}.json`), JSON.stringify(result, null, 1));
    log(`check ${id} ${passage.surah}:${passage.fromAyah}-${passage.toAyah} audio ${m.audioSeconds}s took ${result.timing.totalSeconds}s mistakes ${mistakes.length} ignored ${ignored.length}`);
    return result;
  } finally { await rm(tmp, { recursive: true, force: true }); }
}

// ---- HTTP -----------------------------------------------------------------------------------------------------------
const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(body)); };
const authed = (req) => {
  const got = Buffer.from((req.headers.authorization ?? "").replace(/^Bearer\s+/i, "")), want = Buffer.from(TOKEN);
  return got.length === want.length && timingSafeEqual(got, want);
};
const okId = (s) => typeof s === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(s);
async function findRecording(id) { return (await readdir(REC)).find((f) => f.startsWith(id + ".") && !f.endsWith(".json") && !f.endsWith(PLAY)); }

// What people listen to is a copy brought up to a normal speaking level with the low rumble and steady hiss turned down.
// Phones record very quietly here (around -52 dB on the owner's iPhone), which nobody can hear back. The check always
// reads the untouched original; this copy is only for ears, and it is made the first time someone plays the recording.
const PLAY = ".play.m4a";
async function playCopy(id, original) {
  const out = path.join(REC, id + PLAY);
  try { await stat(out); return out; } catch {}
  const src = path.join(REC, original);
  const { stderr } = await run(FFMPEG, ["-hide_banner", "-nostats", "-i", src, "-vn", "-af", "volumedetect", "-f", "null", "-"]);
  const mean = Number(/mean_volume: (-?[\d.]+) dB/.exec(stderr)?.[1] ?? -24);
  const gain = Math.max(0, Math.min(45, -24 - mean));
  const tmp = path.join(REC, `.tmp-${randomBytes(6).toString("hex")}.m4a`);
  try {
    await run(FFMPEG, ["-y", "-v", "error", "-i", src, "-vn", "-ac", "1", "-af", `highpass=f=80,afftdn=nr=10,volume=${gain.toFixed(1)}dB,alimiter=limit=0.8`,
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", tmp]);
    await rename(tmp, out);
  } catch (e) { await rm(tmp, { force: true }); throw e; }
  return out;
}
const status = () => ({ ok: true, busy, waiting: Math.max(0, queued - (busy ? 1 : 0)), tilawa: "loaded", muaalem: child?.state ?? "unloaded",
  uptimeSeconds: Math.round(process.uptime()), rssMB: Math.round(process.memoryUsage.rss() / 1e6) });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (!authed(req)) return send(res, 401, { error: "unauthorized" });
    if (req.method === "GET" && url.pathname === "/health") return send(res, 200, status());
    if (req.method === "POST" && url.pathname === "/warm") { startMuaalem().catch(() => {}); touch(); return send(res, 200, status()); }
    if (req.method === "POST" && url.pathname === "/check") {
      const passage = { surah: Number(url.searchParams.get("surah")), fromAyah: Number(url.searchParams.get("from")), toAyah: Number(url.searchParams.get("to")) };
      if (!(passage.surah >= 1 && passage.surah <= 114 && passage.fromAyah >= 1 && passage.toAyah >= passage.fromAyah && passage.toAyah <= 286))
        return send(res, 400, { error: "bad passage" });
      const id = url.searchParams.get("id") ?? randomBytes(9).toString("base64url");
      if (!okId(id)) return send(res, 400, { error: "bad id" });
      if (queued > MAX_WAITING) { req.resume(); return send(res, 503, { error: "busy" }); }
      const save = url.searchParams.get("save") !== "0";
      const ext = EXT[(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase()] ?? "bin";
      const dir = save ? REC : await mkdtemp(path.join(tmpdir(), "recite-up-"));
      const file = path.join(dir, `${id}.${ext}`);
      try {
        let n = 0;
        await new Promise((ok, fail) => {
          const out = createWriteStream(file, { mode: 0o600 });
          req.on("data", (c) => { n += c.length; if (n > MAX_BYTES) { req.destroy(); fail(Object.assign(new Error("recording is too large"), { status: 413 })); } });
          req.on("error", fail); out.on("error", fail); out.on("finish", ok); req.pipe(out);
        });
        if (!n) throw Object.assign(new Error("no audio was sent"), { status: 400 });
        return send(res, 200, await inTurn(() => check({ file, id, passage, save })));
      } catch (e) {
        if (save) await rm(file, { force: true });      // a recording that could not be checked is not kept
        throw e;
      } finally { if (!save) await rm(dir, { recursive: true, force: true }); }
    }
    const rec = url.pathname.match(/^\/recordings\/([^/]+)$/);
    if (rec && okId(rec[1])) {
      const f = await findRecording(rec[1]);
      if (req.method === "DELETE") {
        if (f) await rm(path.join(REC, f), { force: true });
        await rm(path.join(REC, rec[1] + PLAY), { force: true });
        await rm(path.join(REC, `${rec[1]}.json`), { force: true });
        log(`deleted ${rec[1]}`);
        return send(res, 200, { deleted: Boolean(f) });
      }
      if (req.method === "GET") {
        if (!f) return send(res, 404, { error: "not found" });
        let p = path.join(REC, f), type = MIME[f.split(".").pop()] ?? "application/octet-stream";
        if (url.searchParams.get("original") !== "1") {
          try { p = await playCopy(rec[1], f); type = "audio/mp4"; } catch (e) { log("play copy failed", rec[1], String(e.stderr ?? e).slice(0, 200)); }
        }
        res.writeHead(200, { "content-type": type, "content-length": (await stat(p)).size });
        return createReadStream(p).pipe(res);
      }
    }
    return send(res, 404, { error: "not found" });
  } catch (e) {
    if (!e.status) log("error", req.method, url.pathname, e.stack ?? e);
    if (!res.headersSent) send(res, e.status ?? 500, { error: e.status ? e.message : "the check failed" });
  }
});
server.requestTimeout = 180_000;
server.listen(PORT, HOST, () => log(`listening on ${HOST}:${PORT}, muaalem idle unload ${IDLE_MS / 60000} min`));
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => { child?.proc.kill("SIGTERM"); process.exit(0); });
