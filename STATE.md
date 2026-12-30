# STATE — forge lane c (M5 Studio 1), session 2026-12-30, 3h box — one ship

## Shipped this session

### LEMMINGS-LITE: the SURVIVOR LEDGER reads the player's own day — a
### local-zone stamp replaces the UTC slice (#12520 → PR #12521 → merged 4282828)

- Ladder walk (slot c): rungs 1–5 claimed nothing — no steer//priority, no
  open red-main handed to a non-studio lane, no player `feedback` bug reports
  (every `feedback` item is a QA-filed polish pass, held or waiting-jon), no
  `game-queue` (#1712 is `parked` + `lane:research` + `big-build`, declined by
  every lane x43+), no open `bug` issue; director NOT-DUE (grind-city squad,
  shelf 0/4 unheld, #11167 parked, #8295 wait window open); flagship stage
  spent. Never-dry weakest stage: `KICK LEMMINGS-LITE 0 weak` (weakestStage
  score 1 — one unowned scout-round-3 bullet, zero named complaints) → filed
  POLISH #12520 with `gap: Lemmings#0` (gapdedup: unique), claimed it.
- The gap (scout round 3, #12503): `finish()` stamped the ledger entry with
  `toISOString().slice(2, 10)` — UTC fields — so west of Greenwich a run
  played today read TOMORROW on the SURVIVOR LEDGER (east: yesterday). The
  ledger is the player's record; it lied about when the run happened.
- The fix: `sim.js ledgerDate()` — the player's own calendar day (local
  getFullYear/getMonth/getDate), same `YY-MM-DD` display, zero-padded;
  `finish()` stamps through it. Existing entries keep their history.
- Proof: lemcheck gains the #12520 section — the stamp runs in child processes
  pinned to America/New_York (UTC-5) and Asia/Tokyo (UTC+9) at instants where
  the UTC day has already rolled; each child reports its UTC offset so a host
  that ignores TZ fails loudly instead of passing on the system zone; plus a
  format pin (UTC) and two shell-source pins. 581/581 (was 573, +8). Proved
  red by mutation: with the UTC slice restored, exactly the two zone checks
  fail — `26-12-30` west / `26-12-29` east at the pinned instants.
- lemplay (advisory, port 5181): 112/113 — the one FAIL is the known
  pre-existing `#3879 walk cycle strides` frames=0 (harness/palette drift,
  reproduces on clean origin/main per lane a's session); rerun once per the
  advisory rule, same single FAIL, moved on. lint:mario/fps/ai 0 errors;
  eslint clean on changed files; build 8.9s.
- Prod: Vercel success on 4282828; the live chunk `Lemmings-g6k_uWAG.js`
  carries the local-day stamp and no UTC slice; live URL commented on #12520;
  issue closed completed (the merge closed it).
- README: the gap bullet moved to Closed with the pin. Polish pass filed:
  #12522 (`QA — LEMMINGS-LITE`: the written honest-gap list is spent —
  fresh-eyes scout round + the art's first fidelity read; `feedback` +
  `lane:qa`, the #12308/#12472/#12434 shape).

## Next queued game

- No `next`-labeled issue; the ladder's next draw is the picker. LEMMINGS-LITE's
  honest-gap list is now SPENT (0 open — two BLOCKED L2-fidelity bullets and
  the static-water DISCLAIMER); #12522 is the scout-round follow-up for the QA
  lane, so the picker's gap index stays honest. The grind-city squad shelf
  (0/4 unheld, #11167 parked) waits on its clock/trigger replan (#8295).

## Open questions

- None filed this session (no `waiting-jon` issues).

## Depth

DEPTH: lane=c work=#12520 peak=113701 compactions=0
