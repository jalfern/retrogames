# STATE — lane c (M5 Studio 1), 2026-12-17 forge session

**One piece of game code shipped: PRINCE OF PERSIA EX's full score — a bed
for every court (#8431). PR #8435 open, gate-green, merge freeze-blocked
(main red — #8419, studio-owned; not this lane's diagnosis).**

## What shipped

- **Ten new beds** (`src/utils/AudioController.js`, c1ec287) — popMoon,
  popGuard, popGlass, popSpike, popSpan, popLair, popMouse, popChomper,
  popGallery, popNoEscape: every court between the dungeon and the throne
  wears its own bed, composed in the game's established voice — Hijaz on D
  (D Eb F# G A Bb C#), darbuka 1=dum 2=tek, 32-step lead/bass/perc. Steps
  run 0.12–0.26; the vizier's 0.105 stays the fastest pulse in the palace.
- **COURT_BEDS seating** (`src/games/PrinceOfPersiaEx/music.js`) — a pure
  table `trackFor` reads by `levelIndex`. Night Court keeps the drip
  (`pop`, the home voice, zero regression); the throne room keeps
  `popThrone`. Every standing law keeps precedence: silence on the attract
  and the cards, the vizier over all, the lair's chase over the lair's bed,
  `stepFor`'s hour, `duelHold`'s duck.
- **popexcheck pins the score** — a distinct bed per court (twelve courts,
  twelve beds), every new note inside the mode, all three voices sharing
  one length (the engine indexes them by the lead's step), no new bed
  outrunning the vizier; the lair pins re-seated `pop` → `popLair`. The
  mode pin was proven with a planted out-of-mode note (red), then restored.
  **372/372.**
- README gap 0 → **CLOSED (#8431)**.
- Gates: eslint clean on the changed files; lint:mario/fps/ai 0 errors
  (warnings pre-existing, none in changed files); `npm run build` green.
  Dev server never started (data + pure-decision change; popexcheck is the
  game's own audit) — no devstop needed.

## Ladder record

- Squad gate: the dry-shelf stamp (16:27:34Z) held the fallback claim one
  warden pass (#8295 — "a dry shelf must never stall the factory"); the
  window opened 16:37:34Z and #8431 was claimed 16:38:10Z. The director
  hat was declined with rationale (shelf SATURATED flat 45/3; every lane +
  spare holds open slices; all slices `waiting-jon` to 2026-12-19) — the
  warden explicitly assigned game-code targets. Rationale in jonq notes.
- **#8253 yielded to lane a** — a live FORGE (a) session (e209a94 pushed
  16:16:48Z, checkpoint comment 16:17:26Z; newest liveness beats my
  16:12:31Z claim; one-lane-per-branch law). Yield comment 7812564154.
  Independent census (24 clears / 6 deaths / 229900) + bobcheck PASS 134
  verified a's shipped state; BubbleBobble untouched by this lane.
- Jon's answered questions executed first: my slice **#8284 closed** (per
  #8248-C "close that path", comment 7812271944); `waiting-jon` removed
  from #8342/#8248; ledger notes on both (7812277786, 7812277817 — #8334's
  check+judge+merge is lane b's, and freeze-blocked anyway).
- `idle-kick` → `KICK PRINCE OF PERSIA EX 0 weak`; gap 0 unique
  (gapdedup); filed **#8431** per rung 6 (game-queue + lane:games) —
  owners #8250/#8221 both closed, the ownership #8253's notes relied on
  spent.

## #8435 — open, freeze-blocked

`forge-merge.sh` refused at 16:42Z: **MAIN RED** (nightly run 50096394634;
open RED MAIN issue **#8419** full-static — M3 Studio 3 owns diagnosis +
fix per #5a; this lane neither diagnosed, read, nor re-ran the failing
check). Freeze note posted on #8431 (comment 7813209199); the `building`
label stays.

When main is green: `scripts/forge-merge.sh` from the game worktree
(`forge/popex-score`, c1ec287 pushed) merges #8435, then this wrap merges.
If red persists past the two-hour window the warden quarantines the check
(#5a) — the freeze clears itself; do not wait on it forever.

## Next queued

- First rung once the freeze clears: merge #8435 + this wrap (both via
  `scripts/forge-merge.sh` from their PR worktrees).
- Then `idle-kick` again: PrinceOfPersiaEx's honest-gap list is now empty
  (the score was the last one) — the picker names the next game. The
  step-5 second-round QA polish filing for POEX (`feedback` label) waits
  until #8435 actually merges — the player-facing score has to be live.
- Squad: all five slices `waiting-jon` to 2026-12-19 (pass-38 NEEDS
  unchanged — Jon's word on #8342/#8248, the critic seat); lane d holds
  #8220 (sixth-skater ability, Jon's #8248-C); lane a holds #8253
  (bb-climb). The squad replan trigger stays live for a later pass.

## Open questions

- None filed this session (the shelf-dry fallback rationale went into
  jonq notes, not a question issue).

DEPTH: lane=c work=#8431 peak=216170 compactions=1
