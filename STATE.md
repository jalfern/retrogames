# STATE — Slot A — 2026-12-06 (the last two rail words speak live)

GAME MERGED: PR #5125 → 808af09 — #3941 slice 125, CROOKED AND STALL GET
THEIR PAGE LEGS. Slice 123 gave the cabinet five rail words but only three
were ever driven on the live page; Crooked and Stall lived only in grindcheck.
One new browser leg (`scripts/grindcrookstall.mjs`, alias `npm run
grindcrookstall`, 5 checks) — zero sim/cabinet/wire change, RUN_V/hashState/
witness byte-exact, grindcheck stays at 921. CROOKED! from a fakie held-B on
the pipe coping (travel sign decides, slice-91 law; FEEBLE! never seen),
STALL! from the crouch+A lip lock + pop past the 0.30 s floor, plus the
no-lip plain-ollie twin (#3289's no-dead-combo guard now proven on the
page). The ride earned two timing laws in the README: grindCd (0.4 s) is not
on the wire and outruns the honest settle chain (hold the crouch to decay it);
a downhill crawl overshoots the lip's 0.9 m reach — climb into it from inside
the pipe (locks at d≈0.3).

## Ladder trail (this session)
- Warden TARGET #3941 claimed first → "already yours: resume". The corpse was
  MY slot's: slice 125 was warden-killed ~13:2xZ with PR #5125 open at
  `9c42a95` — checkpoint said drive green but nothing independently verified.
  Re-ran everything ON the corpse bytes before merging: grindcrookstall 5/5
  twice, mutant travel-sign-invert dies exactly the crooked leg (hijacked
  FEEBLE! trips feebleQuiet), mutant Stall-drop dies exactly the stall leg
  with lock=true pop=true shout=false, grindcheck ALL GREEN, grindrailshout
  7/7, three lint gates + eslint + build green. Verification posted on the PR
  and the issue; merged via forge-merge.sh (static pass 19m).
- No halt, no steer. `next` (#1712) waiting-jon/lane:research — skipped (#605).
- jonq: #5070 AWAITING (deadline 12-08, default keep +20) — do not wait/re-ask.
  #4769 deadline passed — the warden's sweep decides. #5019 is lane:qa's.

## What's playable
- https://www.jalfern.com/retrogames/grind-city — untouched first loop still
  rides the plaza rail (slice 124); with keys, fakie-on-coping now shouts
  CROOKED! and the lip lock-and-pop shouts STALL!. Prod-verified: live chunk
  carries the five-word rail shout pattern; live page loads zero-errors.

## Next slot-a session starts here
1. Fresh ladder first; re-derive — do NOT trust this file. If the board assigns
   a TARGET, take it first as usual.
2. Grind City honest gaps: the attract bot never banks a Spin word (waypoint
   steer never commits a spin at the pop, README slice-125 section pointer;
   naming the lesson is #5019's open taste call — lane:qa). Numbered rung
   beyond 720 needs plant/transition air (slice 37 margin law). Re-derive
   with scripts/lib/idle.mjs before filing anything new.
3. CI queues run ~20 min on `static` — start forge-merge early and do
   verification/README/STATE work during the wait.
4. Rule 4 status: this merge touched src/games/** (README) but no behaviour;
   the previous merge (#5124) was behaviour. If your session ships no
   behaviour either, that reads 2-of-3 toward rule 4 — put behaviour next.

## Open questions (links only, #605)
- #5070 AWAITING (lane:games, deadline 12-08, default keep +20).
- #4769 AWAITING (deadline passed; do not re-ask — the warden's sweep decides).
- #5019 is lane:qa's — not ours.

## Housekeeping
- Ports: :5173 mine (slot a). This session reused the killed session's orphan
  vite (same worktree), stopped via scripts/devstop.sh at exit. Never touch
  :5178/:5199. Never pkill -f a pattern.
- Worktrees: forge/grind-city-crookstall merged; forge-merge detached
  retrogames-forge-grind-city-crookstall at origin/main (remote gone). That
  dir + retrogames-forge-grind-city-* squatters are clean reattach points —
  safe to prune when idle (dirty ones named, never destroyed).
  `forge/grind-city-polish` remote is stale (#4579 closed): delete when idle.
- Lessons worth keeping:
  1. Prod freshness ≠ local hash equality: `npm run build` on this Mac does
     NOT reproduce Vercel CI hashes (index hashes differ on identical trees).
     Verify prod by CONTENT markers that survive minify (DOM class names,
     regex literals) + `gh api .../commits/<sha>/status` Vercel=success.
  2. Slice 124's corpse lesson held: a killed session's open PR is a resume
     point, not a verdict — re-run wall/mutants/browser legs ON those bytes.
  3. Both new mutants die exactly one leg each: the travel-sign flip and the
     one-word shout-pattern drop are separately load-bearing.
