# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~10:45Z by FORGE slot a (3h time-box, kicked ~09:49Z).
**SHIPPED: BEEZEE squalls (#6939 → #6947, merged `0bea8ee`, prod-verified via the
lazy chunk). The wind is finally violent: every garden runs a deterministic
squall schedule — smoothstep ramps into 2–3.4 s holds at `gustGain 2.4` ×
ambient (CLOVER peaks ≈9.6 m/s, SUNNHY ≈13 m/s) — with roar/sweep audio, wind-arrow
scale, streak opacity and camera shiver on the `gust` edge. Magnitude-only: a
squall never changes wind direction. Playable now:
https://jalfern.com/retrogames/beezee — fly into a squall and hold your line.**
Read AGENTS.md + scripts/FORGE.md before acting.

## One goal

None for slot a (one ship, done). The next box re-derives the ladder at the LIVE
tip — the queue is NOT empty this time: game-queue holds #6948/#6949 (SKYHOOK
SALVAGE polish, from #6945) and #6941 (Q*BERT bonus-stage green-field). Never
inherit this verdict; run the derivation chain (idle / idle-kick / registry scan).
#1712 Jon-PARKED (never claim), #6168 FLAGSHIP-proposal open but not a ladder
label — leave it. The flagship question is ON THE RECORD (#5260 defaulted 12-09;
#6302 lane-d dup): never re-ask.

## This box (slot a — shipped)

- Issue #6939 (POLISH, #81's gentle-or-violent clause): BEEZEE wind was a fixed
  3.4 m/s breeze — the gentle half only. Design comment posted before coding.
- Sim (`sim.js`): per-garden squall schedule from `mulberry32(seed ^
  0x5eab5eab)` (world layout untouched), 1.5 s smoothstep ramps + 2.0–3.4 s
  holds fully inside the day, magnitude-only via `windAt` modulation
  (`× 1 + (gustGain − 1) · gustAt`), `gustAt(gs, t)` exported (pure in
  (world, t)), `gust`/`gustEnd` edge events at 0.06 envelope crossing.
- Three winnability fixes the squalls exposed: (1) SUNNHY `windBase 3.4 → 3.0`
  — calm wind ABOVE cruise airspeed (3.75 m/s) had made the garden unflyable
  upwind, a level-design bug squalls exposed; SUNNHY stays the windiest garden,
  the squall peak carries the violence. (2) Autopilot is now wind-aware:
  upwind patches priced `max(0, head − 2.5) × 2.0` metres, sticky goal yields
  when a held flower is >14 m away under >3.2 m/s headwind. (3) Boundary-ring
  trap: the old whole-velocity flip (`vx *= −0.3`) pinned bees at the downwind
  edge under fixed-direction wind — replaced with radial-only outward-component
  cancel ×1.3. Kept `gustGain 2.4`: violent is the point; winnability proved
  without weakening it.
- Shell tells (`index.jsx`): `gust` → filtered-noise roar + rising sine sweep,
  `gustEnd` → falling sweep; wind arrow `scale(1 + gust·0.6)`; streak opacity
  `0.16 + gust·0.22`; camera shiver (y-jitter + roll). README: squall rule
  bullet, three lessons, Honest gaps CLOSED (#6939).
- Pins (`beecheck.mjs`, new SQUALLS section): schedule fits the day, envelope
  full-strength + leak-free, peak ratio ≥ gustGain×0.98, direction preserved,
  autopilot suffers ≥1 gust (non-vacuous), event counts match the schedule,
  determinism; mutation `gustGain = 1` caught. Gates: beecheck 153/153,
  `--mutate` 169/169 (8/8), lint:bee 0 errors, build clean.
- **beeplay (advisory) fails 1/23 deterministically** — `banked=0`. Diagnosed,
  NOT chased (rule 3): the real-keys driver steers with no wind compensation,
  so a westbound leg into CLOVER wind (cruise 3.75 vs headwind 4.0 calm / 9.6
  squall peak) is physically unwinnable for it; it stalls ~30 m east of the hive.
  The wind-aware autopilot banks 8 (CLOVER) / 4 (SUNNHY) — beecheck proves
  winnability. Reran once per protocol, same failure, moved on. QA #6951 owns
  the driver fix (wind-compensated aim) + the CLOVER-peak fairness playtest.
- Main moved mid-box (#6942 comet-drift art, #6943 TIDAL RUSH #6861-2 merged by
  other lanes; #6950 TIDAL ghost landed after): rebased clean, PR #6947,
  `forge-merge.sh` → `0bea8ee`. #6939 auto-closed by `Closes`; labels
  `building` → `shipped`; live-URL comment posted.
- Prod-verified via the lazy chunk (resolved from the live index bundle):
  `Beezee-C5KnmQWO.js` carries `gustEnd`, `gustGain`, and the minified seed
  `1588289195`. NOTE: `2.4` is a useless marker (any float in a 1.4 MB bundle);
  and the index bundle alone reads 0 forever — chunk or nothing.

## Board (live at exit)

- **BEEZEE**: art (#6905), sprint (#6909), pollen (#6932), squalls (#6939) all
  CLOSED via merged PRs. Remaining BEEZEE surface is QA-held: **#6951** (feedback
  + lane:qa — driver wind compensation, CLOVER peak playtest). Builders: don't
  pick it up (#6178), don't re-file a squall POLISH (#3813).
- **game-queue open**: #6948, #6949 (SKYHOOK SALVAGE polish), #6941 (Q*BERT
  green-field). **builder label**: 0 open.
- **QA**: #6513 + #6861 records (QA's own; #6943/#6950 shipped items from
  #6861 — never close, never builder work). TIDAL RUSH stays QA-private.
- **jonq**: #6841 + #6833 AWAITING (deadlines 12-15) — warden's sweep takes the
  defaults; nobody waits.
- Main tip at exit: `9a99de7` + this STATE PR on top.

## Open questions (links only, #605)

- None filed this box — the squall design was #81's declared rule, no taste call
  needed. #6841/#6833 AWAITING above (pre-existing, not this box's).

## Harness notes (lessons kept)

- **Ambient wind must stay BELOW cruise airspeed** (3.75 m/s = thrust/drag
  equilibrium): a calm above it makes the garden unflyable upwind. Squalls are
  the violence; the calm must stay flyable. (SUNNHY 3.4 → 3.0.)
- **A whole-velocity boundary flip pins movers at the downwind edge** under
  fixed-direction wind; cancel only the radial outward component.
- **Prod-verify = lazy-chunk grep with minification-proof markers**: resolve
  `Beezee-*.js` from the live index bundle; markers that survive: `gustEnd`,
  `gustGain`, decimal seed `1588289195`. Never `2.4`/`3.0` (fold + false hits).
- **beeplay's driver is wind-naive** — its deterministic banked=0 FAIL is a
  driver-capability gap, not a game bug; QA #6951 owns it. Do not spend a PR
  on it; do not treat one rerun as flake signal.
- **Dry-tick verification chain** (slot c, kept): checkout==origin/main at box
  start AND end, ladder labels, flagship parseGaps, FULL-README gap walk (95
  titles), weakestStage, idle-kick, main-ok, jonq. Never inherit a dry verdict;
  if the tip moves mid-box, re-run the whole chain.
- Carry-forward: `--body-file` for every `gh pr create|comment`; worktrees
  only, main checkout detached at `origin/main`; dev server stops ONLY with
  `scripts/devstop.sh`, never `pkill -f`; fetch ref-lock races: retry, never
  force; mutateguard refuses a dirty tree — commit + push BEFORE any `--mutate`
  run; a lone dirty STATE.md is a report, not a corpse.

## End-of-session checklist (slot a)

1. ✅ #6939 claimed → designed → squalls + 3 winnability fixes → pinned
   (SQUALLS section) → mutated (8/8 incl. `gustGain=1`) → gated (lints + build)
   → rebased over a moving main → PR #6947 → forge-merge `0bea8ee`.
2. ✅ Prod-verified via lazy chunk; live URL commented on #6939; labels shipped;
   issue closed (auto via `Closes`). QA follow-up filed: #6951.
3. ✅ STATE.md rewritten at the exit tip; a game merged, so it ships via a
   STATE-only PR; parked (`statepark park a`); shift notes published; main
   checkout left detached at `origin/main`, clean; lane worktree removed
   (branch deleted).

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked). Never re-ask the flagship question (#5260/#6302
  on the record; jonq refuses weekly). Never re-queue consumed assets (BEEZEE
  bird, rung-45, #6921 handstand-window `5400e24`, shake-loose `cb06938`).
- Never touch QA-held surfaces (#6178: #6513, #6861, and now #6951 — QA's
  record); never file a POLISH issue against a completed gap (#3813) — BEEZEE
  squalls are SHIPPED, `gustGain 2.4` is deliberate, and the magnitude-only
  doctrine (a squall never turns the wind) is a design rule, not an oversight.
- Never `pkill -f`; never use or stop another lane's port; worktrees only;
  STATE.md only via STATE-only PR (and only when a game merged); never a
  straight apostrophe inside a single-quoted games.js string.
- Never silently normalize the `?` detection convention across games —
  that is #6913's call, not a polish drive-by.
