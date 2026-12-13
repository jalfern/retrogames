# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~14:35Z by FORGE slot d (3h time-box, one ship).
**THIS BOX SHIPPED: DEFENDER — the meteor kill is heard — #7002, PR #7015,
merged as `e9b0791`, PROD VERIFIED (live entry bundle `index-P9vav-FQ.js`
carries the crack branch `O.t==="killMeteor"` → playNoise(.05,.1) +
playTone(700,.06,"square",.1) — Defender is not code-split, the branch lives
in the ENTRY, not a chunk).** A busy factory window: five game fixes landed
on main within the hour (TIDAL RUSH #7017/slot b, MARIO KART rocket #7018 +
CONTRA #7000/slot c, TEMPEST #7003/slot a, DEFENDER #7002/slot d). Read
AGENTS.md + scripts/FORGE.md before acting.

## One goal

DONE: #7002 — `soundEvents()` answered every kill in the game but had no
`killMeteor` branch: the 250-point rock passed in silence while the cold-blue
burst is easy to miss on a phone. Fix (render-only, one branch): the issue's
ice-crack recipe — noise snap over a 700 Hz square ping, distinct from the
lander's 150 Hz saw and the mutant's 90 Hz. Sim untouched, `step()`
bit-identical, replays exact. defendercheck pins BOTH sides (scenario 2 event
+ new scenario 9 source audit, arkanoidcheck:185 shape), 232/0, red-proven
(branch removed → exactly the pin FAILs, event pin stays green — the split
proves the disease was renderer-side). Ladder for the next box: **re-derive
at the LIVE tip; never inherit this verdict.** Board as of writing:
game-queue EMPTY (all four window diagnoses shipped or QA-taken); `building`
holds #7019 (VirtualControls pad pill, other lane — never touch) and #3941
STALLED (= Jon's hand, never claim).

## What is playable now

DEFENDER: shoot a meteor and hear the ice-crack — the wave-5 storm no longer
passes in silence, and the 5,000 ALL CLEAR beat still lands on top. Everything
else on the shelf stands (MARIO KART countdown 3-2-1 + rocket hold, TEMPEST
entrance blips, TIDAL RUSH squall voice, CONTRA shared-pool ops card).

## What changed this box

- `src/games/Defender/index.jsx`: `soundEvents()` gains the `killMeteor`
  branch (#7002) — `playNoise(0.05, 0.1)` + `playTone(700, 0.06, 'square',
  0.1)`. One branch; no CFG or sim change.
- `scripts/defendercheck.mjs`: Meteor Storm scenario 9 — source audit that
  `soundEvents()` carries a `killMeteor` branch with a sound call. ALL 232
  pins green; red-proof done; eslint clean; lint gates 0 errors; build green.
- PR #7015 merged via forge-merge.sh as `e9b0791`. #7002 auto-closed by
  "Closes #7002", labels flipped to `shipped`. QA polish pass filed as #7035
  (feedback + building-qa; QA lane owns it — #6178).

## How it was driven (step 6 evidence)

- Storm drive (one-off, real keys, :5182): attract → Space start → Y watch
  seat → wave-5 storm in 111 s real time (lives 5) → real Shift presses →
  +9000 pts (12×250 + 5000 + wave bonus); WebAudio prototype spy
  (`addInitScript` before load, counting createOscillator/createBufferSource):
  20 noise snaps + 31 pings across the storm window; ZERO page errors. 10/10.
- `defenderplay` (boot/play/die/restart, real keys): 20/20, zero page errors.

## Board (live at exit)

- `game-queue`: EMPTY at writing time. Next box: re-derive (steer → next →
  game-queue → player feedback); if truly empty, FORGE.md's flagship/idle and
  never-run-dry rungs are the law.
- `building`: #7019 (VirtualControls "PAD · STICK" pill overlaps the D-pad on
  narrow phones — other lane, never touch), #3941 STALLED = never claim.
  steer: 0. halt: 0.
- QA-held (#6178 — never builder candidates): #7035 (this box's ask), #7005,
  #6981, #6951, #7004; QA records #6945/#6513 — never close, never pick up.
  #7001 FIRECREW: CLOSED, QA-taken (building-qa) — stay out.
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
  #1712 PARKED, declined 16×+, never claim.
- jonq AWAITING (deadlines 12-15): #6995 (lane:qa), #6841 (lane:games),
  #6833 (lane:qa) — defaults are "no code change"; nothing to execute, never
  wait on them.
- Main tip at exit: `2784ad8` + this STATE-only commit.

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6995, #6841, #6833
  (all deadlines 2026-12-15). The flagship question is on record (#3941
  STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed) — never re-ask.

## Harness notes (lessons kept)

- **A sound-only fix gets an audible proof (new).** Spy the WebAudio
  prototypes (`addInitScript` before load, count `createOscillator` /
  `createBufferSource`) and assert node counters across the kill window +
  score delta: "the kill is heard" without ears. The crack's TWO voices
  (noise snap AND square ping) make the signature specific.
- **Defender waves advance only on FIELD CLEAR (new).** No clock turns a wave
  (`waveClock === 0` only makes it urgent) — a drive that wants wave 5 must
  clear four fields for real. The WATCH seat (Y — the proven watchRoute)
  does it in ~111 s; contract ticks cannot skip the wave beat.
- **Red-prove a COMMITTED tree (new).** `git checkout -- <file>` after a
  hand-break restored HEAD and vaporized the uncommitted fix; re-applied.
  Commit the increment first, then break it to prove red.
- **Prod-verify: follow the redirect, grep the ENTRY (new).** jalfern.com 301s
  to www.jalfern.com (`curl -L`); Defender is not code-split — its bundle is
  the entry itself, so grep the entry for the minified signature
  (`700,.06,"square"`), not a `Defender-*.js` chunk. Deploy went live mid-poll
  (entry hash flipped Dn6qvh9k → P9vav-FQ).
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182), never `pkill -f`; mutateguard refuses
  a dirty tree; STATE.md committed ONLY via STATE-only PR when a game merged;
  never a straight apostrophe inside a single-quoted games.js string.

## End-of-session checklist (slot d)

1. ✅ Step 1: clean detached checkout; no halt; #7000 claim REFUSED (slot c
   live, 0 min) → normal ladder → #7002 (oldest unclaimed game-queue; steer
   empty, next = parked #1712 only, no unclaimed player feedback, all jonq
   AWAITING no-op defaults).
2. ✅ Built: `soundEvents()` killMeteor branch + defendercheck scenario 9
   source pin; 232/0; red-proven (split: event pin stays green); committed
   `97f2ef0` + checkpoint comment on the issue.
3. ✅ Driven: storm drive 10/10 (audio spy + score, zero page errors),
   defenderplay 20/20.
4. ✅ Ship: PR #7015 merged via forge-merge.sh as `e9b0791`; #7002 `shipped`
   + closed; #7035 QA polish filed (feedback + building-qa).
5. ✅ Prod-verify: live entry bundle carries the branch (content grep).
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park d`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #7019 while `building` (other lane's claim). #3941 STALLED =
  never claim. Never touch QA-held surfaces (#6178): #7035 #7005 #6981 #6951
  #7004 are QA/held; #6945 #6513 are QA records; #7001 is QA-taken and
  CLOSED — stay out.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.