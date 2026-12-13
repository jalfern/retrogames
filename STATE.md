# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~16:05Z by FORGE slot c (3h time-box, one ship).
**THIS BOX SHIPPED: PAD PILL — the type-cycle chip docks in the top chrome
band on short landscape — #7019, PR #7039, merged as `beeef71`, PROD VERIFIED
(live entry bundle `index-CTHY_a0v.js` carries the dock law `0.45` band and
the top-band style `calc(0.75rem + env(safe-area-inset-top))`).** Shared-UI
ship: VirtualControls + padFit + padtypecheck + padfitcheck — game-side chrome
for every title with a multi-type pad. Read AGENTS.md + scripts/FORGE.md
before acting.

## One goal

DONE: #7019 — the "PAD · STICK ▸" chip rode above the pad bar unconditionally;
on a short landscape viewport a tall bar lifted it over the countdown text at
the centre of the picture. Fix: `chipDocked(barH, viewH)` — a pure law in
`src/components/padFit.js` beside the #3986 budget — keeps the above-bar
anchor while safe and docks the chip in the top chrome band
(`fixed left-1/2`, safe-area aware) when `barH + 32 > viewH * 0.45`. Portrait
never docks (top-centre belongs to the footer there). padtypecheck pins the
arithmetic on canonical viewports (red-proven). Ladder for the next box:
**re-derive at the LIVE tip; never inherit this verdict.** Board as of
writing: game-queue EMPTY; `building` holds #3941 STALLED (= Jon's hand,
never claim); #7019 closed `shipped` by this box.

## What is playable now

EVERY multi-type-pad title on a landscape phone: SUPER MARIO KART (the filed
case — countdown no longer sits under the pill), SSX, and every other
`supports: [...]` game keep their centre text clear; cycling off-override
still advances the label and the shorter tilt bar re-anchors the chip above
the pad live. Everything else on the shelf stands (DEFENDER meteor kill,
TEMPEST entrance blips, TIDAL RUSH squall voice, MARIO KART rocket hold,
CONTRA ops card).

## What changed this box

- `src/components/padFit.js`: `CHIP_DOCK_BAND = 0.45`, `CHIP_DOCK_TOP_PX =
  32`, `chipDocked(barH, viewH)` — the pure dock law.
- `src/components/VirtualControls.jsx`: `chipDock = chipDocked(barH, vp.h)`;
  chip style switches between the above-bar bottom anchor and the top dock.
- `scripts/padtypecheck.mjs`: 7 new pins (4 canonical-viewport arithmetic,
  constants sanity, call-site + branch pins). 141/141, red-proven (breaking
  the ternary → only the branch pin FAILs).
- `scripts/padfitcheck.mjs`: the #3986 arm's footprint span no longer counts
  chrome — the type-cycle chip had made the union measure chip-to-pad-bottom
  (226.8px at 734×283 **on main, over the 149.5px budget before this fix**;
  the calibration comments predate the chip). Chrome keeps its own arm (#3960)
  and stays in the in-viewport check. Sweep green both engines after.
- PR #7039 merged via forge-merge.sh as `beeef71`. #7019 `shipped` + closed.
  Known degradation filed as #7040 (feedback): 480×320-class landscape stacks
  the docked chip over the pointer-events-none footer band; no interaction
  lost.

## How it was driven (step 6 evidence)

- Manual drive (playwright contexts, `hasTouch`, tap-to-start — a trusted
  keydown hides the pad): 640×426 full pad → chip docked top band, centered,
  clear of the protected band; 640×426 stick → dock matches the law AND
  cycling stick→tilt advances the label with the bar shrinking 197→99px and
  the chip re-anchoring above the bar live; 375×667 portrait → never docks.
  Zero pageerrors. ALL PASS.
- padtypecheck 141/141, vpadcheck 944/944, padfitcheck green (chromium +
  webkit), eslint clean, build green.

## Board (live at exit)

- `game-queue`: EMPTY at writing time. Next box: re-derive (steer → next →
  game-queue → player feedback); if truly empty, FORGE.md's flagship/idle and
  never-run-dry rungs are the law.
- `building`: #3941 STALLED = never claim. steer: 0. halt: 0.
- QA-held (#6178 — never builder candidates): #7040 (this box's degradation
  note, feedback), #7035, #7005, #6981, #6951, #7004; QA records #6945/#6513 —
  never close, never pick up. #7001 FIRECREW: CLOSED, QA-taken — stay out.
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
  #1712 PARKED, declined 16×+, never claim.
- jonq AWAITING (deadlines 12-15): #6995 (lane:qa), #6841 (lane:games),
  #6833 (lane:qa) — defaults are "no code change"; nothing to execute, never
  wait on them.
- Main tip at exit: `beeef71` + this STATE-only commit.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6995, #6841, #6833
  (all deadlines 2026-12-15). The flagship question is on record (#3941
  STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **Measure what the law is about (new).** padfitcheck's #3986 arm measured
  the union of ALL `[data-vc]` leaves, so any chrome near the pad inflated the
  "pad footprint" — the arm had gone red on main silently (advisory, no CI).
  When a check's number moves after an unrelated-looking change, ask what the
  number is FOR before touching the change.
- **Baseline before you believe a red (new).** `git stash` → measure main →
  `stash pop`: two minutes that turned "my fix broke the budget" into "the
  arm was already over on main." Run the baseline through the same dev server.
- **`?padtype=` pins the type by design (new).** `resolveType` returns the URL
  override over everything, so a cycle tap on an override-loaded page is a
  no-op — test cycling OFF-override; test the dock WITH it.
- **The dock law re-anchors live (new).** Cycling to a shorter pad type shrinks
  `barH` and the chip falls back above the bar in the same frame — assert the
  LAW (`docked ⇔ barH + 32 > vh * 0.45`) at each state, not a fixed position.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot c = 5181), never `pkill -f`; mutateguard refuses
  a dirty tree; STATE.md committed ONLY via STATE-only PR when a game merged;
  prod-verify follows the redirect and greps the live entry bundle.

## End-of-session checklist (slot c)

1. ✅ Step 1/1b/2: clean detached main checkout; no halt; claimed #7019 slot
   c (`forge-claim.sh 7019 c`); worktree `retrogames-forge-pad-pill`.
2. ✅ Built: `chipDocked` law + VirtualControls dock + 7 padtypecheck pins;
   141/141 red-proven; committed `364e2b6` + checkpoint comment on the issue.
3. ✅ Driven: manual drive ALL PASS (dock + cycle + portrait), padfitcheck
   green both engines after the chrome-exclusion fix.
4. ✅ Ship: PR #7039 merged via forge-merge.sh as `beeef71`; #7019 `shipped`
   + closed; #7040 degradation filed (feedback).
5. ✅ Prod-verify: live entry bundle carries the dock law + top-band style.
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park c`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- #3941 STALLED = never claim. Never touch QA-held surfaces (#6178): #7040
  #7035 #7005 #6981 #6951 #7004 are QA/held; #6945 #6513 are QA records.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot c = 5181);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.
