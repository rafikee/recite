// recite.barada.dev web app: the page, passcodes, a queue in front of the engine, and results and feedback in SQLite.
// No audio is stored here. Recordings live only on the engine machine and are fetched or deleted through it.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { mkdirSync, readFileSync } from "node:fs";
import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const env = (k, d) => process.env[k] ?? d;
const PORT = Number(env("PORT", 3000));
const DATA_DIR = env("DATA_DIR", "/data");
const ENGINE_URL = env("ENGINE_URL", "").replace(/\/$/, "");
const ENGINE_TOKEN = env("ENGINE_TOKEN", "");
const SESSION_SECRET = env("SESSION_SECRET", "");
const ADMIN_PASSCODE = env("ADMIN_PASSCODE", "");
const ADMIN_NAME = env("ADMIN_NAME", "Rafik");
const SECURE = env("INSECURE_COOKIES", "") !== "1";
const MAX_BYTES = 40 * 1024 * 1024;
const MAX_WAITING = 3;
const DAY = 86400_000;
const log = (...a) => console.log(new Date().toISOString(), ...a);
const audioKept = new Map();        // recording id -> { buf, type, at }, the last few played

// ---- Database, opened on first use ----------------------------------------------------------------------------------
let _db;
async function db() {
  if (_db) return _db;
  const { DatabaseSync } = await import("node:sqlite");
  mkdirSync(DATA_DIR, { recursive: true });
  const d = new DatabaseSync(path.join(DATA_DIR, "recite.db"));
  d.exec(`PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS testers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, revoked_at TEXT);
    CREATE TABLE IF NOT EXISTS recordings (id TEXT PRIMARY KEY, tester_id INTEGER NOT NULL REFERENCES testers(id), surah INTEGER NOT NULL,
      from_ayah INTEGER NOT NULL, to_ayah INTEGER NOT NULL, created_at TEXT NOT NULL, audio_seconds REAL, check_seconds REAL,
      wait_seconds REAL, marked INTEGER NOT NULL DEFAULT 0, result TEXT NOT NULL, scored_at TEXT);
    CREATE TABLE IF NOT EXISTS feedback (recording_id TEXT NOT NULL REFERENCES recordings(id) ON DELETE CASCADE, ayah INTEGER NOT NULL,
      word INTEGER NOT NULL, verdict TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (recording_id, ayah, word));`);
  if (ADMIN_PASSCODE && !findTester(d, ADMIN_PASSCODE)) {       // the owner's passcode comes from the environment
    const owner = d.prepare("SELECT id FROM testers WHERE is_admin = 1 AND revoked_at IS NULL ORDER BY id DESC").get();
    if (owner) {                                                // same owner, new passcode: their recordings stay theirs
      const salt = randomBytes(12).toString("hex");
      d.prepare("UPDATE testers SET salt = ?, hash = ? WHERE id = ?").run(salt, hashOf(ADMIN_PASSCODE, salt), owner.id);
    } else addTester(d, ADMIN_NAME, ADMIN_PASSCODE, 1);
    log("owner passcode set from the environment");
  }
  return (_db = d);
}
const now = () => new Date().toISOString();
const clean = (p) => String(p ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const hashOf = (pass, salt) => scryptSync(clean(pass), salt, 32).toString("hex");
function addTester(d, name, pass, admin = 0) {
  const salt = randomBytes(12).toString("hex");
  return d.prepare("INSERT INTO testers (name, salt, hash, is_admin, created_at) VALUES (?,?,?,?,?)").run(name, salt, hashOf(pass, salt), admin, now()).lastInsertRowid;
}
function findTester(d, pass) {
  if (clean(pass).length < 3) return null;
  for (const t of d.prepare("SELECT * FROM testers WHERE revoked_at IS NULL").all()) {
    const a = Buffer.from(hashOf(pass, t.salt)), b = Buffer.from(t.hash);
    if (a.length === b.length && timingSafeEqual(a, b)) return t;
  }
  return null;
}
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";            // no 0/O or 1/I/L
const newPasscode = () => Array.from({ length: 8 }, (_, i) => (i === 4 ? "-" : "") + ALPHABET[randomInt(ALPHABET.length)]).join("");

// ---- Sessions -------------------------------------------------------------------------------------------------------
const sign = (s) => createHmac("sha256", SESSION_SECRET).update(s).digest("base64url");
const cookieFor = (id) => { const v = `${id}.${Date.now() + 30 * DAY}`; return `${v}.${sign(v)}`; };
async function whoIs(req) {
  const m = /(?:^|;\s*)recite=([^;]+)/.exec(req.headers.cookie ?? "");
  if (!m) return null;
  const [id, exp, sig] = m[1].split(".");
  if (!sig || sign(`${id}.${exp}`) !== sig || Number(exp) < Date.now()) return null;
  return (await db()).prepare("SELECT id, name, is_admin FROM testers WHERE id = ? AND revoked_at IS NULL").get(Number(id)) ?? null;
}
const setCookie = (res, v, age) => res.setHeader("set-cookie", `recite=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${SECURE ? "; Secure" : ""}`);
const fails = new Map();                                        // wrong passcodes per address
function tooMany(ip) {
  const f = (fails.get(ip) ?? []).filter((t) => t > Date.now() - 15 * 60_000);
  fails.set(ip, f);
  return f.length >= 8;
}

// ---- Engine ---------------------------------------------------------------------------------------------------------
async function engine(pathname, init = {}, ms = 8000) {
  if (!ENGINE_URL) throw Object.assign(new Error("offline"), { offline: true });
  try {
    return await fetch(ENGINE_URL + pathname, { ...init, headers: { ...init.headers, authorization: `Bearer ${ENGINE_TOKEN}` }, signal: AbortSignal.timeout(ms) });
  } catch (e) { throw Object.assign(new Error("offline"), { offline: true, cause: e }); }
}
async function engineStatus(warm) {
  try {
    const r = await engine(warm ? "/warm" : "/health", { method: warm ? "POST" : "GET" }, 4000);
    if (!r.ok) return { state: "offline" };
    const s = await r.json();
    return { state: s.muaalem === "loaded" ? "ready" : s.muaalem === "loading" ? "waking" : "asleep", busy: s.busy, waiting: s.waiting + waiting };
  } catch { return { state: "offline" }; }
}
let waiting = 0, tail = Promise.resolve();
function inTurn(fn) {
  waiting++;
  const p = tail.then(async () => { try { return await fn(); } finally { waiting--; } });
  tail = p.catch(() => {});
  return p;
}

// ---- HTTP helpers ---------------------------------------------------------------------------------------------------
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8" };
const send = (res, status, body) => { res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); res.end(JSON.stringify(body)); };
const fail = (status, error) => Object.assign(new Error(error), { status });
async function body(req, limit = 64 * 1024) {
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) throw fail(413, "That recording is too large."); chunks.push(c); }
  return Buffer.concat(chunks);
}
const json = async (req) => { try { return JSON.parse((await body(req)).toString() || "{}"); } catch { throw fail(400, "Bad request."); } };
const publicRow = (r, withResult) => ({ id: r.id, tester: r.tester, surah: r.surah, fromAyah: r.from_ayah, toAyah: r.to_ayah, createdAt: r.created_at,
  audioSeconds: r.audio_seconds, waitSeconds: r.wait_seconds, marked: r.marked, scoredAt: r.scored_at, ...(withResult ? { result: JSON.parse(r.result) } : {}) });
