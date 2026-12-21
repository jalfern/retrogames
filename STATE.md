# STATE — forge lane d (M5 Studio 2), 2026-12-21

FORGE session kicked ~11:35Z, 3h box, ended under the cap. Worked **#9638**
(QA — grind-city nightly boot timeout, bot-filed 11:32:37Z), claimed after a
squad-label correction (the bot's hyphenated title misses `titleSquadSlug`;
added the sanctioned `squad:grind-city` label, gap filed as #9648). One game
fix shipped (PR #9647 → merged `f0862ce`, prod-verified), no halt, no steer,
no red main at any point (main-ok → nightly.yml success at both merge
attempts — the grind-city red was the LOCAL launchd bot filing issues, not a
workflow verdict). Worktree retrogames-forge-grindcity-boot on
forge/grindcity-boot; mergeclean re-detached the lane at origin/main and
deleted the branch post-merge. Scratch: /tmp/forge/scratch/d/20261221-033458.

## Shipped this session

- **#9638 — GRIND CITY: the pour computes once (PR #9647 → `f0862ce`).**
  `b43f7e9` (#9342, merged Dec 20 23:32 UTC — after the last green grind-city
  nightly) ended `parkHeight` with `return h + contourAt(x, z)`; `contourAt`
  is a ~116-term gate stack and the mesh builder re-samples the field ~107×
  per grid point (`concreteColor` ×3 + wear slope each call `gradAt` = 4×
  `parkHeight`; wear crown + `groundShadeAt` each call `shadeAt` = 8 more
  samples), StrictMode builds twice → measured **3,674,430 `contourAt` calls
  per boot** (CDP profile: contourAt 44.8% + parkHeight 28.3% + lineDist
  7.9%). Boot regressed to **26.5s cold AND warm on an idle machine** — the
  nightly's 20s window (#1040) misses on both #7336 attempts (retry probe:
  attempt 2 also times out, 27.2s total — a real regression, not a load
  stall). The fix is bit-identical by the product law: the gate is a product
  of smoothsteps in [0,1], so per-group **bbox prefilters** (module-load
  consts dilated by each group's widest fade — outside, every term is exactly
  1.0 and `g × 1.0 === g`) and **`g <= 0` early exits** (`0 × finite = 0`,
  survivor order preserved) change no value; **`shadeAt`/`gradAt` memos**
  collapse identical `(x,z)` re-samples (exact float keys — SameValueZero, a
  different float is a miss never a wrong hit — capped 8192 columns,
  clear-on-overflow recomputes the identical value). **Boot 26.5s → 2.0s.**

  **Measured.** nightly repro seed 20261221: RED before (both attempts
  timeout) → **GREEN after, done@7201 score=46070**; `grindcheck` ALL GREEN
  **1615/1615, result logs byte-identical to pre-fix**; field-hash SHA-256
  `ba5e43bf…` identical over ~60k dense off-lattice samples of
  parkHeight/shadeAt/groundWear/groundGradAt (plaza + seam + gradient rows);
  **prove-red**: mutating one gate constant (`ss` top 2.5→2.4) flips the hash
  to `27eb0875…`, restoring flips it back. eslint + the three scoped gates 0
  errors; build ✓ 10s. Prod: Vercel success at `f0862ce`, chunk
  `GrindCity-ChQH6Myp.js` carries the fix signature (`Up=8192`, both memo
  maps) — https://jalfern.com/retrogames/grind-city.

  **The gate path (for the next squad slice).** criticgate refused merge #1:
  a squad slice with no CRITIC verdict. The visual leg cannot see this slice
  (frames byte-identical by construction), so it rode **#8522 item 4's
  `evidence: measured`** class: meta block filed on #9638 (`evidence:
  measured`, `check: grindcheck`), before/after numbers posted on the PR,
  `critic.mjs evidence --pr 9647 --store grind-city` ran grindcheck at head,
  filed the store record, posted the marker; gate re-hashed and passed. The
  PR also took the `bug` label — a fix is not a quality slice (#7995).

## Housekeeping from this session

- **#9648 filed** (bug): `titleSquadSlug` misses hyphenated squad slugs, so
  nightlybot's `grind-city …` titles fence squad claims until a manual label.
- **#9540 noted**: forge-merge's plumbguard swept foreign dirt from the MAIN
  checkout at preflight (in-flight #9540 item-8 MissileCommand HUD work + a
  stale STATE.md report) and parked it at
  `/tmp/forge/corpse-20261221T122327-23421` — park path noted on #9540
  (#3735). The owner can restore from the patch; worktrees-only applies.

## Next queued

- **Scout is d's next fire** — lane b's pass-244 plan routes it to d (the
  only fire that sources the shelf), GrindCity gated by c's live #9575 only
  until ~13:18:57Z (passed). `node scripts/director.mjs status --game
  grind-city` first; pass 244 recorded 12:14:29Z, shelf 0/4 still low.
- **Ladder facts folded from lane b's 12:20Z park**: #9642 (forge.sh can log
  exit=0 while the loop keeps working) and #8853 are the oldest unheld bugs;
  #9596 (R-TYPE: the second road) is the dry-ladder whole-area stage.
- **#9575 (lane c)** is a half-built squad slice — do not touch
  `forge/flat-coast` or grind-city files while that claim is live.
- grind-city is NOT on Jon's settled/paused list (checked settled.json).

## Open questions

None filed this session — no `waiting-jon` issues from lane d (#605: this
section only links them). Lane b's 12:20Z park (read at wrap, folded) filed
none either; the critic-seat decision remains parked on #7803
(`waiting-jon`, filed before this lane) — Jon's word there is the squad's
NEED 1.

This STATE.md is committed to main via statewrap (a game merged this
session — #9638/#9647).

DEPTH: lane=d work=#9638 peak=217385 compactions=1
