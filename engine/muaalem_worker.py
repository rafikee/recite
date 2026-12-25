"""Muaalem worker. Reads one JSON request per line on stdin, writes one JSON reply per line on stdout.

Request:  {"id": 1, "wav": "/path/16k-mono.wav", "surah": 67, "fromAyah": 1, "toAyah": 2}
Reply:    {"id": 1, "ok": true, "ayahs": [...], "findings": [...], ...}

The check is the one from ~/recite-checker/check.py: decode the sounds, allow a stop after any word, diff the
expected sounds against the heard ones, and score each difference by how much the audio favours what was heard
(the margin). This file adds the word each difference belongs to, and an opening isti'adha/basmala when one was said.
The server starts this as a child process and kills it when idle, which is the only reliable way to give the
memory back.
"""
import difflib, json, os, re, sys, time

t0 = time.time()
MODEL = os.environ.get("MUAALEM_MODEL", os.path.expanduser("~/recite-checker/muaalem-float16"))
DEVICE = os.environ.get("MUAALEM_DEVICE", "mps")
DTYPE = os.environ.get("MUAALEM_DTYPE", "float16")
MARGIN = float(os.environ.get("RECITE_MARGIN", "8"))

out = os.fdopen(os.dup(1), "w")          # replies go here
sys.stdout = sys.stderr                  # anything a library prints goes to the log, not into the protocol

import soundfile as sf, torch
from transformers import AutoFeatureExtractor
from quran_muaalem.modeling.multi_level_tokenizer import MultiLevelTokenizer
from quran_muaalem.modeling.modeling_multi_level_ctc import Wav2Vec2BertForMultilevelCTC
from quran_transcript import Aya, MoshafAttributes, quran_phonetizer

torch.set_num_threads(4)
DT = getattr(torch, DTYPE)
model = Wav2Vec2BertForMultilevelCTC.from_pretrained(MODEL, dtype=DT).eval().to(DEVICE)
tok = MultiLevelTokenizer(MODEL)
fe = AutoFeatureExtractor.from_pretrained(MODEL)
i2v = tok.id_to_vocab["phonemes"]
v2i = {v: k for k, v in i2v.items()}
mosh = MoshafAttributes(rewaya="hafs", madd_monfasel_len=4, madd_mottasel_len=4, madd_mottasel_waqf=4, madd_aared_len=4)


def runs(s):
    return [a + b for a, b in re.findall(r"(.)(\1*)", s)]


def key(s):
    return "".join(x[0] for x in runs(s))


def edits(a, b):
    r = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        q, r[0] = r[0], i
        for j, y in enumerate(b, 1):
            q, r[j] = r[j], min(r[j] + 1, r[j - 1] + 1, q + (x != y))
    return r[-1]


_ph, _own, _joined = {}, {}, {}


def phon(words, spaces=False):
    k = (tuple(words), spaces)
    if k not in _ph:
        _ph[k] = quran_phonetizer(" ".join(words), mosh, remove_spaces=not spaces).phonemes
    return _ph[k]


def joined(a, b):
    """True when two neighbouring words run into each other with no gap in the sounds (idgham)."""
    if (a, b) not in _joined:
        _joined[(a, b)] = " " not in phon([a, b], spaces=True)
    return _joined[(a, b)]


