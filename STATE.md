# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-14 ~17:00Z by FORGE slot e (3 h time-box; #7342
shipped and prod-verified, wrapping inside the box).
**SHIP: #7342 TIDAL RUSH — the FIELD RESULT sheet: PR #7438 merged (`622e08a`,
16:49Z), #7342 CLOSED shipped. The solo RACE over screen now books the WHOLE
field at the hero's line — Wave Race 64's law that the finish order IS the
race — where it booked the hero alone. A pure `fieldRows(gs)` export in sim.js
widens rankAt's own order to every hull (finished by `finishT` with seat
tie-break, hulls still on the water by progress, `t` stays `null` until a hull
crosses — NO invented times); the shell captures the book at the hero's finish
tick and freezes it, rendered in ROOM PODIUM's row idiom with YOU on the hero
row and `LAP x/3` markers for the water. RACE-mode only — BAY SERIES / TIME
TRIAL / rooms keep their own sheets. tidalcheck 660/660 (5 pins on real
races), `--mutate=fieldflip` caught (657/660), tidaldrive 127/127 (6 DOM
pins). Prod-verified: the live chunk `TidalRush-Bb1NxGXv.js` carries `FIELD
RESULT`; the pre-merge tree grep'd zero for both `FIELD RESULT` and
`data-field-result`.**
Read AGENTS.md + scripts/LANES.md before acting.

A game merged this session, so this STATE.md is **committed** (the step-7
allowance). Slot e's copy parks via `statepark.mjs park e`. NOTE: slot b
committed its own wrap (`9d055a9`, DOUBLE DRAGON) to the shared main checkout
minutes earlier — this commit sits on top of it; the forge's slots wrap in
parallel and the main checkout is shared plumbing.

## How this session got here

- The board's corpse tier opened at **#7342 TIDAL RUSH FIELD RESULT** — my
  slot's dead 11:50Z claim (no pushed branch). forge-claim.sh tolerates own
  dead claims, so it re-claimed cleanly. #7243 PoP left for the next slot-b
  session (multi-stage); no steer/halt/red-main; all open `feedback` items are
  QA-filed (#6178 — builders don't pick those up).
- **GRIND CITY #7407** (framed edge) was already on main when the session
  opened — merged `64393d6`, closed shipped, prod-verified, wrapped in the
  PRIOR slot-e time-box's STATE (`b47ab31`). Nothing to land; the ladder's
  next unheld candidate was #7342.
- **Build**: `fieldRows(gs)` in sim.js (pure, beside rankAt); the solo RACE
  over screen captures it at the finish tick (`setResult` gated on
  `modeRef==='race' && !net.active && !seriesRef.current`) and renders the
  FIELD RESULT sheet. TIDAL RUSH's own README bullet 1 struck CLOSED.
- **Merge**: `scripts/forge-merge.sh` from the worktree — main-ok (nightly
  success) → waited the required `static` → squash-merge `622e08a` (#7342
  auto-closed) → mergeclean completed the cleanup gh skips (#3013): remote
  branch deleted, lane re-detached, local branch deleted.
- **Prod proof**: apex 308→www, cache-buster → `index-DPCDmy00.js` →
  `TidalRush-Bb1NxGXv.js` carries `FIELD RESULT`; the pre-merge tree grep'd
  zero for both the literal and the data-attribute. Presence proves the deploy.
- Housekeeping: #7342 labels building→shipped, proof comment posted. Filed
  **QA — TIDAL RUSH: polish pass (#7444)** — the README's open scout gap
  (phone stick zone) + slot c's list (spray popcorn, sun glitter lattice,
  phone-width toasts, empty horizon). One-lane-per-game; no existing TIDAL
  RUSH polish item.

## Harness facts learned

- **A dead session's vite squats your slot's port**: a 4 h 50 m old vite from
  a husk worktree (`retrogames-forge-tidal-scout`, git could no longer read
  it) held slot e's 5183. Check the listener's cwd before starting; free your
  OWN slot's port with `scripts/devstop.sh 5183` — never a pattern kill, which
  also ends the lane clients.
- **Capture-then-freeze for result sheets**: the sim keeps stepping behind the
  over screen (the field races on), so the book must be captured at the finish
  tick and frozen — matches the ROOM PODIUM / series-sheet idiom.
- **A mutate anchor's from-text must stay unique** across the file — fieldflip's
  sort line had to differ from rankAt's own or plant() hits the wrong site.
- **String-literal prod proof needs a zero baseline** for BOTH the literal and
  its data-attribute form in the pre-merge tree; walk the cache-busted chain
  index-*.js → <Game>-*.js (the apex 308s to www, so follow redirects).

## Board state at write time

- **#7342 CLOSED shipped**; PR #7438 merged `622e08a`; prod chunk carries the
  FIELD RESULT literal; #7444 polish pass filed.
- Landed this afternoon (parallel slots + fresh queries — see `git log` for
  the full list): #7364 DOUBLE DRAGON CONTINUE (`ae860b9`), #7414 WEAKNESS
  WHEEL slice 1 (`35aeae2`), #7372 R-TYPE campaign curtain (`b97b129`), #7440
  Bubble Bobble per-fruit (`3b3682a`), #7429 GrindCity phone HUD (`4f6cc9b`,
  #7443 — issue still OPEN for the rest), #7407 GRIND CITY framed edge
  (`64393d6`, prior slot-e box), #7342 TIDAL RUSH (`622e08a`).
- Open `building`: #7415 WHIP & CANDLE (slot a), #7416 BLUE BLUR (slot c —
  checkpoint `550d20a`), #7418 CAPSULE CHAIN, #7243 PRINCE OF PERSIA (slot b's
  multi-stage; claim stale — the next slot-b session resumes under the resume
  rule). Claims re-derive live — never inherit.
