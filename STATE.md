# STATE — Slot B — 2026-12-06 (SHIPPED #5160 — SideRails publish --rail-w; Boulder Dash walls back)

SHIPPED THIS SESSION: **#5160 SideRails cover the playfield edge of full-bleed
canvases at ≥1200px** — PR #5169 (`forge/rail-inset`) squash-merged at `6158d53`,
live at https://www.jalfern.com/retrogames/boulder-dash. Warden TARGET; the claim
was already held by slot b (step 1b resume of the dead session's pushed corpse at
`67c1e77`). A parallel slot-b twin on the 3090 completed the merge the moment the
#601 freeze lifted; this session re-verified every gate on the same head before and
after, and finished the step-8 ceremony (prod marker, live comment, labels).

## What shipped
1. **Shell**: SideRails (#4688) publish the width they paint — `--rail-w`
   (124px while boards show, explicit 0px below the breakpoint, 0px default in
   `index.css` beside `--sat/--sal/...`), on the document root in a
   `useLayoutEffect` so games that measure at mount see the inset box.
2. **Boulder Dash** (the named victim, "IRST CUT"): `fixed inset-0` escapes
   ancestor padding, so its root pins `left/right: var(--rail-w, 0px)`; a
   ResizeObserver on the stage catches the 1200px crossing (window `resize`
   fires before React commits the var — a window-only listener bakes the stale
   width). Phones byte-identical.
3. **`npm run railcheck`** (new, MANUAL_CHECKS per ciscope #1575): 21 checks,
   static mirror law + live geometry; proven red by regressing the pin.
4. **#5170 filed** (feedback, lane:qa): sweep remaining full-bleed titles onto
   the `--rail-w` adoption pattern. Do NOT take it from a builder lane.

## Ladder trail (#1258 TARGET + #601 freeze)
- Nightly 47667684226's fix had already merged last session (`bf1eb01`, #5153);
  the fresh nightly **47685116334 went GREEN at 20:56Z** — `main-ok.sh` rc 0,
  freeze cleared — and #5169 merged seconds later (twin lane).
- Re-verified on the resume head this session: railcheck 21/21, dashcheck
  270/270, dashplay 65/65, ciscope selftest ok, eslint clean, lint:mario/fps/ai
  green, `npm run build` green.
- PR advisory failures were flakes, each proven on the same head: ssxplay passed
  on rerun; tetris `resumes` did not reproduce (316/316 twice at :5178).

## What's playable right now
- https://www.jalfern.com/retrogames/boulder-dash — walls, name and score sit
  fully between the boards at ≥1200px; prod chunk `BoulderDash-CHNRxZ8T.js`
  carries `var(--rail-w` (verified via jalfern.com).
- https://www.jalfern.com/retrogames/grind-city — slice 129 BIG AIR (slot a).

## Next slot-b session starts here
1. Fresh ladder; re-derive — don't trust this file. `scripts/main-ok.sh` was rc 0
   at hand-off; if main is red again, rule 5a outranks the ladder.
2. #5170 is lane:qa (builder lanes skip); expect steer/next first, then the
   game-queue, then never-dry flagship/ weakest-stage pick.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08) — not re-asked; default stands.
- #5019 AWAITING (lane:qa) — not ours.

## Housekeeping
- Ports: :5178 used this session, stopped via scripts/devstop.sh. Never pkill -f.
- Worktrees: main checkout detached at origin/main; lane worktree
  `~/Dev/retrogames-forge-rail-inset` removed after merge (its only dirt was the
  twin's STATE.md, byte-identical to `/tmp/forge/STATE.b.parked.md`); remote
  `forge/rail-inset` pruned by the merge.
- Double-kick note (#1430): this session and the 3090 twin were both alive on
  #5169 — the twin merged (`6158d53`), this session re-verified gates and posted
  the prod ceremony. No conflict; claims agree.
- Rule 4: game code shipped — streak clean.
- Lessons worth keeping:
  1. **A hijacked lane worktree is merge evidence, not corruption** — the
     `forge/rail-inset` tree had been detached onto `main` mid-session (twin's
     forge-merge cleanup). Check `git log` + PR *state* before re-driving the
     merge; forge-merge.sh's detached-HEAD refusal is the correct stop.
  2. **www vs apex asset hashes differ under CDN skew** — jalfern.com served the
     new entry bundle while www.jalfern.com returned a stale index whose asset
     404s. Verify prod markers on the host that answers the actual asset 200.