def owners(words):
    """For each sound of words said in one breath, the position of its word. The library's own letter-to-sound
    mapping drifts after the first word (quran-transcript 0.11.0), so this uses the gaps it leaves between words."""
    k = tuple(words)
    if k in _own:
        return _own[k]
    flat, groups = phon(words), phon(words, spaces=True).split(" ")
    packs, cur = [], [0]                  # words that share one gapless group of sounds
    for i in range(1, len(words)):
        if joined(words[i - 1], words[i]):
            cur.append(i)
        else:
            packs.append(cur)
            cur = [i]
    packs.append(cur)
    own = []
    if len(packs) == len(groups) and "".join(groups) == flat:
        for pack, g in zip(packs, groups):
            rest = g
            for w in pack[:-1]:           # split a merged group where the first word's own sounds stop matching
                alone, n = phon([words[w]]), 0
                while n < min(len(alone), len(rest) - 1) and alone[n] == rest[n]:
                    n += 1
                while n < len(rest) - 1 and rest[n] in "\u064e\u064f\u0650\u06ba":   # its closing vowel and tanween nasal
                    n += 1
                k = rest.find("\u06ba", n, n + 3)     # a tanween nasal just ahead: the word runs to the end of it
                while k >= 0 and k < len(rest) - 1 and rest[k] == "\u06ba":
                    k += 1
                    n = k
                n = max(n, 1)
                own += [w] * n
                rest = rest[n:]
            own += [pack[-1]] * len(rest)
    else:                                 # fall back to sharing the sounds out by each word's length alone
        sizes = [len(phon([w])) for w in words]
        tot, acc = sum(sizes), 0
        for w, z in enumerate(sizes):
            acc += z
            own += [w] * (round(acc * len(flat) / tot) - len(own))
    own = (own + [len(words) - 1] * len(flat))[:len(flat)]
    _own[k] = own
    return own


def text_for(ws, stops, with_owners=False):
    s, ph, own = 0, "", []
    for e in sorted(stops | {len(ws)}):
        ph += phon(ws[s:e])
        if with_owners:
            own += [s + x for x in owners(ws[s:e])]
        s = e
    return ph, own


def ll(lp, s):
    return -torch.nn.functional.ctc_loss(lp[:, None], torch.tensor([[v2i[c] for c in s]]), [lp.shape[0]], [len(s)],
                                         blank=0, reduction="sum").item()


