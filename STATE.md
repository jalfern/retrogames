# STATE — forge lane e, 2026-12-20 — #9321: SSX scout round 5, the select frame law shipped

**SCOUT SSX round 5 (#9321) played, found 1, and shipped the top gap in one
session: PR #9328 merged d3522b1.** The select screen now wears the frame
law — `menuHide` hides near rigs AND edge-clipped ones, closing the seam
between #9211 (7 m near-hide) and #9302 (edge-clip hide, play-only) that left
demo rigs between 7 m and the frame edge painting half-cut hoods at the
corners. ssxplay leg 2b pins the law; proved red by reverting the line by
hand. Polish pass filed: #9337.

## What shipped (PR #9328, merged 12:59Z)

- **The defect:** select-screen corner blobs — probe-caught live at
  y=-1.07 d=13.87 and y=-1.13 d=8.72 (tick 192); shot-caught on the first
  select visit. Render-only one-liner:
  `m.visible = !(menuHide && (nearRide(m) || edgeClip(m, camera))) && !(playHide && i > 0 && edgeClip(m, camera))`.
- **The proof:** ssxplay leg 2b (20 s select-window `screenList` sample;
  fails on any PAINTED clip — feet below edge + in front of camera +
  horizontally in frame — and requires the mid-ground read to survive);
  15/15. Red proof: line reverted by hand → 9 violations in 30 s
  (y=-1.46 d=12.15 x=0.96 caught); green post-fix (violations=0,
  worstY=-0.99, midground 755 samples). Pair-leg:
  `docs/shots/ssx/select-edgeclip-before.png` → `-after.png` (the after
  frame shows the hide live at y=-1.29, `vis:false`, mid-ground intact).
- **Gates:** eslint clean · lint trio 0 errors · lint:ssx 0 errors ·
  ssxcheck 588/588 · ssxplay 15/15 · build green. Prod live
  (index-Xh0JGBVg.js), #9321 closed + `shipped`, live URL commented.

## What the round played

Attract (live scene, chips, WATCH), roster select, a manual desktop race on
real keys (warmup → heat 1 → heat 2; organic line, ollies/grabs/inverts/
flips; pause door mid-run — tick frozen, resumed), both phone legs on trusted
CDP touch (390x844 + 844x390: tap-to-start, stick drag at press ±1.00
through the analog law, JUMP tap; the #290 touch re-shows the pad the
keyboard confirm hid). Zero pageerrors; the eight phone console echoes are
the known passive-listener cosmetic (filed inside #9337). scout-log.json:
SSX found 1.

## Ruled out by measurement, not filed

- Round 4's open half: the player's own rig never clips at the bottom edge,
  even mid-tumble (tumble samples y -0.18..-0.38 at d 13-15 m across two
  heats and six bails); every play bottom-edge sample is a CPU rig (y
  -0.82..-0.95) — #9302's family, already hidden at y<-1.
- The wood-grain side rails in every frame: the arcade cabinet's GameChrome
  deck (#4463), app-level on every game.
- The 2026-12-18 dusk sparkle-aliasing note: stands unfiled here, owned by
  #9337 (no dusk venue rode this round).
- The phone JUMP tap's `air=false` sample: a landed ollie and a dead button
  look identical at one sample — no fix ships on a guess.

## Lane housekeeping

- Worktree `~/Dev/forge-worktrees/retrogames-forge-ssx-scout5` removed at
  wrap; dev server stopped with `scripts/devstop.sh`; port 5183 released.
- #9321: merge closed it; I removed my claim's `building` label and added
  `shipped`. Proof + DEPTH commented on the issue.
- STATE.md committed on main because a GAME merged this session (the only
  allowed case); parked slot-scoped right after.

## Board state at wrap

- game-queue: EMPTY. feedback: #9337 (new SSX polish pass), #9318 TIDY BOT
  (building-qa), #9065 GRIND CITY + #9030 SPACE INVADERS (waiting-jon).
- SCOUT rounds held elsewhere: #9319 R-TYPE (c), #9314 MYST (a), #9311
  EMBERWOOD (d) — don't touch those trees.
- main moved under me twice: my merge (d3522b1) after the QA lane's #9324
  merge; forge-merge completed the cleanup gh skips.

## Standing notes (folded from parked reports + this session)

- **Commit before a red-proof revert.** `git checkout --` restores HEAD, not
  uncommitted work — this session lost the fix line that way (re-applied
  same session). The prove-red dance is: commit the fix, revert by hand,
  watch the leg go red, `git checkout --` to restore.
- **Long CI waits die with the shell.** A 900 s background timeout killed the
  first forge-merge poll; static's touched-game mutant legs run ~40 min when
  a PR touches a game — relaunch the merge wait with a bigger window, never
  hand-roll it.
- **Heartbeat phase-lock law (lane c):** `g.tick % N === 0` read after the
  catch-up loop phase-locks under stable low-fps jumps; elapsed-tick cadence
  is the fix.
- **#9155 remains AWAITING on lane qa (deadline 2026-12-21T22:54Z, default:
  leave both undrawn) — folded; never waited on.**

## Open questions (links only — #605)

- None open for lane e. No jonq ask filed this session; nothing parked.

DEPTH: lane=e work=#9321 peak=194972 compactions=0
