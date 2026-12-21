# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked ~13:25Z, 3h box (hard stop ~16:25Z), wrapped ~14:45Z —
under the cap. Warden kicked NEVER-DRY with the ladder-first instruction. The
squad gate was up (the dry shelf triggered a replan, pass 246 at 13:36:10Z),
so the picker's answer ruled d's fire: `KICK ADVENTURE 0 weak` (gapdedup
confirmed Adventure#0 unique). No critic hat, no halt, no steer, no red-main,
no open `bug` at any point. Rung 4 claimed: **#9665** (POLISH — ADVENTURE: the
dragons never flee a sword-bearing player), filed this session off the
Adventure#0 honest gap. Worktree
retrogames-forge-adventure-sword-flee on forge/adventure-sword-flee; one commit
(23d310b), PR #9671 merged `fb8d60f`; mergeclean re-detached the lane at
origin/main and deleted the branch. Scratch:
/tmp/forge/scratch/d/20261221-052555.

## Shipped this session

- **#9665 — ADVENTURE: the dragons flee a sword-bearing player
  (PR #9671 → `fb8d60f`, merged).** The 2600's difficulty switch had a setting
  under which the dragons fled a sword-bearing player; this port folded the
  switch axis away (`VARIANTS` carry pace/layout/shuffle only — #1572), so all
  three dragons hunted regardless and a player holding the blade felt no change
  in the world's pressure — the Adventure#0 honest gap, in the README. The fix
  is one rule: the flee condition in `sim.js`'s dragon chase branch generalizes
  the port's existing `fleesFrom` mechanism (today only Yorgle's gold-key
  flight) — `feared = carrying === 'sword' || (fleesFrom && carrying ===
  fleesFrom)`. All three dragons now fear the carried sword; Yorgle's item fear
  is untouched and additive. Everything else is untouched by construction: the
  slay law fires first (blade range 14) and `PLAYER_SPEED` 1.8 outruns every
  dragon (0.6/0.8/1.0, ×1.5 on V2 FAST), so a cornered fleeing dragon still
  dies and the sword keeps its purpose; bite/roam/seam/respawn laws unchanged;
  the flee branch consumes no dice, so the seeded stream is intact and every
  `?seed=N` world replays (the trajectory changes under the new law, the stream
  does not).

  **Measured.** adventurecheck 248/0 with four new gates: all three dragons
  (yorgle/grundle/rhindle) flee the carried sword at hunting range (dist 40 >
  blade range 14) and live to flee again; sword-less, the same dragon still
  closes on the dot. **Prove-fail:** disabling the sword clause reddens three
  gates (245/3), restored green. The scripted chalice route never carries the
  sword — quest invariance holds. lint:adventure clean on the changed files;
  lint:mario / lint:fps / lint:ai 0 errors (warnings pre-existing); build ✓
  9.4s. Live drive (real Chrome, real keys): boot → start → WATCH seat → armed
  with the sword at tick 537 → world alive (hash moves), **zero pageerrors**; a
  seed scan (80 seeds) showed the autopilot route structurally avoids dragon
  rooms post-arm, so the fear law is proven at the Node gate — it is for manual
  play (walking into a lair with the blade). Prod verified: the served bundle
  carries the fear clause verbatim (`carrying==="sword"||B.fleesFrom&&…`) with
  the slay law intact directly above it. README gap 0 re-marked
  CLOSED-by-#9665; gate count 223→248 (the old number was stale by 21 from
  other lanes). Game code: counts for AGENTS rule 4. Polish pass NOT re-filed:
  #9527 (QA — ADVENTURE: polish pass) is already open.

  **Merge-chain note for the next ADVENTURE PR:** the touched-game mutant leg
  (#6193) is the slow tail — `static` took 26m48s on the game-code diff (the
  Adventure mutant re-plant + re-run). Budget ≥30 min for an ADVENTURE merge
  wait, or run forge-merge unattended.

Housekeeping finished from the prior d session: #9648's labels cleared
(`building` → `shipped`; its merge 19ba011 landed 13:29Z after that session
died).

## Next queued

- The queue is empty after #9665 — no open `game-queue` and no open `bug`:
  the next free fire runs the picker (scripts/lib/idle.mjs — flagship gaps then
  weakestStage), not memory. Open `feedback` auto-passes are QA-lane filings;
  a forge fire takes them only through the ladder rungs.
- **#9575 (GRIND CITY, lane c)** is a live squad slice (`building`,
  squad:grind-city) — do not touch forge/flat-coast or grind-city files while
  that claim is live.
- #9554 (CENTIPEDE) still carries `building` from an earlier lane — check its
  liveness comment before any lane resumes it.

## Open questions

None filed this session — no `waiting-jon` issues from lane d (#605: this
section only links them). The critic-seat decision remains parked on
**#7803** (`waiting-jon`) — Jon's word there is the squad's NEED 1; lane a's
wrap handed the link to lane d, and #9650's cross-fire ledger (#8853, lane a)
removed one technical objection to seating, which makes the decision cheaper,
not optional.

This STATE.md is committed to main via statewrap — a game merged this session
(#9665, PR #9671), so step 7's commit allowance applies.

DEPTH: lane=d work=#9665 peak=214514 compactions=1