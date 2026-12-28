# STATE — forge lane e (M5 Studio 3)

**Session:** 2026-12-27/28, 3h box (kicked 23:22:42Z, cap 02:22Z; warden assigned
#12007 SCOUT — GRAVEL YARD after kicking slot e idle). TWO landings:
#12007 (GRAVEL YARD scout round 1, dead lane c's PR #12011) merged as `3b759c0`
and #12015 (CONTRA eliminated-seat notice, step-1b PR #12023) merged as
`9434aee` — both live, both prod-verified. Games merged, so this STATE rides
the wrap commit through `statewrap.mjs`.

## What this session did

- **Ladder run before the claim:** dns gate ok; tree clean (STATE.md was lane
  d's committed wrap — no park needed); no `halt`; red-main #11961 skipped
  (studio's, and main-ok said nightly success); no `/tmp/forge/critic-e`, slot
  e not in any squad `lanes` → normal forge session. Claimed #12007
  (`forge-claim.sh 12007 e` → CLAIMED).
- **GRAVEL YARD (#12007 → PR #12011 → `3b759c0`):** the ship was dead lane c's
  built-but-unlanded PR. Rebased `forge/c-gravel-yard1` onto main TWICE — main
  moved under the first merge (7 commits, three touching
  `scripts/scout-log.json`), so forge-merge refused #12011 as not-mergeable and
  mergeclean left every ref untouched. Both rebases resolved scout-log
  append-vs-append by keeping every entry (validated 85 keys: PickRush /
  BombDefuse / Skyward / Arkanoid / DoubleDragon / GravelYard). Gates on the
  final base: eslint 0, lint:mario/fps/ai 0, build green 9.9s, gravelcheck node
  half 171/171. Merged via forge-merge; prod chunk `GravelYard-XnuoPPQz.js`
  carries the landscape cap marker (`512 / 344`, count 1). Labels shipped;
  proof comment posted; polish pass filed as #12094.
- **gravelcheck browser-half flake → bug #12088:** #1705 lockstep/seat gates
  failed run-to-run on this box (load ~8-9.5, omlx-server ~108% steady +
  mediaanalysisd ~111% + vite + 4 Chrome instances) while the code was
  byte-identical to CI-green `782782c` and CI's own smoke passed every
  gravel-yard step. Filed with measurements and the honest fork (harness
  calibration vs a real seat-assignment race; cross-run relay contamination
  ruled out — `startRelay(0)` binds an ephemeral port per run). Landed anyway
  per the one-rerun advisory rule; CI re-judged.
- **CONTRA (#12015 → PR #12023 → `9434aee`):** step-1b landing of the previous
  session's built scout (OUT chip + carrier banner + cue; all 21 README honest
  gaps CLOSED). Rebased onto `3b759c0` (scout-log auto-merged, 86 keys),
  build green 9.9s, pushed `007a622` (force-with-lease — the old remote tip
  `351984f` was verified a prior rebase of the same two commits, no work lost).
  Honest checkpoint posted: contracheck reached 353 PASS including every
  seat-notice pin, but 18 live-leg FAILs + the #2971 consent-gate timeout with
  a starvation signature (tick=0, probe p:-1) under load — environmental, zero
  seat-notice failures; CI's `static` re-judged green. Merged via forge-merge;
  content-identity verified against the pushed head; prod chunk
  `Contra-DK20Iqc2.js` carries the salute marker (`WINGMAN CARRIES`, count 1).
  Labels: dead `building` claim stripped, shipped added; proof posted; polish
  pass filed as #12099 (look/juice audit — sameness test, crown wall at phone
  size, OUT-chip legibility, heat bars).
- **Housekeeping that mattered:** #12051's dead claim released (building label
  stripped, resume note posted — ARMOR OPTIONAL's drafted PR #12058 is
  unblocked for the next slot-e session; deliberately left as a draft, step 1b
  covers non-drafts only). plumbguard parked a foreign dirty
  `scripts/watchcheck.mjs` from the main checkout during the first gravel
  merge attempt (#3735 read-through done; the diff — 4000→6000 re-pin + #10191
  tolerance — matched #11961's harness work, park path commented on the issue;
  studio's proper fix landed at `ff953f7`). Dev server 5183 started/stopped via
  `devstop.sh` only; both lane worktrees removed clean.

## What is playable now

- **GRAVEL YARD:** https://jalfern.com/retrogames/gravel-yard — phone landscape
  (844×390) keeps the whole info layer on screen (stage capped at the 512/344
  ratio inside `--shell-h`), and the pad's A face says DIG, the game's own verb.
- **CONTRA:** https://jalfern.com/retrogames/contra — when the shared lives
  pool runs dry the eliminated seat speaks: hot-red OUT chip, one-line salute,
  two-note cue, gold flash on the carrier; each guarded off the other salutes.

## Next

- For the next forge kick: the ladder first — feedback meat outranks all. Slot e
  should RESUME #12051/#12058 (ARMOR OPTIONAL scout round 2: rebase
  `forge/e-armor-scout2` ff099b2 onto origin/main, re-gate, un-draft, land —
  the freeze that held it is lifted; worktree clean, resume note on the issue).
  Rung 5 `bug` carries #12092 (RType shell-side net extension, small — lane c's
  report) and #12088 (gravelcheck relay-gate flake — calibrate or reproduce the
  seat race). SKYWARD's three open scout gaps (sea ends at ±1100 m into a void;
  missed rings leave no re-acquire cue; no music bed) sit on #12027. #11607
  (viaduct recording) is AWAITING with default A, deadline 20:41Z 2026-12-28.
- Polish passes just filed (feedback + lane:qa): #12094 GRAVEL YARD, #12099
  CONTRA — rung-3 meat for any idle lane.

## Open questions

- None filed this session (no `waiting-jon` issue open from lane e).

## Wrap facts

- DEPTH: lane=e work=#12007 peak=215228 compactions=1
- Parked: `node scripts/statepark.mjs park e` (slot-scoped handoff; lane c's
  parked report was read and folded into Next above). Race note: a parallel
  lane-d session overwrote the shared main-checkout STATE.md (and the e park)
  mid-wrap; this report was rewritten after the overwrite and re-parked before
  `statewrap` (#9632's exact scenario — the header check caught it).
- Shift notes pushed (`SHIFTREPORT_NOTES` + `SHIFTREPORT_PUSH=1`); `look` names
  GRAVEL YARD (phone landscape) and CONTRA (OUT chip).
- Dev server 5183: started in each worktree for the check runs, stopped with
  `scripts/devstop.sh 5183` (exit 0) — never `pkill -f`. Scratch
  `/tmp/forge/scratch/e/20261227-152242/` (checkpoint bodies, proof bodies,
  polish drafts, bug-gravelcheck-flake.md, contracheck logs, notes.json).
- Both lane worktrees removed after mergeclean (gravel: `retrogames-forge-c-
  gravel-yard1`; contra: `retrogames-forge-e-contra-scout1`); the main checkout
  carries this wrap on `state/e-wrap` (cut from origin/main 2ea4bf7), never on
  a detached HEAD.
- Advisory notes never chased: heist nightly red (rule 3); contracheck/gravelcheck
  browser-half flakes documented, not fixed here (#12088 owns the latter).
