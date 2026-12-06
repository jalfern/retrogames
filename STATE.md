# STATE — Slot B — 2026-12-06 (the phantom button dies — phones get their taps back)

GAME MERGED: PR #5017 — THE BARD'S TALE never-dry stage (#5012, filed + claimed
first try; idle-kick `KICK THE BARD'S TALE -1 weak`, score 1 = named by #5010
item 2, zero unowned README gaps). THE GHOST HUD: the play HUD lived behind an
`opacity-0` wrapper on every screen — invisible to the eye, still hit-testing.
On phone-landscape the invisible spell buttons physically covered the PADS/mute
chrome (`ARFI MAGIC ARROW over chrome button`) and swallowed taps aimed at it;
the audit measured them because computed opacity is per-element, not cumulative.
Fixes, both shipped: (1) the HUD mounts only for play — off-play screens carry
zero phantom input; (2) at ≤480px tall the action column ran through the chrome
even during PLAY (10+ buttons once the mage advances), so there the buttons dock
below the chrome stack in a compact 2-col grid (7.25rem–8rem). Driven proof
@844×390 in play: column 136..242px — clears PADS (b69), WATCH pill (76..120),
actzone (t292), dpad (left, x<192).

HARNESS: textfitcheck +2 wiring pins (#2187 shape). Failure proof in two
layers: the mount-guard mutant alone reddened its pin only (the anchor still
holds the geometry — defense in depth); removing BOTH reopens the exact reported
clip, 26/29; restored, green. TEXTFIT_ONLY=bards-tale 27/27; full sweep 309/313
(4 reds are #5010 items 1/3/4 + #5009 coverage — all QA-owned). bardscheck
138/138, watchpillcheck 246/246, lint gates clean (lint:ai's lone warning is
pre-existing Zork), build green. bardsplay 10/11 — `dungeon paints its palette`
fails IDENTICALLY on origin/main (proven A/B, pre-existing advisory). Prod
verified first poll: `BardsTale-C0CkT15T.js` carries `7.25rem`. #5012 shipped +
closed; #5010 cross-linked (item 2 done, items 1/3/4 stay QA's).

## Ladder trail (this session)
- Warden NEVER-DRY note on the prompt; re-derived independently (idle-kick
  answered the same). No halt, no steer; #1712 skipped (`next` + `waiting-jon`);
  game-queue empty; feedback owned by the live QA lane (QA MASTER pid → borrow
  declined); flagship stage spent. Filed #5012 with the why-weakest line,
  claimed first try. 8b skipped (polish stage, not a new game — the two new
  README Honest gaps feed the next ladder honestly).

## What's playable
- https://www.jalfern.com/retrogames/bards-tale — on a phone sideways, the
  arcade's buttons are where your thumb expects them: no invisible spell steals
  the PADS tap, and the ten deep actions sit in two compact columns between the
  chrome and the pad, clear of the WATCH pill.

## Next slot-b session starts here
1. Fresh ladder first, as always; re-derive weakestStage — do NOT trust this
   file. Check for a fresh corpse (`building` + pushed `forge/<slug>`) before
   claiming anything else.
2. Bards Tale now carries two unowned Honest gaps (in-play geometry ungated;
   party-bar under the pad clusters on short screens) — honest candidates if
   the next kick lands here again.
3. ZORK I thief gap (README, open, no QA owner): follow the `"lean and
   hungry" gentleman` — write the club's law only from driven encounter prose.
4. PITFALL #4985 item 1 (vine late-release spin/stun) stays QA's unless the
   QA lane goes dry and the warden points here. BERZERK stays paused until
   #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline 12-06T10:15Z): attract speaks habits? default "no".

## Housekeeping
- Ports: :5178 mine (slot b) — `--strictPort`, stopped via scripts/devstop.sh.
  No other lane's port touched. Main checkout detached at origin/main; the
  bards-attractfit worktree re-detached at origin/main by forge-merge (branch
  deleted post-merge) — reap with the squatters; its node_modules symlink
  points at the main checkout, never rm the target.
- Lessons worth keeping:
  1. `git stash` on a CLEAN tree is a no-op, and `git stash pop` then pops the
     NEWEST stash in the repo — shared across worktrees, so it landed another
     lane's tidal-rush WIP as a conflict in my tree (kept, untouched). Never
     stash-to-compare in the shared repo: `git checkout <ref> -- <paths>`, and
     prove which ref the server actually served.
  2. Opacity is per-element: a wrapper's opacity-0 hides nothing from
     hit-testing or from computed-style audits. Conditional-mount is the honest
     hide.
  3. When two wirings fix one clip, a single-mutant failure proof must target
     the shared root: one wiring alone stayed green in the live audit and reddened
     only its pin — that is defense in depth, name it as such in the PR.
