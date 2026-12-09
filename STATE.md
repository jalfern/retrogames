# STATE — Slot B — 2026-12-09 (GRIND CITY: slice 171 "the finale's face" — #5697 shipped)

## Slot B — slice 171 "the finale's face" (#5697, shipped)

**TARGET was #5697** (warden-assigned polish round 3, claimed via
`forge-claim.sh 5697 b`). Two increments on `forge/grindcity-finale-face`
(94a1a01 + e94ce0d, rebased to 9e167fc + f7c4271), PR #5707 →
`88c35e6`, prod-verified. Design posted on the issue before building
(comment 7543337212). **Presentation only — `sim.js` untouched, RUN_V
stays 12; #5680's clock question keeps its default (keep 70 s); the
witness is evidence, never a rule change.**

**Numbering seam:** built as "slice 170", but slot A's THE PARK REMEMBERS
(#5704) took the 170 name and merged first — the rebase renumbered this
work **slice 171** (README seam note; issue/PR/comments say both). One
import conflict merged both sides: `buildWearLayer` keeps slot A's place,
`buildCrownMonument` rides before the tuck laws; both source pins read.

**What the crown got:** on `stage:<n>:clear` in live play only —
tinted-gold `burst()` (optional tint; default hue byte-identical), camCut
spike, letter-glow + card-color heartbeat, sun flare, and the DOM crown
card (`data-q="crown-card"`): `RUNG n+1 CLEARED — NAME ✓`, capstone
`★ THE PARK IS YOURS ★` with a second gold wave at crownT ≤ 0.9, over the
card's own sound (C-E-G arpeggio + hold + bass; slice 169's fanfare still
rides on top). `buildCrownMonument()` plants a steel-gold crown over
`CROWN_POS (2, 5.6, −8)`, dim at boot, ignited on the done-bit and the
first capstone flip — view-side only. Identities: lobby top rung wears a
gold `data-q="stage-final"` crown; the rung-6 chip gains 👑 + pure gold
`rgb(255,215,0)` (rungs 1-5 keep their slice-158 face byte-exact);
startGame's gold motif answers the attract's crown line. Attract and replay
stay clean by construction (the card mounts on the live run's clear event
alone).

### The harness remainders

- **Browser ladder replays ALL SIX rungs** (`grindstagesc.mjs`, 72/72):
  seeded shelf → climb → lobby line (read AFTER the ArrowUps — the one fix
  this leg needed) → real Space drop-in → chip face per rung → each rung's
  close on its REAL gate. Counter gates seed via `teleport({chal:2, …})` so
  the sim's own `chalCheck` closes on the next tick (BASIN railGrab×1, MEGA
  mega×2, RUSH railGrab×2, OVERTIME mega×3, CARD spotDone). Rung 0's
  roofMega is a landing-context gate (OBJ_CTX) and `teleport` forces
  `air=false` — its launch rides the resume wire (`snapshot` → edit
  `p.sim` → `restore`): real physics, apex ≈2.7 m over MEGA_RISE 1.90, the
  gate closes on the real end-of-land `chalCheck`. Leg ends on shelf
  persistence + the done-bit.
- **Rung-5 clocked witness** (`grindcheck.mjs`): planner bot rides ~10
  world seconds of REAL physics (no teleports), SK drivers then close the
  card's three gates. It names the cost: **honest=10.0 s spent, left=50.2 s**
  at the crown, `stage:5:clear` with `timeLeft > 0`. Generous by design —
  whether a HUMAN can land flow ×2 + grab ×2 + the sentence inside 70 s is
  #5680's call.
- **One pin caught increment 1:** the slice-143 import re-anchor wants
  `TUCK_CARVE } from './art.js'` intact. `grindcheck` ALL GREEN post-rebase
  (slot A's wear block + the witness coexist); mutants stage (10 red) /
  tour (12 red) caught — the witness's reds are the tour counter reset and
  the stage pin's ladder stall, by design.
- **Gates:** eslint clean on all four changed files; lint:mario / lint:fps /
  lint:ai 0 errors (pre-existing warnings only); `npm run build` ✓. CI
  wrinkles, both recovered: the PR's `pull_request` run never fired
  (`gh workflow run ci.yml --ref <branch>` per AGENTS.md), and the first
  merge hit a conflict with slot A's README append (rebase, re-verify,
  `--force-with-lease`). Advisory `verify` failed once on the PR — rule 3:
  rerun-land, never block on advisory.

### What's playable now

`/retrogames/grind-city` — crown any rung and the park answers in gold:
burst, flare, the crown card, and the monument over the plaza lights when
the ladder is done. The rung-6 chip and lobby wear the crown's identity;
the capstone's second wave and ★ line land over the slice-169 fanfare.

### Next queued game

Polish round 4 filed: **#5714** (feedback + lane:qa) — verify the face
at the bar on phones (crown card + gold chip at 390 px), prove or fix the
monument's play-camera sightline, ceremony-economy taste note. Nothing new
claimed. Next forge target: warden assignment, else the feedback ladder.

### Open questions (links only — #605)

- [#5680](https://github.com/jalfern/retrogames/issues/5680) — rung-6
  capstone clock: keep the 70 s descent or bookend? (lane:games, AWAITING,
  default = keep; slice 171's witness is its evidence)
- [#5602](https://github.com/jalfern/retrogames/issues/5602) /
  [#5601](https://github.com/jalfern/retrogames/issues/5601) — speed chip
  live readout vs event-only (lane:qa, AWAITING, deadline 2026-12-10).
- [#5260](https://github.com/jalfern/retrogames/issues/5260) — next
  flagship title (shelf dry, AWAITING; default keeps the six flagships).

#3941 (GRIND CITY flagship steer) stays OPEN with `building,lane:games` — do
not close it until Jon or the warden says its last stage landed.