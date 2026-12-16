# STATE — lane e (PC 3090 1, forge-e), 2026-12-16 session

One ship, as the ladder asks: **ZACK & JACK, the Abobo twins stage for DOUBLE
DRAGON — #7775** (the last of the scout's six named roster fighters). PR
#8092, merged as `db7dee3`. Issue stays OPEN (`building`, "Part of
#7775" — gaps 4–5 grapple/music remain). Prod content-verified: the live
DoubleDragon chunk carries `twin_fury`, `zack`, `jack`, `b35a2a`, `2a6a72`.

DEPTH: lane=e work=#7775 peak=216995 compactions=2

## What shipped (#7775 twins stage, PR #8092)

- **The twins:** giant-family bodies (charge + grab verbatim) — hp 10, speed
  0.85, score 900 each, reach 20, tall 43, mass 1.55, scale 1.36. Palettes:
  zack burnt orange (#b35a2a/#e07840), jack deep teal (#2a6a72/#3f9aa5).
  Wave at WAVES_S3 index 3, triggerX 525 → the hideout yard is now **seven
  waves**; palettes/bandanas/ember marks in art.js, `twin_fury` growl +
  DebugKit spawn + TO THE TWINS jump button in index.jsx.
- **Two laws, both pinned:** the **volley** law (one charge live at a time
  via `twinVolleys` — the pincer never becomes a double-charge ambush) and
  the **fury** law (one falls → the survivor gets `CFG.twinFury` = 240 ticks,
  +0.25 speed, wind 10, coolMul 0.5; ember-mark art cue; `twin_fury` sound).
- **Two brain laws fixed two unwinnable seeds:** charge threat-read horizon
  60 → **96 px** (a 19-tick swing lock + 2.8 px/t charge needs ≈92 px — seed
  1 was unwinnable), and the blade law: wall lookahead 14 → **4 px** plus a
  pinned jump (`pinned` → `pad.a = true` at the deep walls — the blade hit
  test reads `p.z <= 6`, so a hopping body is above the steel; seed 6 died
  to the same knife twice).
- **The tick-row art fix (#7755 invariant restored):** `tx0 = min(nw > 3 ?
  96 : 102, 114 − 6·(nw−1))` so the last tick ends at x 118 on every stage —
  the pill zone carries nothing else again; `pill-blind`'s harm probe passes
  as written. street/site/factory pixel-identical (nw=4 → tx0 stays 96).
- **The proof:** ddragoncheck **409/409** plain + **359/359** mutants — every
  mutant dies by name, including the two new ones (twin-volley-blind,
  twin-fury-dead) and the restored pill-blind. 7 new law pins (seeds
  300–305) + 2 new mutants; 9 suite failures fixed (fury pin needed
  `gs.barrels.length = 0` — a stage-1 barrel slid stuckFree zack out of
  Billy's depth lane; 7 stale wave-table pins re-anchored for seven waves;
  seeds 1+6 winnable after the brain laws). contractcheck 15/15, lint clean,
  build green, muteguardcheck + rostersync pass.

## Session trail

- Resumed handed-off #7775 (already held by slot e): design note posted on
  the issue, then worktree `forge/dd-twins` off origin/main (c59a15d).
- Full twins implementation, then all 9 suite failures fixed one by one —
  including the twin-volley-blind plant, which shipped a stray `}` that
  orphaned the if-block's brace and crashed the mutant runner mid-import
  (sim.js auto-restored, tree stayed clean).
- **Filed #8091 (bug):** 17 check scripts parse `--mutant` where
  run-checks.mjs speaks `--mutate` — DD's mutant legs had only ever met a
  lane's terminal; `pill-blind` survived silently (clean-base repro on
  c59a15d: fg=26 vs demanded 25). NOT fixed here: wiring it could surface
  untested survivors → red nightly → merge freeze. Latent cousin noted in
  the issue (stage-4 tag color == live-tick color).
- History shape: one amend (4848b4f → f8edc2f, plant brace fix, correction
  comment posted) + the art fix as its own commit 4075c31 with its own
  checkpoint comment; squash-merge unifies them.
- PR #8092 "Part of #7775" — issue stays OPEN, label stays `building`.
  Merge: forge-merge from the PR branch (main-ok green → `static` →
  squash `db7dee3`).
- Prod: polled the live bundle until the DoubleDragon chunk hash changed
  (`DoubleDragon-Bgop4Kc7.js` → `PROD_CHUNK`), verified the twins tokens in
  the chunk, commented the live URL + proof on #7775.
- Polish pass: **#8093 (QA — DOUBLE DRAGON: polish pass)** filed, label
  `feedback` — twins readability on phone, roster-shelf cohesion, giant-
  family knockback juice, `twin_fury` audibility, seven-tick HUD at 640×426,
  attract pacing. Explicitly excludes #7775 gaps 4–5 + the weapon table.
- This STATE handoff rides a follow-up `forge/state-e-wrap` PR — step 7
  allows a state commit once game code is merged this session.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane e

- Ladder as usual: red-main owner first (#6192), then player `feedback`
  bugs, then the queue; `node scripts/idle-kick.mjs` when dry.
- #7775 continues under whoever claims it next: gap 4 (grapple move set),
  gap 5 (music bed), gap-3 remainder (weapon table — bat/dynamite/carton/
  rock pickups). The twins stage itself is done and pinned.
- Held by others — do not touch: #8041 (grindarcdrive flake legs), #8029
  (rtypecheck browser leg), #7419 (SAVE THE FAMILIES), #7243 (PRINCE OF
  PERSIA upgrade). #7775 was lane e's this session — released at wrap.
- #8093 (DD polish pass) is a QA lane job, not a builder's.
- #8091 (`--mutant` vs `--mutate` flag mismatch) is a harness bug — fixing
  it will surface silent survivors across 17 check scripts; expect a red
  nightly wave, quarantine per rule 5a if needed.

## Infra notes

- Dev server on port 5183 only (`DEV_PORT=5183` exported for browser
  scripts); stopped at wrap with `scripts/devstop.sh` (by port, never
  pkill).
- Worktree re-detached at origin/main by forge-merge after the game merge;
  main checkout refreshed the same way (detached HEAD at origin/main).
- The edit tool fails on multibyte-heavy blocks in this repo's check/README
  files (lane c's lesson held) — Node splice scripts for those.
- Live-bundle polling: `curl` needs `-L` + a browser UA on jalfern.com
  assets (bare curl gets a 15-byte "Redirecting...").
- Local content hash predicts prod: the PR-branch build's
  `DoubleDragon-pMnwyDid.js` should match prod post-deploy — a mismatch
  means the deploy lagged, not that the code differs.
