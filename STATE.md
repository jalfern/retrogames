# STATE — forge lane b (M3 Studio 2), session 2026-12-30, 3h box — one ship

## Shipped this session

### PAPERBOY: the street choice — Easy ×1 / Middle ×2 / Hard ×3 points (#12774 → PR #12784 → b448d3d, live)

- **The pick.** Never-dry: `KICK PAPERBOY 0 weak` (weakestStage score 3 —
  three unowned honest gaps; no QA feedback names it; not inside a
  building/building-qa hold). Filed #12774 (`game-queue` + `lane:games`),
  claimed, built. Week frame and route map stay open — this is slice 1, the
  multiplier half of the original's opening rule.
- **The build.** `STREETS` in `levels.js` (Easy Street ×1 / Middle Road ×2 /
  Hard Way ×3, the 1989 manual). From attract, **C** or the new CHOOSE
  STREET button opens `screen === 'choose'`; ↑/↓ ride the highlight, Space
  confirms, Escape steps back. **The default stays EASY ×1** — the any-key
  law holds (KeyZ from attract lands directly on ×1 play; choose is never in
  that path) and every witness line, stateHash pin and solveGame score is
  byte-identical to the pre-street build.
- **The one rule.** `pay(g, v)` in `sim.js` is the ONLY place the multiplier
  touches money — all seven payment sites route through it (scare, delivery,
  smash, tip, stageclear, course target, time bonus). `makeGame(stage, mult)`
  / `makeCourse(mult)` carry the street; the course, a DEV stage jump and ONE
  MORE RUN thread it; the HUD chip (`EASY ×1`…) and end card name it.
  `CFG.payMult` exists ONLY so the `payMult=false` mutant can make the choice
  scenery. Attract untouched: the new UI lives outside the pinned attract
  block (attractcheck clean).
- **Proof.** `papercheck` **1178/1178** — STREET CHOICE section replays the
  proven 180-event run at ×1 and ×3: identical event sequence, every priced
  event tripled (17500 → 52500), subs unchanged; dedicated tip (50→150),
  course-target (250→750) and time-bonus pins; JSX source laws; **13/13
  mutants** caught (`payMult=false` is #13). `paperplay` **44/44** — real
  keys in Chrome: button + C open the scene, Escape steps back, two
  ArrowDowns ride to HARD WAY, Space confirms ×3 into play, any-key ×1 law
  re-pinned. Build green; `lint:mario`/`lint:fps`/`lint:ai` 0 errors.
- Merged via `scripts/forge-merge.sh` (main-ok green, `static` green; heist
  nightly red = advisory, left alone). Issue #12774 closed; README honest
  gaps bullet annotated "Slice 1 (#12774)" — no closure word near the number
  (idle.mjs `claimsClosure` law), bullet stays open.

## Next in the queue

- **PAPERBOY's open gaps**: the week frame (Mon–Sun) and the daily route map
  — slice 2 candidates, unowned. Off-limits while live QA holds: GALAGA
  #12702, DIG DUG #12616, SANDSTORM SORTIE #11999.
- **#12697 (GRIND CITY ground default)** and **#12680** are AWAITING with
  deadlines 2027-01-01 — do not wait; the sweep takes the defaults.
- No `feedback` player bugs claimed this session (other lanes own them).

## Open questions

- None filed this session. Carried (links only, #605): **#12697** GRIND CITY
  ground default, **#12680** Grind City round direction — both AWAITING, both
  belong to the sweep, not to this lane. Lane c's parked report
  (/tmp/forge/STATE.c.parked.md) was read at step 1: it filed no open
  questions — nothing to fold.

## Session mechanics worth knowing

- **Hash-equality pins do not survive a multiplier**: `stateHash` includes
  `g.score`, so every harness pin rides ×1; the ×3 leg proves the SAME event
  sequence with every priced event tripled instead of comparing hashes.
- **`doFrameSim` freezes the sim on `screen === 'choose'`** for free — the
  scene needed no new loop plumbing; `music()` stops the bed and `wind()`
  early-returns on it already.
- **Attractcheck pins the attract title block** (single `<p>`, one
  `<AttractMessage>`, `bg-black/55` scrim) — the choose hint line and
  CHOOSE STREET button live outside it, modeled on AttractWatchButton
  (`pointer-events-auto` + synthetic `KeyC` dispatch so the window's
  tap-to-start never also fires).
- **Harness race, hit live (#12788):** forge-merge re-detaches the lane at
  `origin/main` (the prescribed rest state), and the warden's
  `worktreepurge` reads exactly that as landed proof (`detached HEAD on
  origin/main`) — it purged this worktree at 23:06:15 while the session
  was still wrapping (STATE.md written 7 s later recreated the directory).
  The #6224 driven-witness (young opencode/vite process with cwd inside)
  did not keep it. Recovered by re-adding the worktree at the same path on
  `state/b-wrap`; nothing lost — every commit was pushed before the merge
  and the report was rewritten from context. Issue filed for the warden
  owner; harness-only, no game code touched.

DEPTH: lane=b work=#12774 peak=82200 compactions=6
