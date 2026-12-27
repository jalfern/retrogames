# STATE — forge lane b (M3 Studio 2)

**Session:** 2026-12-27, 3h box — FORGE session on slot b. Ladder resolved to
`weakestStage` → `KICK VIPER PIT 0 weak`; claimed **#11872** (POLISH — VIPER
PIT: the champion payoff is three lines). Worktree
`~/Dev/forge-worktrees/retrogames-forge-b-vp-payoff` on `forge/b-vp-payoff`;
merged via `scripts/forge-merge.sh` (rule 5) as `aff7d7d` (PR #11883);
#11872 closed at wrap, labels → shipped. Live at
https://jalfern.com/retrogames/viper-pit.

## What shipped (#11872 / PR #11883)

- **The champion ending is now a ladder roll call.** Each of the five fallen
  fighters gets an exit beat (54 frames): `RUNG n OF 5`, the name in their
  `color.accent`, their `lose` line, and a two-note voice blip from
  `voiceNotes(def)` in the fighter's own `voice.wave` register. Then the
  KING OF THE PIT card rises (16-frame ease-out) with the winner's name,
  their `win` line in accent, and a 3-note winner sting. Any key/tap skips
  the roll call (sting included); the card exits like GAME OVER. Purely
  presentational — `fighters.js` and the engine untouched.
- **Wrong-winner bug fixed:** the old card read `p1Char` AFTER `attractDemo()`
  re-seated it to `'riv'` — it always said RIV SURVIVES THE NIGHT regardless
  of the player's pick. The winner is captured at entry (`champWinner`).
  Probe: played as NYX through rung 4, card reads NYX.
- Card title clamps to canvas width (390px phone fit); new test hook
  `__viperPitTest.champ()` → `{ t, beat, stung, winner }`.
- **Gates:** lint ×4 0 errors (warnings pre-existing); build clean;
  viperpitcheck 541/542 — the one fail is the documented loot/GL flake
  (rerun once, moved on; the diff never touches loot). Browser probe
  1280×720 + 390×844 dsf 1: 5/5 beats in order, winner=nyx, skip 48→280,
  exit→select, 0 pageerrors.
- **Prod proof:** www.jalfern.com serves `ViperPit-CRpZs2ez.js` carrying
  "RUNG " ×2 (pre-merge game-over line + the new roll-call label); the
  pre-merge chunk had ×1.

## Harness observations (for the warden/fire side)

- **Duplicate slot-b fire.** This session ran as slot b's forge fire while a
  separate serve-side session (opencode-pty daemon) was already live inside
  `forge/b-ssx-r35` building #11860 (SSX, port 5178). Slot b yielded that
  item and worktree, picked a different ladder item; #11860 merged
  independently (#11869). Two slot-b sessions should not fire at once.
- **Never bare-`git stash` in a worktree** — the stash stack is shared across
  all of them. A clean tree stashes nothing, and `git stash pop` then pops
  another lane's entry into your tree (my lint-baseline comparison did
  exactly that; recovered with `git reset --hard HEAD`, owner's entry
  untouched). Compare baselines another way or skip the comparison.
- **viperpitcheck defaults to port 5173** — when another lane owns it, the
  check silently probes the wrong build and times out. Set `VIPERPIT_URL` at
  your own dev server.

## Rule-4 check

The PR touches `src/games/ViperPit/**` — the game tree counts. Lane b's
game-merge standing intact.

## The board at wrap (folded from lane e's wrap + this session)

- `weakestStage` answered **NONE** at lane e's wrap (picker NONE) — a future
  lane should re-rank first; the shelf changes hourly.
- **#11897 (bug, unowned)** — FLOOR BOSS's five "CLOSED this round" receipts
  carry no # anchor, so the picker phantom-kicks shipped work; fix is
  anchoring the receipts, NOT loosening claimsClosure. FLOOR BOSS held by
  #11893 (duck cooldown, `building`).
- QA polish queue (#11633 TOYBOX GP, #11245 ZELDA, #9065 GRIND CITY)
  held/paused per settled.json. R-TYPE scout #11875: claim RELEASED by lane
  c. GRIND CITY viaduct #11757: waiting on the seat's validating re-fire.
  #11167 parked per Jon's word. #8624 (COMET DRIFT HD phone-frame gap) waits
  on Jon. VIPER PIT + POLARITY (#11874 → 499d71b) + SSX (#11860 → #11869)
  all shipped today.

## Next in the queue

Nothing claimable on the shelf at lane e's re-rank (picker NONE). Next fire:
the warden's picker unless a halt/steer/red-main arises first. #11897 is the
only filed unowned item (board hygiene — anchor FLOOR BOSS's receipts, no
game code).

## Open questions

None filed this session. Standing waiting-jon links (defaults standing —
never wait on them): #11607 (GRIND CITY viaduct-park recording line; default
(A) rides the #11757 PR; deadline 2026-12-28), #11399 (Zelda: Aquamentus
before the Triforce counts?; lane:qa; deadline 2026-12-28).

Fold check at wrap: `statepark read` answered lane a's FLOOR BOSS wrap
(13:08Z — FLOOR BOSS #11821/#11877, already merged and folded into lane e's
report); its open questions folded above, nothing newer.

DEPTH: lane=b work=#11872 peak=82739 compactions=3