def check(req):
    t = time.time()
    surah, a0, a1 = int(req["surah"]), int(req["fromAyah"]), int(req["toAyah"])
    audio = sf.read(req["wav"], dtype="float32")[0]
    f = fe([audio], sampling_rate=16000, return_tensors="pt")
    f = {k: v.to(DEVICE, DT) for k, v in f.items()}
    tm = time.time()
    with torch.no_grad():
        lp = torch.log_softmax(model(**f, return_dict=False)[0]["phonemes"][0].float().cpu(), -1)
    tm = time.time() - tm
    ids = lp.argmax(-1).tolist()
    heard = "".join(i2v[x] for i, x in enumerate(ids) if x and (i == 0 or x != ids[i - 1]))

    # The passage: its words, where each ayah ends, and which (ayah, word) each one is.
    ws, ends, ref, ayahs = [], set(), [], []
    first = Aya(surah, a0).get()
    for a in range(a0, a1 + 1):
        w = Aya(surah, a).get().uthmani.split()
        ayahs.append({"ayah": a, "words": w})
        ref += [(a, i + 1) for i in range(len(w))]
        ws += w
        ends.add(len(ws))

    # An opening the reciter may have said first. Take the one that fits the heard sounds best, if any.
    ista, basm = first.istiaatha_uthmani.split(), first.bismillah_uthmani.split()
    openings = [("none", []), ("basmala", basm), ("istiadha", ista), ("istiadha+basmala", ista + basm)]
    best = None
    for name, pre in openings:
        e = {len(pre) + x for x in ends} | {len(pre)} | ({len(ista)} if name == "istiadha+basmala" else set())
        e.discard(len(pre) + len(ws))
        e.discard(0)
        d = edits(key(text_for(pre + ws, e)[0]), key(heard))
        if best is None or d < best[0]:
            best = (d, name, pre, e)
    best, opening, pre, stops = best
    n0 = len(pre)

    # Stopping before the end is not a mistake. Find the last word that was said: the shortest passage that
    # explains the heard sounds clearly better than the whole one does. Everything after it is left unchecked.
    said, cut = len(ws), best
    for n in range(len(ws) - 1, 0, -1):
        d = edits(key(text_for(pre + ws[:n], {s for s in stops if s < n0 + n})[0]), key(heard))
        if d + 2 <= cut:
            said, cut = n, d
    stopped_early = None
    if said < len(ws):
        stopped_early = {"ayah": ref[said][0], "word": ref[said][1]}
        best, stops = cut, {s for s in stops if s < n0 + said}
    allw = pre + ws[:said]

    for w in range(1, len(allw)):          # allow a stop after any word, if it explains the sounds better
        if w not in stops and (d := edits(key(text_for(allw, stops | {w})[0]), key(heard))) < best:
            best, stops = d, stops | {w}
    for w in sorted(stops):                # reading on past the end of a verse is not a mistake either
        if w - n0 in ends and (d := edits(key(text_for(allw, stops - {w})[0]), key(heard))) < best:
            best, stops = d, stops - {w}

    ph, own = text_for(allw, stops, with_owners=True)
    R, H = runs(ph), runs(heard)
    x, y = [r[0] for r in R], [r[0] for r in H]
    rown, p = [], 0                        # the word each run of expected sounds belongs to
    for r in R:
        rown.append(own[p])
        p += len(r)
    full = ll(lp, heard)

    def where(i, j):
        idx = sorted({rown[q] for q in range(i, j)}) if j > i else [rown[min(i, len(rown) - 1)]]
        return [{"ayah": ref[q - n0][0], "word": ref[q - n0][1]} for q in idx if q >= n0]

    findings, scored = [], []
    ops = difflib.SequenceMatcher(None, x, y, autojunk=False).get_opcodes()
    for op, i, j, k, l in ops:
        if op == "equal":
            scored.append((i, j, k, l, None))
            continue
        if j == len(x) and (j - i) - (l - k) > 4:      # trailed off inside the last stretch
            stopped_early = stopped_early or (where(i, i + 1)[:1] or [None])[0]
            scored.append((i, j, k, l, None))
            continue
        g = full - ll(lp, "".join(H[:k] + R[i:j] + H[l:]))
        scored.append((i, j, k, l, g))
        words = where(i, j)
        findings.append({
            "expected": "".join(x[i:j]), "heard": "".join(y[k:l]),
            "context": "".join(x[max(0, i - 7):j + 5]), "margin": round(g, 1),
            "words": words, "inOpening": not words,
        })
    heard_for = {}                         # each word as it was heard, counting only the differences that are reported
    for i, j, k, l, g in scored:
        if g is None or g < MARGIN:
            for q in range(i, j):
                heard_for.setdefault(rown[q], []).append(x[q])
        else:
            first = rown[i] if j > i else rown[min(i, len(rown) - 1)]
            heard_for.setdefault(first, []).extend(y[k:l])
    for fnd in findings:
        for w in fnd["words"]:
            q = n0 + ref.index((w["ayah"], w["word"]))
            w["heardWord"] = "".join(heard_for.get(q, []))
            w["expectedWord"] = "".join(c[0] for c, o in zip(R, rown) if o == q)

    return {
        "ayahs": ayahs, "opening": opening,
        "stops": [{"ayah": ref[s - 1 - n0][0], "word": ref[s - 1 - n0][1]} for s in sorted(stops) if s - 1 >= n0],
        "stoppedEarly": stopped_early,
        "findings": findings, "heard": heard,
        "audioSeconds": round(len(audio) / 16000, 2), "modelSeconds": round(tm, 2), "seconds": round(time.time() - t, 2),
    }


def say(o):
    out.write(json.dumps(o, ensure_ascii=False) + "\n")
    out.flush()


say({"ready": True, "loadSeconds": round(time.time() - t0, 1), "device": DEVICE, "dtype": DTYPE})
for line in sys.stdin:
    line = line.strip()
    if not line:
        continue
    req = json.loads(line)
    try:
        say({"id": req.get("id"), "ok": True, **check(req)})
    except Exception as e:  # one bad recording must not take the worker down
        import traceback
        traceback.print_exc()
        say({"id": req.get("id"), "ok": False, "error": f"{type(e).__name__}: {e}"})
