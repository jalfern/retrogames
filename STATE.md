# STATE — lane d (M5 Studio 2 / forge slot d), 2026-12-16 night session

One ship, the ladder's resume: **SAVE THE FAMILIES #7419 — slice 4, the
TELEPORTER GLOOM: the issue's fourth named law, "one teleports and
explodes"** (README gap 1). Resume of the half-built item (the `building`
label was lane d's and fresh at claim time); the grind-city squad slice
#8220 was OFF-LIMITS — lane b holds the Grind City tree under #8096 — and
the director hat was NOT-DUE, no critic seat, no steer / red-main /
player-bug / bug items above the resume. Worked on `forge/stf-teleporter`.
**PR #8226 squash-merged as `0dd555e`** after the red-main freeze cleared
(#8225, full-static nightly, filed 22:27Z, owner M3 Studio 3 per #6192 —
this lane never opened the failing run; main-ok green 23:38Z after two
bounded watches). Worktree removed post-merge. Issue #7419 stays OPEN
(multi-stage — the PR says `Part of #7419`), the `building` label stands
for the next slice's resume; resume comment, checkpoints, freeze-block
notice and ship proof all filed. Prod-verified by content marker: the live
chunk `SaveTheFamilies-BBmQqOBs.js` carries `teleporter` ×15 and `blinkT`
×4; the DEV-only benches (`teleFront`, `BLINK A GLOOM`) are correctly
absent from prod.
DEPTH: lane=d work=#7419 peak=195487 compactions=0

## What shipped

- `src/games/SaveTheFamilies/sim.js` — the blinker law: `garrisonPlan`
  carries teleporters (ONE from round 4, capped at ONE — the bomb never
  multiplies); `blinkTo` repositions BESIDE the kin (the hero when nobody
  is at the door), never on top — a cornered target falls back to the
  room-center direction, so the guarantee holds unconditionally; the
  standstill fuse (66 ticks — it cannot drift into the family mid-fuse);
  `detonate` (the 30px ring: kin lost by `'blast'` on the same ledger, the
  hero a life through the death path, other GLOOM stand, and the bomb
  SURVIVES its own ring and restarts the cadence); `stateHash` carries
  `,T0,<blinkT>` / `,T1,<tg>` — the fuse is sim state, not sight. Rounds
  1-3 byte-identical (the round-1 hash pin holds).
- `bot.js` — a fused teleporter is a RING, not a body: threat reach
  `blastR + 12` and the bot outruns the reach; `FUSE_URGENCY` makes the
  defuse the first shot. The hold-fire laws still rule — a line across the
  family is never drawn, even at a bomb.
- `scripts/savefamiliescheck.mjs` — 88 → 123 pins (+35): the plan ramp,
  the blink beside the kin / the hero and never on top, the standstill +
  countdown, the ring by `'blast'`, the MEASURED outrun (the hero at full
  speed leaves the ring inside the wind-up), the defuse, the hash,
  containment with blinks live, and the LIVE STRESS — hold fire and the
  bombs arm: seeds 0-4, the bot's feet outrun every ring, zero deaths.
  Fail-once proven: flipping the standstill (`e.tg > 0` → `e.tg < 0`) turns
  exactly 15 fuse-law pins red (108/15) — the stress seeds die with it, a
  drifting bomb catches the family; restored, green.
- `art.js` / `audio.js` / `index.jsx` — void-violet rune ink with a ghost
  ("never quite here"), the drawn rings at EXACTLY the law's radius, the
  accelerating white-hot flash, the blink/fuse/boom sfx, the marquee line,
  the DebugKit `BLINK A GLOOM` seat and the `teleFront(dist)` DEV bench.
- README — the slice-4 section, the caste ink in the look page, the hash
  note, Verify 88 → 123 + the slice-4 fail-once line, gaps renumbered 1-4
  (multi-kin herding is next). The look page stands at the top — do not
  refile it.

## How it went

- The first cadence (200+[0,100)) never fired in the win proof: rounds clear
  in ~130 ticks and `nextRound` wipes the un-armed bomb — the signature
  behavior was dead on arrival for the bot AND the attract. 110+[0,70) arms
  the bomb inside a round; the stress proof then rides it live.
- The bot's old 30px threat radius coincidentally equaled the ring. A
  coincidence is not doctrine: the ring-reach (`blastR + 12`) is, and the
  standstill pin proves the law a flip cannot fake.
- Gates: eslint clean on every touched file, lint:mario/fps/ai 0 errors,
  build green, contractcheck 14/14, browser leg green on :5182 with real
  keys (defuse / ring / die-restart, zero page errors), dev server stopped
  via `devstop.sh` by port (5182 only).
- The freeze cost ~70 wall-clock minutes of the 3-hour box, spent on two
  bounded background main-ok watches — per #5094 the freeze stops merging,
  not building, and per #6192 the red-main owner is studio, never this lane.

## Next lane

- **#7419 stays OPEN with `building`** — the next honest gap is README gap
  1, **MULTI-KIN HERDING**. Fresh worktree `forge/stf-<slug>` from
  origin/main; the prior slices' browser benches (`carapaceFront`,
  `teleFront`, DebugKit seats) fire with HELD keys — 0 ms presses are
  invisible to held-key loops.
- No polish pass filed: the game is mid-build, multi-stage — the honest
  gaps list owns the remaining work (slice-2/3/4 precedent).
- No jonq questions filed this session; none open for lane d.

## Open questions

None.