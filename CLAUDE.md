# recite

A private test page where a few people recite Quran from memory and see which words were wrong, so the
check can be measured before anything goes into Muraja3a. Two models listen to each recording: Tilawa and Muaalem.

**It is two programs on two machines.**

| Part | Where it runs | What it does |
|---|---|---|
| `web/` | baradapi Pi, through Coolify (this repo's image) | The page, passcodes, a queue, results and feedback in SQLite. No audio. |
| `engine/` | The Mac mini, natively, under launchd | Both models, one check at a time, and the recordings |

The web app reaches the engine over Tailscale with a bearer token. The engine listens only on the mini's
Tailscale address, so it is never reachable from the internet or the LAN. A push to `main` deploys only the
web app. **Engine changes take effect when the engine is restarted on the mini**:
`launchctl kickstart -k gui/$(id -u)/com.rafikee.recite-engine`.

## The engine (Mac mini)

- Code: `engine/server.mjs` (HTTP, Tilawa, the combining rules) and `engine/muaalem_worker.py` (Muaalem, started
  as a child process and killed after 15 idle minutes, which is the only reliable way to get its 2.8 GB back).
- launchd: `~/Library/LaunchAgents/com.rafikee.recite-engine.plist`. The source copy sits in `engine/` and is
  gitignored because it holds machine paths and the tailnet address.
- Models and the Python venv: `~/recite-checker` (Tilawa ONNX in `cache/`, the half-size Muaalem in
  `muaalem-float16/`). **Never load the full-size Muaalem on this 8 GB machine**; it reached macOS's critical
  memory level in testing.
- Recordings, results, the token and the log: `~/recite-data/` (`recordings/`, `engine-token`, `logs/engine.log`).
  Both folders are **outside the nightly backup on purpose**, so a recording a tester deletes is really gone.
  Do not move them under `~/dev`, `~/.claude` or `~/.config`.
- Memory: Tilawa about 0.5 GB always, Muaalem 2.8 GB while loaded. A warm check of a 20 second clip takes
  1 to 1.5 s; the first one after Muaalem was unloaded takes about 8 s.
- `GET /health`, `POST /warm`, `POST /check?surah=&from=&to=&id=` (audio as the body),
  `GET|DELETE /recordings/<id>`. All need `Authorization: Bearer <token>`.

```bash
tail -20 ~/recite-data/logs/engine.log
curl -s -H "Authorization: Bearer $(cat ~/recite-data/engine-token)" http://<mini tailscale ip>:8787/health
```

## Rules of the check

Report Tilawa's confirmed `wrong_word`, `omitted_word`, `added_word`, `skipped_passage` and `short_vowel`; its
other classes are tajweed and are ignored. Report a Muaalem difference when its margin is 8 or more (`RECITE_MARGIN`; it was 5 until 2026-12-24, when a clean 37 second
recording of the owner's got four marks at margins 5 to 8.9. Across his scored recordings to that date, false alarms under 8 were
at 5, 6, 7.2 and 7.4, and the lowest real catch on the six clips is 9.4; one real catch at 5.6 is lost. False alarms at 12 and
12.5 remain, level with real قدير catches at 11 to 12, so the margin alone cannot separate those). A stop is
allowed after any word, and reading on past the end of a verse without stopping is allowed too (added 2026-12-24: the check
used to assume a stop at every verse end, so the owner connecting An-Nas 3 to 4, 4 to 5 and 5 to 6 got the next word marked
each time; a verse-end stop is now dropped when the sounds fit better without it). If the reciter stops before the end of the chosen passage, the check ends at the last
word said (the shortest prefix of the passage that explains the sounds better by two edits or more), and marks
at or after that point are saved as ignored. Going back and reading a
stretch again is not a mistake (added 2026-12-24, `repeats()` in the worker): the heard sounds are lined up with the passage with
a going-back to the start of any earlier word allowed at a cost of 3 sounds, the last reading of each word is the one checked, and
the earlier one is dropped; the result lists where in `repeats`. A repeat shorter than about a word still shows as a mark. One
Muaalem difference is never reported whatever its margin (`weak()`): a ya or waw with its short vowel missing right after the vowel
it glides out of, which the model did on the owner's correct يُوَسْوِسُ after ٱلَّذِى in three takes out of four at margins 11 to 16.
That would also hide someone really saying وَسْوَسَ there. Sound length is ignored. An isti'adha or basmala said before the passage is recognised
and not counted. Ignored findings are saved with their margins in each result, so the cutoff can be reviewed.
The rules were tuned on three clips and tested on three more, all in one voice; treat changes to them as
experiments and rerun the six clips in `~/recite-checker/clips` against `~/recite-checker/results/` first.

quran-transcript 0.11.0's own letter-to-sound `mappings` drift after the first word, so `muaalem_worker.py`
finds each sound's word from the gaps the phonetizer leaves between words instead.

## The page

Arabic by default with an English switch (`STR.ar`/`STR.en` in `web/public/app.js`); the header and tab title show one
language only. In Arabic every number is shown as ١٢٣ (`num()`), and the verse boxes are text inputs that accept 123, ١٢٣
or ۱۲۳ (`typed()`), so nobody has to switch keyboards. An Arabic range is written "١ إلى ٢" because "1–2" flips inside
right-to-left text. The passage picker previews the start of the first verse and the end of the last from
`web/public/q-<surah>.json`, one line each, fitted to the width. The result screen has a fixed bottom bar (next
word, done, finish later); delete is a small link below, and a half-confirmed delete resets when the screen is left. Recording warns in the last 60 seconds of the 300 second limit.
Going back and saying a phrase again is handled by the engine (see the rules); the page does not show where yet.

**Mistake cards do not spell what was heard.** `hintsFor()` compares the expected and heard sound strings symbol by
symbol and says each difference in words ("سمعنا «م» مكان «ر»", a vowel swapped or dropped on a letter). With three or
more differences, or symbols it does not know, it only says the word did not sound right, because the detail is noise
in those cases (fast recitation mostly). The owner asked for this on 2026-12-24 after the spelled-out version read badly.

**`app.js` and `style.css` are served at an address that changes with every release** (`?v=<hash>`, put into
`index.html` by `server.mjs` at startup). Cloudflare rewrites `no-cache` on .js and .css to a four hour browser cache,
and on 2026-12-24 that left the owner's phone running the first release's script against a newer page: dead buttons
and missing features that no fresh-browser test could see. Reference any new script or stylesheet the same way, and
test a release from a browser profile that loaded the previous one.

Changing `ADMIN_PASSCODE` rewrites the existing owner's passcode in place. It used to create a second owner entry,
which hid the owner's earlier recordings from his own list.

**Words the Arabic uses, agreed with the owner on 2026-12-24** after he called the first wording poor: the checker is
المصحّح (not المدقّق, a proofreader), a flagged word is a ملاحظة and is described as "ملوّنة" on the result (not معلَّمة,
which reads as a woman teacher), answering the cards is تأكيد (not تقييم, which sounds like grading the reciter), reciting
from memory is تسميع, and a tester is a مشارك. Hints name letters ("سُمعت ميم بدل الراء", "لم تُسمع الهمزة") through
`LETTERS`, because a lone ه in quotes looks like the digit ٥. A card whose hint has no detail is titled "نطق غير واضح".
Clock times (the timer, the players, time left) keep 0:02 digits in Arabic too, since the Arabic zero is a dot; a
recording's length is written in words (`dur()`).

**The start button has to be on the first screen of a phone** (the owner's request): the picker is one row (chapter,
from, to) and a two-line preview, and the button's bottom edge sits near 376px on a 375 or 320 wide screen. Check that
number after any change to the home screen. The result screen has its own player (`wirePlayer`, also used after
recording), the Quran text is centred with a tinted, underlined word per flag, and once a recording is confirmed its
headline is the outcome (confirmed mistakes and false alarms). When at least 5 words and more than half of the words
said are flagged, a notice offers to record again. The owner's page shows a card per participant, not a table.

The owner found the first Arabic layout too small to read ("field titles are so small"), so the stylesheet has a type
scale at the top and nothing a person reads is under 15px; field titles are 17px bold in the ink colour, not muted.
Chapters are listed by name only, without their numbers, at his request.

**Before calling a page change done**, run every screen in both languages at phone size and look at the screenshots:
sign in, picker, record (feed a clip from `~/recite-checker/clips` through a stubbed `getUserMedia`; Chromium's fake
microphone hangs on this machine), check, each card, finish later, done scoring, delete, About, Results. Check
rendering in WebKit too, since the testers are on iPhones.

**Playback is a separate, louder copy.** The owner's iPhone records at about -52 dB mean (peaks near -30), 25 to 30 dB
under a normal recording, because the page turns the phone's voice processing off and iOS then applies no gain. The
engine makes `<id>.play.m4a` the first time a recording is played (rumble and hiss turned down, brought to about -24 dB,
limited) and serves that; `?original=1` on the engine's `/recordings/<id>` gives the untouched file, which is what the
check always reads. Level does not matter to the check: eight quiet recordings re-checked 27 to 37 dB louder on
2026-12-24 gave the same marks on six and one extra mark on two fast ones, and adding noise reduction before the check
made the fast ones worse (7 marks became 10), so **do not clean audio before checking**. The page always records with the
phone's echo cancellation and noise suppression off. A `?mic=voice` switch that turned them on was tried on 2026-12-24 and removed
the same day: on the owner's iPhone it gave 9 marks on Al-Mulk 1 to 4 against 1 for a raw take, and 8 against 3 in a car. A
recording made through a car's Bluetooth hands-free microphone has nothing above 4 kHz whatever the page asks for; squeezing
eight clean recordings to that bandwidth changed their marks by 0 to 2, and the owner said not to tune for car audio.
The listen-before-sending player plays a copy the page makes itself (`loudPreview()` in `app.js`: decode, bring the voice to about
-20 dB with at most 40 dB of gain, limit, 16-bit WAV); the recording that is sent is untouched, and if decoding fails the quiet
original plays. Playwright's WebKit cannot decode AAC, so that step can only be tested there with WAV input. The result screen
always plays the engine's copy, including right after a check (it used to play the quiet local recording then).

**The audio route answers byte ranges** (`/api/recordings/<id>/audio`: 206 with `content-range`, and a `content-length` on the
full reply). Safari asks for audio in ranges and will not play a reply that cannot give them. Until 2026-12-25 the route streamed
the engine's reply with no length and no ranges, and the owner could not play a 78 second recording on his iPhone; that became
visible when the result screen started playing the server's copy right after a check. The web app fetches the file from the engine
once and keeps the last four in memory for five minutes. The owner confirmed playback on his iPhone after the fix.

## Privacy

This repo and its image are public. Recordings, passcodes, tokens and models stay out of both. Nobody but the
owner gets a passcode until he says so; he makes them himself on the Results page. All recordings are to be
deleted when the test ends. Muaalem's QML 1.0 license needs the AI notice shown before first use and kept
available (the passcode screen and About), no ads, and a full read of its terms before any public release.

## What cutting one long recording showed (2026-12-25)

The owner's 78 second As-Saffat 1 to 15 (AirPods, -19.7 dB mean, clean) got 12 marks: 4 real (he skipped verse 14) and 8 he scored
as false alarms. Re-checking prefixes and verse-aligned pieces of the same audio (`/check?save=0`) showed five of the eight come and
go with where the audio is cut (ٱلدُّنْيَا at margin 27.4, ٱلْأَعْلَىٰ 11.6, جَانِبٍ/دُحُورًا 8.2, لَّازِبٍ 8.9), and other words get marked
instead in some cuts. Three are there in every cut: خَطِفَ, ٱلْخَطْفَةَ (Muaalem 10.2 and 20.7) and Tilawa's final vowel on عَجِبْتَ. So a
mark that does not survive a second pass over a shorter piece is probably noise; checking twice and keeping what agrees is an
untried idea, not a rule. One Muaalem difference at a word boundary is shown on both words (8:9 and 9:1 here), which counts one
false alarm twice. The same file took 27 s to check the first time and 207 s on a re-run, past the engine's 180 s request timeout.

Until 2026-12-25 every check of a passage that did not start at verse 1 crashed with "the check failed", and so did Al-Fatiha and
At-Tawba from verse 1, because only a chapter's first verse carries the basmala text in quran-transcript and those two carry none.
`plan()` in the worker now borrows it from 2:1. Nobody had tried such a passage before.

Trial the same day, test only (`save=0`, nothing changed in the checker): nine of the owner's scored recordings were cut at
pauses that fall on verse ends, each piece checked alone, and a mark kept only when the piece marked the same word. Of 37 marks
(18 real, 19 false alarms) that kept 15 real and 6 false and dropped 3 real and 13 false. All three lost catches were cases where
the piece marked a different word of the same verse. Pieces took 94 s in total against 55 s for the nine full checks. Which false
alarms drop changes with where the cuts fall, so the numbers are soft: one voice, 37 marks.

**A check of about 78 seconds of audio thrashes the mini's memory.** The same file took 27 s once and 191 to 207 s three times,
with about 2.2 million swap-ins and as many swap-outs during one check and the worker's threads all waiting; a 67 second prefix
took 8 s. Pieces of that recording took 33 s in total. Splitting long audio fixes the time whatever is decided about two passes.

## Not built yet

Splitting long recordings at pauses (Muaalem slows sharply on long audio and the stop search is quadratic),
showing repeats on the page, and testing fast recitation and 3 to 5 minute passages.

## Deploying

**`git push` to `main` is the deploy.** Nothing else. GitHub Actions builds a `linux/arm64`
image, pushes it to `ghcr.io/rafikee/recite:latest`, and calls the Coolify API, which
pulls the new image on the baradapi Pi and restarts the container.

```bash
~/.claude/skills/newapp/scripts/watch-deploy.sh recite     # follow the build + deploy
~/.claude/skills/newapp/scripts/verify-app.sh recite fn7arjjymydeyfasbro2nr2h 8105
```

Roughly a minute end to end for a small image.

**Don't watch "the latest run" and don't stop at a 200.** Both lie on a redeploy:

- `gh run watch` with no run id (and `gh run list --limit 1`) takes the newest row, and
  GitHub often hasn't created your run yet seconds after a push — so it reports the
  *previous* commit's `completed success`. `watch-deploy.sh` keys on
  `headSha == git rev-parse HEAD` instead, and waits when there's no run yet.
- `curl https://recite.barada.dev/` returns 200 from the container you're replacing. `verify-app.sh`
  compares GHCR's `:latest` digest against both the `:<HEAD sha>` tag and the digest the
  running container was pulled from, which is what actually proves Coolify pulled. Run it
  from inside this repo or it skips the HEAD half.

**Never `docker build` on the Pi, and never deploy by hand.** Source builds peg the Pi's
load past 20 and drop SSH; the whole pipeline exists to prevent that. If a deploy needs
forcing without a code change:

```bash
gh workflow run build-and-deploy -R rafikee/recite
```

## This app's values

| | |
|---|---|
| Public URL | `https://recite.barada.dev` |
| Image | `ghcr.io/rafikee/recite:latest` (public) |
| Coolify app UUID | `fn7arjjymydeyfasbro2nr2h` |
| Ports | host `8105` → container `3000` |
| Server | `baradapi` (Pi 5, `ssh baradapi`) |

## Secrets and env vars

`ENGINE_URL`, `ENGINE_TOKEN` (same value as `~/recite-data/engine-token` on the mini), `SESSION_SECRET` and
`ADMIN_PASSCODE` (the owner's passcode; changing it replaces the old one at the next start; set to a three-letter
one on 2026-12-24 at the owner's request, which is guessable and should change before testers join). Data is the bind
mount `/data/coolify/recite-data` → `/data` (`recite.db`), which the Pi's nightly backup covers.

Never bake them into the image — it's public. Coolify injects env at runtime; set them
through the Coolify UI at https://coolify.barada.dev, or the API
(`/api/v1/applications/fn7arjjymydeyfasbro2nr2h/envs`), then redeploy.

## When a deploy doesn't take

```bash
cd ~/dev/recite && ~/.claude/skills/newapp/scripts/verify-app.sh recite fn7arjjymydeyfasbro2nr2h 8105
```

Eight checks from the image outward; the first failure names the layer. Common ones: a 502
with the container healthy means the host port isn't bound or the tunnel ingress is wrong;
`running:unknown` in Coolify is normal for an app with no healthcheck; check 4 failing
(container digest != GHCR `:latest`) means Coolify never pulled and the site is serving the
old build behind a perfectly good 200 — re-trigger with
`gh workflow run build-and-deploy -R rafikee/recite`.

Full pipeline docs, including how this app was created and how to tear it down:
`~/dev/new-app-runbook.md`. Changing the port or the hostname touches three places (Coolify
`ports_mappings`, `/etc/cloudflared/config.yml` on the Pi, and the Cloudflare DNS record) —
read that runbook before touching any of them.
