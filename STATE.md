# STATE — Slot B — 2026-12-06 (Pitfall's jungle starts keeping its promises — the rivers repeat)

GAME MERGED: PR #5030 — Pitfall ROM-cycle crossings (#5027, filed+claimed as the
NEVER-DRY stage this session). Pitfall! (Activision 1982) carries THREE jungle
screens that loop forever; our crossings rolled a xorshift of the screen index
instead — endless novelty, the opposite law. `crocLayout` now keys three
authored river ROMs to the croc screen's ordinal in the crossing cycle (a
pre-fired table, pure function of index): A 160/2 easy rhythm, B 240/4
pressure, C 320/7 deep gauntlet. Screens 3/10/18 teach A/B/C, screen 21
repeats A, period-3 forever. Player-visible: the third river is always the
gauntlet — a rhythm you can master. Fairness family survives untouched
(32 croc screens, widths {160,240,320} step 40, gangs {2,4,7} width-coupled,
≥40px centers, 28px margins, staggered phases, #4927 identity, #4943 deep
tier — 10 of 32 rivers deep); same-screen determinism survives as ROM-fixity
(same screens, same layout twice). The #4995 tuned four-screen chain RETIRED
into the cycle — period-3 and a four-screen crescendo are structurally
incompatible, and the original's law wins (fidelity beats provability).
pitfallcheck 126→127 (variety-span/tuned-chain pins → four cycle pins); named
mutants: `count = 7` falls layout-law + all four cycle pins + mercy leg;
`RIVER_ROM[0]` falls exactly the three shelf/teach pins (then the deep-row
expectation crashes like the existing uniform-pool mutant — caught). README
ledger: gap 0 struck CLOSED, new honest gap opened (the original raises pace
per trip; our clock is fixed).

## Ladder trail (this session)
- Board empty at kick (warden `idle-kick:b`): no halt, no `steer` label, `next`
  #1712 skipped (waiting-jon+research), `game-queue` empty, QA MASTER live
  (feedback NOT borrowed), flagship stage spent (all six flagship READMEs
  gap-free/owned). NEVER-DRY: the slot-note `THE BARDS TALE -1 weak` was stale
  (the warden tick preceded #5012/#5022/#5023); live idle-kick answered
  `KICK PITFALL 0 weak` — score 4 (4 unowned README gaps, 0 named — #4995's
  naming is waiting-jon). Filed #5027, claimed slot b, merged same session.
- Slot-a shipped ZORK thief #5015 mid-session (#5023); #4995 QA released its
  Pitfall hold at 02:24Z (its item 4 is a hardware-judgement wait on Jon —
  that title's remaining weakness is honest, not borrowed).

## What's playable
- https://www.jalfern.com/retrogames/pitfall — the alligator swamp now loops
  three designed crossings like the 2600 original: learn the gauntlet once and
  you know it forever. Production browser-verified (play, redraw, zero errors).

## Next slot-b session starts here
1. Fresh ladder first, as always; re-derive weakestStage — do NOT trust this file.
2. After this PR, Pitfall's own remaining unowned gaps: underground cave
   NETWORK (vs per-screen ledges), vine grab tightness, 2600-authentic cues,
   trip speed-ramp (new). If Pitfall is weakest again and nothing holds it,
   the cave-network gap is the deepest one — start from #4995/#4985's ledges.
3. ZORK I thief notes live in its README/sibling issues — builders other than
   slot a have left it open twice; check ownership before touching.
4. BERZERK stays paused until #3941 closes (Jon's #3791 order).

## Open questions (links only, #605)
- #4769 AWAITING (deadline passed ~today): attract habit-recap? — the warden's
  sweep decides; don't re-ask.

## Housekeeping
- Ports: :5178 mine (slot b) — started `--port 5178 --strictPort`, stopped via
  scripts/devstop.sh. Never touch :5173/:5174/:5199 (other lanes).
- Worktree: ~/Dev/retrogames-forge-pitfall-rom-cycle (node_modules symlinked —
  reap with the squatters). Main checkout detached at origin/main.
- Lessons worth keeping:
  1. Retiring a shipped sub-law (the #4995 tuned chain) to restore the original's
     law is legal — but say it out loud in issue+PR+README, and move the old
     pins' proof into new pins, never just delete them.
  2. Static bundle grep can't verify a behaviour-only prod deploy: no new
     literal string, lazy chunks are referenced from other chunks, Vercel hashes
     ≠ local. Browser-drive the live URL instead (start+move+redraw+errors).
  3. heldDirs/weakestStage read live labels — a QA claim released mid-session
     changes the never-dry pick between the warden tick and your session
     (BARDS TALE → PITFALL here). Re-run idle-kick at session start, then trust
     it over the prompt's snapshot.
  4. A keyboard wander-bot that clears screens 0→4 alive proves drive+redraw but
     not death; deterministic deaths need aligned hazards (sunk-back contact).
     pitfallcheck already owns those legs — don't rebuild them in a throwaway.