// What a tester needs from a result. The raw sounds, margins and ignored findings stay in the database for review.
const slim = (r) => ({ ayahs: r.ayahs, opening: r.opening, stoppedEarlyAt: r.stoppedEarlyAt, timing: r.timing,
  mistakes: r.mistakes.map(({ ayah, word, text, kind, expectedSounds, heardSounds, sources }) => ({ ayah, word, text, kind, expectedSounds, heardSounds, sources })) });

// The page's script and stylesheet get a new address with every release, so a browser or Cloudflare can keep them
// forever and still never pair an old script with a new page. (Cloudflare rewrites "no-cache" on .js to four hours.)
const pub = (name) => path.join(here, "public", name);
const VERSION = createHash("sha256").update(readFileSync(pub("app.js"))).update(readFileSync(pub("style.css"))).digest("hex").slice(0, 12);
const INDEX = readFileSync(pub("index.html"), "utf8").replaceAll("__V__", VERSION);

async function api(req, res, url) {
  const p = url.pathname, d = await db();
  if (p === "/api/login" && req.method === "POST") {
    const ip = req.headers["cf-connecting-ip"] ?? req.socket.remoteAddress;
    if (tooMany(ip)) throw fail(429, "Too many tries. Wait a few minutes.");
    const t = findTester(d, (await json(req)).passcode);
    if (!t) { fails.get(ip).push(Date.now()); throw fail(401, "That passcode is not right."); }
    setCookie(res, cookieFor(t.id), 30 * 86400);
    return send(res, 200, { name: t.name, admin: !!t.is_admin });
  }
  const me = await whoIs(req);
  if (p === "/api/me" && req.method === "GET") return send(res, 200, me ? { name: me.name, admin: !!me.is_admin } : { name: null });
  if (!me) throw fail(401, "Enter your passcode first.");
  if (p === "/api/logout" && req.method === "POST") { setCookie(res, "", 0); return send(res, 200, {}); }
  if (p === "/api/engine") return send(res, 200, await engineStatus(req.method === "POST"));

  if (p === "/api/check" && req.method === "POST") {
    const surah = Number(url.searchParams.get("surah")), from = Number(url.searchParams.get("from")), to = Number(url.searchParams.get("to"));
    if (![surah, from, to].every(Number.isInteger) || surah < 1 || surah > 114 || from < 1 || to < from) throw fail(400, "Pick a passage first.");
    if (waiting > MAX_WAITING) throw fail(503, "The checker is busy. Try again in a minute.");
    const audio = await body(req, MAX_BYTES);
    if (audio.length < 1000) throw fail(400, "Nothing was recorded.");
    const id = randomBytes(9).toString("base64url"), t0 = Date.now();
    const r = await inTurn(() => engine(`/check?surah=${surah}&from=${from}&to=${to}&id=${id}`,
      { method: "POST", body: audio, headers: { "content-type": req.headers["content-type"] ?? "application/octet-stream" } }, 170_000));
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw fail(r.status === 503 ? 503 : r.status < 500 ? r.status : 502,
      r.status === 503 ? "The checker is busy. Try again in a minute." : r.status < 500 && out.error ? `The checker said: ${out.error}.` : "The check failed. Try recording again.");
    const wait = (Date.now() - t0) / 1000;
    d.prepare("INSERT INTO recordings (id, tester_id, surah, from_ayah, to_ayah, created_at, audio_seconds, check_seconds, wait_seconds, marked, result) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run(id, me.id, surah, from, to, now(), out.timing?.audioSeconds ?? null, out.timing?.totalSeconds ?? null, wait, out.mistakes.length, JSON.stringify(out));
    log(`check ${id} by ${me.name} ${surah}:${from}-${to} audio ${out.timing?.audioSeconds}s wait ${wait.toFixed(1)}s marked ${out.mistakes.length}`);
    return send(res, 200, { id, surah, fromAyah: from, toAyah: to, createdAt: now(), scoredAt: null, feedback: [], result: slim(out) });
  }

  if (p === "/api/recordings" && req.method === "GET") {
    const rows = d.prepare("SELECT r.*, t.name AS tester FROM recordings r JOIN testers t ON t.id = r.tester_id WHERE r.tester_id = ? ORDER BY r.created_at DESC LIMIT 100").all(me.id);
    return send(res, 200, rows.map((r) => publicRow(r)));
  }
  const m = /^\/api\/recordings\/([A-Za-z0-9_-]{6,64})(\/audio|\/feedback|\/scored)?$/.exec(p);
  if (m) {
    const row = d.prepare("SELECT r.*, t.name AS tester FROM recordings r JOIN testers t ON t.id = r.tester_id WHERE r.id = ?").get(m[1]);
    if (!row || (row.tester_id !== me.id && !me.is_admin)) throw fail(404, "That recording is gone.");
    const mine = row.tester_id === me.id;
    if (!m[2] && req.method === "GET") {
      const feedback = d.prepare("SELECT ayah, word, verdict FROM feedback WHERE recording_id = ?").all(row.id);
      const full = JSON.parse(row.result);
      return send(res, 200, { ...publicRow(row), mine, feedback, result: slim(full), ...(me.is_admin ? { ignored: full.ignored, notes: full.mistakes.map((x) => ({ ayah: x.ayah, word: x.word, notes: x.notes })) } : {}) });
    }
    if (!m[2] && req.method === "DELETE") {
      if (!mine) throw fail(403, "Only the person who recorded it can delete it.");
      const r = await engine(`/recordings/${row.id}`, { method: "DELETE" });   // the audio goes first; if the mini is off, nothing is deleted
      if (!r.ok) throw fail(502, "Could not delete it right now. Try again later.");
      d.prepare("DELETE FROM recordings WHERE id = ?").run(row.id);
      audioKept.delete(row.id);
      log(`deleted ${row.id} by ${me.name}`);
      return send(res, 200, {});
    }
    if (m[2] === "/audio" && req.method === "GET") {
      // Safari, and so every iPhone, asks for audio in byte ranges and will not play a reply that cannot give them, so
      // the whole file is fetched once, kept for a few minutes, and served with its length and any range asked for.
      let a = audioKept.get(row.id);
      if (!a || Date.now() - a.at > 300_000) {
        const r = await engine(`/recordings/${row.id}`, {}, 60_000);
        if (!r.ok) throw fail(r.status === 404 ? 404 : 502, "The audio is not available.");
        a = { buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get("content-type") ?? "application/octet-stream", at: Date.now() };
        audioKept.delete(row.id); audioKept.set(row.id, a);
        while (audioKept.size > 4) audioKept.delete(audioKept.keys().next().value);
      }
      const size = a.buf.length, head = { "content-type": a.type, "cache-control": "private, no-store", "accept-ranges": "bytes" };
      const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
      if (!rg || (!rg[1] && !rg[2])) { res.writeHead(200, { ...head, "content-length": size }); return res.end(a.buf); }
      const from = rg[1] ? Number(rg[1]) : Math.max(0, size - Number(rg[2])), to = rg[1] && rg[2] ? Math.min(Number(rg[2]), size - 1) : size - 1;
      if (from >= size || from > to) { res.writeHead(416, { "content-range": `bytes */${size}` }); return res.end(); }
      res.writeHead(206, { ...head, "content-range": `bytes ${from}-${to}/${size}`, "content-length": to - from + 1 });
      return res.end(a.buf.subarray(from, to + 1));
    }
    if (!mine) throw fail(403, "Only the person who recorded it can score it.");
    if (m[2] === "/feedback" && req.method === "POST") {
      const { ayah, word, verdict } = await json(req);
      if (!Number.isInteger(ayah) || !Number.isInteger(word)) throw fail(400, "Bad request.");
      const marked = JSON.parse(row.result).mistakes.some((x) => x.ayah === ayah && x.word === word);
      if (verdict == null) d.prepare("DELETE FROM feedback WHERE recording_id = ? AND ayah = ? AND word = ?").run(row.id, ayah, word);
      else {
        if (!(marked ? ["right", "false_alarm"] : ["missed"]).includes(verdict)) throw fail(400, "Bad request.");
        d.prepare("INSERT INTO feedback (recording_id, ayah, word, verdict, updated_at) VALUES (?,?,?,?,?) ON CONFLICT DO UPDATE SET verdict = excluded.verdict, updated_at = excluded.updated_at")
          .run(row.id, ayah, word, verdict, now());
      }
      return send(res, 200, {});
    }
    if (m[2] === "/scored" && req.method === "POST") {
      const done = (await json(req)).done !== false;
      d.prepare("UPDATE recordings SET scored_at = ? WHERE id = ?").run(done ? now() : null, row.id);
      return send(res, 200, {});
    }
  }

  if (p.startsWith("/api/admin/")) {
    if (!me.is_admin) throw fail(403, "Not allowed.");
    if (p === "/api/admin/summary" && req.method === "GET") {
      const testers = d.prepare(`SELECT t.id, t.name, t.is_admin AS admin, t.created_at AS createdAt, t.revoked_at AS revokedAt,
        (SELECT COUNT(*) FROM recordings r WHERE r.tester_id = t.id) AS recordings,
        (SELECT COUNT(*) FROM recordings r WHERE r.tester_id = t.id AND r.scored_at IS NOT NULL) AS scored,
        (SELECT COALESCE(SUM(r.audio_seconds), 0) FROM recordings r WHERE r.tester_id = t.id AND r.scored_at IS NOT NULL) AS scoredSeconds,
        (SELECT COALESCE(SUM(r.marked), 0) FROM recordings r WHERE r.tester_id = t.id AND r.scored_at IS NOT NULL) AS marked,
        (SELECT COALESCE(AVG(r.wait_seconds), 0) FROM recordings r WHERE r.tester_id = t.id) AS avgWait,
        (SELECT COUNT(*) FROM feedback f JOIN recordings r ON r.id = f.recording_id WHERE r.tester_id = t.id AND r.scored_at IS NOT NULL AND f.verdict = 'right') AS caught,
        (SELECT COUNT(*) FROM feedback f JOIN recordings r ON r.id = f.recording_id WHERE r.tester_id = t.id AND r.scored_at IS NOT NULL AND f.verdict = 'false_alarm') AS falseAlarms,
        (SELECT COUNT(*) FROM feedback f JOIN recordings r ON r.id = f.recording_id WHERE r.tester_id = t.id AND r.scored_at IS NOT NULL AND f.verdict = 'missed') AS missed
        FROM testers t ORDER BY t.id`).all();
      const recent = d.prepare("SELECT r.*, t.name AS tester FROM recordings r JOIN testers t ON t.id = r.tester_id ORDER BY r.created_at DESC LIMIT 200").all().map((r) => publicRow(r));
      return send(res, 200, { testers, recent });
    }
    if (p === "/api/admin/testers" && req.method === "POST") {
      const name = String((await json(req)).name ?? "").trim().slice(0, 40);
      if (!name) throw fail(400, "Give the tester a name.");
      const passcode = newPasscode();
      addTester(d, name, passcode);
      log(`tester added: ${name}`);
      return send(res, 200, { name, passcode });
    }
    const rv = /^\/api\/admin\/testers\/(\d+)\/revoke$/.exec(p);
    if (rv && req.method === "POST") {
      d.prepare("UPDATE testers SET revoked_at = ? WHERE id = ? AND is_admin = 0").run(now(), Number(rv[1]));
      return send(res, 200, {});
    }
  }
  throw fail(404, "Not found.");
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/healthz") return send(res, 200, { ok: true });
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    if (req.method !== "GET" && req.method !== "HEAD") throw fail(405, "Not allowed.");
    const name = url.pathname === "/" ? "index.html" : path.basename(url.pathname);
    const type = TYPES[path.extname(name)];
    if (!type) throw fail(404, "Not found.");
    let file; try { file = name === "index.html" ? Buffer.from(INDEX) : await readFile(pub(name)); } catch { throw fail(404, "Not found."); }
    const forever = name.endsWith(".woff2") || url.searchParams.get("v") === VERSION;
    res.writeHead(200, { "content-type": type, "cache-control": forever ? "public, max-age=31536000, immutable" : name === "index.html" ? "no-store" : "no-cache",
      "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "permissions-policy": "microphone=(self)" });
    res.end(req.method === "HEAD" ? undefined : file);
  } catch (e) {
    if (e.offline) { if (!res.headersSent) send(res, 503, { error: "The checker is offline right now. Your recording was not sent. Try again later.", offline: true }); return; }
    if (!e.status) log("error", req.method, url.pathname, e.stack ?? e);
    if (!res.headersSent) send(res, e.status ?? 500, { error: e.status ? e.message : "Something went wrong." });
  }
});
if (!SESSION_SECRET || SESSION_SECRET.length < 24) throw new Error("SESSION_SECRET is missing or too short");
server.listen(PORT, "0.0.0.0", () => log(`recite web on :${PORT}, engine ${ENGINE_URL || "(not set)"}`));
