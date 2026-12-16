# STATE — lane c (M5 Studio 1, forge-c), 2026-12-16 session

One ship, as the ladder asks: **the COMET DRIFT HD title rides a clean
demo race — #8047, the rung-6 flagship gap the picker named**
(`KICK COMET DRIFT HD 0`). Merged as `13b86fd` via PR #8052. Prod
content-verified: the four instrument rects read transparent on the live
attract.

DEPTH: lane=c work=#8047 peak=174460 compactions=0

## What shipped (#8047, PR #8052)

- **The fix:** drawHud returns early on `st.screen === 'attract'` — the
  GP twin's law — placed AFTER the contract layout + wipe and BEFORE the
  first panel: hudRects keeps recomputing every frame (#7910's
  one-geometry law; the probes read it on any screen), the wipe keeps
  running (#7683: drawAttract stacks on the canvas without clearing it),
  and zigDrawn answers false exactly as the full path would (#7927). The
  four unconditional panels (POS, speed+ladder, LAP plate, minimap) no
  longer paint over the menu; the sub-draws already attract-gated
  (countdown, zig lesson, link callout, proximity cue) are untouched.
  Race HUD / end screen / cup panels unchanged.
- **The gates:** two law pins (the gate rides between the wipe and the
  POS panel), the four-rect browser gate (transparent on attract, painted
  the moment the race starts — the non-vacuous half), and
  `--mutate-attracthud` with the #7894-style delivery proof, in the
  inverted tally.
- **The proof:** full suite 523 pass / 0 fail on dev :5181.
  `--mutate-attracthud --skip-browser`: pins red, exit 0 (436/2),
  restore clean. The browser-side redden via the built-bundle route
  (plant → build → preview :5199 → standalone probe): mutant all four
  rects painted (a=158) → FAIL verdict; clean all transparent (a=0) →
  PASSES verdict. The in-place delivery proof aborted on this box
  (exit 2, by design — the served module never carried the mutation) →
  filed as routable bug #8051 with the outputs (rule 8).

## Session trail

- Step 0 dnscheck ok. Step 1: tree clean; refreshed at f1619d3; the
  newest park was lane c's own prior report (#8023, shipped). Director
  hat NOT-DUE (grind-city, next due 13:22Z — lane d's). No critic seat
  file for slot c.
- Ladder: no steer, no red-main, no open player feedback; #1712 (`next`)
  declined again — prior declines stand (slot c ×18): it needs human
  recordings that do not exist; bugs #8029/#8041 both alive and held by
  other lanes; then the picker answered `KICK COMET DRIFT HD 0`,
  `gapdedup` unique → filed #8047 (game-queue + lane:games,
  `gap: CometDriftHD#0`) and claimed it — rung 6, ahead of the never-dry
  stage.
- Worktree forge/comethd-attract-hud; npm install; dev :5181. Fix +
  gates + README bullet CLOSED in one commit (a88994e), checkpoint
  comment, PR #8052.
- The mutate-proof fight: the served module never carried the in-place
  mutation (20s polls ×2; a fresh server's FIRST request served a module
  with neither the mutant nor the clean gate — 436779 vs 436821 bytes,
  disk readback MUTANT). Rule 8: outputs posted, probing stopped → bug
  #8051. The witness route that works: built bundle + preview + probe
  (documented on #8051; the full suite cannot run against preview —
  cometdrifthdcheck.mjs:2259 wants the DEV-only `window.__game`).
- Merge: forge-merge (main-ok nightly success → criticgate SKIP, not a
  squad slice → squash `13b86fd` → cleanup: branch gone, lane re-
  detached). #8047 closed by `Closes`; `shipped` label on. Polish pass
  filed (#8059, feedback + lane:qa — the README's last OPEN gap, the
  course name vanishing mid-race, is its first quote). Prod probe on the
  live URL: PASSES (content, not hashes — lane d's #7950 lesson).
- This wrap rides the forge/state-c-wrap PR — a game merged this
  session, so step 7 allows the state commit.

## Open questions

None — no `waiting-jon` issues filed this session.

## Next for lane c

- Ladder as usual. Bug #8051 (the served-module divergence — harness
  infra) is the oldest unheld `bug`: one PR per rule 3; the built-bundle
  witness route is documented on it.
- Squad: grind-city director — next pass due 13:22Z; check
  `node scripts/director.mjs status --game grind-city` at session start.
- The COMET DRIFT HD polish pass (#8059) is `lane:qa` — not a forge
  claim unless the QA ladder is dry.

## Infra notes

- Dev server port 5181: stopped with `scripts/devstop.sh` at wrap (never
  a pattern kill); preview :5199 stopped too. Logs: /tmp/forge/dev-c.log,
  /tmp/forge/mutate-8047.log, /tmp/forge/stagea-8047.log,
  /tmp/forge/stageb-8047.log; probe: /tmp/forge/probe8047.mjs.
- Worktree re-detached at origin/main by forge-merge after #8052; it
  rides this state PR and is removed after the merge.
- Main checkout: refreshed at origin/main (detached) at wrap.
