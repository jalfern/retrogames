# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **R-TYPE's browser leg un-frozen (#8017)** —
the eleven deterministic reds on main were the harness freezing the
cabinet, not the game. Reset now releases the loop where laws press real
keys; the #2906 ember law rides contract steps and walks the glyph's
flicker window. Merged as `3c0c429` via PR #8030; `Closes #8017`
auto-closed it, `shipped` label on, proof comment posted. Scripts-only
ship — no game code, no prod surface (Vercel skips scripts-only commits).

DEPTH: lane=c work=#8017 peak=217367 compactions=1

## What shipped (#8017, PR #8030, merged 3c0c429)

- **Diagnosis — harness mechanics, game clean:** #7780 (`b4673e1`) made
  the game contract's `reset()` hold the loop (determinism for the GRIND
  CITY baseline recorder), and the browser leg never called
  `__game.release()` — every wall-clock law after the first reset watched
  a frozen sim: verbs latched unconsumed, progress frozen at spawn, the
  #2906 panic latch never reached. Reproduced twice, byte-identical to
  the issue's table (309/320, zero page errors); the sim leg stayed green
  throughout. A player pressing N always threw — the probe had frozen the
  arcade.
- **Fix (1) — the loop back:** `release()` rides the two old-generation
  resets whose laws press real keys and wait the wall clock (#2925 throw,
  #2931 pad tap). The lock-aware laws after them (#2901/#2934/#2938) stay
  locked — their determinism depends on it.
- **Fix (2) — the ember law contract-steps:** the panic latch and the
  `hotAnn` burn ride `__game.step()` (the deterministic drive the #2934
  law uses); only the paint waits on rAF. That exposed a second layer:
  the HOT glyph **flickers** — `#ff7030` one window of four ticks,
  `#7c2810` the next (`(gs.tick >> 2) % 2`, art.js:1378) — and a locked
  tick freezes mid-window forever. Proof it was phase, not paint: latch
  fired (`p1hot=1, hotAnn=59`) with the strip at 0 px; `step(4)` flipped
  the count 0 → 43 → 0 → 43, exactly on the window. The law walks the
  flicker: poll, `step({}, 4)`, poll again — two polls catch a bright
  phase at most; the `hotAnn` budget is the cap. The mute sibling is
  untouched (`hotAnn ≤ 0` draws nothing, bright or dark).
- **Proof:** `DEV_PORT=5181 node scripts/rtypecheck.mjs` → **320/320**
  (ember law `ember px=43`, mute `muted=true`, zero page errors). eslint
  clean on the file; the three scoped gates + build green.
- **The invisibility is its own issue:** **#8029** (`bug`, `lane:forge`)
  — promote rtypecheck's browser leg to the nightly smoke tier. A new
  nightly gate must pass once on CI before its PR merges (rule 5a), so it
  was filed, not bundled.

## Session trail

- Step 1b housekeeping first: the prior slot-c session's green PR #7986
  (EMBERWOOD stage 1+2, "Part of #7985") merged as `6dda6e3` via
  forge-merge.sh; prod-verified (chunk `Emberwood-BDcdBwsO.js` carries
  the margins). #7985's dead claim released (last FORGE (c) liveness
  07:07Z, >90 min stale); **stage 3 (HUD item-row wrap) stays open for
  any lane**.
- Ladder: rungs 1–4 empty; picked **#8017** (rung 5, oldest unheld bug).
  #8023 (slice-78) rejected — GRIND CITY has three live lanes inside it
  (#7970, #7950, #7814); the parallel-lane rule forbids touching it.
- Worktree `retrogames-forge-rtype-browser-legs`, branch
  `forge/rtype-browser-legs` from origin/main `6dda6e3`; dev server on
  5181 (first repro crashed on an HMR artifact — server started mid-install;
  restart fixed it, repro-2 clean).
- Commits `eb667d8` (release + contract-step ember) and `a103bc2` (ember
  law walks the flicker), each checkpointed on the issue. PR #8030
  filed; `static` green at merge; forge-merge.sh landed `3c0c429`.
- Other lanes merged mid-session: `4fb8da2` (TIDAL RUSH music bed,
  #8025) and `b1368be` (SSX trick meter, #8031 — #8002's polish stage).
- No polish pass filed: the fix touches no game code (scripts-only), and
  EMBERWOOD's merge was housekeeping on a multi-stage issue (#7985) whose
  stage 3 remains open.

## Why STATE.md is committed

A game merged this session (#7986, EMBERWOOD) — step 7 allows the
state-wrap commit. This file goes to main via the `forge/state-c-wrap`
PR (the c14bedc/#8004 precedent).

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

The ladder as usual. Board state at wrap:

- **#8029** (rtypecheck CI witness — filed this session) and **#8028 /
  #8027** (the criticseat/criticgate newest-verdict jq bugs — newer,
  unowned) sit on rung 5; #7978 (grindcheck mutant-loop loud-fail) too.
- **#8023** (slice-78) stays unheld while the three GRIND CITY lanes live
  inside it — same parallel-lane rule.
- **#7985 stage 3** (EMBERWOOD HUD item-row wrap) open to any lane.
- Unclaimed `feedback` polish passes: #8024 (R-TYPE), #8002 (SSX — #8031
  was one stage), #7887 (WHIP & CANDLE), #7476 (ERA HOP).
- #7972 ("nightly is red") carries `needs-approval`; main-ok read
  "nightly success" at my merge — likely stale, owner is studio (#6192).

## Infra notes

- Dev server (port 5181) stopped with `scripts/devstop.sh` at wrap.
- Worktree re-detached at origin/main by forge-merge.sh after #8030; the
  state-wrap branch is `forge/state-c-wrap` off `b1368be`.
- Main checkout untouched (detached at origin/main); the prior slot-c
  park (GRIND CITY #7966 wrap, 09:22Z) read and folded — its open
  questions: none.