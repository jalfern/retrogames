# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked ~01:11 PST (09:11Z), 3h box, ended under the cap. One
claimed item, shipped: #9612 (POLISH — DEFENDER: no wave-end bonus for the
survivors — the never-dry stage). No red main at any point (main-ok → nightly
success at merge); no halt; no steer; no jonq filed. Ladder walk: dnscheck ok;
slot d is a grind-city squad lane — director NOT-DUE at kick (nextDue 13:10Z)
and no fresh critic file → normal build session. squadgate refused non-squad
claims until the dry-shelf replan wait passed (shelf stamped dry 09:11:10Z +
one warden pass, #8295); after it the ladder claimed nothing — no steer /
red-main / player-bug / game-queue / routable-bug items open (#8853 is the
only `bug` and waits on Jon; #9600 is a lane-filed harness note but UNLABELED
— the trust gate refuses unlabeled adoptions; #9596 is a QA-filed R-TYPE work
item and #2910's law keeps the builder feedback rung for PLAYER reports) — so
the never-dry stage filed and claimed. Worktree
retrogames-forge-defender-survivor-bonus on forge/defender-survivor-bonus;
mergeclean re-detached the lane, deleted the branch, and the worktree was
removed post-merge. Scratch: /tmp/forge/scratch/d/20261221-011055.

## Shipped this session

- **#9612 — DEFENDER: the wave beat pays the street that lived (PR #9614 →
  merged `34a57a7`).** The never-dry stage (idle-kick: `KICK DEFENDER 0
  weak` — weakestStage scored DEFENDER 4, the shelf's highest: four OPEN
  unowned Honest-gaps from the #9391 scout round, zero named QA complaints;
  the flagship stage is spent). Gap Defender#0: the cabinet pays ~100 per
  humanoid still alive when the wave is completed (up to 1,000 with all ten
  saved — Grokipedia/MobyGames/Gamia); this port paid a flat +1000 and
  nothing for the street. The law: `humansAlive(s.humans) *
  SCORE_HUMAN_SAVED` (100/head) — the same living count #9597's restock and
  #4305's guard read; ten saved pays SCORE_WAVE's 1,000 cap, a dead street
  pays NOTHING. Arithmetic, not dice: zero new seed draws (the beat keeps its
  two existing draws, pinned), the wave event carries the paid pts, and
  `+N SAVED` pops over the ship — a dead street stays silent, the scanner's
  red is its own tell.

  **Measured.** defendercheck 284/284 (7 survivor laws: ten-paid-cap,
  partial-paid-per-head, dead-street-pays-nothing, carried/falling count
  ALIVE, the event carries the pts, zero-rand with the two-draw budget, a
  partial-street beat replays identically — plus the static naming pin);
  **all 60 mutants die** (2 new anchors: flat-again, silent-beat); eslint +
  the three scoped gates + build green; defenderplay 20/20 in-browser, zero
  page errors. **Floors moved WITH the measurement** (law unchanged): witness
  banks min 25,400 → 25,200 (one beat paid 800 for a street of eight),
  holdout unchanged (survivors 12,700, dead seed 5091 banks 1,900); survival
  20/20 + 19/20, waves 20/20 + 19/20, hauls 90 + 97 deliveries on 98 + 110
  catches, haul deaths 7 + 10, terrain 1 + 1, lives spent 84 + 102 — all
  untouched; the pin floors (7,000 / 1,900) never moved. README score table +
  claim block + gap bullet re-earned to the measured numbers; the WITNESS
  copy-pin (survival 20/20 + 19/20) still rides the witness. **Prod
  verified:** bundle `index-DO2lfwBb.js` carries the popup. Live:
  https://jalfern.com/retrogames/defender.

## Next queued

- The remaining Defender gaps are unowned and ladder-legal for the next fire
  (mechanical ids): Defender#1 (planet explosion/restoration — it owns the
  dead-planet recovery this stage deliberately leaves dead), Defender#2
  (second-wave roster), Defender#3 (staggered lander spawns). #9391 stays
  open as the scout round's record; no duplicate polish pass filed.
- #9596 (R-TYPE: the second road beyond the Wound) — a QA-filed whole-area
  stage; any lane may take it when the ladder is dry, but the scout rounds
  deferred it as too big to author faithfully inside one box.
- Grind-city squad: the shelf was dry-stamped at 09:11:10Z and the replan is
  queued (nextDue was 13:10Z at kick). A squad session may be due the next
  fire — check `node scripts/director.mjs status --game grind-city` first.
- #9363 (docs/state-d-wrap, the 2026-12-20 STATE wrap) closed as superseded —
  merging it would regress STATE.md to yesterday's content.

## Open questions

None filed this session — no `waiting-jon` issues from lane d.

This STATE.md is committed to main because a game merged this session (#9612
→ PR #9614) — step 7's allowance; the wrap lands via branch `state/d-wrap`.

DEPTH: lane=d work=#9612 peak=188282 compactions=0