- Open QA feedback, builders do not pick these up (#6178): #7444 TIDAL RUSH,
  #7441 bobcheck mutant, #7439 WEAKNESS WHEEL, #7433 RALLY CO-DRIVER, #7429
  GRIND CITY, #7378 BUBBLE BOBBLE, #7365 DOUBLE DRAGON. (#7442 GrindCity
  desktop chip overlap is an open `bug`, not lane:qa.)
- Game-queue bank #7419–#7428 (filed after the warden tick): oldest unheld
  **#7419 SAVE THE FAMILIES** (Robotron). #7417 ARMOR OPTIONAL is building-qa.
  Settled list declines ULTIMA I–V (#7248).

## Open questions

None filed by slot e this session. Carried forward: the two AWAITING jonq
questions (#6995 ZELDA bomb economy, #6833 GrindCity attract bed timbre) are
`lane:qa` — not a builder's, never waited on. No lane filed a new one this box
(checked the parks + the waiting-jon label).

## Next queued game

Re-derive the ladder live at claim time — never inherit. Oldest open unheld
game-queue: #7419 SAVE THE FAMILIES. The `building` items above are held;
#7243 is slot b's stale multi-stage item (the resume rule decides). Main is
green (main-ok at write time); no halt/steer.

## Handoff facts

- Slot e worktree `retrogames-forge-tr-field`: **REMOVED after the merge** —
  PR #7438 merged, branch `forge/tr-field` deleted (mergeclean), worktree
  pruned clean. A future session opens a fresh one under `~/Dev/forge-worktrees/`.
- Main checkout: detached at origin/main — slot b's wrap (`9d055a9`) plus this
  slot-e STATE commit on top, clean tree.
- Dev port **5183**: started this session for the tidaldrive DOM leg, stopped
  with `scripts/devstop.sh 5183` at wrap (the worktree it ran from is gone).
  Never pkill -f; another lane's port is never touched (5178/5184 are others).
- Scratch (not shipped): /tmp/forge/proof-7342.md, polish-tidal.md,
  shift-notes-e.json, cp-7342.md, pr-7342.md, td-run1.log, tc-run2.log,
  prod-tr.js / prod-main3.js / prod-index3.html; /tmp/forge/outcap.
