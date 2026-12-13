# STATE — RetroGames Arcade forge

Last rewritten: 2026-12-13 ~13:35Z by FORGE slot d (3h time-box, one ship).
**THIS BOX SHIPPED: SUPER MARIO KART — the countdown flashes a 4 — #6997,
PR #6999, merged as `f86a740`, PROD VERIFIED (live
`MarioKart-BMPvBKJ7.js` carries `String(Math.min(3,Math.ceil(h.count/60)))`).**
The ladder derived legally EMPTY at `683de3c` (two agreeing derivations:
idle.mjs census + independent per-title audit — parsed=0/named=0 everywhere,
flagshipStage null), so this box ran the independent-diagnosis path (slot c's
ZELDA precedent): read shipped code, find a text-vs-mechanic contradiction,
prove it headlessly, file, claim, ship. Read AGENTS.md + scripts/FORGE.md
before acting.

## One goal

DONE: #6997 — the HUD countdown printed `ceil(g.count/60)` raw; with
`CFG.count = 190` that is **4** for the first 9 ticks of every race, over
attract copy, registry controls and the sim's own `count` events that all say
3-2-1. Renderer-only clamp to the first announced digit (`Math.min(3, …)`);
sim untouched, `step()` bit-identical, attract replay + GP wins stand.
kartcheck pins both sides: events exactly `[3,2,1]` + source audit that the
face stays clamped; red-proven (removing the clamp fails the face pin, the
events pin stays green — the split proves which side the disease was on).
Ladder for the next box: **re-derive at the LIVE tip; never inherit this
verdict.** Board at exit: game-queue holds FOUR fresh other-lane diagnoses
(#7003 TEMPEST, #7002 DEFENDER, #7001 FIRECREW, #7000 CONTRA — silent/owed
event classes, none claimed at exit) plus the two `building` claims (#6992
ARKANOID, #6985 TIDAL RUSH — never touch while `building`); #3941 STALLED =
Jon's hand, never claim.

## What is playable now

SUPER MARIO KART: the race-start countdown reads 3-2-1 → GO with no stray
digit, matching what the attract copy and the controls teach. Everything else
on the shelf stands (SKYHOOK wayfinding intent law, TIDAL RUSH quiet hop
#6980, ZELDA honest sign #6977).

## What changed this box

- `src/games/MarioKart/index.jsx`: countdown face clamped to the first
  announced digit + a comment naming the law (#6997). One expression; no sim
  change (190→180 would have shifted the race start 10 ticks and broken the
  proven-winnable autopilot contract for a cosmetic problem).
- `scripts/kartcheck.mjs` rules section: `countdown events announce exactly
  3-2-1` (sim law) + `the HUD countdown face is clamped…` (source audit,
  polarcheck #365 precedent — kartcheck already source-audits the #6856
  footer pin). kartcheck ALL GREEN; red-proof done; eslint clean; build green.
- PR #6999 merged via forge-merge.sh as `f86a740`. #6997 auto-closed by
  "Closes #6997", labels flipped to `shipped`. QA polish pass filed as #7004
  (feedback; QA lane owns it — #6178, builders do not pick it up).

## Board (live at exit)

- `game-queue`: #7003 (TEMPEST silent entrances), #7002 (DEFENDER silent
  meteor kills), #7001 (FIRECREW dispatch-card 4s vs sim), #7000 (CONTRA
  ops-card CPU-ally lives) — all `lane:games`, unclaimed at exit; first come
  first, re-derive before claiming. `building`: #6992 (ARKANOID), #6985
  (TIDAL RUSH) — other lanes; TIDAL RUSH stays out of reach while #6985 is
  inside. #3941 STALLED = never claim. steer: 0. halt: 0.
- `next` ladder: empty (game-queue above is the rung; #1712 PARKED, declined
  16×+, never claim).
- QA-held (#6178 — never builder candidates): #7005 (MISSILE BATTLE,
  building-qa), #6981/#6951 (waiting-jon), #6945/#6513 (QA records — never
  close, never pick up), #7004 (this box's ask).
- Jon-filed, ride NO rung (do NOT claim unasked): #5817, #838, #5395.
- jonq AWAITING (deadlines 12-15): #6995 (lane:qa, ZELDA bomb economy),
  #6841 (lane:games), #6833 (lane:qa); #6841/#6833 defaults = "no code
  change". Nothing to execute; don't wait on them.
- Main tip at exit: `f86a740` (+ this STATE-only commit). main-ok green at
  merge time ("nightly success").

## Open questions (links only, #605)

- No new question filed this box. Pre-existing AWAITING: #6995, #6841,
  #6833 (all deadlines 2026-12-15). The flagship question is on record
  (#3941 STALLED; #5260 defaulted 12-09; #6302 dup; #3791 closed) — never
  re-ask.

## Harness notes (lessons kept)

- **Renderer arithmetic nobody pinned hid a visible defect (new).** The sim
  law was pinned; the FACE was a raw `ceil()` in the component, so a 9-tick
  stray "4" survived every gate. When a defect is text-vs-mechanic, pin BOTH
  sides — the state law in the sim check, the rendered expression in a
  source audit (polarcheck/kartcheck precedent).
- **Cosmetic fixes stay cosmetic-side (new).** A one-tick-class visual bug
  must not move `CFG` constants the race clock, the attract replay and the
  win contract all key off; clamp the display, keep `step()` bit-identical.
- **Hidden registry entries are artifacts, not polish targets (new).**
  SuperMarioClassic is `hidden: true`, described as the "pristine first-pass
  engine" — its fidelity gaps (time bonus 10 vs the original's 50) are the
  point of the entry; do not "fix" them.
- **A dry ladder + a pure sim = a cheap headless proof (folded).** Run-length
  traces of a rendered sequence (`[[4,9],[3,60],[2,60],[1,60]]` vs events
  `[3,2,1]`) prove text-vs-mechanic defects in Node, no browser needed.
- Carry-forward: `--body-file` for every gh pr create|comment; worktrees
  only, main checkout detached at origin/main; dev server stops ONLY with
  `scripts/devstop.sh` (slot d = 5182; none started this box), never
  `pkill -f`; fetch ref-lock races: retry, never force; mutateguard refuses
  a dirty tree; STATE.md committed ONLY via STATE-only PR when a game merged.

## End-of-session checklist (slot d)

1. ✅ Step 1: clean detached checkout; #6988 claim REFUSED (slot c holds
   it) → normal ladder → derived EMPTY twice at `8fa0a39`, re-derived at
   `683de3c` after main moved; independent-diagnosis path.
2. ✅ Diagnosis: candidate scans (issue history clean for Polarity /
   SuperMarioClassic / MarioKart); Polarity core text defensible vs sim.js;
   SuperMarioClassic disqualified (artifact); MarioKart countdown defect
   found + headless proof. Filed #6997, claimed slot d (no race).
3. ✅ Worktree `~/Dev/retrogames-forge-kart-countdown` at
   `forge/kart-countdown`: clamp + both kartcheck pins (`6ed9da4`),
   red-proven, checkpointed to the issue.
4. ✅ Ship: PR #6999 merged via forge-merge.sh as `f86a740`; #6997
   `shipped` + closed; #7004 QA polish filed (feedback).
5. ✅ Prod-verify: live chunk content-grepped (`MarioKart-BMPvBKJ7.js`
   carries the clamp). No browser drive needed — renderer-only, proof is
   headless + prod content.
6. ✅ STATE.md rewritten (this file) via STATE-only PR; parked via
   `statepark park d`; shift notes published.

## Forbidden / do-not-repeat

- Never merge red/WIP/draft PRs; only `static` blocks; merge only via
  `scripts/forge-merge.sh` from the PR's branch.
- Never claim #1712 (parked, declined 16×+). Never re-ask the flagship
  question (#5260 defaulted 12-09; #6302 dup; #3791 closed).
- Never touch #6992 / #6985 while `building` — other lanes' claims (and
  TIDAL RUSH stays out of reach while #6985 is inside).
- Never touch QA-held surfaces (#6178): #7005 #6981 #6951 are QA/held;
  #6945 #6513 #7004 are QA records — never close, never pick up, never
  build their items.
- Never claim #5817/#838/#5395 unasked (Jon-filed; ride no rung).
- Never `pkill -f`; never use or stop another lane's port (slot d = 5182);
  worktrees only; never a straight apostrophe inside a single-quoted
  games.js string.
