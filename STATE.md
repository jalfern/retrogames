# STATE — forge slot b (Pitfall: the wall learns the ROM's edge — #5817 part 1)

## Shipped this session
**PR #5838 merged to main as `f45ad03`; live at jalfern.com/retrogames/pitfall.**

The underground wall now stands where the 1982 cart stands it: **85 / 680**
(the ROM's 17/136 ×5, from bit 7 of the room byte — `.checkWallHit` at
disasm 1682–1706), not mid-screen at 350/450. Collision and draw both moved;
the snap + `vx=0` barrier is unchanged. New ROM-flavoured **bounce thud**
(`playNoise(0.09, 0.16)`) on wall contact, **onset-gated** via
`player.wallTouch` — a held direction re-snaps every tick, an ungated noise
would machine-gun; one voice per approach.

The cave re-derived around the new bands in the same PR:
- **caveLedges wall rooms**: west [117,276] (sceneBits 0) / [117,156]
  (sceneBits 1); east [524,648] (sceneBits 0, either wall); sceneBits 1 east
  side-dependent — [644,760] against the left wall, **[633,648]** against the
  right: the unique legal window between hole 3's ±12 fall zone (ends 632)
  and the band's 12px margin (648). Law: every shelf edge stays outside every
  fall zone and ≥12px from a band.
- **shaftX pit pockets**: west [40,56] holds one slot (the grab rails' ±12
  stay clear of the band at 65; the next 20-step would not), east [713,760]
  holds three (rails clear of the band at 700, screen-edge law ≤760); the
  last-resort edge slot is unchanged so source pins survive.
- **pitfallcheck re-pinned**: escaper 85/680, entries, shaft legality
  (west/east pockets), riser band pins (65,105)/(660,700), screen-1 hop warp
  (720,550 — screen 1's wall is RIGHT at 680, byteAt(1)=0x89).

Evidence:
- `pitfallcheck` **227/227 green, first run** (escaper pocket drives both
  sides, shaft sweep ×255, #4930 route, #5213 tunnels, #5230, source pins).
- Gates: `lint:pitfall`/`lint:mario`/`lint:fps`/`lint:ai` 0 errors (warnings
  pre-existing, not in changed files); `npm run build` ✓ 7.37s; mutateguard
  clean; `static` SUCCESS on the PR; merged via `scripts/forge-merge.sh`.
- Prod verified **by content**: live `index-AJkzaDTw.js` (Pitfall bundles
  inline — there is no separate chunk) carries `ut==="left"?85:680` in BOTH
  the collision and the draw, the `wallTouch:!1` init, and the gated thud
  `Me&&!M.wallTouch&&(M.wallTouch=!0,$.playNoise(.09,.16))`.
- README laws updated in the same PR: shelf spans + the ≥12-from-band /
  outside-fall-zone law, the pocket law, the thud in cave voices, Honest gaps
  flipped — and the section's stale #5194 prose fixed (pit rooms HAVE carried
  pocket shafts since #5194; the README still said "none").

## Issue state
- **#5817 — part 1 CLOSED by this PR; the issue stays OPEN.** Part 2
  (ROM-scale hole fall-depths, single ~35px / triple ~55px gaps) stays filed:
  woven through the connected cave network (#4930 landing chain, ~40 gameplay
  pins at today's widths) — a cave-network rebuild, suggested as a future
  POLISH pass in the close-out comment. `building` label removed; checkpoint
  + close-out comments posted on the issue.
- **#5818 untouched** — the scorpion move law still mandates Stella emulator
  verification; not taken.

## Next queued
- **#5817 part 2** (hole fall-depths) — the POLISH suggestion above; claim
  with `scripts/forge-claim.sh 5817 <slot>` when a cave-network pass is
  scheduled. It is a rebuild, not a quick fix — budget a full session.
- **#3941 continues** — slot a is live in PR #5833 (GRIND CITY wheel-roll
  voice); the umbrella claim is per-session.
- Board stays saturated: no `game-queue` issues open; the never-dry ladder
  was empty at claim time (this session took #5817 from the parked handoff).

## Open questions
None filed this session (the weekly ask cap holds until ~Dec 16). Pre-existing
AWAITING (links only, #605): #5680 (lane:games — GRIND rung-6 capstone clock;
default "keep 70s", deadline 2026-12-11), #5602 / #5601 (lane:qa, deadline
2026-12-10).

## Lessons (each cost real time this session)
1. **forge-merge refuses while `static` hasn't REPORTED** — "never reported a
   state (last seen: none)" is a timing verdict, not a failure: poll
   `gh pr checks <pr>` until `static` reports (~80s here), then re-run.
2. **Verify the PR number before reading its checks.** `gh pr checks 101`
   happily returned `static=pass` for an OLD merged PR (#101, October) while
   the fresh one hadn't even been filed. `gh pr list --head <branch>` first —
   a pass on the wrong PR reads exactly like a pass on yours.
3. **Stale README prose ships as law.** The cave-shafts section still said
   "Screen 0 and the pit rooms carry none" — wrong since #5194. When re-pinning
   a law, re-read the README section that carries it and fix the drift in the
   same PR.
4. **Pitfall has no separate prod chunk** — it bundles into `index-*.js`.
   Content-check the index chunk (`wallTouch`, `?85:680`, `playNoise(.09,.16)`),
   not a `Pitfall-*.js` that doesn't exist.

## Repo state at exit
Main checkout detached at origin/main (f45ad03 + this STATE.md committed +
pushed per step 9 — a forge game merged this session; precedent `9dcdfb2`,
`3ec6d92`). Lane worktree `~/Dev/retrogames-forge-pitfall-walls` was clean
and detached at f45ad03 at merge, swept after (`git worktree list` no longer
shows it); `forge/pitfall-walls` deleted remote + local; PR #5838
squash-merged via `scripts/forge-merge.sh`, cleanup complete. Dev server
(port 5178) stopped via `scripts/devstop.sh`; no live corpse; `halt` issues:
none. Live lanes at exit: slot a in PR #5833 (GRIND CITY voice slice); QA
lanes active (#5816 studio, paperboy-art mini); slot b parked post-merge.
